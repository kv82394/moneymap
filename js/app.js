// MoneyMap UI. Plain JS, no build step — open index.html or host the folder anywhere static.

/* ================= constants ================= */
const CATEGORIES = [
  ['Rent & Housing', '🏠'], ['Groceries', '🛒'], ['Food & Dining', '🍽️'], ['Utilities & Bills', '💡'],
  ['Transport & Fuel', '⛽'], ['Shopping', '🛍️'], ['Health', '💊'], ['Education', '🎓'],
  ['Insurance', '🛡️'], ['Entertainment', '🎬'], ['Subscriptions', '📺'], ['Family & Gifts', '🎁'],
  ['Personal Care', '💇'], ['Travel', '✈️'], ['Other', '📦']
];
const LOAN_TYPES = [['Home', '🏠'], ['Car', '🚗'], ['Two-wheeler', '🏍️'], ['Personal', '👤'], ['Education', '🎓'], ['Gold', '🪙'], ['Credit Card', '💳'], ['Business', '💼'], ['Other', '📄']];
const SAVING_TYPES = [['Stock', '📈'], ['Mutual Fund / SIP', '📊'], ['FD', '🏦'], ['RD', '🔁'], ['PPF / EPF / NPS', '🧓'], ['LIC / Insurance', '🛡️'], ['Gold', '🪙'], ['Savings Account', '💰'], ['Other', '📦']];
const ASSET_TYPES = [['Property', '🏠'], ['Land', '🌳'], ['Car', '🚗'], ['Bike', '🏍️'], ['Gold / Jewellery', '💍'], ['Electronics', '💻'], ['Other', '📦']];
const CURRENCIES = [
  ['INR', 'en-IN', 'Indian Rupee'], ['USD', 'en-US', 'US Dollar'], ['EUR', 'de-DE', 'Euro'], ['GBP', 'en-GB', 'British Pound'],
  ['AED', 'en-AE', 'UAE Dirham'], ['SAR', 'en-SA', 'Saudi Riyal'], ['SGD', 'en-SG', 'Singapore Dollar'],
  ['AUD', 'en-AU', 'Australian Dollar'], ['CAD', 'en-CA', 'Canadian Dollar'], ['JPY', 'ja-JP', 'Japanese Yen'],
  ['NPR', 'en-NP', 'Nepalese Rupee'], ['BDT', 'en-BD', 'Bangladeshi Taka'], ['PKR', 'en-PK', 'Pakistani Rupee'],
  ['LKR', 'en-LK', 'Sri Lankan Rupee']
];
const PALETTE = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];

const icon = (list, name) => (list.find(x => x[0] === name) || list[list.length - 1])[1];
const options = list => list.map(x => [x[0], x[1] + '  ' + x[0]]);

/* ================= ui state ================= */
const ui = {
  tab: 'home',
  month: Calc.monthKey(),
  sub: { expenses: 'fixed', wealth: 'savings' },
  installEvent: null,
  hiddenAt: 0
};
const $ = s => document.querySelector(s);
const view = $('#view');
const S = () => Store.state;

/* ================= formatting ================= */
let _fmt = null, _fmtKey = '';
function fmt() {
  const cur = S().settings.currency || 'INR';
  if (_fmtKey !== cur) {
    const loc = (CURRENCIES.find(c => c[0] === cur) || [])[1] || undefined;
    try {
      _fmt = new Intl.NumberFormat(loc, { style: 'currency', currency: cur, maximumFractionDigits: 0 });
    } catch {
      _fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
    }
    _fmtKey = cur;
  }
  return _fmt;
}
const money = n => fmt().format(Math.round(Number(n) || 0));
const signed = n => (n < 0 ? '−' : '') + money(Math.abs(n));
const pct = (n, d = 0) => (n * 100).toFixed(d) + '%';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''));
  return isNaN(n) ? 0 : n;
};
function monthName(key, long) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: long ? 'long' : 'short', year: 'numeric' });
}
const dateShort = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
const dateLong = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
function duration(months) {
  const y = Math.floor(months / 12), m = months % 12;
  return [y ? y + 'y' : '', m ? m + 'm' : ''].filter(Boolean).join(' ') || '0m';
}
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ================= charts (inline SVG / CSS) ================= */
function donut(items, centerTop, centerBottom, size = 132) {
  const total = Calc.sum(items, i => i.value);
  const r = 52, c = 2 * Math.PI * r;
  let off = 0;
  const segs = total > 0 ? items.filter(i => i.value > 0).map(i => {
    const len = (i.value / total) * c;
    const s = `<circle r="${r}" cx="66" cy="66" fill="none" stroke="${i.color}" stroke-width="16"
      stroke-dasharray="${Math.max(0, len - 1.5)} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 66 66)"/>`;
    off += len;
    return s;
  }).join('') : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 132 132" role="img" aria-label="${esc(centerBottom)}">
    <circle r="${r}" cx="66" cy="66" fill="none" stroke="var(--card-2)" stroke-width="16"/>
    ${segs}
    <text x="66" y="63" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text)">${esc(centerTop)}</text>
    <text x="66" y="80" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(centerBottom)}</text>
  </svg>`;
}
function legend(items, showPct) {
  const total = Calc.sum(items, i => i.value);
  return `<div class="legend">${items.map(i => `<div><span class="sw" style="background:${i.color}"></span>
    <span class="n">${esc(i.label)}</span><b>${showPct && total ? pct(i.value / total) : money(i.value)}</b></div>`).join('')}</div>`;
}
function allocBar(items) {
  const total = Calc.sum(items, i => Math.max(0, i.value));
  if (!total) return '';
  return `<div class="alloc">${items.filter(i => i.value > 0).map(i =>
    `<i style="width:${(i.value / total) * 100}%;background:${i.color}" title="${esc(i.label)}"></i>`).join('')}</div>`;
}
function meter(ratio, cls = '') {
  return `<div class="meter ${cls}"><i style="width:${Math.min(100, Math.max(0, ratio * 100))}%"></i></div>`;
}
function barList(items) {
  const max = Math.max(...items.map(i => i.value), 1);
  return items.map(i => `<div class="bar-row"><div class="top"><span>${esc(i.label)}</span><span>${money(i.value)}</span></div>
    <div class="meter"><i style="width:${(i.value / max) * 100}%;background:${i.color || 'var(--brand)'}"></i></div></div>`).join('');
}
function emptyBox(emoji, text, btnLabel, col) {
  return `<div class="card empty"><div class="e-ic">${emoji}</div><p>${text}</p>
    ${btnLabel ? `<button class="btn primary" data-act="add" data-col="${col}">${btnLabel}</button>` : ''}</div>`;
}
function groupByType(list, valueOf, types) {
  const out = {};
  for (const x of list) out[x.type] = (out[x.type] || 0) + Number(valueOf(x) || 0);
  return Object.entries(out).sort((a, b) => b[1] - a[1])
    .map(([type, value], i) => ({ label: icon(types, type) + ' ' + type, value, color: PALETTE[i % PALETTE.length] }));
}

/* ================= forms ================= */
const FORMS = {
  incomes: {
    title: 'Income',
    fields: [
      { k: 'name', label: 'Source', type: 'text', ph: 'Salary, Rent received, Freelance…', req: true },
      { k: 'amount', label: 'Amount', type: 'money', req: true },
      { k: 'kind', label: 'Type', type: 'select', options: [['regular', 'Regular – every month'], ['onetime', 'One-time – a single month']], def: 'regular' },
      { k: 'month', label: 'For which month', type: 'month', def: () => ui.month, show: v => v.kind === 'onetime' }
    ]
  },
  expenses: {
    title: 'Fixed monthly expense',
    fields: [
      { k: 'name', label: 'Name', type: 'text', ph: 'Rent, Maid, Netflix, Insurance…', req: true },
      { k: 'amount', label: 'Amount per month', type: 'money', req: true },
      { k: 'category', label: 'Category', type: 'select', options: options(CATEGORIES), def: 'Rent & Housing' },
      { k: 'dueDay', label: 'Due on day of month (optional)', type: 'day', hint: 'Shows in the 🔔 reminders 3 days before.' }
    ]
  },
  spends: {
    title: 'Day-to-day spend',
    fields: [
      { k: 'amount', label: 'Amount', type: 'money', req: true, focus: true },
      { k: 'category', label: 'Category', type: 'select', options: options(CATEGORIES), def: 'Food & Dining' },
      { k: 'date', label: 'Date', type: 'date', def: () => ui.month === Calc.monthKey() ? todayISO() : ui.month + '-01', req: true },
      { k: 'note', label: 'Note (optional)', type: 'text', ph: 'Dinner with friends' }
    ]
  },
  ious: {
    title: 'Friends & family money',
    fields: [
      { k: 'direction', label: 'What happened?', type: 'select', options: [['borrowed', '⬇️  I took money (I have to return it)'], ['lent', '⬆️  I gave money (they have to return it)']], def: 'borrowed' },
      { k: 'person', label: 'Person', type: 'text', ph: 'Rahul, Mom, Office friend…', req: true },
      { k: 'amount', label: 'Amount', type: 'money', req: true },
      { k: 'repaid', label: 'Returned so far (optional)', type: 'money', hint: 'Update this when part of the money comes back. When it equals the amount, the entry is settled.' },
      { k: 'date', label: 'Date', type: 'date', def: () => todayISO() },
      { k: 'dueDate', label: 'Promised return date (optional)', type: 'date', hint: 'Shows a reminder on Home a week before.' },
      { k: 'note', label: 'Note (optional)', type: 'text', ph: 'For bike repair' }
    ]
  },
  loans: {
    title: 'Loan',
    fields: [
      { k: 'name', label: 'Loan name', type: 'text', ph: 'SBI Home Loan', req: true },
      { k: 'type', label: 'Type', type: 'select', options: options(LOAN_TYPES), def: 'Home' },
      { k: 'outstanding', label: 'Total amount left to repay', type: 'money', req: true, hint: 'Outstanding principal from your loan statement.' },
      { k: 'emi', label: 'Monthly EMI', type: 'money', req: true },
      { k: 'rate', label: 'Interest rate (% per year)', type: 'number', req: true, ph: '8.5', step: '0.01' },
      { k: 'principal', label: 'Original loan amount (optional)', type: 'money', hint: 'Used to show how much you have already repaid.' },
      { k: 'emiDay', label: 'EMI date (optional)', type: 'day' }
    ]
  },
  savings: {
    title: 'Saving / Investment',
    fields: [
      { k: 'name', label: 'Name', type: 'text', ph: 'HDFC FD, Nifty 50 SIP, Post Office RD…', req: true },
      { k: 'type', label: 'Type', type: 'select', options: options(SAVING_TYPES), def: 'FD' },
      { k: 'invested', label: 'Amount invested so far', type: 'money', req: true, hint: 'Goes up automatically each time you mark a monthly instalment as paid.' },
      { k: 'value', label: 'Current value (optional)', type: 'money', hint: 'Leave blank to use the invested amount.' },
      { k: 'monthly', label: 'Monthly contribution', type: 'money', hint: 'RD / SIP / PPF instalment. It is deducted from your free-to-spend amount.',
        show: v => ['RD', 'Mutual Fund / SIP', 'PPF / EPF / NPS', 'LIC / Insurance', 'Stock', 'Gold', 'Other'].includes(v.type) },
      { k: 'rate', label: 'Interest rate (% per year)', type: 'number', step: '0.01', show: v => ['FD', 'RD', 'PPF / EPF / NPS', 'Savings Account'].includes(v.type) },
      { k: 'maturity', label: 'Maturity date', type: 'date', show: v => ['FD', 'RD', 'LIC / Insurance'].includes(v.type) }
    ]
  },
  assets: {
    title: 'Asset',
    fields: [
      { k: 'name', label: 'Name', type: 'text', ph: 'Creta 2022, 2BHK flat in Pune…', req: true },
      { k: 'type', label: 'Type', type: 'select', options: options(ASSET_TYPES), def: 'Property' },
      { k: 'value', label: 'Current market value', type: 'money', req: true },
      { k: 'note', label: 'Note (optional)', type: 'text' }
    ]
  },
  budget: {
    title: 'Monthly budget limit',
    fields: [
      { k: 'category', label: 'Category', type: 'select', options: options(CATEGORIES), def: 'Food & Dining' },
      { k: 'limit', label: 'Limit per month', type: 'money', req: true, hint: 'Counts fixed expenses + day-to-day spends in this category. Set 0 to remove.' }
    ]
  }
};

function fieldHTML(f, v) {
  const val = v[f.k] ?? '';
  let input;
  if (f.type === 'select') {
    input = `<select name="${f.k}">${f.options.map(([o, l]) => `<option value="${esc(o)}" ${o === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  } else {
    const attrs = {
      text: 'type="text" autocomplete="off"',
      money: 'type="text" inputmode="decimal" autocomplete="off"',
      number: `type="number" inputmode="decimal" step="${f.step || 'any'}" min="0"`,
      day: 'type="number" inputmode="numeric" min="1" max="31" placeholder="e.g. 5"',
      month: 'type="month"',
      date: 'type="date"'
    }[f.type];
    const shown = f.type === 'money' && val !== '' ? Math.round(Number(val) * 100) / 100 : val;
    input = `<input name="${f.k}" ${attrs} value="${esc(shown)}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} ${f.focus ? 'data-focus' : ''}>`;
  }
  return `<label class="f" data-field="${f.k}"><span>${esc(f.label)}${f.req ? '' : ''}</span>${input}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</label>`;
}

