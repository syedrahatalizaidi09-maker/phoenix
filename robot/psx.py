"""PSX data access for the Phoenix robot.

Everything that talks to dps.psx.com.pk lives here, behind small functions
that never raise: on any failure they log and return an empty result, so one
broken PSX page never stops the rest of the robot.

Uses the open-source `psxdata` library (handles PSX's request token and
HTML tables).
"""
from __future__ import annotations

import logging
import time

import pandas as pd

log = logging.getLogger("phoenix.psx")

try:
    import psxdata
    from psxdata.scrapers.realtime import RealtimeScraper
except Exception as e:  # library missing in tests
    psxdata = None
    RealtimeScraper = None
    log.warning("psxdata not available: %s", e)


def _safe(fn, *a, default=None, **k):
    for attempt in range(2):
        try:
            return fn(*a, **k)
        except Exception as e:  # noqa: BLE001
            log.warning("PSX call %s failed (try %d): %s", getattr(fn, "__name__", fn), attempt + 1, e)
            time.sleep(2)
    return default


def live_board() -> pd.DataFrame:
    """Live regular-market board: symbol, ldcp, open, high, low, current, change, change_pct, volume."""
    if RealtimeScraper is None:
        return pd.DataFrame()
    df = _safe(lambda: RealtimeScraper().fetch("REG", "main"), default=pd.DataFrame())
    if df is None or df.empty:
        return pd.DataFrame()
    df.columns = [str(c).strip().lower() for c in df.columns]
    if "current" not in df.columns and "price" in df.columns:
        df["current"] = df["price"]
    for c in ("ldcp", "open", "high", "low", "current", "change", "change_pct", "volume"):
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")
    df["symbol"] = df["symbol"].astype(str).str.strip().str.upper()
    return df.dropna(subset=["current"]).drop_duplicates("symbol").set_index("symbol")


def screener() -> pd.DataFrame:
    """PSX screener: sector, market_cap, price, pe_ratio, dividend_yield, free_float, volume_avg_30d, change_1y_pct."""
    if psxdata is None:
        return pd.DataFrame()
    df = _safe(psxdata.screener, cache=False, default=pd.DataFrame())
    if df is None or df.empty or "symbol" not in df.columns:
        return pd.DataFrame()
    df["symbol"] = df["symbol"].astype(str).str.strip().str.upper()
    for c in ("market_cap", "price", "pe_ratio", "dividend_yield", "free_float", "volume_avg_30d", "change_1y_pct"):
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce").astype("float64")
    return df.drop_duplicates("symbol").set_index("symbol")


def symbols() -> pd.DataFrame:
    """All listed symbols with name and sector_name."""
    if psxdata is None:
        return pd.DataFrame()
    df = _safe(psxdata.symbols, cache=False, default=pd.DataFrame())
    if df is None or df.empty:
        return pd.DataFrame()
    df["symbol"] = df["symbol"].astype(str).str.strip().str.upper()
    return df.drop_duplicates("symbol").set_index("symbol")


def index_members(name: str) -> list[str]:
    if psxdata is None:
        return []
    out = _safe(psxdata.tickers, index=name, cache=False, default=[])
    return [str(s).strip().upper() for s in (out or [])]


def index_table(name: str) -> pd.DataFrame:
    if psxdata is None:
        return pd.DataFrame()
    df = _safe(psxdata.indices, name, cache=False, default=pd.DataFrame())
    return df if df is not None else pd.DataFrame()


def sectors() -> pd.DataFrame:
    if psxdata is None:
        return pd.DataFrame()
    df = _safe(psxdata.sectors, cache=False, default=pd.DataFrame())
    return df if df is not None else pd.DataFrame()


def history(symbol: str) -> pd.DataFrame:
    """Full daily OHLCV history for one symbol (date, open, high, low, close, volume)."""
    if psxdata is None:
        return pd.DataFrame()
    df = _safe(psxdata.stocks, symbol, cache=False, default=pd.DataFrame())
    if df is None or df.empty:
        return pd.DataFrame()
    df = df[["date", "open", "high", "low", "close", "volume"]].copy()
    df["date"] = pd.to_datetime(df["date"])
    return df.dropna(subset=["close"]).sort_values("date").drop_duplicates("date")


def filings() -> pd.DataFrame:
    """Financial report filings list (symbol, year, type, period_ended, posting_date, posting_time, document)."""
    if psxdata is None:
        return pd.DataFrame()
    df = _safe(psxdata.fundamentals, cache=False, default=pd.DataFrame())
    return df if df is not None else pd.DataFrame()
