# FinSight

FinSight is a simple, beginner-friendly place to learn about money, track spending and practise financial decisions safely.

## What it includes

- Finance lessons, a plain-language glossary and short knowledge checks.
- Budgeting, expense tracking, category limits, savings goals and monthly reports.
- Bill reminders, a financial calendar and net-worth snapshots.
- Money calculators for budgets, emergency savings, loan payments and example growth.
- Practice games and a simulated market using fictional companies and practice money.
- Finance headlines for India, the US, the UK and Japan.

## Privacy by design

- FinSight works without an account.
- Day-to-day records are saved in the browser on the user's device.
- Cloud saving is optional and requires the user to sign in and choose to upload.
- The app does not ask for date of birth, phone number, bank login details or card details.
- Downloaded backups are plain JSON files. They may contain money records, so users should keep them private.
- Users can delete the cloud copy or close their sign-in account from the Account area. Closing an account does not erase the separate local browser copy.
- The project does not sell personal financial data. The current version does not use advertising or analytics trackers.

Cloud data is stored in Supabase. The `public.user_finance_data` table has Row Level Security policies that restrict each signed-in user to their own row. Never put a Supabase secret or service-role key in browser code.

## Project structure

- `index.html` — the website and its client-side features.
- `news.json` — the latest collected finance headlines and feed status.
- `update_news.py` — collects and filters recent headlines.
- `.github/workflows/news.yml` — refreshes the news feed.
- `.github/workflows/validate.yml` — checks Python syntax, news data, lesson questions, privacy safeguards and inline JavaScript.
- `supabase/functions/delete-finsight-account/index.ts` — secured backend function for password-confirmed account closure.

## Development and release

The development work is kept on `cloud-sync-dev`. The live website is served from `main`. Do not merge or publish development changes until the browser test checklist is complete.

Automated checks are useful, but they do not replace testing sign-up, email confirmation, password reset, account closure, cloud sync, data isolation, backups, mobile layouts and accessibility in a real browser.

## Important limits

FinSight is an educational and personal tracking tool, not a bank, broker or financial adviser. The practice market uses fictional companies and simulated prices. Calculator results are examples based on user-entered assumptions; actual costs and investment returns can differ, and returns can be negative.