function readForm(form, def) {
  const v = {};
  for (const f of def.fields) {
    const el = form.elements[f.k];
    if (!el) continue;
    v[f.k] = ['money', 'number', 'day'].includes(f.type) ? (el.value.trim() === '' ? '' : num(el.value)) : el.value.trim();
  }
  return v;
}

function applyShow(form, def) {
  const v = readForm(form, def);
  for (const f of def.fields) {
    if (f.show) form.querySelector(`[data-field="${f.k}"]`).hidden = !f.show(v);
  }
}

// Collections whose monthly amount can change over time, and the field that holds it.
const TIMELINE = { incomes: 'amount', expenses: 'amount', savings: 'monthly', loans: 'emi' };
// Collections where "delete" can instead mean "stop from next month, keep the past".
const STOPPABLE = ['incomes', 'expenses'];
const isRecurring = (col, item) => !!TIMELINE[col] && !(col === 'incomes' && item.kind === 'onetime');

// "₹20,000 until Nov 2026 / ₹25,000 from Dec 2026" rows for the edit form.
function timelineRows(item, field) {
  const steps = [{ from: item.from || null, value: Number(item[field]) || 0 }, ...(item.history || [])];
  return steps.map((st, i) => {
    const next = steps[i + 1];
    const end = next ? Calc.addMonths(next.from, -1) : item.until || null;
    const range = st.from && end ? `${monthName(st.from)} – ${monthName(end)}`
      : st.from ? `From ${monthName(st.from)}` : end ? `Until ${monthName(end)}` : 'Every month';
    return `<div class="ex-row"><span>${range}</span><span>${money(st.value)}</span></div>`;
  }).join('');
}

function openForm(col, item) {
  const def = FORMS[col];
  const editing = !!(item && (item.id || col === 'budget' && item.category && S().budgets[item.category] != null));
  const v = { ...(item || {}) };

  // Recurring amounts: show the amount for the month being viewed, and ask when a change starts.
  const field = TIMELINE[col];
  const original = editing && field ? Calc.valueAt(item, field, ui.month) : null;
  if (editing && field) v[field] = original;
  const fields = [...def.fields];
  if (field) {
    const amountField = def.fields.find(f => f.k === field);
    const relevant = d => isRecurring(col, d) && (!amountField.show || amountField.show(d));
    const next = Calc.addMonths(ui.month, 1);
    fields.push({ k: 'from', label: { loans: 'EMI counted from month', savings: 'Monthly amount counted from' }[col] || 'Counts from month', type: 'month', def: editing ? '' : ui.month, show: relevant,
      hint: editing ? 'Leave empty to count it in every month.' : 'It is not counted in months before this.' });
    // Placed right under the amount so the choice is next to the number being changed.
    if (editing) fields.splice(fields.indexOf(amountField) + 1, 0, { k: 'applyFrom', label: 'New amount applies from', type: 'select', def: next,
      options: [[next, `${monthName(next)} onwards`], [ui.month, `${monthName(ui.month)} onwards`], ['all', 'All months (fix a mistake)']],
      hint: `Months before keep ${money(original)}. Pick “All months” only to correct a wrong amount.`,
      show: d => relevant(d) && Math.round(Number(d[field]) || 0) !== Math.round(original) });
  }
  const fdef = { ...def, fields };
  for (const f of fields) if (v[f.k] == null && f.def != null) v[f.k] = typeof f.def === 'function' ? f.def() : f.def;

  const showTimeline = editing && field && isRecurring(col, item) && (item.history?.length || item.from || item.until);
  const form = $('#modalForm');
  form.innerHTML = `<h2>${editing ? 'Edit' : 'Add'} ${esc(def.title.toLowerCase())}
      <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    ${showTimeline ? `<div class="ex-group"><div class="ex-head"><span>Amount over time</span></div>${timelineRows(item, field)}
      ${item.until ? `<button type="button" class="btn small" data-resume style="margin-top:8px">Start counting it again</button>` : ''}</div>` : ''}
    ${editing && field && isRecurring(col, item) ? `<p class="small muted mt0">Showing the amount for ${monthName(ui.month)}.</p>` : ''}
    ${fields.map(f => fieldHTML(f, v)).join('')}
    ${col === 'ious' && editing && Calc.iouLeft(item) > 0
      ? `<button type="button" class="btn block" data-settle style="margin-bottom:8px">✓ Mark fully ${item.direction === 'lent' ? 'received back' : 'returned'}</button>` : ''}
    <div class="modal-actions">
      ${editing ? '<button type="button" class="btn danger" data-delete>Delete</button>' : ''}
      <button type="submit" class="btn primary">Save</button>
    </div>`;
  const done = msg => { $('#modal').close(); render(); toast(msg); };
  const settle = form.querySelector('[data-settle]');
  if (settle) settle.onclick = async () => {
    await Store.upsert('ious', { ...item, repaid: Number(item.amount), settledOn: todayISO() });
    done('Settled 🎉');
  };
  const resume = form.querySelector('[data-resume]');
  if (resume) resume.onclick = async () => {
    await Store.upsert(col, { ...item, until: '' });
    done('Counting it again');
  };
  applyShow(form, fdef);
  form.oninput = form.onchange = () => applyShow(form, fdef);
  form.querySelector('[data-close]').onclick = () => $('#modal').close();

  const del = form.querySelector('[data-delete]');
  if (del) del.onclick = async () => {
    if (STOPPABLE.includes(col) && isRecurring(col, item)) {
      // Offer to stop it instead, so past months keep their numbers.
      const box = form.querySelector('.modal-actions');
      box.classList.add('stacked');
      box.innerHTML = `<p class="small muted" style="margin:0">Keep it in past months, or remove it everywhere?</p>
        <button type="button" class="btn primary" data-stop>Stop after ${monthName(ui.month)} (past months keep it)</button>
        <button type="button" class="btn danger" data-remove>Delete from all months</button>
        <button type="button" class="btn" data-cancel>Cancel</button>`;
      box.querySelector('[data-stop]').onclick = async () => {
        await Store.upsert(col, { ...item, until: ui.month });
        done(`Stopped after ${monthName(ui.month)}`);
      };
      box.querySelector('[data-remove]').onclick = async () => {
        if (!confirm('Remove it from every month, including past months?')) return;
        await Store.remove(col, item.id);
        done('Deleted');
      };
      box.querySelector('[data-cancel]').onclick = () => openForm(col, item);
      return;
    }
    if (!confirm('Delete this ' + def.title.toLowerCase() + '?')) return;
    if (col === 'budget') { delete S().budgets[item.category]; await Store.persist(); }
    else await Store.remove(col, item.id);
    done('Deleted');
  };

  form.onsubmit = async e => {
    e.preventDefault();
    const data = readForm(form, fdef);
    let ok = true;
    for (const f of fields) {
      const el = form.elements[f.k];
      const visible = !f.show || f.show(data);
      const bad = !!f.req && visible && (data[f.k] === '' || (f.type === 'money' && !(data[f.k] > 0) && col !== 'budget' && !(col === 'savings' && editing))); // a saving can be emptied to 0
      el.classList.toggle('invalid', bad);
      if (bad) ok = false;
      if (!visible) data[f.k] = '';
    }
    if (data.dueDay !== undefined && data.dueDay !== '') data.dueDay = Math.min(31, Math.max(1, Math.round(data.dueDay)));
    if (data.emiDay !== undefined && data.emiDay !== '') data.emiDay = Math.min(31, Math.max(1, Math.round(data.emiDay)));
    if (!ok) { toast('Please fill the highlighted fields'); return; }
    if (col === 'ious' && data.repaid !== '' && data.repaid > data.amount) {
      form.elements.repaid.classList.add('invalid');
      toast('Returned amount is more than the total');
      return;
    }

    if (field) {
      const apply = data.applyFrom;
      delete data.applyFrom;
      if (editing) {
        const nv = Number(data[field]) || 0;
        const changed = Math.round(nv) !== Math.round(original);
        if (!changed) data[field] = item[field];               // keep stored amount + history as they are
        else if (apply === 'all') data.history = [];          // one amount for every month
        else if (apply) {                                      // dated change: earlier months keep their amount
          data[field] = item[field];
          data.history = [...(item.history || []).filter(h => h.from < apply), { from: apply, value: nv }];
        }
      }
    }

    if (col === 'budget') {
      if (item && item.category && item.category !== data.category) delete S().budgets[item.category];
      if (data.limit > 0) S().budgets[data.category] = data.limit; else delete S().budgets[data.category];
      await Store.persist();
    } else {
      if (col === 'savings') {
        // Keep the history complete when the invested amount is set by hand.
        const diff = round2((Number(data.invested) || 0) - (editing ? Number(item.invested) || 0 : 0));
        if (diff) data.log = [...((item && item.log) || []), { type: editing ? 'edit' : 'add', amount: diff,
          reason: editing ? 'Invested amount edited' : 'Opening amount', date: todayISO() }];
      }
      await Store.upsert(col, { ...item, ...data });
    }
    done('Saved');
  };

  $('#modal').showModal();
  const first = form.querySelector('[data-focus]') || (editing ? null : form.querySelector('input'));
  if (first && matchMedia('(pointer:fine)').matches) first.focus();
}

/* ================= views ================= */
function heroCard(m) {
  const s = S();
  const label = ui.month === Calc.monthKey() ? 'Left to spend this month' : 'Left to spend in ' + monthName(ui.month, true);
  if (!m.income && !m.committed && !m.withdrawn) {
    return `<div class="card hero"><div class="label">Welcome to MoneyMap 👋</div>
      <div class="big" style="font-size:24px">Add your income to start</div>
      <div class="sub">Then add EMIs, fixed expenses and RD/SIP. You will see what is actually left to spend every month.</div>
      <div class="btn-row"><button class="btn" data-act="add" data-col="incomes">+ Add income</button>
      <button class="btn" data-act="add" data-col="loans" style="background:rgba(255,255,255,.18);color:#fff">+ Add loan</button></div></div>`;
  }
  return `<div class="card hero ${m.left < 0 ? 'negative' : ''}">
    <div class="label">${label}</div>
    <div class="big">${signed(m.left)}</div>
    <div class="sub">${m.left < 0 ? 'You have overspent by ' + money(-m.left) : 'of ' + money(m.freeToSpend) + ' free after EMIs, fixed expenses & savings'}</div>
    <div class="calc">
      <span>Income</span><span class="v">${money(m.income)}</span>
      ${m.carry.from ? `<button type="button" class="carry-row" data-act="carry">
          <span>${m.carry.amount < 0 ? '− Overspent in' : '+ Left over from'} ${monthName(m.carry.from)} <span class="carry-edit">${m.carry.edited ? 'edited ✎' : '✎'}</span></span>
          <span class="v">${money(Math.abs(m.carry.amount))}</span></button>` : ''}
      ${m.withdrawn ? `<button type="button" class="carry-row" data-act="withdrawals">
          <span>+ Taken from savings <span class="carry-edit">details</span></span>
          <span class="v">${money(m.withdrawn)}</span></button>` : ''}
      <span>− Loan EMIs</span><span class="v">${money(m.emi)}</span>
      <span>− Fixed expenses</span><span class="v">${money(m.fixed)}</span>
      <span>− RD / SIP / savings</span><span class="v">${money(m.saving)}</span>
      <span class="total">Free to spend</span><span class="v total">${signed(m.freeToSpend)}</span>
      <span>− Spent so far</span><span class="v">${money(m.spent)}</span>
    </div>
    ${m.perDay != null && m.left > 0 ? `<span class="pill">≈ ${money(m.perDay)}/day for the next ${m.daysLeft} day${m.daysLeft > 1 ? 's' : ''}</span>` : ''}
    <button type="button" class="btn block spent-btn" data-act="spent">💸 Spent till now</button>
  </div>`;
}

