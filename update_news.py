#!/usr/bin/env python3
"""Collect recent, country-specific market headlines for FinSight."""
import html
from html.parser import HTMLParser
import json
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

OUTPUT = Path("news.json")
MAX_AGE_HOURS = 72
MAX_ITEMS = 8

# Keep the feed focused on financial reporting, not unrelated stories or stock tips.
FINANCE_TERMS = (
    "stock", "stocks", "share", "shares", "equity", "equities", "bond", "bonds",
    "bank", "banks", "banking", "interest rate", "inflation", "economy",
    "economic", "ipo", "fund", "funds", "currency", "currencies", "forex",
    "trading", "investment", "investments", "investor", "investors",
    "earnings", "profit", "profits", "dividend", "dividends", "commodity",
    "commodities", "oil prices", "gold prices", "gdp", "finance", "financial",
)
MARKET_CONTEXT = (
    "stock market", "share market", "financial market", "capital market",
    "bond market", "equity market", "currency market", "market index",
    "market rally", "market falls", "market rises", "market closes",
    "market gains", "market losses", "market trading", "market volatility",
    "market sell-off", "market selloff", "market outlook", "market cap",
    "market value", "market price", "market sentiment", "market performance",
    "market correction", "market crash", "market breadth", "markets rally",
    "markets fall", "markets rise", "markets gain", "markets lose",
    "markets close", "markets open",
)
ADVICE_PHRASES = (
    "stocks to buy", "stock to buy", "shares to buy", "share to buy",
    "stock tips", "share tips", "stocks to watch", "shares to watch",
    "top stocks", "stock picks", "share picks", "analyst recommends",
    "brokerage recommends", "buy call", "sell call", "buy rating",
    "sell rating", "buy or sell", "should you buy", "multibagger",
    "stop-loss", "stop loss", "price target", "target price", "buy now",
    "best stocks to buy", "could rise", "will rise", "gives 5 stocks",
)

def relevant_market_article(country, title, description):
    text = clean(f"{title} {description}").lower()
    if any(phrase in text for phrase in ADVICE_PHRASES):
        return False
    return any(re.search(r"\\b" + re.escape(term) + r"\\b", text) for term in FINANCE_TERMS) or any(
        phrase in text for phrase in MARKET_CONTEXT
    )
TIMEOUT = 20
ARTICLE_TIMEOUT = 7

MARKETS = {
    "India": ("en-IN", "IN", "IN:en", [
        '(Nifty OR Sensex OR NSE OR BSE) (stock market OR shares OR stocks) when:3d',
        '(Nifty OR Sensex OR NSE OR BSE) (site:reuters.com OR site:economictimes.indiatimes.com OR site:moneycontrol.com OR site:business-standard.com OR site:livemint.com) when:3d']),
    "USA": ("en-US", "US", "US:en", [
        '("S&P 500" OR Nasdaq OR Dow OR NYSE) (stock market OR shares OR stocks) when:3d',
        '("S&P 500" OR Nasdaq OR Dow OR NYSE) (site:reuters.com OR site:cnbc.com OR site:marketwatch.com OR site:wsj.com OR site:apnews.com) when:3d']),
    "UK": ("en-GB", "GB", "GB:en", [
        '("FTSE 100" OR "London Stock Exchange" OR "Bank of England") (stocks OR shares OR markets) when:3d',
        '("FTSE 100" OR "London Stock Exchange" OR "Bank of England") (site:reuters.com OR site:ft.com OR site:bbc.co.uk OR site:theguardian.com OR site:cityam.com) when:3d']),
    "Japan": ("en-US", "JP", "JP:en", [
        '("Nikkei 225" OR TOPIX OR "Tokyo Stock Exchange") (stocks OR shares OR markets) when:3d',
        '("Nikkei 225" OR TOPIX OR "Tokyo Stock Exchange") (site:reuters.com OR site:asia.nikkei.com OR site:japantimes.co.jp OR site:english.kyodonews.net) when:3d']),
}

def utc_now():
    return datetime.now(timezone.utc)

def iso(value):
    return value.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

def parse_date(value):
    if not value:
        return None
    try:
        result = parsedate_to_datetime(value)
        if result.tzinfo is None:
            result = result.replace(tzinfo=timezone.utc)
        return result.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        return None

def clean(value):
    return re.sub(r"\s+", " ", value or "").strip()

class MetaDescriptionParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.description = ""
    def handle_starttag(self, tag, attrs):
        if tag.lower() != "meta" or self.description:
            return
        values = {str(k).lower(): str(v) for k, v in attrs if k and v}
        key = (values.get("name") or values.get("property") or "").lower()
        if key in ("description", "og:description", "twitter:description"):
            self.description = clean(html.unescape(values.get("content", "")))

def fetch_article_description(url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; FinSightNews/1.0)",
        "Accept": "text/html,application/xhtml+xml"})
    try:
        with urllib.request.urlopen(request, timeout=ARTICLE_TIMEOUT) as response:
            content_type = response.headers.get("Content-Type", "")
            if "html" not in content_type.lower():
                return ""
            page = response.read(1024 * 1024).decode("utf-8", errors="replace")
        parser = MetaDescriptionParser()
        parser.feed(page)
        return parser.description[:700]
    except Exception:
        return ""

def fetch_country(country, settings, now):
    hl, gl, ceid, queries = settings
    cutoff = now - timedelta(hours=MAX_AGE_HOURS)
    rows, seen, errors = [], set(), []
    for query_text in queries:
        params = urllib.parse.urlencode({"q": query_text, "hl": hl, "gl": gl, "ceid": ceid})
        url = "https://news.google.com/rss/search?" + params
        request = urllib.request.Request(url, headers={
            "User-Agent": "Mozilla/5.0 (compatible; FinSightNews/1.0)",
            "Accept": "application/rss+xml, application/xml, text/xml"})
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
                root = ET.fromstring(response.read())
            for item in root.findall(".//item"):
                title = clean(item.findtext("title"))
                link = clean(item.findtext("link"))
                published = parse_date(clean(item.findtext("pubDate")))
                source = item.find("source")
                publisher = clean(source.text if source is not None else "")
                description = clean(html.unescape(re.sub(r"<[^>]+>", " ", item.findtext("description") or "")))
                if not description or re.sub(r"[^a-z0-9]+", " ", description.lower()).strip() == re.sub(r"[^a-z0-9]+", " ", title.lower()).strip():
                    description = fetch_article_description(link)
                if not title or not link.startswith("https://") or not published:
                    continue
                if published < cutoff or published > now + timedelta(hours=6):
                    continue
                if not relevant_market_article(country, title, description):
                    continue
                fingerprint = re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()
                if fingerprint in seen:
                    continue
                seen.add(fingerprint)
                rows.append([title, iso(published), link, publisher, description[:700]])
        except Exception as exc:
            errors.append(str(exc)[:180])
    rows.sort(key=lambda row: row[1], reverse=True)
    if not rows:
        raise RuntimeError("; ".join(errors) if errors else "No verifiable recent articles returned")
    return rows[:MAX_ITEMS], errors

def load_previous():
    try:
        data = json.loads(OUTPUT.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}

def main():
    now = utc_now()
    previous = load_previous()
    previous_meta = previous.get("_meta", {}).get("countries", {})
    output, statuses = {}, {}
    for country, settings in MARKETS.items():
        try:
            rows, errors = fetch_country(country, settings, now)
            output[country] = rows
            statuses[country] = {
                "status": "fresh", "updated_at": iso(now), "count": len(rows),
                "message": "Recent headlines collected successfully.",
                "warning": "One search feed failed; results came from the other feed." if errors else None}
            print(f"{country}: {len(rows)} recent headlines")
        except Exception as exc:
            cutoff = now - timedelta(hours=MAX_AGE_HOURS)
            retained = []
            for row in previous.get(country, []):
                if not isinstance(row, list) or len(row) < 3:
                    continue
                published = parse_date(row[1])
                if published and cutoff <= published <= now + timedelta(hours=6):
                    retained.append(row[:5])
            retained.sort(key=lambda row: row[1], reverse=True)
            output[country] = retained[:MAX_ITEMS]
            old = previous_meta.get(country, {})
            statuses[country] = {
                "status": "stale" if retained else "unavailable",
                "updated_at": old.get("updated_at"),
                "count": len(output[country]),
                "message": "Refresh failed; recent cached headlines are shown." if retained else "No verified recent headlines are available.",
                "error": str(exc)[:240]}
            print(f"{country}: refresh failed: {exc}")
        time.sleep(0.25)
    output["_meta"] = {
        "generated_at": iso(now), "max_age_hours": MAX_AGE_HOURS,
        "countries": statuses,
        "note": "Publication timestamps come from RSS items; generated_at is the feed-file refresh time."}
    temporary = OUTPUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(OUTPUT)

if __name__ == "__main__":
    main()
