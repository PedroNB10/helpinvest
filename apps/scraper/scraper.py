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


def scrape_ticker(ticker: str) -> dict:
    """
    Scrapes all indicators for a single ticker from investidor10.
    Runs synchronously — call via asyncio.to_thread from async context.
    """
    url = f"https://investidor10.com.br/acoes/{ticker}/"
    result: dict = {}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
            ),
            viewport={"width": 1280, "height": 800},
        )
        page = context.new_page()

        try:
            page.goto(url, wait_until="domcontentloaded", timeout=30_000)
            page.wait_for_timeout(2000)

            def get_cell(label: str) -> str | None:
                try:
                    # investidor10 uses a card-based layout; find cell by label text
                    cell = page.locator(f"[title='{label}']").first
                    return cell.inner_text(timeout=3000).strip()
                except Exception:
                    return None

            result = {
                "dividend_yield": _parse_float(get_cell("DY")),
                "pe_ratio": _parse_float(get_cell("P/L")),
                "pb_ratio": _parse_float(get_cell("P/VP")),
                "roe": _parse_float(get_cell("ROE")),
                "net_margin": _parse_float(get_cell("Margem Líquida")),
                "net_debt": _parse_float(get_cell("Dív. Líquida / EBITDA")),
                "cagr_5y": _parse_float(get_cell("CAGR LUCROS 5 ANOS")),
                "payout": _parse_float(get_cell("PAYOUT")),
                "real_time_price": _parse_float(get_cell("Preço Atual")),
            }
        finally:
            browser.close()

    return result