// Date-based reminders (bills, EMIs, maturities, friends) shown under the bell icon.
// Always relative to today, whatever month is being viewed.
function reminders() {
  const s = S(), out = [];
  {
    const now = new Date(), d = now.getDate();
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const until = day => day >= d ? day - d : dim - d + day;
    const dues = [
      ...s.expenses.filter(e => e.dueDay && Calc.at(e, 'amount', Calc.monthKey()) > 0)
        .map(e => ({ name: e.name, day: +e.dueDay, amt: Calc.at(e, 'amount', Calc.monthKey()), ic: icon(CATEGORIES, e.category) })),
      ...s.loans.filter(l => l.emiDay && Number(l.outstanding) > 0 && !(l.paidMonths || []).some(p => p.month === Calc.monthKey()))
        .map(l => ({ name: l.name + ' EMI', day: +l.emiDay, amt: Calc.emiNow(l), ic: '💳' }))
    ].filter(x => until(x.day) <= 3).sort((a, b) => until(a.day) - until(b.day));
    for (const x of dues) {
      const u = until(x.day);
      out.push([u === 0 ? 'warn' : 'info', x.ic, `<b>${esc(x.name)}</b> ${money(x.amt)} due ${u === 0 ? '<b>today</b>' : u === 1 ? 'tomorrow' : 'in ' + u + ' days'} (${ordinal(x.day)})`]);
    }
    for (const sv of s.savings) {
      if (!sv.maturity) continue;
      const days = Math.round((new Date(sv.maturity + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 864e5);
      if (days >= 0 && days <= 30) out.push(['info', '🏦', `<b>${esc(sv.name)}</b> matures ${days === 0 ? 'today' : 'in ' + days + ' days'} (${dateLong(sv.maturity)})`]);
    }
  }
  for (const x of s.ious || []) {
    const left = Calc.iouLeft(x);
    if (!x.dueDate || !left) continue;
    const days = Math.round((new Date(x.dueDate + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 864e5);
    if (days > 7) continue;
    const when = days < 0 ? `was due ${-days} day${days === -1 ? '' : 's'} ago` : days === 0 ? 'is due <b>today</b>' : `is due in ${days} day${days === 1 ? '' : 's'}`;
    out.push([days < 0 ? 'warn' : 'info', '🤝', x.direction === 'borrowed'
      ? `Return <b>${money(left)}</b> to <b>${esc(x.person)}</b>: ${when}`
      : `<b>${esc(x.person)}</b> owes you <b>${money(left)}</b>: ${when}`]);
  }
  return out;
}

function alerts(m) {
  const s = S(), out = [];
  for (const b of Calc.budgetStatus(s, ui.month)) {
    if (b.pct >= 1) out.push(['bad', '🚨', `<b>${esc(b.cat)}</b> is over budget: ${money(b.used)} of ${money(b.limit)}`]);
    else if (b.pct >= 0.8) out.push(['warn', '⚠️', `<b>${esc(b.cat)}</b> at ${pct(b.pct)} of budget (${money(b.limit - b.used)} left)`]);
  }
  if (m.income > 0 && m.emi / m.income > 0.4) out.push(['warn', '📉', `EMIs take <b>${pct(m.emi / m.income)}</b> of income. Above 40% is considered risky.`]);
  for (const l of s.loans) {
    if (Number(l.outstanding) > 0 && !Calc.payoff(l.outstanding, l.rate, Calc.emiNow(l)))
      out.push(['bad', '⛔', `<b>${esc(l.name)}</b>: EMI doesn't cover the monthly interest — this loan will never close.`]);
  }
  const hasData = s.incomes.length + s.loans.length + s.expenses.length + s.savings.length + s.spends.length + (s.ious || []).length > 0;
  const last = s.settings.lastBackup ? new Date(s.settings.lastBackup) : null;
  if (hasData && !Cloud.user && (!last || Date.now() - last > 30 * 864e5))
    out.push(['info', '💾', `Your data lives only on this phone. <a href="#" data-act="backup">Download a backup</a> now and then.`]);
  return out.map(([c, e, t]) => `<div class="alert ${c}"><span>${e}</span><span>${t}</span></div>`).join('');
}

function viewHome() {
  const s = S(), m = Calc.monthSummary(s, ui.month);
  const parts = [
    { label: 'EMIs', value: m.emi, color: 'var(--c4)' },
    { label: 'Fixed expenses', value: m.fixed, color: 'var(--c3)' },
    { label: 'Savings', value: m.saving, color: 'var(--c2)' },
    { label: 'Spent', value: m.spent, color: 'var(--c5)' },
    { label: 'Left', value: Math.max(0, m.left), color: 'var(--c1)' }
  ];
  const recent = [...m.monthSpends].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 5);
  const t = Calc.totals(s, ui.month);
  return `
    ${heroCard(m)}
    ${alerts(m)}
    ${Cloud.enabled && Cloud.ready && !Cloud.user && hasAnyData(s) && !s.settings.hideCloudTip ? `<div class="card install-card">
      <span style="font-size:26px">☁️</span><div style="flex:1"><b>Save your data online</b><div class="muted small">Sign in so nothing is lost if you change or lose your phone.</div></div>
      <button class="btn primary small" data-act="openSettings">Sign in</button><button class="icon-btn" data-act="hideCloudTip" aria-label="Dismiss">✕</button></div>` : ''}
    ${ui.installEvent ? `<div class="card install-card"><span style="font-size:26px">📲</span><div style="flex:1"><b>Install MoneyMap</b><div class="muted small">Add it to your home screen. Works offline.</div></div><button class="btn primary small" data-act="install">Install</button></div>` : ''}
    ${m.income ? `<div class="card"><h3>Where your income goes</h3>${allocBar(parts)}${legend(parts)}</div>` : ''}
    <div class="stats">
      <div class="stat" style="grid-column:span 2">${infoBtn('networth')}<div class="k">Net worth</div><div class="v ${t.netWorth < 0 ? 'bad' : ''}">${signed(t.netWorth)}</div><div class="s">total owned − total debt</div></div>
      <div class="stat">${infoBtn('owned')}<div class="k">Total owned</div><div class="v good">${money(t.owned)}</div><div class="s">savings + assets${t.owed ? ' + lent' : ''}</div></div>
      <div class="stat">${infoBtn('debt')}<div class="k">Total debt</div><div class="v ${t.totalDebt ? 'bad' : ''}">${money(t.totalDebt)}</div><div class="s">${t.owe ? `loans ${money(t.debt)} + friends ${money(t.owe)}` : `${s.loans.length} loan${s.loans.length === 1 ? '' : 's'}`}</div></div>
    </div>
    ${iouSection()}
    <div class="section-title"><h2>Recent spends</h2><span>${money(m.spent)} this month</span></div>
    ${recent.length ? `<div class="list">${recent.map(spendRow).join('')}</div>
      <button class="btn block" data-act="goto" data-tab="expenses" data-sub="spends">See all spends</button>`
      : emptyBox('🧾', 'Log daily spends (food, fuel, shopping) to see what\'s really left.', '+ Add a spend', 'spends')}
    <div class="spacer"></div>`;
}

/* ---------- ⓘ "how is this calculated" popups ---------- */
const infoBtn = what => `<button class="info-btn" data-act="explain" data-what="${what}" aria-label="How is this calculated?">i</button>`;

function explainLines(title, items, emptyText) {
  const rows = items.filter(i => i.value > 0);
  return `<div class="ex-group"><div class="ex-head"><span>${title}</span><b>${money(Calc.sum(rows, i => i.value))}</b></div>
    ${rows.length ? rows.map(i => `<div class="ex-row"><span>${esc(i.label)}</span><span>${money(i.value)}</span></div>`).join('')
      : `<div class="ex-row muted"><span>${emptyText}</span><span>${money(0)}</span></div>`}</div>`;
}

function openExplain(what) {
  const s = S(), t = Calc.totals(s, ui.month);
  const open = dir => (s.ious || []).filter(x => x.direction === dir && Calc.iouLeft(x) > 0)
    .map(x => ({ label: x.person + (x.repaid ? ` (${money(x.amount)} − ${money(x.repaid)} returned)` : ''), value: Calc.iouLeft(x) }));
  const ownedParts = () =>
    explainLines('💰 Savings & investments', s.savings.map(x => ({ label: x.name + (x.value ? ' (current value)' : ' (invested)'), value: Number(x.value || x.invested) })), 'No savings added') +
    explainLines('🏠 Assets', s.assets.map(a => ({ label: a.name, value: Number(a.value) })), 'No assets added') +
    explainLines('⬆️ Money lent to friends (still to get back)', open('lent'), 'Nothing lent');
  const debtParts = () =>
    explainLines('💳 Loans (amount left to repay)', s.loans.map(l => ({ label: l.name, value: Number(l.outstanding) })), 'No loans') +
    explainLines('⬇️ Money borrowed from friends (still to return)', open('borrowed'), 'Nothing borrowed');

  const views = {
    owned: ['Total owned', 'Everything you own today.', `${ownedParts()}
      <div class="ex-total"><span>Total owned</span><b>${money(t.owned)}</b></div>`],
    debt: ['Total debt', 'Everything you still have to pay back. Only the amount left counts, not the original amount.', `${debtParts()}
      <div class="ex-total"><span>Total debt</span><b>${money(t.totalDebt)}</b></div>`],
    networth: ['Net worth', 'What you would be left with if you sold everything you own and paid off every debt.', `
      <div class="ex-group"><div class="ex-row"><span>Savings & investments</span><span>${money(t.savings)}</span></div>
        <div class="ex-row"><span>+ Assets</span><span>${money(t.assets)}</span></div>
        <div class="ex-row"><span>+ Lent to friends</span><span>${money(t.owed)}</span></div>
        <div class="ex-head"><span>= Total owned</span><b>${money(t.owned)}</b></div></div>
      <div class="ex-group"><div class="ex-row"><span>Loans left</span><span>${money(t.debt)}</span></div>
        <div class="ex-row"><span>+ Borrowed from friends</span><span>${money(t.owe)}</span></div>
        <div class="ex-head"><span>= Total debt</span><b>${money(t.totalDebt)}</b></div></div>
      <div class="ex-total"><span>Net worth = ${money(t.owned)} − ${money(t.totalDebt)}</span><b class="${t.netWorth < 0 ? 'bad' : 'good'}">${signed(t.netWorth)}</b></div>`]
  };
  const [title, sub, body] = views[what];
  const form = $('#modalForm');
  form.innerHTML = `<h2>${title} <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <p class="small muted mt0">${sub}</p>${body}
    <button type="button" class="btn block" data-close style="margin-top:14px">Got it</button>`;
  form.oninput = form.onchange = null;
  form.onsubmit = e => e.preventDefault();
  form.querySelectorAll('[data-close]').forEach(b => b.onclick = () => $('#modal').close());
  $('#modal').showModal();
}

/* ---------- money carried over from last month ---------- */
function openCarryForm() {
  const s = S(), month = ui.month;
  const carry = Calc.carryIn(s, month);
  // What the app calculates when there is no manual figure for this month.
  const calc = (() => {
    const saved = s.settings.carryOverrides[month];
    delete s.settings.carryOverrides[month];
    const v = Calc.carryIn(s, month).amount;
    if (saved != null) s.settings.carryOverrides[month] = saved;
    return v;
  })();
  const form = $('#modalForm');
  form.innerHTML = `<h2>Carried from ${monthName(carry.from, true)} <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <p class="small muted mt0">Money you did not spend in ${monthName(carry.from)} is added to ${monthName(month)}. If you overspent, the extra is taken from ${monthName(month)}.</p>
    <div class="ex-group"><div class="ex-row"><span>Calculated by the app</span><span>${signed(calc)}</span></div>
      ${carry.edited ? `<div class="ex-row"><span>Your figure</span><span>${signed(carry.amount)}</span></div>` : ''}</div>
    <label class="f"><span>Amount to carry into ${monthName(month)}</span>
      <input name="carry" type="text" inputmode="decimal" value="${Math.round(carry.amount)}" autocomplete="off">
      <small>Change this if your real leftover is different (for example, some spends were never logged). Use a minus sign for an overspend.</small></label>
    <div class="modal-actions">
      ${carry.edited ? '<button type="button" class="btn" data-reset>Use calculated</button>' : ''}
      <button type="submit" class="btn primary">Save</button>
    </div>`;
  form.oninput = form.onchange = null;
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  const reset = form.querySelector('[data-reset]');
  if (reset) reset.onclick = async () => {
    delete s.settings.carryOverrides[month];
    await Store.persist(); $('#modal').close(); render(); toast('Using the calculated amount');
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const raw = form.elements.carry.value.trim();
    if (raw === '' || isNaN(num(raw))) { form.elements.carry.classList.add('invalid'); return; }
    const v = num(raw);
    if (Math.round(v) === Math.round(calc)) delete s.settings.carryOverrides[month];
    else s.settings.carryOverrides[month] = v;
    await Store.persist(); $('#modal').close(); render(); toast('Saved');
  };
  $('#modal').showModal();
}

function iouRow(x) {
  const left = Calc.iouLeft(x), borrowed = x.direction === 'borrowed';
  const bits = [borrowed ? 'You owe' : 'Owes you', dateShort(x.date)];
  if (left && x.dueDate) bits.push('return by ' + dateShort(x.dueDate));
  if (x.note) bits.push(x.note);
  return `<button class="row" data-act="edit" data-col="ious" data-id="${x.id}">
    <span class="ic">${borrowed ? '⬇️' : '⬆️'}</span>
    <span class="main"><div class="t">${esc(x.person)}${left ? '' : '<span class="tag brand">settled</span>'}</div><div class="d">${esc(bits.join(' · '))}</div></span>
    <span class="amt ${left ? (borrowed ? 'bad' : 'good') : 'muted'}">${money(left || x.amount)}${left && x.repaid ? `<small>of ${money(x.amount)}</small>` : ''}</span></button>`;
}

function iouSection() {
  const list = S().ious || [];
  const open = list.filter(x => Calc.iouLeft(x) > 0).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || b.date.localeCompare(a.date));
  const settled = list.filter(x => !Calc.iouLeft(x)).sort((a, b) => (b.settledOn || b.date).localeCompare(a.settledOn || a.date));
  const { owe, owed } = Calc.iouTotals(S());
  const buttons = `<div class="btn-row" style="margin-top:0">
      <button class="btn small block" data-act="iou" data-dir="borrowed">⬇️ I took money</button>
      <button class="btn small block" data-act="iou" data-dir="lent">⬆️ I gave money</button></div>`;
  if (!list.length) {
    return `<div class="section-title"><h2>Friends & family</h2><span>no interest</span></div>
      <div class="card"><p class="muted small mt0">Keep track of money you borrowed from or lent to people you know.</p>${buttons}</div>`;
  }
  return `<div class="section-title"><h2>Friends & family</h2><span>no interest</span></div>
    <div class="stats">
      <div class="stat"><div class="k">You have to return</div><div class="v ${owe ? 'bad' : ''}">${money(owe)}</div><div class="s">${open.filter(x => x.direction === 'borrowed').length} open</div></div>
      <div class="stat"><div class="k">You will get back</div><div class="v ${owed ? 'good' : ''}">${money(owed)}</div><div class="s">${open.filter(x => x.direction === 'lent').length} open</div></div>
    </div>
    ${open.length ? `<div class="list">${open.map(iouRow).join('')}</div>` : ''}
    ${settled.length ? `<button class="btn block small" data-act="toggleSettled" style="margin-bottom:12px">${ui.showSettled ? 'Hide' : 'Show'} settled (${settled.length})</button>
      ${ui.showSettled ? `<div class="list">${settled.map(iouRow).join('')}</div>` : ''}` : ''}
    ${buttons}`;
}

function spendRow(x) {
  return `<button class="row" data-act="edit" data-col="spends" data-id="${x.id}">
    <span class="ic">${icon(CATEGORIES, x.category)}</span>
    <span class="main"><div class="t">${esc(x.note || x.category)}</div><div class="d">${dateShort(x.date)}${x.note ? ' · ' + esc(x.category) : ''}</div></span>
    <span class="amt">${money(x.amount)}</span></button>`;
}

// Extra line for a recurring item: an upcoming change, or why it is not counted this month.
function recurringNote(item, field) {
  if (item.from && ui.month < item.from) return 'starts ' + monthName(item.from);
  if (item.until && ui.month > item.until) return 'stopped after ' + monthName(item.until);
  const nc = Calc.nextChange(item, ui.month);
  const bits = [];
  if (nc) bits.push(`${money(nc.value)} from ${monthName(nc.from)}`);
  if (item.until) bits.push('until ' + monthName(item.until));
  return bits.join(' · ');
}

function viewIncome() {
  const s = S();
  const amt = i => Calc.valueAt(i, 'amount', ui.month);
  const regularAll = s.incomes.filter(i => i.kind !== 'onetime');
  const regular = regularAll.filter(i => Calc.activeIn(i, ui.month)).sort((a, b) => amt(b) - amt(a));
  const notNow = regularAll.filter(i => !Calc.activeIn(i, ui.month));
  const thisMonth = s.incomes.filter(i => i.kind === 'onetime' && i.month === ui.month);
  const other = s.incomes.filter(i => i.kind === 'onetime' && i.month !== ui.month).sort((a, b) => b.month.localeCompare(a.month));
  const row = i => {
    const note = i.kind === 'onetime' ? '' : recurringNote(i, 'amount');
    const off = i.kind !== 'onetime' && !Calc.activeIn(i, ui.month);
    return `<button class="row ${off ? 'dim' : ''}" data-act="edit" data-col="incomes" data-id="${i.id}">
      <span class="ic">${i.kind === 'onetime' ? '🎉' : '💼'}</span>
      <span class="main"><div class="t">${esc(i.name)}</div><div class="d">${i.kind === 'onetime' ? 'One-time · ' + monthName(i.month) : 'Every month'}${note ? ' · ' + esc(note) : ''}</div></span>
      <span class="amt">${money(i.kind === 'onetime' ? i.amount : amt(i))}</span></button>`;
  };
  const total = Calc.monthIncome(s, ui.month);
  if (!s.incomes.length) return emptyBox('💼', 'Add your salary or any other regular income. One-time income (bonus, gift, refund) can be added for a single month.', '+ Add income', 'incomes');
  return `
    <div class="stats">
      <div class="stat"><div class="k">Income in ${monthName(ui.month)}</div><div class="v good">${money(total)}</div></div>
      <div class="stat"><div class="k">Regular in ${monthName(ui.month)}</div><div class="v">${money(Calc.sum(regular, amt))}</div></div>
    </div>
    <div class="section-title"><h2>Regular</h2><span>${regular.length}</span></div>
    ${regular.length ? `<div class="list">${regular.map(row).join('')}</div>` : '<p class="muted small">No regular income in this month.</p>'}
    ${notNow.length ? `<div class="section-title"><h2 style="font-size:15px">Not counted in ${monthName(ui.month)}</h2></div><div class="list">${notNow.map(row).join('')}</div>` : ''}
    <div class="section-title"><h2>One-time in ${monthName(ui.month)}</h2><span>${money(Calc.sum(thisMonth, i => i.amount))}</span></div>
    ${thisMonth.length ? `<div class="list">${thisMonth.map(row).join('')}</div>` : '<p class="muted small">Bonus, incentive, gift or refund for this month? Add it with + and choose “One-time”.</p>'}
    ${other.length ? `<div class="section-title"><h2>Other months</h2></div><div class="list">${other.map(row).join('')}</div>` : ''}
    <div class="spacer"></div>`;
}

function categoryDonut() {
  const spend = Calc.categorySpend(S(), ui.month);
  const items = Object.entries(spend).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!items.length) return '';
  const top = items.slice(0, 5).map(([k, v], i) => ({ label: icon(CATEGORIES, k) + ' ' + k, value: v, color: PALETTE[i] }));
  const rest = Calc.sum(items.slice(5), x => x[1]);
  if (rest) top.push({ label: 'Others', value: rest, color: PALETTE[7] });
  const total = Calc.sum(top, i => i.value);
  return `<div class="card"><h3>${monthName(ui.month)} by category</h3>
    <div class="donut-wrap">${donut(top, money(total), 'total spent')}${legend(top, true)}</div></div>`;
}

function viewExpenses() {
  const s = S(), sub = ui.sub.expenses;
  const seg = `<div class="seg">${[['fixed', 'Fixed monthly'], ['spends', 'Daily spends'], ['budgets', 'Budgets']]
    .map(([k, l]) => `<button class="${sub === k ? 'on' : ''}" data-act="seg" data-key="expenses" data-val="${k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (sub === 'fixed') {
    const amt = e => Calc.valueAt(e, 'amount', ui.month);
    const list = s.expenses.filter(e => Calc.activeIn(e, ui.month)).sort((a, b) => amt(b) - amt(a));
    const notNow = s.expenses.filter(e => !Calc.activeIn(e, ui.month));
    const row = e => {
      const note = recurringNote(e, 'amount');
      return `<button class="row ${Calc.activeIn(e, ui.month) ? '' : 'dim'}" data-act="edit" data-col="expenses" data-id="${e.id}">
        <span class="ic">${icon(CATEGORIES, e.category)}</span>
        <span class="main"><div class="t">${esc(e.name)}</div><div class="d">${esc(e.category)}${e.dueDay ? ' · due ' + ordinal(e.dueDay) : ''}${note ? ' · ' + esc(note) : ''}</div></span>
        <span class="amt">${money(amt(e))}</span></button>`;
    };
    body = s.expenses.length ? `
      <div class="section-title"><h2>Fixed in ${monthName(ui.month)}</h2><span>${money(Calc.sum(list, amt))}</span></div>
      ${list.length ? `<div class="list">${list.map(row).join('')}</div>` : '<p class="muted small">No fixed expenses in this month.</p>'}
      ${notNow.length ? `<div class="section-title"><h2 style="font-size:15px">Not counted in ${monthName(ui.month)}</h2></div><div class="list">${notNow.map(row).join('')}</div>` : ''}`
      : emptyBox('🏠', 'Add expenses that repeat every month: rent, maid, school fees, insurance, phone, subscriptions…', '+ Add fixed expense', 'expenses');
  } else if (sub === 'spends') {
    const list = s.spends.filter(x => (x.date || '').slice(0, 7) === ui.month)
      .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
    const byDate = {};
    for (const x of list) (byDate[x.date] = byDate[x.date] || []).push(x);
    body = list.length ? Object.entries(byDate).map(([d, xs]) => `
      <div class="section-title"><h2 style="font-size:15px">${dateShort(d)}</h2><span>${money(Calc.sum(xs, x => x.amount))}</span></div>
      <div class="list">${xs.map(spendRow).join('')}</div>`).join('')
      : emptyBox('🧾', `No spends logged in ${monthName(ui.month)}.`, '+ Add a spend', 'spends');
  } else {
    const spend = Calc.categorySpend(s, ui.month);
    const set = Object.keys(s.budgets).filter(k => s.budgets[k] > 0);
    body = `<p class="muted small mt0">Set a monthly limit per category. You get a warning on Home at 80% and an alert when you cross it.</p>` +
      (set.length ? `<div class="card">${set.map(cat => {
        const used = spend[cat] || 0, lim = s.budgets[cat], r = used / lim;
        return `<div class="bar-row" data-act="budget" data-cat="${esc(cat)}" style="cursor:pointer">
          <div class="top"><span>${icon(CATEGORIES, cat)} ${esc(cat)}</span><span class="${r >= 1 ? 'bad' : r >= .8 ? 'warn' : ''}">${money(used)} / ${money(lim)}</span></div>
          ${meter(r, r >= 1 ? 'bad' : r >= .8 ? 'warn' : '')}</div>`;
      }).join('')}</div>` : emptyBox('🎯', 'No budgets yet.', '+ Set a budget', 'budget'));
  }
  return `${sub !== 'budgets' ? categoryDonut() : ''}${seg}${body}<div class="spacer"></div>`;
}

