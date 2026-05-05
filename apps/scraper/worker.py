"""
Background worker — pulls scrape jobs from Redis queue and writes
results to Postgres indicator_snapshots table.

Run with: python worker.py
"""

import os
import time
import json
import redis
import psycopg2
from datetime import datetime
from dotenv import load_dotenv
from scraper import scrape_ticker

load_dotenv()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
DATABASE_URL = os.getenv("DATABASE_URL")
QUEUE_NAME = "scrape_jobs"
RESULT_TTL = 900  # 15 min cache in Redis

r = redis.from_url(REDIS_URL)


def get_db():
    return psycopg2.connect(DATABASE_URL)


def save_snapshot(conn, ticker: str, data: dict):
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO "IndicatorSnapshot"
              (id, ticker, source, "fetchedAt",
               "dividendYield", "peRatio", "pbRatio", roe,
               "netMargin", "netDebt", cagr5y, payout, "realTimePrice")
            VALUES
              (gen_random_uuid(), %s, 'investidor10', %s,
               %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                ticker,
                datetime.utcnow(),
                data.get("dividend_yield"),
                data.get("pe_ratio"),
                data.get("pb_ratio"),
                data.get("roe"),
                data.get("net_margin"),
                data.get("net_debt"),
                data.get("cagr_5y"),
                data.get("payout"),
                data.get("real_time_price"),
            ),
        )
        conn.commit()


def process_job(ticker: str):
    print(f"[worker] Scraping {ticker}...")
    data = scrape_ticker(ticker)
    print(f"[worker] Done {ticker}: {data}")

    # Cache in Redis for deduplication (skip re-scrape if fresh)
    cache_key = f"snapshot:{ticker}"
    r.setex(cache_key, RESULT_TTL, json.dumps(data))

    conn = get_db()
    try:
        save_snapshot(conn, ticker, data)
    finally:
        conn.close()


def run():
    print(f"[worker] Listening on queue '{QUEUE_NAME}'...")
    conn = get_db()
    conn.close()  # verify DB connection on startup

    while True:
        job = r.blpop(QUEUE_NAME, timeout=5)
        if job is None:
            continue

        _, payload = job
        try:
            data = json.loads(payload)
            ticker = data["ticker"].upper()

            # Skip if we have a fresh snapshot cached
            if r.exists(f"snapshot:{ticker}"):
                print(f"[worker] Skipping {ticker} — cached")
                continue

            process_job(ticker)

        except Exception as e:
            print(f"[worker] Error processing job: {e}")
            time.sleep(2)


if __name__ == "__main__":
    run()
