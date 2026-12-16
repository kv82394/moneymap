// Storage layer. Everything the app reads/writes goes through `Store`.
// Today it uses localStorage (data stays on the device). To move to the cloud later,
// implement the same three methods (load / save / clear) against Firebase/Supabase
// and swap `Store.backend` — no UI code needs to change.

const STORAGE_KEY = 'moneymap.v1';

const LocalBackend = {
  async load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  async save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },
  async clear() {
    localStorage.removeItem(STORAGE_KEY);
  }
};

function emptyState() {
  return {
    version: 1,
    // carryOver: roll unspent money into next month. carryStart: first month it counts from.
    settings: { currency: 'INR', pinHash: null, name: '', carryOver: true, carryStart: null, carryOverrides: {} },
    incomes: [],   // {id, name, amount, kind: 'regular'|'onetime', month: 'YYYY-MM'}
    expenses: [],  // fixed monthly: {id, name, amount, category, dueDay}
    spends: [],    // day-to-day: {id, date, amount, category, note}
    loans: [],     // {id, name, type, outstanding, emi, rate, emiDay, paidMonths: []}
    savings: [],   // {id, name, type, invested, value, monthly, rate, maturity}
                   //   log: [{id, type: 'add'|'remove'|'edit', amount, reason, date, dInv, dVal}] (dInv/dVal: change to invested/value, for undo)
    assets: [],    // {id, name, type, value, note}
    ious: [],      // friends & family, no interest: {id, direction: 'borrowed'|'lent', person, amount, repaid, date, dueDate, note}
    budgets: {}    // {category: monthlyLimit}
  };
}

const Store = {
  backend: LocalBackend,
  state: emptyState(),

  async init() {
    const data = await this.backend.load();
    // Merge with defaults so older backups gain any newly added fields.
    this.state = Object.assign(emptyState(), data || {});
    this.state.settings = Object.assign(emptyState().settings, this.state.settings);
    await this.ensureDefaults();
    return this.state;
  },

  // Carry-over counts from the month the app (or this feature) was first used,
  // so money from months before tracking started is never invented.
  async ensureDefaults() {
    if (!this.state.settings.carryStart) {
      const d = new Date();
      this.state.settings.carryStart = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      await this.persist();
    }
  },

  async persist() {
    await this.backend.save(this.state);
    // Copy the change to the cloud when signed in (see cloud.js).
    if (typeof Cloud !== 'undefined') Cloud.changed();
  },

  uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  },

  async upsert(collection, item) {
    const list = this.state[collection];
    if (!item.id) {
      item.id = this.uid();
      item.createdAt = new Date().toISOString();
      list.push(item);
    } else {
      const i = list.findIndex(x => x.id === item.id);
      if (i >= 0) list[i] = { ...list[i], ...item };
      else list.push(item);
    }
    await this.persist();
    return item;
  },

  async remove(collection, id) {
    this.state[collection] = this.state[collection].filter(x => x.id !== id);
    await this.persist();
  },

  async replaceAll(data) {
    this.state = Object.assign(emptyState(), data);
    this.state.settings = Object.assign(emptyState().settings, data.settings || {});
    await this.ensureDefaults();
    await this.persist();
  },

  async reset() {
    const settings = { ...this.state.settings, pinHash: null };
    this.state = emptyState();
    this.state.settings.currency = settings.currency;
    await this.ensureDefaults();
    await this.persist();
  }
};
