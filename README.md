# Cosmoxyn Revenue — team web app

Read-only pages over the lead agent's MongoDB copy: Overview, Leads, Bid picks, All posts, Outreach (timeline + smart labels).
The data comes from MongoDB at run time; this repo holds no data and no secrets.

Vercel: Framework = Next.js. Environment variables: `MONGODB_URI` (read-only user), `MONGODB_DB=cosmoxyn_revenue`,
`SITE_PASSWORD` (team password) and `SESSION_SECRET` (random text that signs the login cookie). Without both, the site is
locked for everyone (fail closed). Login: `/login`, log out: button in the header (or `/logout`).
Freshness: the header shows "Updated X min ago" from `meta/last_sync` (written by `pipeline1/mongo_sync.py`); red after 15 min.
Local: `npm install && MONGODB_URI=... SITE_PASSWORD=... SESSION_SECRET=... npm run dev` (open http://localhost:3000).
Stages (2 Dec): every lead has one stage (Real lead, Contacted, Replied, Bounced, Bid only, On hold, Dropped, Not researched yet).
Research verdicts go into leads.db with `pipeline2/outreach/apply_verdicts.py` (safe to re-run, backup first); `mongo_sync.py`
adds the events and the scheduled emails (`final_send_*.json`) and copies `stage`, `research`, `outbound[]` to MongoDB.
