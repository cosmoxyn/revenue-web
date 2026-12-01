# Cosmoxyn Revenue — team web app

Read-only pages over the lead agent's MongoDB copy: Overview, Leads, Bid picks, All posts.
The data comes from MongoDB at run time; this repo holds no data and no secrets.

Vercel: Framework = Next.js. Environment variables: `MONGODB_URI` (read-only user), `MONGODB_DB=cosmoxyn_revenue`.
Local: `npm install && MONGODB_URI=... npm run dev`.
