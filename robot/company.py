"""PSX company pages: description, numbers, payouts (dividends), announcements, report dates.

Source: https://dps.psx.com.pk/company/<SYMBOL> (public page). Never raises: returns {} on failure.
"""
from __future__ import annotations

import io
import logging
import re
from datetime import datetime, timedelta

import pandas as pd
import requests
from bs4 import BeautifulSoup

log = logging.getLogger("phoenix.company")
UA = {"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36"}
UA_DESKTOP = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
              "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9"}


def _num(s):
    if s is None:
        return None
    t = str(s).replace(",", "").strip()
    neg = t.startswith("(") and t.endswith(")")
    t = t.strip("()%")
    try:
        v = float(t)
        return -v if neg else v
    except ValueError:
        return None


def _between(txt: str, a: str, b: str) -> str:
    i = txt.find(a)
    if i < 0:
        return ""
    j = txt.find(b, i + len(a))
    return txt[i + len(a): j if j > 0 else i + 1500].strip()


def _after(txt: str, label: str, n: int = 1) -> str:
    """Value that follows a label in the '|'-joined page text."""
    m = re.search(re.escape(label) + r"\s*\|\s*([^|]+)", txt)
    return m.group(1).strip() if m else ""


def _bizdays_back(d: datetime, n: int) -> datetime:
    while n > 0:
        d -= timedelta(days=1)
        if d.weekday() < 5:
            n -= 1
    return d


PAY_RE = re.compile(r"([\d.]+)\s*%\s*(?:\(\s*([FIfi])\s*\))?\s*(?:\(\s*([DBRdbr])\s*\))?")


def parse_payout(details: str, face: float) -> list[dict]:
    out = []
    for m in PAY_RE.finditer(str(details)):
        pct = float(m.group(1))
        kind = (m.group(3) or "D").upper()
        out.append({"pct": pct, "kind": {"D": "cash", "B": "bonus", "R": "right"}[kind],
                    "final": (m.group(2) or "").upper() == "F",
                    "rs": round(pct / 100 * face, 2) if kind == "D" and face else None})
    return out


def parse_company(html: str) -> dict:
    soup = BeautifulSoup(html, "lxml")
    txt = soup.get_text("|", strip=True)
    out: dict = {}
    desc = _between(soup.get_text("\n", strip=True), "BUSINESS DESCRIPTION", "KEY PEOPLE")
    out["desc"] = re.sub(r"\s+", " ", desc)[:900]
    wm = re.search(r"WEBSITE\s*\|\s*((?:www\.|https?://)[^|\s]+)", txt)
    out["website"] = wm.group(1) if wm else ""
    out["auditor"] = _after(txt, "AUDITOR")
    out["fy_end"] = _after(txt, "Fiscal Year End")
    out["face"] = _num(_after(txt, "Face Value")) or 10.0
    out["shares"] = _num(_after(txt, "Shares"))
    ffm = re.search(r"Free Float\s*\|\s*([\d.]+)%", txt)
    out["ff_pct"] = float(ffm.group(1)) if ffm else None
    q = {}
    for lab, key in (("Open", "open"), ("High", "high"), ("Low", "low"), ("Volume", "volume"), ("LDCP", "ldcp")):
        q[key] = _num(_after(txt, lab))
    cb = re.search(r"CIRCUIT BREAKER\s*\|\s*([\d.,]+)\s*—\s*([\d.,]+)", txt)
    if cb:
        q["circuit"] = [_num(cb.group(1)), _num(cb.group(2))]
    wk = re.search(r"52-WEEK RANGE[^|]*\|\s*([\d.,]+)\s*—\s*([\d.,]+)", txt)
    if wk:
        q["w52"] = [_num(wk.group(1)), _num(wk.group(2))]
    out["quote"] = q
    try:
        tables = pd.read_html(io.StringIO(html))
    except Exception:  # noqa: BLE001
        tables = []
    ann = []
    fin_a, fin_q, ratios, payouts, reports = {}, {}, {}, [], []
    ann_kind = ["results", "board", "other"]
    k_ann = 0
    for t in tables:
        cols = [str(c) for c in t.columns]
        if cols[:2] == ["Date", "Title"]:
            kind = ann_kind[min(k_ann, 2)]
            k_ann += 1
            for _, r in t.iterrows():
                ann.append({"date": str(r["Date"]), "title": str(r["Title"])[:160], "kind": kind})
        elif "Details" in cols and "Book Closure" in cols:
            for _, r in t.iterrows():
                payouts.append({"announced": str(r.get("Date", "")), "period": str(r.get("Financial Results", "")),
                                "details": str(r.get("Details", "")), "book_closure": str(r.get("Book Closure", ""))})
        elif cols and cols[0].startswith("Unnamed") and len(t):
            first = str(t.iloc[0, 0])
            target = None
            labels = " ".join(map(str, t.iloc[:, 0]))
            if "Margin" in labels or "EPS Growth" in labels:
                target = ratios
            elif first == "Sales" or "Profit" in labels:
                target = fin_q if any(c.startswith("Q") for c in cols[1:]) else fin_a
            if target is not None:
                for _, r in t.iterrows():
                    target[str(r.iloc[0])] = {c: _num(r[c]) for c in cols[1:]}
        elif "Reports" in cols and "Posting Date" in cols:
            for _, r in t.iterrows():
                reports.append({"type": str(r["Reports"]), "period": str(r["Period Ended"]), "posted": str(r["Posting Date"])})
    out.update(announcements=ann[:15], fin_annual=fin_a, fin_quarterly=fin_q, ratios=ratios, reports=reports[:10])
    face = out["face"]
    pays = []
    for p in payouts:
        items = parse_payout(p["details"], face)
        bc = re.findall(r"(\d{2}/\d{2}/\d{4})", p["book_closure"])
        start = datetime.strptime(bc[0], "%d/%m/%Y") if bc else None
        pays.append({**p, "items": items,
                     "bc_start": start.strftime("%Y-%m-%d") if start else None,
                     "bc_end": datetime.strptime(bc[1], "%d/%m/%Y").strftime("%Y-%m-%d") if len(bc) > 1 else None,
                     "ex_date": _bizdays_back(start, 1).strftime("%Y-%m-%d") if start else None,
                     "last_buy": _bizdays_back(start, 2).strftime("%Y-%m-%d") if start else None})
    out["payouts"] = pays
    codes = " ".join(p["period"] for p in pays).upper()
    out["div_pattern"] = ("quarterly" if ("IQ" in codes or "IIIQ" in codes) else
                          "half-yearly" if "HYR" in codes else "annual" if "YR" in codes else None)
    eps = fin_a.get("EPS") or {}
    yrs = sorted(eps)
    if len(yrs) >= 2 and eps.get(yrs[-1]) is not None and eps.get(yrs[-2]):
        out["eps_growth"] = round((eps[yrs[-1]] / eps[yrs[-2]] - 1) * 100, 1)
    out["eps_last"] = eps.get(yrs[-1]) if yrs else None
    return out


