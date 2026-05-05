from playwright.sync_api import sync_playwright
import re


def _parse_float(text: str | None) -> float | None:
    if not text:
        return None
    cleaned = (
        text.strip()
        .replace("R$", "")
        .replace("%", "")
        .replace(" ", "")
        .replace(".", "")
        .replace(",", ".")
    )
    try:
        return float(cleaned)
    except ValueError:
        return None


# Maps investidor10 labels → our field names (both ._card and .cell sections)
LABEL_MAP = {
    # top cards
    "DY": "dividend_yield",
    "P/L": "pe_ratio",
    "P/VP": "pb_ratio",
    "COTAÇÃO": "real_time_price",
    # .cell section — exact casing from page
    "Dividend Yield": "dividend_yield",
    "Payout": "payout",
    "Margem Líquida": "net_margin",
    "ROE": "roe",
    "Dívida Líquida / Ebitda": "net_debt",
    "CAGR Lucros 5 anos": "cagr_5y",
}


def scrape_ticker(ticker: str) -> dict:
    """
    Scrapes all indicators for a single B3 ticker from investidor10.
    Runs synchronously — call via asyncio.to_thread from async context.
    """
    url = f"https://investidor10.com.br/acoes/{ticker.lower()}/"
    result: dict = {k: None for k in set(LABEL_MAP.values())}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(
            user_agent=(
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
            ),
        )

        try:
            page.goto(url, wait_until="domcontentloaded", timeout=30_000)
            page.wait_for_timeout(2500)

            def extract_from(selector: str):
                for el in page.locator(selector).all():
                    text = el.inner_text(timeout=2000).strip()
                    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
                    if len(lines) < 2:
                        continue
                    label = lines[0]
                    value = lines[1]
                    field = LABEL_MAP.get(label) or LABEL_MAP.get(label.upper())
                    if field and result.get(field) is None:
                        result[field] = _parse_float(value)

            extract_from("._card")
            extract_from(".cell")

        finally:
            browser.close()

    return result
