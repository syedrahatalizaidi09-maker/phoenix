"""Phoenix helpers: storage, sectors, notifications, AI writer, news, flows, holdings sync, tracker."""
from __future__ import annotations

import email.utils
import html
import io
import json
import logging
import os
import re
import time
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import requests

log = logging.getLogger("phoenix.extras")
PKT = timezone(timedelta(hours=5))
UA = {"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36"}
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


def now() -> datetime:
    return datetime.now(PKT)


# ----------------------------------------------------------------- store
def load(name: str, default):
    p = DATA / name
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return default


def save(name: str, obj) -> None:
    p = DATA / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), default=str), encoding="utf-8")


# --------------------------------------------------------------- sectors
_SECTOR_RULES = [
    ("inv.", "Inv/Securities"), ("securit", "Inv/Securities"), ("modaraba", "Modaraba"), ("leasing", "Leasing"),
    ("bank", "Banks"), ("exploration", "E&P"), ("marketing", "OMC"), ("cement", "Cement"),
    ("fertili", "Fertilizer"), ("power", "Power"), ("technology", "Tech"), ("automobile", "Auto"),
    ("auto", "Auto"), ("textile", "Textile"), ("pharma", "Pharma"), ("engineering", "Engineering"),
    ("steel", "Engineering"), ("refiner", "Refinery"), ("chemical", "Chemical"), ("food", "Food"),
    ("insurance", "Insurance"), ("securit", "Inv/Securities"), ("inv.", "Inv/Securities"),
    ("glass", "Glass"), ("paper", "Paper"), ("sugar", "Sugar"), ("cable", "Cable/Elec"),
    ("electrical", "Cable/Elec"), ("tobacco", "Tobacco"), ("leasing", "Leasing"), ("modaraba", "Modaraba"),
    ("transport", "Transport"), ("real estate", "Real Estate"), ("property", "Real Estate"),
    ("vanaspati", "Food"), ("leather", "Leather"), ("all other", "Others"), ("miscell", "Others"),
]


def short_sector(name) -> str:
    n = str(name or "").lower()
    for k, v in _SECTOR_RULES:
        if k in n:
            return v
    return (str(name).title()[:16] if name else "Others")


# ---------------------------------------------------------------- notify
def ntfy(title: str, msg: str, priority: int = 3, tags: str = "", click: str = "") -> bool:
    topic = os.environ.get("NTFY_TOPIC", "").strip()
    if not topic:
        return False
    server = os.environ.get("NTFY_SERVER", "https://ntfy.sh").rstrip("/")
    headers = {"Title": title.encode("utf-8"), "Priority": str(priority)}
    if tags:
        headers["Tags"] = tags
    if click:
        headers["Click"] = click
    try:
        r = requests.post(f"{server}/{topic}", data=msg.encode("utf-8"), headers=headers, timeout=15)
        return r.ok
    except Exception as e:  # noqa: BLE001
        log.warning("ntfy failed: %s", e)
        return False


# -------------------------------------------------------------------- AI
SYSTEM = ("Tum Phoenix ho, Pakistan Stock Exchange (PSX) ke liye ek imandar market analyst. "
          "Hamesha Roman Urdu (English letters) mein likho, aasaan alfaz mein, chhote jumlay. "
          "Sirf diye gaye data par baat karo; jo data mein nahi woh mat ghado. "
          "Kal ke baare mein 'imkaan' ki zubaan use karo, kabhi guarantee mat do. "
          "Aakhir mein koi disclaimer mat likho, app khud dikhati hai.")


def ai_write(task: str, context: dict, max_words: int = 160) -> str | None:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    models = [m for m in [os.environ.get("GEMINI_MODEL", "").strip(), "gemini-3.5-flash-lite",
                          "gemini-3.5-flash", "gemini-2.5-flash"] if m]
    prompt = (f"{task}\nZyada se zyada {max_words} alfaz.\n\nDATA (JSON):\n"
              + json.dumps(context, ensure_ascii=False, default=str)[:24000])
    body = {"systemInstruction": {"parts": [{"text": SYSTEM}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.4, "maxOutputTokens": 900}}
    for m in models:
        try:
            r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent",
                              headers={"x-goog-api-key": key, "Content-Type": "application/json"},
                              json=body, timeout=60)
            if r.status_code == 404:
                continue
            r.raise_for_status()
            parts = r.json()["candidates"][0]["content"]["parts"]
            txt = "".join(p.get("text", "") for p in parts).strip()
            if txt:
                return txt
        except Exception as e:  # noqa: BLE001
            log.warning("AI model %s failed: %s", m, e)
    return None