function loanCard(l) {
  const p = Calc.payoff(l.outstanding, l.rate, Calc.emiNow(l));
  const emiChange = Calc.nextChange(l, Calc.monthKey());
  const split = Calc.emiSplit(l);
  const paid = (l.paidMonths || []).find(x => x.month === ui.month);
  const closed = !(Number(l.outstanding) > 0);
  const repaid = l.principal > 0 ? Math.max(0, 1 - l.outstanding / l.principal) : null;
  return `<div class="card">
    <div class="loan-head">
      <div><div class="t">${icon(LOAN_TYPES, l.type)} ${esc(l.name)}</div>
      <div class="d">${esc(l.type)} loan${l.emiDay ? ' · EMI on ' + ordinal(l.emiDay) : ''}</div></div>
      <button class="btn small" data-act="edit" data-col="loans" data-id="${l.id}">Edit</button>
    </div>
    <div class="loan-meta">
      <div><div class="k">Left</div><div class="v">${money(l.outstanding)}</div></div>
      <div><div class="k">EMI</div><div class="v">${money(Calc.emiNow(l))}</div></div>
      <div><div class="k">Rate</div><div class="v">${Number(l.rate || 0)}%</div></div>
    </div>
    ${repaid != null ? `<div class="small muted">${pct(repaid)} repaid of ${money(l.principal)}</div>${meter(repaid)}` : ''}
    ${closed ? '<div class="alert info" style="margin-top:10px">🎉 Loan fully repaid!</div>'
      : p ? `<div class="small" style="margin-top:10px">Closes in <b>${duration(p.months)}</b> (${Calc.payoffDate(p.months).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}) · <b>${money(p.interest)}</b> interest still to pay</div>`
        : `<div class="alert bad" style="margin-top:10px">⛔ EMI is less than the monthly interest (${money(split.interest)}). Increase the EMI.</div>`}
    ${!closed && emiChange ? `<div class="small" style="margin-top:4px">📅 EMI changes to <b>${money(emiChange.value)}</b> from ${monthName(emiChange.from)}</div>` : ''}
    ${!closed ? `<div class="small muted" style="margin-top:4px">This EMI: ${money(split.interest)} interest + ${money(split.principal)} principal</div>` : ''}
    <div class="btn-row">
      ${paid ? `<button class="btn small" data-act="unpaid" data-id="${l.id}">✓ ${monthName(ui.month)} EMI paid · Undo</button>`
        : !closed ? `<button class="btn small primary" data-act="paid" data-id="${l.id}">Mark ${monthName(ui.month)} EMI paid</button>` : ''}
    </div>
    ${!closed && p ? `<div class="prepay"><input type="text" inputmode="decimal" placeholder="Prepay amount — see what you save" data-prepay="${l.id}"></div>
    <div class="prepay-out" id="pp-${l.id}"></div>` : ''}
  </div>`;
}

