# helpinvest

Track Brazilian stocks and get notified when they hit your target price.

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript + Tailwind CSS |
| Auth | Auth.js v5 (Google OAuth) |
| Database | PostgreSQL 16 via Docker |
| Queue | Redis 7 via Docker + rq |
| Scraper | FastAPI + Playwright (Python 3.12) |
| ORM | Prisma 6 |

## Prerequisites

- Node.js 20+
- Python 3.12 (via [asdf](https://asdf-vm.com/) or [pyenv](https://github.com/pyenv/pyenv))
- Docker + Docker Compose
- A Google OAuth app with credentials (see below)

## 1. Google OAuth setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials**
2. Create an OAuth 2.0 Client ID (Web application)
3. Add `http://localhost:3000/api/auth/callback/google` as an Authorized redirect URI
4. Copy the **Client ID** and **Client Secret**

## 2. Environment variables

Copy the example file and fill in your Google credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```env
# Database (Docker — do not change unless you edit docker-compose.yml)
DATABASE_URL=postgresql://helpinvest:helpinvest@localhost:5433/helpinvest

# Redis (Docker)
REDIS_URL=redis://localhost:6379

# Auth.js — generate a secret with: openssl rand -base64 32
AUTH_SECRET=<your-secret>
AUTH_URL=http://localhost:3000

# Google OAuth
GOOGLE_CLIENT_ID=<your-client-id>
GOOGLE_CLIENT_SECRET=<your-client-secret>
```

## 3. First-time setup

Run once to install dependencies, run DB migrations, and set up the Python virtualenv:

```bash
bash scripts/setup.sh
```

This script:
- Starts Postgres + Redis containers
- Runs `npm install` for the monorepo
- Runs Prisma migrations
- Creates the scraper virtualenv and installs Playwright

## 4. Running the app

After setup, start everything with:

```bash
bash scripts/dev.sh
```

This starts three processes in parallel:
- **Next.js** on http://localhost:3000
- **Scraper API** (FastAPI) on http://localhost:8000
- **Queue worker** (rq) consuming Redis jobs

Open http://localhost:3000/login and click **Continue with Google**.

## 5. Running services individually

If you prefer to run each piece separately (e.g., for separate terminal tabs):

```bash
# Terminal 1 — Docker (Postgres + Redis)
docker compose up

# Terminal 2 — Next.js
npm run dev

# Terminal 3 — Scraper API
cd apps/scraper && source .venv/bin/activate && uvicorn main:app --reload --port 8000

# Terminal 4 — Queue worker
cd apps/scraper && source .venv/bin/activate && python worker.py
```

## 6. Database migrations

After changing `packages/db/prisma/schema.prisma`:

```bash
cd packages/db
npx prisma migrate dev --name <describe-change>
```

To inspect the database in a GUI:

```bash
cd packages/db
npx prisma studio
```

## 7. Scraper health check

```bash
curl http://localhost:8000/health
# {"status":"ok"}

curl -X POST http://localhost:8000/scrape -H "Content-Type: application/json" -d '{"ticker":"PETR4"}'
# {"dividend_yield":6.39,"pe_ratio":5.77,...}
```

## Project structure

```
helpinvest/
├── apps/
│   ├── web/          # Next.js app
│   └── scraper/      # FastAPI + Playwright scraper
├── packages/
│   └── db/           # Prisma schema + migrations
├── scripts/
│   ├── setup.sh      # One-time setup
│   └── dev.sh        # Start all services
├── docker-compose.yml
└── .env              # Local environment variables (not committed)
```
