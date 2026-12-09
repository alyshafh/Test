# Unleashed New Business Command Centre

A working business-development application for Unleashed Solutions — track
prospects, sales pipeline, activities and progress against 2027 targets.

This is **Phase 1 (Working Foundation)**. It is a real, working application
(not a mock-up): everything you add, edit or delete is saved to a database
on your computer.

## What's included in this phase

- **Dashboard** — current MRR, GP, new customers, meetings vs. your 2027
  targets, with charts and colour-coded status (green/amber/red)
- **Prospects** — add, edit, search, filter and archive prospects; a
  Kanban board to drag prospects through stages
- **Sales Pipeline** — track opportunities (value, estimated MRR/GP,
  probability, stage) with pipeline summary totals
- **Activities** — log LinkedIn messages, calls, meetings etc.
- **Settings** — edit the 2027 monthly targets yourself, no code changes
  needed; remove the sample data with one click
- **Coming soon stubs** — Weekly Planner, Marketing Hub, AI Business
  Advisor and Reports are in the navigation menu but not yet built
  (planned for later phases)

The app comes pre-loaded with **sample data** so you can see how it works.
Every sample record is labelled `[SAMPLE]`. You can remove it all at any
time from the Settings page (or the banner at the top of every page).

## Technology used (and why)

- **Frontend:** React + TypeScript + Tailwind CSS — a modern, widely
  supported way to build a fast, responsive web interface
- **Backend:** Node.js + Express + TypeScript — a simple, reliable server
  that handles saving/loading your data and enforces basic rules (e.g.
  an organisation name is required)
- **Database:** SQLite — a single file on your computer, no separate
  database software to install. It's the recommended way to build and
  test an app like this before optionally moving to a bigger database
  (e.g. PostgreSQL) when the app is hosted online for multiple users
- **Charts:** Recharts — a standard charting library for React

## Running the app on your computer

You need **Node.js** installed (version 22 or later recommended). If you
don't have it, download it from https://nodejs.org (choose the "LTS"
version) and install it like any other application.

Once Node.js is installed, open a terminal in this project folder and run:

### 1. Install the backend (one-off)

```
cd server
npm install
cp .env.example .env
npm run seed
```

`npm run seed` creates the database file and loads the 2027 targets plus
the labelled sample data. You only need to do this once (re-running it
is safe — it won't duplicate the sample data).

### 2. Start the backend

```
npm run dev
```

Leave this running. It starts the server that saves and loads your data,
available at http://localhost:4000.

### 3. Install and start the frontend (in a second terminal)

```
cd client
npm install
npm run dev
```

This starts the web interface. Open the address it shows you — normally:

**http://localhost:5173**

You should see the Command Centre dashboard. Leave both terminals running
while you use the app; closing them stops it.

### Removing the sample data

Go to **Settings** and click **"Remove all sample data"**, or run:

```
cd server
npm run clear-sample-data
```

## Configuration you may want to complete

- `server/.env` — copied from `.env.example`. You can change the `PORT`
  if 4000 is already used by something else on your computer.
- No login/authentication is included yet. This is fine while the app
  runs only on your own computer, but **it must not be put on the
  internet without adding a login and a security review first** (this is
  called out in the original requirements and will be addressed before
  any public hosting).

## What's deferred to later phases

The navigation includes four "Coming soon" placeholder pages. These are
intentionally not built yet, and will be added in later phases per the
original project plan:

- **Phase 2** — MRR/GP reporting, conversion rates, pipeline analysis and
  performance charts (Reports)
- **Phase 3** — Marketing calendar, campaign tracking, weekly planner and
  follow-up reminders (Weekly Planner, Marketing Hub)
- **Phase 4** — AI Business Advisor: automatic analysis of your recorded
  data, trend spotting and weekly recommendations
- **Phase 5** — Optional Microsoft 365 integrations (Outlook, Calendar,
  Planner), only once properly authenticated and approved

## Developer notes

- Backend automated tests: `cd server && npm test` (14 tests covering the
  core API)
- Backend code: `server/src` (Express + SQLite)
- Frontend code: `client/src` (React + TypeScript + Tailwind)
- Database file: `server/data/command-centre.sqlite3` (not committed to
  git — it's your local data)