function viewLoans() {
  const s = S();
  if (!s.loans.length) return emptyBox('💳', 'Add home, car, personal or credit card loans with their EMI, amount left and interest rate.', '+ Add loan', 'loans');
  const t = Calc.totals(s, ui.month);
  const list = [...s.loans].sort((a, b) => b.outstanding - a.outstanding);
  return `
    <div class="stats">
      <div class="stat"><div class="k">Total left to repay</div><div class="v bad">${money(t.debt)}</div></div>
      <div class="stat"><div class="k">Total EMI / month</div><div class="v">${money(t.emi)}</div>${t.emiRatio != null ? `<div class="s">${pct(t.emiRatio)} of income</div>` : ''}</div>
      <div class="stat"><div class="k">Interest still to pay</div><div class="v">${money(t.remainingInterest)}</div></div>
      <div class="stat"><div class="k">Debt-free by</div><div class="v">${t.stuck ? '—' : t.debt > 0 ? Calc.payoffDate(t.debtFreeMonths).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Now 🎉'}</div><div class="s">${t.stuck ? 'a loan never closes' : t.debt > 0 ? 'in ' + duration(t.debtFreeMonths) : ''}</div></div>
    </div>
    ${list.length > 1 ? `<p class="muted small">💡 Prepaying the loan with the highest rate first (<b>${esc([...list].filter(l => l.outstanding > 0).sort((a, b) => b.rate - a.rate)[0]?.name || '')}</b>) saves the most interest.</p>` : ''}
    ${list.map(loanCard).join('')}
    <div class="spacer"></div>`;
}

// RD / SIP / LIC / PPF instalments for the month being viewed, each with a "Mark paid" button.
// Marking paid adds the instalment to "invested" (and to current value, if one is set).
function instalmentsSection() {
  const due = S().savings.filter(x => Calc.at(x, 'monthly', ui.month) > 0);
  if (!due.length) return '';
  const paidOf = x => (x.paidMonths || []).find(p => p.month === ui.month);
  const paid = due.filter(paidOf);
  return `<div class="section-title"><h2>Instalments for ${monthName(ui.month)}</h2>
      <span>${paid.length} of ${due.length} paid</span></div>
    <div class="list">${due.map(x => {
      const p = paidOf(x), amt = p ? p.amount : Calc.at(x, 'monthly', ui.month);
      return `<div class="row">
        <span class="ic">${icon(SAVING_TYPES, x.type)}</span>
        <span class="main"><div class="t">${esc(x.name)}</div>
          <div class="d">${money(amt)} · ${p ? `<span class="good">added to invested</span>` : 'not paid yet'}</div></span>
        ${p ? `<button class="btn small" data-act="savUndo" data-id="${x.id}">✓ Paid · Undo</button>`
            : `<button class="btn small primary" data-act="savPaid" data-id="${x.id}">Mark paid</button>`}
      </div>`;
    }).join('')}</div>`;
}

/* ---------- savings: add / take out money, with history ---------- */
const round2 = n => Math.round(n * 100) / 100;
const savBalance = x => Number(x.value) || Number(x.invested) || 0;

// Everything that moved money in or out of a saving, newest first.
// Monthly instalments come from paidMonths, the rest from x.log.
function savingHistory(x) {
  const instalments = (x.paidMonths || []).map(p => ({
    type: 'add', amount: p.amount, date: p.date || p.month + '-01', reason: 'Instalment for ' + monthName(p.month)
  }));
  return [...(x.log || []).map((e, i) => ({ ...e, order: i + 1 })), ...instalments]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.order || 0) - (a.order || 0));
}

function historyRow(e) {
  const out = e.type === 'remove' || e.type === 'edit' && e.amount < 0;
  return `<div class="hist-row">
    <span class="hist-ic ${out ? 'bad' : 'good'}">${e.type === 'edit' ? '✎' : out ? '−' : '+'}</span>
    <div class="hist-main"><div>${esc(e.reason)}</div><div class="small muted">${dateLong(e.date)}</div></div>
    <div class="right"><b class="${out ? 'bad' : 'good'}">${out ? '−' : '+'}${money(Math.abs(e.amount))}</b>
      ${e.id ? `<button type="button" class="hist-undo" data-undo="${e.id}">Undo</button>` : ''}</div></div>`;
}

function openSaving(id) {
  const x = S().savings.find(v => v.id === id);
  if (!x) return;
  const hist = savingHistory(x);
  const total = type => Calc.sum(hist.filter(e => e.type === type), e => e.amount);
  const form = $('#modalForm');
  form.innerHTML = `<h2><span class="hist-title">${icon(SAVING_TYPES, x.type)} ${esc(x.name)}</span>
      <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <div class="ex-group"><div class="small muted">Current balance</div>
      <div class="sav-bal">${money(savBalance(x))}</div>
      ${Number(x.value) > 0 ? `<div class="small muted">invested ${money(x.invested)}</div>` : ''}</div>
    <div class="modal-actions">
      <button type="button" class="btn primary" data-move="add">+ Add money</button>
      <button type="button" class="btn danger" data-move="remove" ${savBalance(x) > 0 ? '' : 'disabled'}>− Take out</button>
    </div>
    <button type="button" class="btn block" data-edit style="margin:8px 0 16px">Edit details</button>
    <div class="ex-head"><span>History</span>
      ${hist.length ? `<span class="small muted">in ${money(total('add'))} · out ${money(total('remove'))}</span>` : ''}</div>
    ${hist.length ? hist.map(historyRow).join('')
      : '<p class="small muted">Nothing yet. Money you add or take out will be listed here with its reason.</p>'}`;
  form.oninput = form.onchange = null;
  form.onsubmit = e => e.preventDefault();
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('[data-edit]').onclick = () => {
    $('#modal').close();
    openForm('savings', S().savings.find(v => v.id === id));
  };
  form.querySelectorAll('[data-move]').forEach(b => b.onclick = () => openSavingMove(id, b.dataset.move));
  form.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => undoSavingMove(id, b.dataset.undo));
  form.scrollTop = 0;
  if (!$('#modal').open) $('#modal').showModal();
}

function openSavingMove(id, type) {
  const x = S().savings.find(v => v.id === id);
  if (!x) return;
  const out = type === 'remove';
  const form = $('#modalForm');
  form.innerHTML = `<h2>${out ? 'Take out money' : 'Add money'} <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <p class="small muted mt0">${esc(x.name)} · balance ${money(savBalance(x))}</p>
    <label class="f"><span>Amount</span><input name="amount" type="text" inputmode="decimal" autocomplete="off"></label>
    <label class="f"><span>Reason</span><input name="reason" type="text" maxlength="80" autocomplete="off"
      placeholder="${out ? 'Medical emergency, car repair…' : 'Bonus, extra saving…'}"></label>
    <label class="f"><span>Date</span><input name="date" type="date" value="${todayISO()}"></label>
    ${out ? '<p class="small muted">This is added to your money to spend in the month of the date above.</p>' : ''}
    <p class="small bad" data-err style="min-height:18px;margin:0 0 8px"></p>
    <div class="modal-actions">
      <button type="button" class="btn" data-back>Back</button>
      <button type="submit" class="btn primary">${out ? 'Take out' : 'Add'}</button>
    </div>`;
  form.oninput = form.onchange = null;
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('[data-back]').onclick = () => openSaving(id);
  let busy = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const sv = S().savings.find(v => v.id === id); // fresh copy: a cloud sync may have replaced the data
    if (!sv) { $('#modal').close(); return; }
    const { amount: aEl, reason: rEl, date: dEl } = form.elements;
    const amount = round2(num(aEl.value)), reason = rEl.value.trim(), bal = savBalance(sv);
    const tooMuch = out && amount > bal;
    aEl.classList.toggle('invalid', !(amount > 0) || tooMuch);
    rEl.classList.toggle('invalid', !reason);
    dEl.classList.toggle('invalid', !dEl.value);
    form.querySelector('[data-err]').textContent = !(amount > 0) ? 'Enter an amount.'
      : tooMuch ? `Only ${money(bal)} is available.` : !reason ? 'Enter a reason.' : !dEl.value ? 'Pick a date.' : '';
    if (!(amount > 0) || tooMuch || !reason || !dEl.value) return;
    busy = true;
    const inv = Number(sv.invested) || 0, val = Number(sv.value) || 0;
    // Taking out part of a saving that has grown (or fallen) takes the same share of what was invested.
    const dInv = out ? -(val > 0 ? round2(inv * amount / val) : amount) : amount;
    const dVal = val > 0 ? (out ? -amount : amount) : 0;
    sv.invested = round2(inv + dInv);
    if (dVal) sv.value = round2(val + dVal);
    sv.log = [...(sv.log || []), { id: Store.uid(), type, amount, reason, date: dEl.value, dInv, dVal }];
    await Store.persist();
    render();
    openSaving(id);
    toast(`${money(amount)} ${out ? 'taken out' : 'added'}`);
  };
  if (matchMedia('(pointer:fine)').matches) form.elements.amount.focus();
}

