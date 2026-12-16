// Pure money maths. No DOM access here.

const Calc = {
  sum(list, f = x => x) {
    return list.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  },

  monthKey(d = new Date()) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  },

  addMonths(monthKey, n) {
    const [y, m] = monthKey.split('-').map(Number);
    return this.monthKey(new Date(y, m - 1 + n, 1));
  },

  // Is this loan still being paid in the given month?
  loanActive(loan, month) {
    return Number(loan.outstanding) > 0 || (loan.paidMonths || []).some(p => p.month === month);
  },

  // ---- Recurring amounts that can change over time ----
  // A recurring item (regular income, fixed expense, SIP/RD monthly, loan EMI) has:
  //   item[field]  the original amount
  //   history      [{from: 'YYYY-MM', value}] dated changes, oldest first
  //   from / until optional first / last month it counts in
  // So rent can be 20k up to Nov and 25k from Dec, and Nov still shows 20k.
  valueAt(item, field, month) {
    let v = Number(item[field]) || 0;
    for (const h of item.history || []) if (h.from <= month) v = Number(h.value) || 0;
    return v;
  },

  activeIn(item, month) {
    return !(item.from && month < item.from) && !(item.until && month > item.until);
  },

  at(item, field, month) {
    return this.activeIn(item, month) ? this.valueAt(item, field, month) : 0;
  },

  // The next dated change after `month`, if any: {from, value}.
  nextChange(item, month) {
    return (item.history || []).find(h => h.from > month) || null;
  },

  emiNow(loan) {
    return this.valueAt(loan, 'emi', this.monthKey());
  },

  monthIncome(s, month) {
    return this.sum(s.incomes, i => i.kind === 'onetime' ? (i.month === month ? i.amount : 0) : this.at(i, 'amount', month));
  },

  // Money taken out of savings in a month, newest first: [{saving, entry}]. It becomes money to spend that month.
  withdrawals(s, month) {
    return s.savings.flatMap(x => (x.log || [])
      .filter(e => e.type === 'remove' && (e.date || '').slice(0, 7) === month)
      .map(entry => ({ saving: x, entry })))
      .sort((a, b) => b.entry.date.localeCompare(a.entry.date));
  },

  // One month on its own, without anything carried in from earlier months.
  monthBase(s, month) {
    const income = this.monthIncome(s, month);
    const emi = this.sum(s.loans.filter(l => this.loanActive(l, month)), l => this.at(l, 'emi', month));
    const fixed = this.sum(s.expenses, e => this.at(e, 'amount', month));
    const saving = this.sum(s.savings, x => this.at(x, 'monthly', month));
    const monthSpends = s.spends.filter(x => (x.date || '').slice(0, 7) === month);
    const spent = this.sum(monthSpends, x => x.amount);
    const withdrawn = this.sum(this.withdrawals(s, month), w => w.entry.amount);
    return { income, withdrawn, emi, fixed, saving, committed: emi + fixed + saving, monthSpends, spent };
  },

  // Money left over at the end of earlier months, rolled into `month`.
  // Starts from settings.carryStart (the month carry-over was switched on), so
  // months before the user started tracking never add phantom money.
  // settings.carryOverrides[month] lets the user replace the calculated amount
  // (e.g. with the real figure when some spends were never logged).
  carryIn(s, month) {
    const st = s.settings || {};
    if (st.carryOver === false || !st.carryStart || month <= st.carryStart) return { amount: 0, from: null, edited: false };
    const overrides = st.carryOverrides || {};
    let carry = 0;
    for (let m = st.carryStart; m < month; m = this.addMonths(m, 1)) {
      const b = this.monthBase(s, m), next = this.addMonths(m, 1);
      const left = b.income + b.withdrawn + carry - b.committed - b.spent;
      carry = overrides[next] != null ? Number(overrides[next]) : left;
    }
    return { amount: carry, from: this.addMonths(month, -1), edited: overrides[month] != null };
  },

  // Everything for the "Free to spend" banner and the dashboard.
  monthSummary(s, month) {
    const { income, withdrawn, emi, fixed, saving, committed, monthSpends, spent } = this.monthBase(s, month);
    const carry = this.carryIn(s, month);
    const freeToSpend = income + withdrawn + carry.amount - committed;
    const left = freeToSpend - spent;

    // Daily allowance for the rest of the current month.
    let daysLeft = null, perDay = null;
    const now = new Date();
    if (month === this.monthKey(now)) {
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      daysLeft = last - now.getDate() + 1;
      perDay = left > 0 ? left / daysLeft : 0;
    }
    return { income, withdrawn, emi, fixed, saving, committed, carry, freeToSpend, spent, left, daysLeft, perDay, monthSpends };
  },

  // Spending per category this month (fixed + day-to-day).
  categorySpend(s, month) {
    const out = {};
    for (const e of s.expenses) {
      const v = this.at(e, 'amount', month);
      if (v) out[e.category] = (out[e.category] || 0) + v;
    }
    for (const x of s.spends) {
      if ((x.date || '').slice(0, 7) === month) out[x.category] = (out[x.category] || 0) + Number(x.amount || 0);
    }
    return out;
  },

  budgetStatus(s, month) {
    const spend = this.categorySpend(s, month);
    return Object.entries(s.budgets)
      .filter(([, limit]) => Number(limit) > 0)
      .map(([cat, limit]) => {
        const used = spend[cat] || 0;
        return { cat, limit: Number(limit), used, pct: used / Number(limit) };
      })
      .sort((a, b) => b.pct - a.pct);
  },

  // Months to clear a loan with a fixed EMI. Returns null if the EMI never covers the interest.
  payoff(principal, annualRate, emi) {
    const P = Number(principal), E = Number(emi), r = Number(annualRate) / 1200;
    if (!(P > 0)) return { months: 0, interest: 0 };
    if (!(E > 0)) return null;
    if (r === 0) return { months: Math.ceil(P / E), interest: 0 };
    if (E <= P * r) return null;
    const n = -Math.log(1 - (r * P) / E) / Math.log(1 + r);
    return { months: Math.ceil(n), interest: Math.max(0, n * E - P) };
  },

  // What a one-off prepayment saves (EMI kept the same, tenure shrinks).
  prepayEffect(loan, amount) {
    const emi = this.emiNow(loan);
    const before = this.payoff(loan.outstanding, loan.rate, emi);
    const after = this.payoff(Math.max(0, loan.outstanding - amount), loan.rate, emi);
    if (!before || !after) return null;
    return {
      monthsSaved: before.months - after.months,
      interestSaved: before.interest - after.interest,
      newMonths: after.months
    };
  },

  // Split of one EMI into interest and principal at the current balance.
  emiSplit(loan) {
    const interest = Number(loan.outstanding) * Number(loan.rate) / 1200;
    const principal = Math.min(Number(loan.outstanding), Math.max(0, this.emiNow(loan) - interest));
    return { interest, principal };
  },

  // Money borrowed from / lent to friends & family (no interest).
  iouLeft(x) {
    return Math.max(0, Number(x.amount || 0) - Number(x.repaid || 0));
  },

  iouTotals(s) {
    const list = s.ious || [];
    return {
      owe: this.sum(list.filter(x => x.direction === 'borrowed'), x => this.iouLeft(x)),
      owed: this.sum(list.filter(x => x.direction === 'lent'), x => this.iouLeft(x))
    };
  },

  payoffDate(months) {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return d;
  },

  totals(s, month) {
    const debt = this.sum(s.loans, l => l.outstanding);
    const savings = this.sum(s.savings, x => x.value || x.invested);
    const invested = this.sum(s.savings, x => x.invested);
    const assets = this.sum(s.assets, a => a.value);
    const income = this.monthIncome(s, month);
    const emi = this.sum(s.loans.filter(l => Number(l.outstanding) > 0), l => this.at(l, 'emi', month));
    let debtFreeMonths = 0, stuck = false;
    for (const l of s.loans) {
      const p = this.payoff(l.outstanding, l.rate, this.emiNow(l));
      if (!p) stuck = true; else debtFreeMonths = Math.max(debtFreeMonths, p.months);
    }
    const remainingInterest = this.sum(s.loans, l => (this.payoff(l.outstanding, l.rate, this.emiNow(l)) || {}).interest || 0);
    const { owe, owed } = this.iouTotals(s);
    return {
      debt, savings, invested, assets, emi, income, owe, owed,
      owned: savings + assets + owed,
      totalDebt: debt + owe,
      netWorth: savings + assets + owed - debt - owe,
      emiRatio: income > 0 ? emi / income : null,
      debtToAssets: savings + assets + owed > 0 ? (debt + owe) / (savings + assets + owed) : null,
      debtFreeMonths, stuck, remainingInterest
    };
  }
};
