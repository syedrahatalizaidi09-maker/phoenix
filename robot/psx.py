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
    from psxdata.scrapers.base import BaseScraper
except Exception as e:  # library missing in tests
    psxdata = None
    RealtimeScraper = None
    BaseScraper = None
    log.warning("psxdata not available: %s", e)

_TS = None
TS_OK = {"ok": None}


def timeseries_int(symbol: str) -> list:
    """Today's intraday ticks for a symbol or index: [[epoch_s, price, volume], ...] (empty on any failure)."""
    global _TS
    if BaseScraper is None or TS_OK["ok"] is False:
        return []
    try:
        if _TS is None:
            _TS = BaseScraper()
        r = _TS._request("GET", f"https://dps.psx.com.pk/timeseries/int/{symbol}")
        j = r.json()
        rows = j.get("data") if isinstance(j, dict) else j
        out = []
        for x in rows or []:
            if isinstance(x, (list, tuple)) and len(x) >= 2:
                try:
                    t = float(x[0]); t = t / 1000 if t > 1e11 else t
                    out.append([t, float(x[1]), float(x[2]) if len(x) > 2 and x[2] is not None else 0.0])
                except (TypeError, ValueError):
                    continue
        out.sort(key=lambda r: r[0])
        TS_OK["ok"] = True if out else TS_OK["ok"]
        return out
    except Exception as e:  # noqa: BLE001
        log.info("timeseries %s failed: %s", symbol, e)
        if TS_OK["ok"] is None:
            TS_OK["ok"] = False  # endpoint not usable from here: stop trying
        return []


def _safe(fn, *a, default=None, **k):
    for attempt in range(2):
        try:
            return fn(*a, **k)
        except Exception as e:  # noqa: BLE001
            log.warning("PSX call %s failed (try %d): %s", getattr(fn, "__name__", fn), attempt + 1, e)
            time.sleep(2)
    return default


LAST_BOARD_COLS: list = []
KNOWN: set = set()  # listed symbols (filled by the robot) to strip board suffixes like NC / XD / XB
SUFFIXES = ("XDXBXR", "XDXB", "XDXR", "XBXR", "XD", "XB", "XR", "XA", "NC", "WU", "SPOT")


def clean_symbol(sym: str) -> tuple[str, str]:
    sym = str(sym).strip().upper().split()[0] if str(sym).strip() else ""
    if not KNOWN or sym in KNOWN:
        return sym, ""
    for suf in SUFFIXES:
        if sym.endswith(suf) and sym[: -len(suf)] in KNOWN:
            return sym[: -len(suf)], suf
    return sym, ""


def _pick(cols, *keys, avoid=("bid", "offer", "ask", "vol")):
    for k in keys:
        for c in cols:
            if c == k:
                return c
    for k in keys:
        for c in cols:
            if k in c and not any(a in c for a in avoid):
                return c
    return None


def live_board() -> pd.DataFrame:
    """Live regular-market board: symbol, ldcp, open, high, low, current, change, change_pct, volume."""
    if RealtimeScraper is None:
        return pd.DataFrame()
    df = _safe(lambda: RealtimeScraper().fetch("REG", "main"), default=pd.DataFrame())
    if df is None or df.empty:
        return pd.DataFrame()
    try:
        df.columns = [str(c).strip().lower().replace(" ", "_").replace(".", "") for c in df.columns]
        cols = list(df.columns)
        LAST_BOARD_COLS[:] = cols
        sym = _pick(cols, "symbol", "scrip", "sym") or cols[0]
        mapping = {
            "current": _pick(cols, "current", "ltp", "last", "close", "price", "rate"),
            "ldcp": _pick(cols, "ldcp", "prev", "previous"),
            "open": _pick(cols, "open"), "high": _pick(cols, "high"), "low": _pick(cols, "low"),
            "change": _pick(cols, "change", avoid=("%", "pct", "percent")),
            "change_pct": _pick(cols, "change_pct", "change_%", "pct", "percent"),
            "volume": _pick(cols, "volume", avoid=("bid", "offer", "ask")),
            "bid": _pick(cols, "bid_price", "bid"), "bid_vol": _pick(cols, "bid_vol"),
            "ask": _pick(cols, "offer_price", "ask_price", "offer"), "ask_vol": _pick(cols, "offer_vol", "ask_vol"),
        }
        cs = [clean_symbol(x) for x in df[sym].astype(str)]
        out = pd.DataFrame({"symbol": [c[0] for c in cs], "flag": [c[1] for c in cs]})
        for k, c in mapping.items():
            out[k] = pd.to_numeric(df[c].astype(str).str.replace(",", "").str.replace("%", ""), errors="coerce") if c else float("nan")
        if out["current"].isna().all() and not out["ldcp"].isna().all() and not out["change"].isna().all():
            out["current"] = out["ldcp"] + out["change"]
        if out["ldcp"].isna().all() and not out["change"].isna().all():
            out["ldcp"] = out["current"] - out["change"]
        if out["ldcp"].isna().all() and not out["change_pct"].isna().all():
            out["ldcp"] = out["current"] / (1 + out["change_pct"] / 100)
        out = out.dropna(subset=["current"])
        out = out[out["current"] > 0]
        return out.drop_duplicates("symbol").set_index("symbol")
    except Exception as e:  # noqa: BLE001
        log.warning("live board parse failed: %s (cols=%s)", e, list(df.columns))
        return pd.DataFrame()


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