// "Spent till now": the month being viewed, then every month with logged spends.
function openSpent() {
  const s = S(), m = Calc.monthSummary(s, ui.month);
  const sumBy = (list, key) => list.reduce((o, x) => (o[key(x)] = (o[key(x)] || 0) + (Number(x.amount) || 0), o), {});
  const cats = Object.entries(sumBy(m.monthSpends, x => x.category)).sort((a, b) => b[1] - a[1])
    .map(([k, value], i) => ({ label: icon(CATEGORIES, k) + ' ' + k, value, color: PALETTE[i % PALETTE.length] }));
  const months = Object.entries(sumBy(s.spends.filter(x => x.date), x => x.date.slice(0, 7))).sort((a, b) => b[0].localeCompare(a[0]));
  const line = (label, v) => `<div class="ex-row"><span>${label}</span><span>${money(v)}</span></div>`;
  const form = $('#modalForm');
  form.innerHTML = `<h2>Spent till now <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <div class="ex-group"><div class="small muted">Daily spends in ${monthName(ui.month)}</div>
      <div class="sav-bal">${money(m.spent)}</div>
      ${line('+ Fixed expenses (full month)', m.fixed)}${line('+ Loan EMIs', m.emi)}
      <div class="ex-head"><span>= Total for ${monthName(ui.month)}</span><b>${money(m.spent + m.fixed + m.emi)}</b></div></div>
    ${cats.length ? `<div class="ex-group"><div class="ex-head"><span>Daily spends by category</span></div>${barList(cats)}</div>` : ''}
    <div class="ex-group"><div class="ex-head"><span>Daily spends, all months</span><b>${money(Calc.sum(months, x => x[1]))}</b></div>
      ${months.length ? months.map(([k, v]) => line(monthName(k), v)).join('') : '<div class="small muted">No daily spends logged yet.</div>'}</div>
    <button type="button" class="btn block" data-all>See all spends</button>`;
  form.oninput = form.onchange = null;
  form.onsubmit = e => e.preventDefault();
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('[data-all]').onclick = () => {
    $('#modal').close();
    ui.tab = 'expenses'; ui.sub.expenses = 'spends';
    render(); window.scrollTo(0, 0);
  };
  if (!$('#modal').open) $('#modal').showModal();
  form.scrollTop = 0;
}

// What was taken out of savings in the month being viewed (opened from Home).
function openWithdrawals() {
  const list = Calc.withdrawals(S(), ui.month);
  const form = $('#modalForm');
  form.innerHTML = `<h2>Taken from savings <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <p class="small muted mt0">Added to your money to spend in ${monthName(ui.month)}. Tap one to open that saving.</p>
    ${list.map(({ saving, entry }) => `<button type="button" class="hist-row hist-link" data-open="${saving.id}">
      <span class="hist-ic">${icon(SAVING_TYPES, saving.type)}</span>
      <span class="hist-main"><span>${esc(entry.reason)}</span><br><span class="small muted">${esc(saving.name)} · ${dateShort(entry.date)}</span></span>
      <b>${money(entry.amount)}</b></button>`).join('')}
    <div class="ex-total" style="margin-top:12px"><span>Total</span><b>${money(Calc.sum(list, w => w.entry.amount))}</b></div>`;
  form.oninput = form.onchange = null;
  form.onsubmit = e => e.preventDefault();
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSaving(b.dataset.open));
  if (!$('#modal').open) $('#modal').showModal();
}

async function undoSavingMove(id, logId) {
  const x = S().savings.find(v => v.id === id);
  const e = x && (x.log || []).find(l => l.id === logId);
  if (!e) return;
  const inv = round2((Number(x.invested) || 0) - e.dInv), val = round2((Number(x.value) || 0) - e.dVal);
  if (inv < 0 || val < 0) { toast('Can’t undo: that money was already taken out'); return; }
  if (!confirm(`Undo this entry? ${money(e.amount)} will be ${e.type === 'remove' ? 'put back' : 'removed again'}.`)) return;
  x.invested = inv;
  if (e.dVal) x.value = val;
  x.log = x.log.filter(l => l !== e);
  await Store.persist();
  render();
  openSaving(id);
  toast('Undone');
}

function viewWealth() {
  const s = S(), sub = ui.sub.wealth;
  const seg = `<div class="seg">${[['savings', 'Savings & investments'], ['assets', 'Assets']]
    .map(([k, l]) => `<button class="${sub === k ? 'on' : ''}" data-act="seg" data-key="wealth" data-val="${k}">${l}</button>`).join('')}</div>`;
  if (sub === 'savings') {
    if (!s.savings.length) return seg + emptyBox('📈', 'Add stocks, mutual funds/SIPs, FDs, RDs, PPF and more. RD/SIP instalments are deducted from your monthly free-to-spend.', '+ Add saving', 'savings');
    const invested = Calc.sum(s.savings, x => x.invested);
    const value = Calc.sum(s.savings, x => x.value || x.invested);
    const gain = value - invested;
    const monthly = Calc.sum(s.savings, x => Calc.at(x, 'monthly', ui.month));
    const groups = groupByType(s.savings, x => x.value || x.invested, SAVING_TYPES);
    const list = [...s.savings].sort((a, b) => (b.value || b.invested) - (a.value || a.invested));
    return `${seg}
      <div class="stats">
        <div class="stat"><div class="k">Current value</div><div class="v good">${money(value)}</div><div class="s">invested ${money(invested)}</div></div>
        <div class="stat"><div class="k">Gain / loss</div><div class="v ${gain < 0 ? 'bad' : 'good'}">${signed(gain)}</div><div class="s">${invested ? (gain >= 0 ? '+' : '') + pct(gain / invested, 1) : ''}${monthly ? ' · ' + money(monthly) + '/mo going in' : ''}</div></div>
      </div>
      ${instalmentsSection()}
      <div class="card"><h3>By type</h3><div class="donut-wrap">${donut(groups, money(value), 'total')}${legend(groups, true)}</div></div>
      <div class="section-title"><h2>All savings</h2></div>
      <div class="list">${list.map(x => {
        const v = x.value || x.invested, g = v - x.invested;
        const bits = [x.type];
        const mo = Calc.at(x, 'monthly', ui.month), nc = Calc.nextChange(x, ui.month);
        if (mo) bits.push(money(mo) + '/mo');
        if (nc) bits.push(money(nc.value) + '/mo from ' + monthName(nc.from));
        if (x.rate) bits.push(x.rate + '%');
        if (x.maturity) bits.push('matures ' + dateLong(x.maturity));
        return `<button class="row" data-act="saving" data-id="${x.id}">
          <span class="ic">${icon(SAVING_TYPES, x.type)}</span>
          <span class="main"><div class="t">${esc(x.name)}</div><div class="d">${esc(bits.join(' · '))}</div></span>
          <span class="amt">${money(v)}${x.value && g ? `<small class="${g < 0 ? 'bad' : 'good'}">${g > 0 ? '+' : ''}${signed(g)}</small>` : ''}</span></button>`;
      }).join('')}</div><div class="spacer"></div>`;
  }
  if (!s.assets.length) return seg + emptyBox('🏠', 'Add property, land, car, bike, gold and other things you own, with their current value.', '+ Add asset', 'assets');
  const total = Calc.sum(s.assets, a => a.value);
  const groups = groupByType(s.assets, a => a.value, ASSET_TYPES);
  return `${seg}
    <div class="stats"><div class="stat" style="grid-column:span 2"><div class="k">Total asset value</div><div class="v">${money(total)}</div></div></div>
    <div class="card"><h3>By type</h3>${barList(groups)}</div>
    <div class="list">${[...s.assets].sort((a, b) => b.value - a.value).map(a => `<button class="row" data-act="edit" data-col="assets" data-id="${a.id}">
      <span class="ic">${icon(ASSET_TYPES, a.type)}</span>
      <span class="main"><div class="t">${esc(a.name)}</div><div class="d">${esc(a.type)}${a.note ? ' · ' + esc(a.note) : ''}</div></span>
      <span class="amt">${money(a.value)}</span></button>`).join('')}</div><div class="spacer"></div>`;
}

function viewSummary() {
  const s = S(), t = Calc.totals(s, ui.month), m = Calc.monthSummary(s, ui.month);
  const have = t.savings + t.assets;
  const emiCls = t.emiRatio == null ? '' : t.emiRatio > .4 ? 'bad' : t.emiRatio > .3 ? 'warn' : '';
  const saveRate = m.income > 0 ? m.saving / m.income : null;
  const debtItems = [...s.loans].filter(l => l.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding)
    .map((l, i) => ({ label: icon(LOAN_TYPES, l.type) + ' ' + l.name, value: Number(l.outstanding), color: 'var(--c4)' }));
  return `
    <div class="card hero ${t.netWorth < 0 ? 'negative' : ''}">
      <div class="label">Net worth</div>
      <div class="big">${signed(t.netWorth)}</div>
      <div class="sub">What you own minus what you owe</div>
      <div class="calc">
        <span>Savings & investments</span><span class="v">${money(t.savings)}</span>
        <span>+ Assets</span><span class="v">${money(t.assets)}</span>
        ${t.owed ? `<span>+ Lent to friends & family</span><span class="v">${money(t.owed)}</span>` : ''}
        <span>− Loans outstanding</span><span class="v">${money(t.debt)}</span>
        ${t.owe ? `<span>− Borrowed from friends & family</span><span class="v">${money(t.owe)}</span>` : ''}
      </div>
    </div>
    <div class="card"><h3>Own vs owe</h3>
      ${barList([
        { label: '💰 Total savings', value: t.savings, color: 'var(--c1)' },
        { label: '🏠 Total assets', value: t.assets, color: 'var(--c2)' },
        ...(t.owed ? [{ label: '⬆️ Friends will return', value: t.owed, color: 'var(--c7)' }] : []),
        { label: '💳 Loan debt', value: t.debt, color: 'var(--c4)' },
        ...(t.owe ? [{ label: '⬇️ You owe friends', value: t.owe, color: 'var(--c3)' }] : [])
      ])}
    </div>
    <div class="stats">
      <div class="stat"><div class="k">Total debt</div><div class="v bad">${money(t.totalDebt)}</div><div class="s">${money(t.remainingInterest)} interest ahead</div></div>
      <div class="stat"><div class="k">Total saving</div><div class="v good">${money(t.savings)}</div><div class="s">${money(m.saving)}/mo added</div></div>
      <div class="stat"><div class="k">EMI to income</div><div class="v ${emiCls}">${t.emiRatio == null ? '—' : pct(t.emiRatio)}</div><div class="s">healthy: under 30–40%</div></div>
      <div class="stat"><div class="k">Savings rate</div><div class="v ${saveRate != null && saveRate >= .2 ? 'good' : ''}">${saveRate == null ? '—' : pct(saveRate)}</div><div class="s">target: 20%+ of income</div></div>
      <div class="stat"><div class="k">Debt vs what you own</div><div class="v">${t.debtToAssets == null ? '—' : pct(t.debtToAssets)}</div><div class="s">lower is better</div></div>
      <div class="stat"><div class="k">Debt-free by</div><div class="v">${t.stuck ? '—' : t.debt > 0 ? Calc.payoffDate(t.debtFreeMonths).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '🎉'}</div><div class="s">${t.debt > 0 && !t.stuck ? 'at current EMIs' : ''}</div></div>
    </div>
    ${debtItems.length ? `<div class="card"><h3>Debt by loan</h3>${barList(debtItems)}</div>` : ''}
    ${s.savings.length ? `<div class="card"><h3>Savings by type</h3>${barList(groupByType(s.savings, x => x.value || x.invested, SAVING_TYPES))}</div>` : ''}
    ${s.assets.length ? `<div class="card"><h3>Assets by type</h3>${barList(groupByType(s.assets, a => a.value, ASSET_TYPES))}</div>` : ''}
    ${!have && !t.debt && !t.owe && !t.owed ? emptyBox('📊', 'Add loans, savings and assets to see your full picture here.') : ''}
    <div class="spacer"></div>`;
}

/* ================= render ================= */
const TITLES = { home: 'MoneyMap', income: 'Income', expenses: 'Expenses', loans: 'Loans', wealth: 'Savings', summary: 'Summary' };