# ------------------------------------------------------------------ news
NEWS_FEEDS = [
    "https://news.google.com/rss/search?q=PSX+OR+%22Pakistan+Stock+Exchange%22+OR+KSE-100&hl=en-PK&gl=PK&ceid=PK:en",
    "https://news.google.com/rss/search?q=Pakistan+economy+SBP+OR+IMF+OR+petrol+OR+budget&hl=en-PK&gl=PK&ceid=PK:en",
    "https://www.dawn.com/feeds/business",
]
SECTOR_WORDS = {
    "Banks": ["bank", "banking", "policy rate", "interest rate", "kibor", "deposit", "advances", "sbp"],
    "E&P": ["exploration", "oil and gas", "ogdc", "ogdcl", "pakistan petroleum", "mari ", "crude", "gas discovery", "reko diq"],
    "OMC": ["petrol", "diesel", "omc", "pso", "fuel price", "hsd"],
    "Cement": ["cement", "construction", "psdp", "coal price"],
    "Fertilizer": ["fertilizer", "fertiliser", "urea", "dap", "engro fert", "fauji fert"],
    "Power": ["power sector", "electricity", "ipp", "circular debt", "tariff", "k-electric", "hubco"],
    "Tech": ["it export", "technology", "software", "systems ltd", "telecom", "trg"],
    "Auto": ["auto sales", "car ", "vehicle", "indus motor", "honda", "suzuki", "tractor"],
    "Textile": ["textile", "cotton", "apparel"],
    "Pharma": ["pharma", "drug price", "medicine"],
    "Engineering": ["steel", "iron"],
    "Refinery": ["refinery", "refining"],
}
MARKET_WORDS = ["imf", "budget", "tax", "cgt", "inflation", "cpi", "rupee", "dollar", "reserves", "rating",
                "moody", "fitch", "s&p", "war", "attack", "election", "kse-100", "kse100", "stock exchange", "psx"]
POS = ["surge", "gain", "gains", "rise", "rises", "jump", "record", "approve", "approved", "rally", "boost", "inflow",
       "cut", "eases", "upgrade", "profit up", "higher", "bullish", "growth", "beats", "dividend"]
NEG = ["fall", "falls", "drop", "plunge", "decline", "slump", "hike", "attack", "default", "loss", "outflow",
       "crisis", "downgrade", "lower", "bearish", "selling pressure", "tension", "war", "strike", "shortfall"]


def _parse_date(s):
    try:
        return email.utils.parsedate_to_datetime(s).astimezone(PKT)
    except Exception:
        return now()


def fetch_news(universe_names: dict) -> list[dict]:
    items = []
    for url in NEWS_FEEDS:
        try:
            r = requests.get(url, headers=UA, timeout=20)
            root = ET.fromstring(r.content)
            for it in root.iter("item"):
                title = html.unescape((it.findtext("title") or "").strip())
                if not title:
                    continue
                link = (it.findtext("link") or "").strip()
                src = it.findtext("source") or urllib.parse.urlparse(link).netloc.replace("www.", "")
                items.append({"title": title, "link": link, "src": src, "t": _parse_date(it.findtext("pubDate")).isoformat()})
        except Exception as e:  # noqa: BLE001
            log.warning("news feed failed %s: %s", url[:60], e)
    seen, out = set(), []
    cutoff = now() - timedelta(days=3)
    for n in sorted(items, key=lambda x: x["t"], reverse=True):
        key = re.sub(r"\W+", "", n["title"].lower())[:70]
        if key in seen or datetime.fromisoformat(n["t"]) < cutoff:
            continue
        seen.add(key)
        n.update(news_impact(n["title"], universe_names))
        if n["sectors"] or n["symbols"] or n["market"]:
            out.append(n)
    return out[:60]


def news_impact(title: str, universe_names: dict) -> dict:
    t = " " + title.lower() + " "
    sectors = [s for s, ws in SECTOR_WORDS.items() if any(w in t for w in ws)]
    syms = [s for s, nm in universe_names.items()
            if re.search(rf"\b{re.escape(s.lower())}\b", t) or (nm and len(nm) > 5 and nm.lower() in t)][:4]
    market = any(w in t for w in MARKET_WORDS)
    score = sum(w in t for w in POS) - sum(w in t for w in NEG)
    if "rate cut" in t or "cuts policy rate" in t or "cuts interest" in t:
        score += 2
    if "rate hike" in t or "raises policy rate" in t or "hikes" in t:
        score -= 2
        if "Banks" not in sectors:
            sectors.append("Banks")
    return {"sectors": sectors, "symbols": syms, "market": market,
            "dir": "up" if score > 0 else ("down" if score < 0 else "neutral"), "score": score}


# ----------------------------------------------------------------- flows
FLOW_URLS = {"fipi": "https://www.brecorder.com/markets/fipi-sector-wise/{ym}",
             "lipi": "https://www.brecorder.com/markets/lipi-sector-wise/{ym}"}
