#!/usr/bin/env bash
set -e

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "▶ Starting Postgres + Redis..."
docker compose -f "$ROOT/docker-compose.yml" up -d

echo "▶ Waiting for Postgres to be ready..."
until docker compose -f "$ROOT/docker-compose.yml" exec -T postgres \
  pg_isready -U helpinvest -d helpinvest -q; do
  sleep 1
done

echo "▶ Copying .env..."
if [ ! -f "$ROOT/.env" ]; then
  cp "$ROOT/.env.example" "$ROOT/.env"
  echo "  Created .env — fill in GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET before running the app."
else
  echo "  .env already exists, skipping."
fi

echo "▶ Installing web dependencies..."
npm install --prefix "$ROOT"

echo "▶ Installing Prisma and running migrations..."
npm install --prefix "$ROOT/packages/db"
cd "$ROOT/packages/db"
npx prisma generate
npx prisma migrate dev --name init
# Sync the generated client to root node_modules so the web app picks it up
cp -rf "$ROOT/packages/db/node_modules/.prisma/client/"* "$ROOT/node_modules/.prisma/client/"

echo "▶ Setting up Python virtualenv for scraper..."
cd "$ROOT/apps/scraper"
python3 -m venv .venv
source .venv/bin/activate
pip install -q -r requirements.txt
playwright install chromium --with-deps

echo ""
echo "✅ Setup complete! Now run:"
echo ""
echo "  1. npm run dev                        # Next.js frontend"
echo "  2. cd apps/scraper && source .venv/bin/activate && uvicorn main:app --reload  # Scraper API"
echo "  3. cd apps/scraper && source .venv/bin/activate && python worker.py           # Queue worker"