function render() {
  const views = { home: viewHome, income: viewIncome, expenses: viewExpenses, loans: viewLoans, wealth: viewWealth, summary: viewSummary };
  view.innerHTML = views[ui.tab]();
  $('#pageTitle').textContent = TITLES[ui.tab];
  $('#monthLabel').textContent = monthName(ui.month);
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));

  const strip = $('#strip');
  if (ui.tab === 'home') strip.hidden = true;
  else {
    const m = Calc.monthSummary(S(), ui.month);
    strip.hidden = !(m.income || m.committed || m.withdrawn);
    strip.innerHTML = `<div><span>Left to spend in ${monthName(ui.month)}</span><b class="${m.left < 0 ? 'bad' : 'good'}">${signed(m.left)}</b></div>`;
  }
  $('#fab').hidden = ui.tab === 'summary';
  const n = reminders().length, badge = $('#bellCount');
  badge.hidden = !n;
  badge.textContent = n > 9 ? '9+' : n;
  $('#bellBtn').setAttribute('aria-label', n ? `Reminders (${n})` : 'Reminders');
}

function fabTarget() {
  return {
    home: 'spends', income: 'incomes', loans: 'loans',
    expenses: { fixed: 'expenses', spends: 'spends', budgets: 'budget' }[ui.sub.expenses],
    wealth: ui.sub.wealth
  }[ui.tab];
}

/* ================= events ================= */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act],[data-tab],[data-month]');
  if (!el) return;
  if (el.dataset.month) { ui.month = Calc.addMonths(ui.month, +el.dataset.month); render(); return; }
  const act = el.dataset.act;
  if (!act && el.dataset.tab) { ui.tab = el.dataset.tab; render(); window.scrollTo(0, 0); return; }
  const s = S();
  switch (act) {
    case 'add': openForm(el.dataset.col); break;
    case 'edit': openForm(el.dataset.col, s[el.dataset.col].find(x => x.id === el.dataset.id)); break;
    case 'budget': openForm('budget', { category: el.dataset.cat, limit: s.budgets[el.dataset.cat] }); break;
    case 'seg': ui.sub[el.dataset.key] = el.dataset.val; render(); break;
    case 'goto': ui.tab = el.dataset.tab; if (el.dataset.sub) ui.sub[el.dataset.tab] = el.dataset.sub; render(); window.scrollTo(0, 0); break;
    case 'paid': {
      const l = s.loans.find(x => x.id === el.dataset.id);
      const { principal } = Calc.emiSplit(l);
      l.paidMonths = [...(l.paidMonths || []), { month: ui.month, principal }];
      l.outstanding = Math.max(0, Math.round((l.outstanding - principal) * 100) / 100);
      await Store.persist(); render(); toast(`Balance reduced by ${money(principal)}`);
      break;
    }
    case 'withdrawals': openWithdrawals(); break;
    case 'spent': openSpent(); break;
    case 'saving': openSaving(el.dataset.id); break;
    case 'savPaid': {
      const x = s.savings.find(v => v.id === el.dataset.id);
      if (!x || (x.paidMonths || []).some(p => p.month === ui.month)) break;
      const amount = Calc.at(x, 'monthly', ui.month);
      const addValue = Number(x.value) > 0;
      x.invested = Math.round((Number(x.invested) || 0) + amount);
      if (addValue) x.value = Math.round(Number(x.value) + amount);
      x.paidMonths = [...(x.paidMonths || []), { month: ui.month, amount, addValue, date: todayISO() }];
      await Store.persist(); render(); toast(`${money(amount)} added to ${x.name}`);
      break;
    }
    case 'savUndo': {
      const x = s.savings.find(v => v.id === el.dataset.id);
      const p = x && (x.paidMonths || []).find(q => q.month === ui.month);
      if (!p) break;
      if (savBalance(x) < p.amount) { toast('Can’t undo: that money was already taken out'); break; }
      x.invested = Math.max(0, Math.round(Number(x.invested) - p.amount));
      if (p.addValue && Number(x.value) > 0) x.value = Math.max(0, Math.round(Number(x.value) - p.amount));
      x.paidMonths = x.paidMonths.filter(q => q !== p);
      await Store.persist(); render(); toast('Undone');
      break;
    }
    case 'unpaid': {
      const l = s.loans.find(x => x.id === el.dataset.id);
      const p = (l.paidMonths || []).find(x => x.month === ui.month);
      if (p) {
        l.outstanding = Math.round((Number(l.outstanding) + p.principal) * 100) / 100;
        l.paidMonths = l.paidMonths.filter(x => x !== p);
        await Store.persist(); render(); toast('Undone');
      }
      break;
    }
    case 'backup': e.preventDefault(); exportJSON(); break;
    case 'install': promptInstall(); break;
    case 'iou': openForm('ious', { direction: el.dataset.dir }); break;
    case 'toggleSettled': ui.showSettled = !ui.showSettled; render(); break;
    case 'explain': openExplain(el.dataset.what); break;
    case 'carry': openCarryForm(); break;
    case 'openSettings': openSettings(); break;
    case 'hideCloudTip': s.settings.hideCloudTip = true; await Store.persist(); render(); break;
  }
});

document.addEventListener('input', e => {
  const id = e.target.dataset.prepay;
  if (!id) return;
  const l = S().loans.find(x => x.id === id);
  const amt = num(e.target.value);
  const out = document.getElementById('pp-' + id);
  if (!amt) { out.textContent = ''; return; }
  const r = Calc.prepayEffect(l, amt);
  out.innerHTML = !r ? '' : amt >= l.outstanding
    ? `🎉 This closes the loan and saves <b class="good">${money(r.interestSaved)}</b> interest.`
    : `Saves <b class="good">${money(r.interestSaved)}</b> interest and closes <b>${duration(r.monthsSaved)}</b> earlier (new tenure ${duration(r.newMonths)}).`;
});

$('#fab').onclick = () => openForm(fabTarget());
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !ui.modalLocked) e.target.close(); });
$('#modal').addEventListener('cancel', e => { if (ui.modalLocked) e.preventDefault(); });

