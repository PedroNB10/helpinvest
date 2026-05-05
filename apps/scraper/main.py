from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from scraper import scrape_ticker
import asyncio

app = FastAPI(title="helpinvest-scraper", version="0.1.0")


class ScrapeRequest(BaseModel):
    ticker: str


class IndicatorData(BaseModel):
    ticker: str
    dividend_yield: float | None = None
    pe_ratio: float | None = None
    pb_ratio: float | None = None
    roe: float | None = None
    net_margin: float | None = None
    net_debt: float | None = None
    cagr_5y: float | None = None
    payout: float | None = None
    real_time_price: float | None = None
    source: str = "investidor10"


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/scrape", response_model=IndicatorData)
async def scrape(req: ScrapeRequest):
    ticker = req.ticker.upper().strip()
    try:
        data = await asyncio.to_thread(scrape_ticker, ticker)
        return IndicatorData(ticker=ticker, **data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
