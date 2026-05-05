#!/usr/bin/env bash
# Starts all services for local development in parallel.
# Requires setup.sh to have been run first.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

trap 'kill 0' EXIT

echo "▶ Ensuring Docker services are up..."
docker compose -f "$ROOT/docker-compose.yml" up -d

echo "▶ Starting Next.js..."
npm run dev --prefix "$ROOT/apps/web" &

echo "▶ Starting scraper API..."
cd "$ROOT/apps/scraper"
source .venv/bin/activate
uvicorn main:app --reload --port 8000 &

echo "▶ Starting queue worker..."
python worker.py &

wait
