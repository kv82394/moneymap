# MoneyMap — monthly money tracker (PWA)

Track income, loan EMIs, fixed expenses, savings (stocks, MF/SIP, FD, RD, PPF…), assets and net worth.
Anyone can open the link and install it on their phone like an app. It works offline, and each person's data stays on their own device.

## Features
- **Left to spend**: income − EMIs − fixed expenses − RD/SIP − day-to-day spends, plus a per-day allowance for the rest of the month.
- **Income**: regular (every month) or one-time (bonus or gift for a single month).
- **Loans**: amount left, EMI and rate. Shows months to close, payoff date, interest still to pay, and the interest/principal split of each EMI. *Mark EMI paid* lowers the balance. The prepayment calculator shows the interest and months you would save.
- **Fixed expenses** with due-date reminders, **daily spends** and **category budgets** (warning at 80%, alert at 100%).
- **Savings**: Stock, Mutual Fund/SIP, FD, RD, PPF/EPF/NPS, Gold and more, with gain/loss and maturity reminders.
- **Assets**: property, land, car, bike, gold and more.
- **Summary**: net worth, total debt vs. savings, EMI-to-income ratio, savings rate and debt-free date.
- Currency you can choose, 4-digit PIN lock, JSON backup/restore, CSV export, dark mode.

## Run locally
```bash
cd moneymap && python3 -m http.server 8765
```
Then open http://localhost:8765.

## Publish on GitHub Pages (free)
1. Create an empty public repo on GitHub named `moneymap`.
2. From this folder:
```bash
git init && git add . && git commit -m "MoneyMap PWA"
```
```bash
git branch -M main && git remote add origin https://github.com/<your-username>/moneymap.git && git push -u origin main
```
3. On GitHub, go to **Settings → Pages → Source: Deploy from a branch → main / (root)** and save.
4. After about a minute the app is live at `https://<your-username>.github.io/moneymap/`. Share that link.

**Updating:** after you change any file, bump `VERSION` in `sw.js` (for example `moneymap-v2`) and push. Installed apps pick up the update on their next launch while online.

## Install on a phone
- **Android (Chrome):** open the link and tap **Install** in the app, or use **⋮ → Install app**.
- **iPhone (Safari):** open the link, tap **Share → Add to Home Screen**.

## Project layout
| File | Purpose |
|---|---|
| `index.html` | App shell, tab bar, dialogs |
| `styles.css` | Mobile-first styles, light and dark |
| `js/store.js` | Storage layer (localStorage today; swap the backend for the cloud later) |
| `js/calc.js` | All money maths: free-to-spend, loan payoff, prepayment, totals |
| `js/app.js` | Screens, forms, charts, PIN lock, backup/export |
| `sw.js`, `manifest.webmanifest`, `icons/` | What makes it installable and offline |

## Moving to cloud + login later
All reads and writes go through `Store` in `js/store.js`. To add sync:
1. Add Firebase Auth or Supabase Auth (Google / email login).
2. Write a `CloudBackend` with the same `load()`, `save(data)` and `clear()` methods, storing the state per user ID.
3. Set `Store.backend = CloudBackend` after login. Keep `LocalBackend` as an offline cache if you like.

No UI code needs to change.