CLIENT_GROUP = {
    "FOREIGN": "Foreign", "OVERSEAS": "Foreign",
    "MUTUAL": "Funds", "INSURANCE": "Insurance", "BANK": "Banks", "NBFC": "Funds",
    "INDIVIDUAL": "Individuals", "COMPAN": "Companies", "BROKER": "Brokers", "OTHER": "Others",
}


def _client_group(ct: str) -> str:
    u = str(ct).upper()
    for k, v in CLIENT_GROUP.items():
        if k in u:
            return v
    return "Others"


def fetch_flows(pages: int = 3) -> pd.DataFrame:
    """Sector-wise FIPI + LIPI rows (latest pages of the current and previous month)."""
    frames = []
    months = [now().strftime("%Y-%m"), (now().replace(day=1) - timedelta(days=1)).strftime("%Y-%m")]
    for kind, tmpl in FLOW_URLS.items():
        got = 0
        for ym in months:
            for page in range(1, pages + 1):
                url = tmpl.format(ym=ym) + (f"?page={page}" if page > 1 else "")
                try:
                    r = requests.get(url, headers=UA, timeout=25)
                    if not r.ok:
                        break
                    tables = pd.read_html(io.StringIO(r.text))
                    if not tables:
                        break
                    t = tables[0]
                    if "Net Value" not in t.columns:
                        break
                    t["kind"] = kind
                    frames.append(t)
                    got += len(t)
                    if len(t) < 20:
                        break
                except Exception as e:  # noqa: BLE001
                    log.warning("flows %s failed: %s", url, e)
                    break
            if got > 150:
                break
    if not frames:
        return pd.DataFrame()
    df = pd.concat(frames, ignore_index=True)
    df["date"] = pd.to_datetime(df["Date"], errors="coerce")
    df["sector"] = df["Sector"].map(short_sector)
    df["client"] = df["Client Type"].map(_client_group)
    df["net"] = pd.to_numeric(df["Net Value"], errors="coerce").fillna(0)
    df["usd"] = pd.to_numeric(df.get("USD"), errors="coerce").fillna(0)
    df = df.dropna(subset=["date"])
    df = df[~df["Sector"].astype(str).str.contains("Debt", case=False, na=False)]
    return df[["date", "kind", "client", "sector", "net", "usd"]]


def summarize_flows(df: pd.DataFrame) -> dict:
    if df is None or df.empty:
        return {}
    days = sorted(df["date"].unique())
    last = days[-1]
    d5 = days[-5:]
    cr = 1e7  # Rs crore
    sub5 = df[df["date"].isin(d5)]
    grid = sub5.groupby(["sector", "client"])["net"].sum().div(cr).round(2).unstack(fill_value=0)
    today = df[df["date"] == last].groupby("client")["net"].sum().div(cr).round(2).to_dict()
    smart = sub5[sub5["client"].isin(["Foreign", "Funds", "Insurance", "Banks"])].groupby("sector")["net"].sum().div(cr)
    by_sector = smart.round(2).sort_values().to_dict()
    return {"date": pd.Timestamp(last).strftime("%Y-%m-%d"), "days": [pd.Timestamp(d).strftime("%Y-%m-%d") for d in d5],
            "grid": {s: grid.loc[s].to_dict() for s in grid.index}, "today_by_client": today,
            "smart_5d_by_sector": by_sector, "unit": "Rs crore"}


# -------------------------------------------------------------- holdings
def load_private() -> dict:
    """Holdings + settings: from Firebase (same login as the app) or the PHOENIX_HOLDINGS secret."""
    out = {"holdings": [], "settings": {}}
    key, pid = os.environ.get("FIREBASE_API_KEY", ""), os.environ.get("FIREBASE_PROJECT_ID", "")
    email_, pw = os.environ.get("PHOENIX_EMAIL", ""), os.environ.get("PHOENIX_PASSWORD", "")
    if key and pid and email_ and pw:
        try:
            r = requests.post(f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={key}",
                              json={"email": email_, "password": pw, "returnSecureToken": True}, timeout=20)
            r.raise_for_status()
            tok, uid = r.json()["idToken"], r.json()["localId"]
            d = requests.get(f"https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents/phoenix/{uid}",
                             headers={"Authorization": f"Bearer {tok}"}, timeout=20)
            if d.ok:
                raw = d.json().get("fields", {}).get("data", {}).get("stringValue", "{}")
                j = json.loads(raw)
                out["holdings"] = j.get("holdings", [])
                out["settings"] = j.get("settings", {})
                out["source"] = "firebase"
                return out
        except Exception as e:  # noqa: BLE001
            log.warning("firebase read failed: %s", e)
    raw = os.environ.get("PHOENIX_HOLDINGS", "").strip()
    out["note"] = "PHOENIX_HOLDINGS secret nahi mila" if not raw else ""
    if raw:
        try:
            j = json.loads(raw)
            out["holdings"] = j.get("holdings", j if isinstance(j, list) else [])
            out["settings"] = j.get("settings", {}) if isinstance(j, dict) else {}
            out["source"] = "secret"
        except Exception as e:  # noqa: BLE001
            log.warning("PHOENIX_HOLDINGS secret is not valid JSON: %s", e)
            out["note"] = f"PHOENIX_HOLDINGS ka text sahi JSON nahi (length {len(raw)}, shuru: {raw[:12]!r})"
    return out