_PSX = None


def get_html(sym: str, session: requests.Session | None = None) -> str:
    """Company page via the psxdata session (PSX token + browser headers); falls back to plain requests."""
    global _PSX
    try:
        from psxdata.scrapers.base import BaseScraper
        if _PSX is None:
            _PSX = BaseScraper()
        r = _PSX._request("GET", f"https://dps.psx.com.pk/company/{sym}", headers={"X-Requested-With": ""})
        if "BUSINESS DESCRIPTION" in r.text:
            return r.text
    except Exception as e:  # noqa: BLE001
        log.info("company %s via psxdata failed: %s", sym, e)
    s = session or requests.Session()
    r = s.get(f"https://dps.psx.com.pk/company/{sym}", headers=UA_DESKTOP, timeout=25)
    return r.text if r.ok else ""


def post_html(path: str, data: dict) -> str:
    """POST to a PSX AJAX endpoint (e.g. /company/payouts) through the psxdata session."""
    global _PSX
    try:
        from psxdata.scrapers.base import BaseScraper
        if _PSX is None:
            _PSX = BaseScraper()
        r = _PSX._request("POST", f"https://dps.psx.com.pk{path}", data=data)
        return r.text
    except Exception as e:  # noqa: BLE001
        log.info("POST %s failed: %s", path, e)
        return ""


def fetch_company(sym: str, session: requests.Session | None = None) -> dict:
    try:
        html_ = get_html(sym, session)
        if "BUSINESS DESCRIPTION" not in html_:
            return {}
        pay = post_html("/company/payouts", {"symbol": sym})
        if pay and "<table" in pay:
            html_ = html_ + pay  # payouts are loaded by the page's JavaScript; add them before parsing
        d = parse_company(html_)
        d["sym"] = sym
        d["fetched"] = datetime.now().strftime("%Y-%m-%d")
        return d
    except Exception as e:  # noqa: BLE001
        log.warning("company %s failed: %s", sym, e)
        return {}


MKT_ITEM = re.compile(r"([\d.]+)\s*%?\s*(?:\(\s*([FIfi])\s*\))?\s*\(\s*([DBRdbr])\s*\)")


def _bc_dates(txt: str):
    t = str(txt)
    m = re.findall(r"(\d{4}-\d{2}-\d{2})", t)
    if m:
        return [datetime.strptime(x, "%Y-%m-%d") for x in m]
    return [datetime.strptime(x, "%d/%m/%Y") for x in re.findall(r"(\d{2}/\d{2}/\d{4})", t)]


def market_payouts(count: int = 150) -> list[dict]:
    """Latest dividend / bonus / right announcements for the whole market (PSX /payouts list)."""
    frames = []
    for off in range(0, count, 25):  # PSX serves 25 rows per request
        html_ = post_html("/payouts", {"symbol": "", "count": 25, "offset": off})
        if "<table" not in html_:
            break
        try:
            frames.append(pd.read_html(io.StringIO(html_))[0])
        except Exception as e:  # noqa: BLE001
            log.info("market payouts parse failed: %s", e)
            break
    if not frames:
        return []
    t = pd.concat(frames, ignore_index=True)
    out = []
    for _, r in t.iterrows():
        sym = str(r.get("Symbol", "")).strip().upper()
        det = str(r.get("Dividend Announcement", ""))
        items = [{"pct": float(m.group(1)), "final": (m.group(2) or "").upper() == "F",
                  "kind": {"D": "cash", "B": "bonus", "R": "right"}[m.group(3).upper()]} for m in MKT_ITEM.finditer(det)]
        items = [i for i in items if i["pct"] > 0]
        bc = _bc_dates(r.get("Book Closure Date", ""))
        start = bc[0] if bc else None
        out.append({"sym": sym, "name": str(r.get("Company", "")), "sector_name": str(r.get("Sector", "")), "details": det.strip(),
                    "announced": str(r.get("Date / Time of Announcement", "")), "items": items,
                    "bc_start": start.strftime("%Y-%m-%d") if start else None,
                    "bc_end": bc[-1].strftime("%Y-%m-%d") if bc else None,
                    "ex_date": _bizdays_back(start, 1).strftime("%Y-%m-%d") if start else None,
                    "last_buy": _bizdays_back(start, 2).strftime("%Y-%m-%d") if start else None})
    return out