/* ================= settings, backup, install ================= */
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function exportJSON() {
  S().settings.lastBackup = new Date().toISOString();
  await Store.persist();
  const data = { ...S(), settings: { ...S().settings, pinHash: null } };
  download(`moneymap-backup-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
  toast('Backup downloaded');
  if (ui.tab === 'home') render();
}
function exportCSV() {
  const s = S(), rows = [['Section', 'Name', 'Type / Category', 'Amount', 'Monthly', 'Rate %', 'Date / Month', 'Note']];
  s.incomes.forEach(i => rows.push(['Income', i.name, i.kind, i.kind === 'onetime' ? i.amount : Calc.valueAt(i, 'amount', Calc.monthKey()), i.kind === 'onetime' ? '' : Calc.valueAt(i, 'amount', Calc.monthKey()), '', i.month || '', '']));
  s.expenses.forEach(x => rows.push(['Fixed expense', x.name, x.category, Calc.valueAt(x, 'amount', Calc.monthKey()), Calc.valueAt(x, 'amount', Calc.monthKey()), '', x.dueDay ? 'day ' + x.dueDay : '', '']));
  s.spends.forEach(x => rows.push(['Spend', x.note || '', x.category, x.amount, '', '', x.date, x.note || '']));
  s.loans.forEach(l => rows.push(['Loan', l.name, l.type, l.outstanding, Calc.emiNow(l), l.rate, '', l.principal ? 'original ' + l.principal : '']));
  s.savings.forEach(x => rows.push(['Saving', x.name, x.type, x.value || x.invested, Calc.valueAt(x, 'monthly', Calc.monthKey()) || '', x.rate || '', x.maturity || '', 'invested ' + x.invested]));
  s.savings.forEach(x => savingHistory(x).forEach(e => rows.push(['Saving history', x.name, e.type === 'remove' ? 'taken out' : e.type === 'edit' ? 'edited' : 'added', e.type === 'remove' ? -e.amount : e.amount, '', '', e.date, e.reason])));
  s.assets.forEach(a => rows.push(['Asset', a.name, a.type, a.value, '', '', '', a.note || '']));
  (s.ious || []).forEach(x => rows.push([x.direction === 'borrowed' ? 'Borrowed from' : 'Lent to', x.person, 'left ' + Calc.iouLeft(x), x.amount, '', '', x.date + (x.dueDate ? ' → ' + x.dueDate : ''), x.note || '']));
  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  download(`moneymap-${todayISO()}.csv`, csv, 'text/csv');
}
function importJSON() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    try {
      const data = JSON.parse(await inp.files[0].text());
      if (!data || !Array.isArray(data.incomes) || !Array.isArray(data.loans)) throw new Error('bad file');
      if (!confirm('Replace all current data with this backup?')) return;
      data.settings = { ...data.settings, pinHash: S().settings.pinHash };
      await Store.replaceAll(data);
      $('#modal').close(); render(); toast('Backup restored');
    } catch { toast('That file is not a MoneyMap backup'); }
  };
  inp.click();
}

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.installEvent = e; if (ui.tab === 'home') render(); });
window.addEventListener('appinstalled', () => { ui.installEvent = null; render(); toast('Installed!'); });
async function promptInstall() {
  if (!ui.installEvent) return;
  ui.installEvent.prompt();
  await ui.installEvent.userChoice;
  ui.installEvent = null;
  render();
}

function openSettings() {
  const s = S();
  const form = $('#modalForm');
  form.innerHTML = `<h2>Settings <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    ${accountCardHTML()}
    <label class="f"><span>Currency</span><select id="setCurrency">${CURRENCIES.map(([c, , n]) =>
      `<option value="${c}" ${c === s.settings.currency ? 'selected' : ''}>${c} — ${n}</option>`).join('')}</select></label>

    <div class="card" style="box-shadow:none;background:var(--card-2)">
      <h3>Monthly leftover</h3>
      <label class="switch-row"><span><b>Carry unspent money to next month</b><br>
        <span class="small muted">Money left at month end is added to the next month. Overspending is taken from it.</span></span>
        <input type="checkbox" id="setCarry" ${s.settings.carryOver !== false ? 'checked' : ''}></label>
    </div>

    <div class="card" style="box-shadow:none;background:var(--card-2)">
      <h3>App lock</h3>
      <p class="small muted mt0">${s.settings.pinHash ? 'A 4-digit PIN is required to open the app.' : 'Protect the app with a 4-digit PIN.'}</p>
      <div class="btn-row">
        <button type="button" class="btn small primary" id="setPin">${s.settings.pinHash ? 'Change PIN' : 'Set PIN'}</button>
        ${s.settings.pinHash ? '<button type="button" class="btn small danger" id="removePin">Remove PIN</button>' : ''}
      </div>
    </div>

    <div class="card" style="box-shadow:none;background:var(--card-2)">
      <h3>Backup & export</h3>
      <p class="small muted mt0">${Cloud.user ? 'Your data is also saved in your account. A backup file is still handy to keep.' : 'Your data is stored only on this device. Keep a backup file in Google Drive / iCloud / email.'}${s.settings.lastBackup ? ' Last backup: ' + dateLong(s.settings.lastBackup.slice(0, 10)) + '.' : ''}</p>
      <div class="btn-row" style="flex-wrap:wrap">
        <button type="button" class="btn small primary" id="bkJson">Download backup</button>
        <button type="button" class="btn small" id="bkImport">Restore backup</button>
        <button type="button" class="btn small" id="bkCsv">Export CSV (Excel)</button>
      </div>
    </div>

    ${!isStandalone() ? `<div class="card" style="box-shadow:none;background:var(--card-2)">
      <h3>Install on your phone</h3>
      ${ui.installEvent ? '<button type="button" class="btn small primary" id="instBtn">Install app</button>'
        : isIOS ? '<p class="small mt0">In Safari tap <b>Share</b> <span aria-hidden="true">⬆️</span> then <b>Add to Home Screen</b>.</p>'
          : '<p class="small mt0">In Chrome tap the <b>⋮ menu</b> then <b>Install app</b> / <b>Add to Home screen</b>.</p>'}
    </div>` : ''}

    <button type="button" class="btn danger block" id="resetAll">Erase all data</button>
    <p class="small muted" style="text-align:center">MoneyMap · works offline · account optional</p>`;
  form.onsubmit = e => e.preventDefault();
  form.oninput = form.onchange = null;
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('#setCurrency').onchange = async e => { s.settings.currency = e.target.value; await Store.persist(); render(); toast('Currency set to ' + e.target.value); };
  form.querySelector('#setCarry').onchange = async e => {
    s.settings.carryOver = e.target.checked;
    await Store.persist(); render();
    toast(e.target.checked ? 'Leftover will carry to next month' : 'Each month starts fresh');
  };
  form.querySelector('#setPin').onclick = openPinForm;
  const rm = form.querySelector('#removePin');
  if (rm) rm.onclick = async () => { if (!confirm('Remove the app PIN?')) return; s.settings.pinHash = null; await Store.persist(); openSettings(); toast('PIN removed'); };
  form.querySelector('#bkJson').onclick = exportJSON;
  form.querySelector('#bkImport').onclick = importJSON;
  form.querySelector('#bkCsv').onclick = exportCSV;
  const ib = form.querySelector('#instBtn'); if (ib) ib.onclick = promptInstall;
  form.querySelector('#resetAll').onclick = async () => {
    if (!confirm(`Erase ALL income, loans, expenses, savings and assets from this device${Cloud.user ? ' AND your account' : ''}? This cannot be undone unless you have a backup.`)) return;
    await Store.reset(); $('#modal').close(); render(); toast('All data erased');
  };
  if (!$('#modal').open) $('#modal').showModal();
}
$('#settingsBtn').onclick = openSettings;

/* ================= account & cloud sync UI ================= */
const GOOGLE_G = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

function timeAgo(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function accountCardHTML() {
  if (!Cloud.enabled) return '';
  const u = Cloud.user;
  if (!u) {
    return `<div class="card soft" id="acctCard"><h3>Account</h3>
      <p class="small muted mt0">Sign in to save your data online and use it on more than one phone or computer. Without signing in, data stays only on this device.</p>
      ${!Cloud.ready
        ? `<p class="small mt0">${Cloud.status === 'offline' ? 'You are offline. Sign-in will be available when you are back online.' : 'Loading…'}</p>`
        : `<div class="acct-btns">
            <button type="button" class="btn block google-btn" data-acct="google">${GOOGLE_G}<span>Continue with Google</span></button>
            <button type="button" class="btn block" data-acct="email">✉️ <span>Continue with email</span></button>
          </div>
          ${isIOS && isStandalone() ? '<p class="small muted">On the iPhone home-screen app, Google sign-in may not open. Use email, or sign in once from Safari.</p>' : ''}
          ${Cloud.error ? `<p class="small bad">${esc(Cloud.error)}</p>` : ''}`}
    </div>`;
  }
  const last = Cloud.meta().lastSaved;
  const status = {
    connecting: 'Connecting…',
    saving: 'Saving…',
    synced: '✓ All changes saved to your account' + (last ? ' · ' + timeAgo(last) : ''),
    offline: 'Offline. Changes will upload when you are back online.',
    error: 'Could not save: ' + Cloud.error
  }[Cloud.status] || '';
  return `<div class="card soft" id="acctCard"><h3>Account</h3>
    <div class="acct-user">
      ${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" width="38" height="38" referrerpolicy="no-referrer">`
        : `<span class="acct-avatar">${esc((u.email || '?')[0].toUpperCase())}</span>`}
      <div style="min-width:0"><b>${esc(u.displayName || u.email)}</b>${u.displayName ? `<div class="small muted">${esc(u.email)}</div>` : ''}</div>
    </div>
    <p class="small ${Cloud.status === 'error' ? 'bad' : Cloud.status === 'synced' ? 'good' : 'muted'}" style="margin:10px 0 0">${esc(status)}</p>
    <div class="btn-row">
      <button type="button" class="btn small" data-acct="sync">Sync now</button>
      <button type="button" class="btn small danger" data-acct="signout">Sign out</button>
    </div>
  </div>`;
}

function refreshAccountCard() {
  const card = document.getElementById('acctCard');
  if (card) card.outerHTML = accountCardHTML();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-acct]');
  if (!b) return;
  const act = b.dataset.acct;
  if (act === 'google') {
    b.disabled = true;
    try { await Cloud.signInGoogle(); toast('Signed in'); }
    catch (err) { Cloud.error = err.message; }
    refreshAccountCard();
  } else if (act === 'email') openEmailSignIn();
  else if (act === 'sync') { await Cloud.upload(); toast(Cloud.status === 'synced' ? 'Saved to your account' : 'Could not sync right now'); }
  else if (act === 'signout') openSignOut();
});

function openEmailSignIn() {
  const form = $('#modalForm');
  form.innerHTML = `<h2>Continue with email <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <label class="f"><span>Email</span><input name="email" type="email" autocomplete="email" inputmode="email"></label>
    <label class="f"><span>Password</span><input name="password" type="password" autocomplete="current-password" minlength="6">
      <small>At least 6 characters.</small></label>
    <p class="small bad" id="authErr" style="min-height:18px;margin:0 0 8px"></p>
    <div class="modal-actions stacked">
      <button type="submit" class="btn primary">Sign in</button>
      <button type="button" class="btn" data-create>Create a new account</button>
      <button type="button" class="btn link-btn" data-forgot>Forgot password?</button>
      <button type="button" class="btn" data-back>Back</button>
    </div>`;
  form.oninput = form.onchange = null;
  const err = form.querySelector('#authErr');
  const vals = () => ({ email: form.elements.email.value.trim(), password: form.elements.password.value });
  const busy = on => form.querySelectorAll('button').forEach(x => x.disabled = on);
  const run = async (fn, okMsg) => {
    err.textContent = '';
    busy(true);
    try { await fn(); toast(okMsg); openSettings(); }
    catch (x) { err.textContent = x.message; }
    finally { busy(false); }
  };
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('[data-back]').onclick = openSettings;
  form.onsubmit = e => { e.preventDefault(); const v = vals(); run(() => Cloud.signInEmail(v.email, v.password), 'Signed in'); };
  form.querySelector('[data-create]').onclick = () => { const v = vals(); run(() => Cloud.createAccount(v.email, v.password), 'Account created'); };
  form.querySelector('[data-forgot]').onclick = async () => {
    const { email } = vals();
    if (!email) { err.textContent = 'Type your email first, then tap “Forgot password?”.'; return; }
    err.textContent = '';
    try { await Cloud.resetPassword(email); toast('Password reset email sent'); }
    catch (x) { err.textContent = x.message; }
  };
  if (!$('#modal').open) $('#modal').showModal();
}

function openSignOut() {
  const form = $('#modalForm');
  form.innerHTML = `<h2>Sign out <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <p class="small muted mt0">Your data stays saved in your account and comes back when you sign in again.</p>
    <div class="modal-actions stacked">
      <button type="button" class="btn primary" data-out="remove">Sign out and remove data from this phone</button>
      <button type="button" class="btn" data-out="keep">Sign out, keep data on this phone</button>
      <button type="button" class="btn" data-back>Cancel</button>
    </div>`;
  form.oninput = form.onchange = null;
  form.onsubmit = e => e.preventDefault();
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('[data-back]').onclick = openSettings;
  form.querySelectorAll('[data-out]').forEach(b => b.onclick = async () => {
    await Cloud.signOut(b.dataset.out === 'remove');
    render();
    openSettings();
    toast('Signed out');
  });
}

// Shown when this device and the account both hold different data. Must be answered.
function askConflict({ phone, cloud, cloudSavedAt }) {
  const count = s => ['incomes', 'expenses', 'spends', 'loans', 'savings', 'assets', 'ious'].reduce((a, k) => a + (s[k] || []).length, 0);
  return new Promise(resolve => {
    const form = $('#modalForm');
    form.innerHTML = `<h2>Which data should we keep?</h2>
      <p class="small muted mt0">This device and your account have different data. Choose one; the other will be replaced.</p>
      <div class="ex-group"><div class="ex-head"><span>☁️ Your account</span><b>${count(cloud)} entries</b></div>
        <div class="ex-row"><span>Last saved</span><span>${new Date(cloudSavedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div></div>
      <div class="ex-group"><div class="ex-head"><span>📱 This device</span><b>${count(phone)} entries</b></div></div>
      <div class="modal-actions stacked">
        <button type="button" class="btn primary" data-pick="cloud">Use my account's data</button>
        <button type="button" class="btn" data-pick="phone">Use this device's data (replace account)</button>
      </div>
      <p class="small muted">Tip: download a backup from Settings first if you are unsure.</p>`;
    form.oninput = form.onchange = null;
    form.onsubmit = e => e.preventDefault();
    ui.modalLocked = true;
    form.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      ui.modalLocked = false;
      $('#modal').close();
      resolve(b.dataset.pick);
    });
    if (!$('#modal').open) $('#modal').showModal();
  });
}


function openReminders() {
  const list = reminders();
  const form = $('#modalForm');
  form.innerHTML = `<h2>Reminders <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <p class="small muted mt0">Bills and EMIs due in the next 3 days, FD/RD maturing within 30 days, and money to return or collect within a week.</p>
    ${list.length ? list.map(([c, e, t]) => `<div class="alert ${c}"><span>${e}</span><span>${t}</span></div>`).join('')
      : '<div class="empty"><div class="e-ic">🔕</div><p>Nothing due right now.</p></div>'}
    <button type="button" class="btn block" data-close style="margin-top:8px">Close</button>`;
  form.oninput = form.onchange = null;
  form.onsubmit = e => e.preventDefault();
  form.querySelectorAll('[data-close]').forEach(b => b.onclick = () => $('#modal').close());
  $('#modal').showModal();
}
$('#bellBtn').onclick = openReminders;

/* ================= PIN lock ================= */
async function hashPin(pin) {
  const text = 'moneymap:' + pin;
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (const c of text) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return 'djb2:' + h;
}

function openPinForm() {
  const form = $('#modalForm');
  form.innerHTML = `<h2>Set a 4-digit PIN <button type="button" class="icon-btn" data-close aria-label="Close">✕</button></h2>
    <label class="f"><span>New PIN</span><input id="pin1" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    <label class="f"><span>Confirm PIN</span><input id="pin2" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    <p class="small muted">If you forget the PIN, the only way back in is to erase the app's data, so keep a backup.</p>
    <div class="modal-actions"><button type="button" class="btn" id="pinBack">Back</button><button type="submit" class="btn primary">Save PIN</button></div>`;
  form.oninput = form.onchange = null;
  form.querySelector('[data-close]').onclick = () => $('#modal').close();
  form.querySelector('#pinBack').onclick = openSettings;
  form.onsubmit = async e => {
    e.preventDefault();
    const a = form.querySelector('#pin1').value, b = form.querySelector('#pin2').value;
    if (!/^\d{4}$/.test(a)) return toast('PIN must be 4 digits');
    if (a !== b) return toast('PINs do not match');
    S().settings.pinHash = await hashPin(a);
    await Store.persist();
    openSettings();
    toast('PIN set');
  };
}

const lock = { entry: '' };
function showLock() {
  if (!S().settings.pinHash) return;
  lock.entry = '';
  $('#pinErr').textContent = '';
  updateDots();
  $('#lock').hidden = false;
}
function updateDots() {
  document.querySelectorAll('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < lock.entry.length));
}
async function pinKey(k) {
  if (k === 'del') lock.entry = lock.entry.slice(0, -1);
  else if (k === 'forgot') {
    if (confirm('Forgot PIN? The only way in is to ERASE all data on this device (restore from a backup afterwards). Erase now?')) {
      await Store.reset(); $('#lock').hidden = true; render(); toast('Data erased. Restore a backup from Settings.');
    }
    return;
  } else if (lock.entry.length < 4) lock.entry += k;
  updateDots();
  if (lock.entry.length === 4) {
    if (await hashPin(lock.entry) === S().settings.pinHash) { $('#lock').hidden = true; }
    else { $('#pinErr').textContent = 'Wrong PIN'; lock.entry = ''; setTimeout(updateDots, 250); if (navigator.vibrate) navigator.vibrate(120); }
  }
}
$('#keypad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('') +
  '<button class="ghost" data-k="forgot">Forgot</button><button data-k="0">0</button><button class="ghost" data-k="del" aria-label="Delete">⌫</button>';
$('#keypad').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) pinKey(b.dataset.k); });
document.addEventListener('keydown', e => {
  if ($('#lock').hidden) return;
  if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('del');
});
// Re-lock when the app comes back after more than a minute in the background.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ui.hiddenAt = Date.now();
  else if (ui.hiddenAt && Date.now() - ui.hiddenAt > 60_000) showLock();
});

/* ================= boot ================= */
(async function boot() {
  await Store.init();
  showLock();
  render();
  Cloud.onChange = () => { refreshAccountCard(); render(); };
  Cloud.onRemote = () => render();
  Cloud.askConflict = askConflict;
  Cloud.init();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