# -------------------------------------------------------------- tracker
def evaluate_signal(sig: dict, bars: pd.DataFrame) -> dict:
    """Update a tracked signal from daily bars after its date. Same rules as the backtest."""
    if sig.get("status") not in (None, "open", "pending"):
        return sig
    after = bars[bars["date"] > pd.Timestamp(sig["date"])]
    if after.empty:
        return sig
    if sig["type"] == "intraday":
        b = after.iloc[0]
        pc, atr = sig["prev_close"], sig["atr"]
        g = b.open / pc - 1
        if not (-0.01 <= g <= 0.02):
            sig.update(status="skipped", note=f"Gap {g * 100:.1f}% (filter se bahar)")
            return sig
        e, sl, tp = b.open, b.open - atr, b.open + atr
        if b.low <= sl:
            x, res = sl, "loss"
        elif b.high >= tp:
            x, res = tp, "win"
        else:
            x, res = b.close, ("win" if b.close > e * (1 + 2 * 0.0018) else "loss")
        sig.update(status=res, entry=round(float(e), 2), exit=round(float(x), 2),
                   pnl=round((x / e - 1 - 2 * 0.0018) * 100, 2), closed=str(b.date.date()))
        return sig
    if sig["type"] == "momentum":
        e, sl, tp = float(sig["price"]), sig["sl"], sig["tp1"]
        for k, (_, b) in enumerate(after.head(3).iterrows()):
            if b.low <= sl:
                x, res = min(b.open, sl), "loss"
            elif b.high >= tp:
                x, res = max(b.open, tp) if b.open >= tp else tp, "win"
            elif k == 2 or k + 1 == len(after.head(3)) and len(after) >= 3:
                x, res = b.close, ("win" if b.close > e * 1.0036 else "loss")
            else:
                continue
            sig.update(status=res, entry=round(e, 2), exit=round(float(x), 2), pnl=round((x / e - 1 - 2 * 0.0018) * 100, 2),
                       closed=str(b.date.date()), days=k + 1)
            return sig
        sig.update(status="open", entry=round(e, 2), last=round(float(after.iloc[-1].close), 2),
                   pnl_open=round((float(after.iloc[-1].close) / e - 1) * 100, 2))
        return sig
    e = float(after.iloc[0].open)
    if e > (sig.get("entry_hi") or e) * 1.01:
        sig.update(status="skipped", note="Open entry zone se upar khula")
        return sig
    sl, tp2 = sig["sl"], sig["tp2"]
    hold = sig.get("hold_days", 20)
    res = None
    for k, (_, b) in enumerate(after.iterrows()):
        if b.open <= sl or b.low <= sl:
            x, res = min(b.open, sl), "loss"
        elif b.open >= tp2 or b.high >= tp2:
            x, res = max(b.open, tp2) if b.open >= tp2 else tp2, "win"
        elif k + 1 >= hold:
            x, res = b.close, ("win" if b.close > e * 1.0036 else "loss")
        if res:
            sig.update(status=res, entry=round(e, 2), exit=round(float(x), 2),
                       pnl=round((x / e - 1 - 2 * 0.0018) * 100, 2), closed=str(b.date.date()), days=k + 1)
            return sig
    last = float(after.iloc[-1].close)
    sig.update(status="open", entry=round(e, 2), last=round(last, 2), pnl_open=round((last / e - 1) * 100, 2))
    return sig


def tracker_stats(track: list[dict]) -> dict:
    out = {}
    for typ in ("swing", "intraday", "momentum", "plan"):
        done = [t for t in track if t.get("type") == typ and t.get("status") in ("win", "loss")]
        if not done:
            out[typ] = {"n": 0}
            continue
        p = [t.get("pnl", 0) for t in done]
        wins = [t for t in done if t["status"] == "win"]
        out[typ] = {"n": len(done), "win": round(100 * len(wins) / len(done), 1),
                    "avg": round(sum(p) / len(p), 2) if typ != "plan" else None,
                    "open": sum(1 for t in track if t.get("type") == typ and t.get("status") == "open")}
    return out
