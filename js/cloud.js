// Optional login + cloud sync with Firebase (Auth + Firestore).
//
// MoneyMap stays local-first: every change is saved on the phone straight away,
// then copied to Firestore at users/{uid} when the person is signed in and online.
// Other devices signed in to the same account pick the change up live.
// If Firebase can't load (offline, or no config), the app simply works locally.

const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const SYNC_KEY = 'moneymap.sync'; // {uid, lastSynced, dirty} — per device, never uploaded

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error('Could not load ' + src));
    document.head.appendChild(el);
  });
}

function friendlyAuthError(e) {
  const code = (e && e.code) || '';
  return ({
    'auth/invalid-email': 'That email address does not look right.',
    'auth/missing-password': 'Please enter a password.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account with this email. Create one first.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection.',
    'auth/popup-closed-by-user': 'Sign-in was cancelled.',
    'auth/cancelled-popup-request': 'Sign-in was cancelled.',
    'auth/unauthorized-domain': 'This website is not yet allowed in Firebase (add it under Authentication → Settings → Authorized domains).',
    'auth/operation-not-allowed': 'This sign-in method is not turned on in Firebase yet.'
  })[code] || (e && e.message) || 'Something went wrong. Please try again.';
}

const Cloud = {
  enabled: !!window.FIREBASE_CONFIG,
  ready: false,
  user: null,
  status: 'off',        // off | connecting | synced | saving | offline | error
  error: '',
  applying: false,      // true while replacing local data with cloud data (don't upload it back)
  onChange: () => {},   // app re-renders when status/user changes
  onRemote: () => {},   // app re-renders after cloud data replaced local data
  askConflict: async () => 'cloud', // app shows a choice; resolves 'cloud' | 'phone'
  _timer: null,
  _unsub: null,

  meta() {
    try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch { return {}; }
  },
  setMeta(patch) {
    localStorage.setItem(SYNC_KEY, JSON.stringify({ ...this.meta(), ...patch }));
  },
  setStatus(status, error = '') {
    this.status = status;
    this.error = error;
    this.onChange();
  },

  async init() {
    if (!this.enabled || this.ready) return;
    try {
      if (!window.firebase) {
        await loadScript(FIREBASE_SDK + 'firebase-app-compat.js');
        await loadScript(FIREBASE_SDK + 'firebase-auth-compat.js');
        await loadScript(FIREBASE_SDK + 'firebase-firestore-compat.js');
      }
    } catch {
      // Offline at start-up: keep working locally, try again when back online.
      this.setStatus('offline');
      window.addEventListener('online', () => this.init(), { once: true });
      return;
    }
    if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
    this.auth = firebase.auth();
    this.db = firebase.firestore();
    this.ready = true;

    try { await this.auth.getRedirectResult(); } catch (e) { this.error = friendlyAuthError(e); }
    this.auth.onAuthStateChanged(user => {
      this.user = user;
      if (user) this.connect();
      else { this.disconnect(); this.setStatus('off'); }
    });
    window.addEventListener('online', () => { if (this.user && this.meta().dirty) this.upload(); });
  },

  /* ---------- sign in / out ---------- */
  async signInGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      await this.auth.signInWithPopup(provider);
    } catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) {
        await this.auth.signInWithRedirect(provider);
      } else throw new Error(friendlyAuthError(e));
    }
  },
  async signInEmail(email, password) {
    try { await this.auth.signInWithEmailAndPassword(email, password); } catch (e) { throw new Error(friendlyAuthError(e)); }
  },
  async createAccount(email, password) {
    try { await this.auth.createUserWithEmailAndPassword(email, password); } catch (e) { throw new Error(friendlyAuthError(e)); }
  },
  async resetPassword(email) {
    try { await this.auth.sendPasswordResetEmail(email); } catch (e) { throw new Error(friendlyAuthError(e)); }
  },
  async signOut(removeLocal) {
    // Push any unsaved change first so nothing is lost.
    if (this.meta().dirty) { try { await this.upload(); } catch {} }
    this.disconnect();
    await this.auth.signOut();
    localStorage.removeItem(SYNC_KEY);
    if (removeLocal) await this.applyLocal(emptyState());
  },

  /* ---------- syncing ---------- */
  ref() {
    return this.db.collection('users').doc(this.user.uid);
  },

  // Data that is uploaded: everything except device-only settings (PIN, backup date).
  payload() {
    const s = JSON.parse(JSON.stringify(Store.state));
    delete s.settings.pinHash;
    delete s.settings.lastBackup;
    return s;
  },

  async applyLocal(data) {
    this.applying = true;
    try {
      const keep = { pinHash: Store.state.settings.pinHash, lastBackup: Store.state.settings.lastBackup };
      await Store.replaceAll({ ...data, settings: { ...(data.settings || {}), ...keep } });
    } finally {
      this.applying = false;
    }
    this.onRemote();
  },

  async connect() {
    this.setStatus('connecting');
    const uid = this.user.uid;
    let snap;
    try {
      snap = await this.ref().get();
    } catch (e) {
      this.setStatus('offline');
      return;
    }
    const remote = snap.exists ? snap.data() : null;
    const remoteData = remote ? JSON.parse(remote.json) : null;
    const meta = this.meta();
    const sameAccount = meta.uid === uid;
    const localHas = hasAnyData(Store.state);

    if (!remoteData) {
      await this.upload();                                     // first time: account gets this phone's data
    } else if (!localHas) {
      await this.applyLocal(remoteData);                        // new phone: take the account's data
      this.setMeta({ uid, lastSynced: remote.updatedAt, dirty: false });
    } else if (sameAccount && !meta.dirty) {
      await this.applyLocal(remoteData);                        // nothing new here: take latest from account
      this.setMeta({ uid, lastSynced: remote.updatedAt, dirty: false });
    } else if (sameAccount && meta.dirty && remote.updatedAt === meta.lastSynced) {
      await this.upload();                                      // changed offline here only: send it up
    } else {
      // Both sides have different data: let the person choose.
      const choice = await this.askConflict({ phone: Store.state, cloud: remoteData, cloudSavedAt: remote.updatedAt });
      if (choice === 'phone') await this.upload();
      else {
        await this.applyLocal(remoteData);
        this.setMeta({ uid, lastSynced: remote.updatedAt, dirty: false });
      }
    }
    this.setMeta({ uid });
    this.listen();
    if (this.status === 'connecting') this.setStatus('synced');
  },

  // Live updates from other devices signed in to the same account.
  listen() {
    if (this._unsub) this._unsub();
    this._unsub = this.ref().onSnapshot(snap => {
      if (!snap.exists || snap.metadata.hasPendingWrites) return;
      const d = snap.data();
      const meta = this.meta();
      if (d.updatedAt === meta.lastSynced || meta.dirty) return; // our own write, or we're about to overwrite
      this.applyLocal(JSON.parse(d.json)).then(() => {
        this.setMeta({ lastSynced: d.updatedAt, dirty: false });
        this.setStatus('synced');
      });
    }, () => this.setStatus('offline'));
  },

  disconnect() {
    if (this._unsub) this._unsub();
    this._unsub = null;
    clearTimeout(this._timer);
  },

  // Called by Store after every local save.
  changed() {
    if (this.applying || !this.user) return;
    this.setMeta({ dirty: true });
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.upload(), 1200);
  },

  async upload() {
    if (!this.user) return;
    clearTimeout(this._timer);
    const updatedAt = Date.now();
    this.setStatus('saving');
    // Record the timestamp first so the live listener recognises its own write.
    this.setMeta({ uid: this.user.uid, lastSynced: updatedAt });
    try {
      await this.ref().set({ json: JSON.stringify(this.payload()), updatedAt, device: navigator.userAgent.slice(0, 120) });
      this.setMeta({ dirty: false, lastSaved: updatedAt });
      this.setStatus('synced');
    } catch (e) {
      this.setMeta({ dirty: true });
      this.setStatus(navigator.onLine ? 'error' : 'offline', e.message);
    }
  }
};

// True when the person has entered anything at all.
function hasAnyData(s) {
  return ['incomes', 'expenses', 'spends', 'loans', 'savings', 'assets', 'ious'].some(k => (s[k] || []).length > 0);
}
