"""Phoenix analysis engines: indicators, signals, scores, fair value, pump risk.

Rules for the swing breakout and intraday momentum models are the ones that
were backtested on 40 PSX stocks (2016-2026, costs 0.18% per side):
  * Swing breakout: 46% win / +1.23% avg per trade out-of-sample (PF 1.37)
  * Intraday momentum: negative after costs -> runs in TEST MODE only
"""
from __future__ import annotations

import math
from datetime import time as time_

import numpy as np
import pandas as pd

COST = 0.0018  # per side (commission + fees), used for all P/L maths


# ---------------------------------------------------------------- cleaning
def clean_history(df: pd.DataFrame) -> pd.DataFrame:
    """Remove glitch rows and back-adjust bonus/split jumps (moves impossible under circuit limits)."""
    if df is None or df.empty:
        return df
    df = df.sort_values("date").reset_index(drop=True).copy()
    c = df["close"].to_numpy(float)
    drop, i = set(), 1
    while i < len(c):
        r = c[i] / c[i - 1] - 1 if c[i - 1] else 0
        if abs(r) > 0.30:
            for j in range(i + 1, min(i + 6, len(c))):
                if abs(c[j] / c[i - 1] - 1) < 0.15:
                    drop.update(range(i, j))
                    i = j
                    break
        i += 1
    if drop:
        df = df.drop(index=list(drop)).reset_index(drop=True)
    o, h, l, cl = (df[k].to_numpy(float).copy() for k in ("open", "high", "low", "close"))
    v = df["volume"].to_numpy(float).copy()
    for i in range(len(cl) - 1, 0, -1):
        r = cl[i] / cl[i - 1] - 1 if cl[i - 1] else 0
        if abs(r) > 0.105 and abs(cl[i] - cl[i - 1]) > 1.05:
            f = o[i] / cl[i - 1] if o[i] > 0 else cl[i] / cl[i - 1]
            if abs(f - 1) < 0.105:
                f = cl[i] / cl[i - 1]
            o[:i] *= f; h[:i] *= f; l[:i] *= f; cl[:i] *= f; v[:i] /= f
    df["open"], df["high"], df["low"], df["close"], df["volume"] = o, h, l, cl, v
    df["high"] = df[["open", "high", "close"]].max(axis=1)
    df["low"] = df[["open", "low", "close"]].min(axis=1)
    return df


# ------------------------------------------------------------ indicators
def indicators(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    c = df["close"]
    df["sma20"] = c.rolling(20).mean()
    df["sma50"] = c.rolling(50).mean()
    df["sma200"] = c.rolling(200).mean()
    tr = pd.concat([df.high - df.low, (df.high - c.shift()).abs(), (df.low - c.shift()).abs()], axis=1).max(axis=1)
    df["atr"] = tr.rolling(14).mean()
    df["vavg20"] = df.volume.rolling(20).mean().shift()
    df["vavg50"] = df.volume.rolling(50).mean().shift()
    d = c.diff()
    up = d.clip(lower=0).rolling(14).mean()
    dn = (-d.clip(upper=0)).rolling(14).mean()
    df["rsi"] = 100 - 100 / (1 + up / dn.replace(0, np.nan))
    df["hh55"] = c.rolling(55).max().shift()
    df["ret1"] = c.pct_change()
    df["rng_pos"] = (c - df.low) / (df.high - df.low).replace(0, np.nan)
    df["value"] = c * df.volume
    return df


def _f(x, nd=2):
    try:
        x = float(x)
        return None if math.isnan(x) or math.isinf(x) else round(x, nd)
    except Exception:
        return None


def snapshot(df: pd.DataFrame) -> dict:
    """Key technical numbers for the latest bar."""
    if df is None or len(df) < 60:
        return {}
    last = df.iloc[-1]
    c = df["close"]
    hi52 = c.iloc[-250:].max()
    ret = lambda n: _f((c.iloc[-1] / c.iloc[-n - 1] - 1) * 100, 1) if len(c) > n else None  # noqa: E731
    vol = c.pct_change().iloc[-250:].std() * math.sqrt(250) * 100
    return {
        "close": _f(last.close), "atr": _f(last.atr), "sma20": _f(last.sma20), "sma50": _f(last.sma50),
        "sma200": _f(last.sma200), "hh55": _f(last.hh55), "rsi": _f(last.rsi, 1),
        "vavg20": _f(last.vavg20, 0), "vavg50": _f(last.vavg50, 0),
        "r5": ret(5), "r20": ret(20), "r120": ret(120), "r250": ret(250),
        "dd52": _f((c.iloc[-1] / hi52 - 1) * 100, 1), "vol": _f(vol, 1),
        "support": _f(df["low"].iloc[-20:].min()), "resistance": _f(df["high"].iloc[-55:].max()),
        "trend": "up" if last.close > (last.sma50 or 0) > (last.sma200 or 0) else
                 ("down" if last.close < (last.sma50 or 0) < (last.sma200 or 1e18) else "side"),
    }


# ----------------------------------------------------------- swing model
def swing_signal(df: pd.DataFrame, regime_ok: bool) -> dict | None:
    """Tested breakout at the close. Entry next open, SL 2 ATR, TP1 2 ATR, TP2 4 ATR, max 20 days."""
    if df is None or len(df) < 210:
        return None
    r = df.iloc[-1]
    if any(pd.isna(r[k]) for k in ("hh55", "vavg50", "sma200", "atr", "rsi")):
        return None
    ok = (r.close > r.hh55 and r.volume > 1.5 * r.vavg50 and r.close > r.sma200 and regime_ok
          and r.rsi < 78 and r.value > 2e7)
    if not ok:
        return None
    atr = float(r.atr)
    e = float(r.close)
    return {
        "type": "swing", "side": "BUY", "entry_lo": _f(e - 0.3 * atr), "entry_hi": _f(e * 1.02),
        "sl": _f(e - 2 * atr), "tp1": _f(e + 2 * atr), "tp2": _f(e + 4 * atr), "hold_days": 20,
        "why": [f"55-din high ({_f(r.hh55)}) toota", f"Volume {r.volume / r.vavg50:.1f}x (50-din avg)",
                "Price 200-din average se upar", f"RSI {r.rsi:.0f}"],
        "tested": {"win": 46, "avg": 1.23, "pf": 1.37},
    }


def swing_forming(row_live: dict, snap: dict, frac_day: float) -> dict | None:
    """During market: breakout forming (confirm at close)."""
    try:
        p, v = float(row_live["current"]), float(row_live.get("volume") or 0)
    except Exception:
        return None
    hh, va, s200 = snap.get("hh55"), snap.get("vavg50"), snap.get("sma200")
    if not hh or not va or not s200 or frac_day <= 0.05:
        return None
    pace = v / max(frac_day, 0.1)
    if p > hh and p > s200 and pace > 1.5 * va and p * v > 1e7:
        return {"price": p, "hh55": hh, "pace": round(pace / va, 1)}
    return None


# -------------------------------------------------------- intraday model
def intraday_setup(df: pd.DataFrame, regime_ok: bool) -> dict | None:
    """Prepared after close for next day (TEST MODE). Momentum continuation."""
    if df is None or len(df) < 60:
        return None
    r = df.iloc[-1]
    if any(pd.isna(r[k]) for k in ("sma20", "sma50", "vavg20", "atr")):
        return None
    ok = (r.close > r.sma20 > r.sma50 and regime_ok and 0.01 <= r.ret1 <= 0.06 and (r.rng_pos or 0) >= 0.7
          and r.volume > 1.5 * r.vavg20 and r.value > 2e7)
    if not ok:
        return None
    return {"prev_close": _f(r.close), "atr": _f(r.atr), "sl_atr": 1.0, "tp_atr": 1.0,
            "why": ["Kal strong close (range ke upar)", f"Volume {r.volume / r.vavg20:.1f}x", "Uptrend: 20>50 din avg"]}


# ----------------------------------------------------------- pump risk
def pump_risk(df: pd.DataFrame, live: dict | None, scr: dict, sector_pe: float | None) -> dict:
    pts, flags = 0, []
    if df is not None and len(df) > 10:
        c = df["close"].to_numpy(float)
        ups = 0
        for i in range(len(c) - 1, max(len(c) - 6, 0), -1):
            ch = c[i] - c[i - 1]
            lim = max(0.095 * c[i - 1], 0.99) if c[i - 1] < 10 else 0.095 * c[i - 1]
            if ch >= lim:
                ups += 1
            else:
                break
        if ups >= 2:
            pts += 30; flags.append(f"{ups} upper circuits lagatar")
        g5 = c[-1] / c[-6] - 1 if len(c) > 6 else 0
        if g5 > 0.25:
            pts += 20; flags.append(f"5 din mein {g5 * 100:.0f}% upar")
        va = df["volume"].iloc[-21:-1].mean()
        vt = float(live.get("volume")) if live and live.get("volume") else float(df["volume"].iloc[-1])
        if va and vt / va > 5:
            pts += 15; flags.append(f"Volume {vt / va:.0f}x")
    pe = scr.get("pe_ratio")
    if pe is not None and not pd.isna(pe):
        if pe <= 0:
            pts += 15; flags.append("Company loss mein (P/E manfi)")
        elif sector_pe and pe > 3 * sector_pe:
            pts += 15; flags.append(f"P/E {pe:.0f}, sector se 3x zyada")
    ff = scr.get("free_float")
    if ff is not None and not pd.isna(ff) and 0 < ff < 15:
        pts += 10; flags.append(f"Free float sirf {ff:.0f}%")
    price = (live or {}).get("current") or scr.get("price")
    if price and float(price) < 10:
        pts += 10; flags.append("Penny share (Rs10 se kam)")
    return {"score": min(pts, 100), "flags": flags, "level": "high" if pts >= 50 else ("medium" if pts >= 30 else "low")}


# ----------------------------------------------------------- fair value
def fair_value(price: float, pe: float | None, dy: float | None, sector_pe: float | None,
               sma200: float | None, policy_rate: float = 12.0) -> dict:
    parts = []
    if pe and pe > 0 and sector_pe and sector_pe > 0:
        parts.append(("Sector P/E", price * max(0.5, min(2.0, sector_pe / pe)), 0.5))
    if dy and dy >= 4:  # dividend model only for real dividend payers
        r, g = (policy_rate + 5) / 100, 0.05
        parts.append(("Dividend model", (dy / 100 * price) * (1 + g) / max(r - g, 0.04), 0.3))
    if sma200 and sma200 > 0:
        parts.append(("200-din average", sma200, 0.2))
    if not parts:
        return {}
    w = sum(p[2] for p in parts)
    fv = sum(p[1] * p[2] for p in parts) / w
    return {"fv": _f(fv), "gap": _f((fv / price - 1) * 100, 1),
            "methods": [{"name": n, "value": _f(v)} for n, v, _ in parts]}


# ----------------------------------------------------------- scoring
def _clip(x, lo=0, hi=100):
    return max(lo, min(hi, x))


def scores(snap: dict, scr: dict, fv: dict, sector_pe: float | None, flow: float) -> dict:
    """0-100 Phoenix score: fundamentals 40, valuation 35, technical 15, flow 10."""
    pe, dy = scr.get("pe_ratio"), scr.get("dividend_yield")
    mcr = scr.get("mc_rank")  # 0..1 market-cap percentile inside the universe
    fund = 50
    if pe is not None and not pd.isna(pe):
        if pe <= 0:
            fund -= 30
        elif sector_pe:
            fund += 15 if pe <= sector_pe else (-10 if pe > 1.5 * sector_pe else 0)
    if dy is not None and not pd.isna(dy):
        fund += min(dy, 12) * 2.5
    if mcr is not None:
        fund += 10 if mcr > 0.7 else (5 if mcr > 0.4 else -5)
    if snap.get("vol") and snap["vol"] < 30:
        fund += 5
    val = 50 + _clip((fv.get("gap") or 0) * 1.5, -50, 50)
    tech = 30
    if snap.get("trend") == "up":
        tech += 35
    elif snap.get("trend") == "down":
        tech -= 20
    if snap.get("r120") is not None:
        tech += _clip(snap["r120"], -20, 25)
    if snap.get("dd52") is not None and snap["dd52"] < -35:
        tech -= 10
    fl = 50 + _clip(flow * 25, -50, 50)
    parts = {"fund": round(_clip(fund)), "val": round(_clip(val)), "tech": round(_clip(tech)), "flow": round(_clip(fl))}
    parts["total"] = round(0.40 * parts["fund"] + 0.35 * parts["val"] + 0.15 * parts["tech"] + 0.10 * parts["flow"])
    return parts


# ------------------------------------------------------ holdings rules
def holding_checks(h: dict, price: float, snap: dict, df: pd.DataFrame | None, fv: dict, pump: dict,
                   shariah: bool, shariah_only: bool, sector_flow: float, at_close: bool) -> list[dict]:
    """Return list of alert dicts {rule, level, title, msg} for one holding."""
    out = []
    avg = float(h.get("avg") or 0)
    atr = snap.get("atr") or 0
    sym = h["symbol"]
    if not avg or not price:
        return out
    pl = (price / avg - 1) * 100
    sl = h.get("sl") or (avg - 2 * atr if atr else avg * 0.9)
    if price <= sl:
        out.append({"rule": "sl", "level": "sell", "title": f"🔴 SELL · {sym} stop-loss",
                    "msg": f"Price {price:.2f} stop-loss {sl:.2f} se neeche. Loss {pl:.1f}%. Nuksan barhne se pehle nikalna behtar."})
    peak = None
    if df is not None and h.get("date"):
        try:
            seg = df[df["date"] >= pd.Timestamp(h["date"])]
            peak = float(seg["close"].max()) if len(seg) else None
        except Exception:
            peak = None
    if peak and atr and peak - avg >= 2 * atr:
        trail = peak - 2.5 * atr
        if price <= trail and price > sl:
            out.append({"rule": "trail", "level": "sell", "title": f"🟠 SELL · {sym} trailing stop",
                        "msg": f"Peak {peak:.2f} se {price:.2f} tak gira (trail {trail:.2f}). Abhi profit {pl:.1f}% hai, munafa bachane ke liye becho."})
    tgt = h.get("target")
    if tgt and price >= float(tgt):
        out.append({"rule": "target", "level": "sell", "title": f"🎯 {sym} target hit",
                    "msg": f"Aap ka target {float(tgt):.2f} aa gaya. Profit {pl:.1f}%. Kam az kam aadha becho."})
    elif fv.get("gap") is not None and fv["gap"] <= -15 and pl > 0:
        out.append({"rule": "overvalued", "level": "info", "title": f"🟡 {sym} fair value se upar",
                    "msg": f"Price fair value ({fv.get('fv')}) se {-fv['gap']:.0f}% upar. Profit {pl:.1f}% book karne ka socho."})
    if at_close and snap.get("sma50") and price < snap["sma50"] and snap.get("trend") != "up":
        out.append({"rule": "trend", "level": "warn", "title": f"🟠 {sym} trend toota",
                    "msg": f"Close 50-din average ({snap['sma50']}) se neeche. Agar kal bhi neeche rahe to position kam karo."})
    if pump.get("level") == "high":
        out.append({"rule": "pump", "level": "warn", "title": f"⚠️ {sym} pump risk",
                    "msg": "; ".join(pump.get("flags", [])) + ". Aisi tezi aksar wapas girti hai."})
    if shariah_only and not shariah:
        out.append({"rule": "shariah", "level": "warn", "title": f"☪ {sym} Shariah list mein nahi",
                    "msg": "Yeh share KMI All Share list mein nahi hai. Shariah ke mutabiq nikalne ka socho."})
    if sector_flow < -1.0 and snap.get("sma20") and price < snap["sma20"]:
        out.append({"rule": "flow", "level": "warn", "title": f"🟠 {sym} sector se paisa nikal raha",
                    "msg": "Is sector mein 5 din se institutions bech rahe hain aur price 20-din average se neeche hai."})
    return out


def health(h: dict, price: float, snap: dict, fv: dict, pump: dict) -> str:
    if not price or not h.get("avg"):
        return "hold"
    sl = h.get("sl") or (float(h["avg"]) - 2 * (snap.get("atr") or 0))
    if price <= sl or pump.get("level") == "high":
        return "exit"
    if snap.get("trend") == "down" or (fv.get("gap") or 0) < -20:
        return "weak"
    if snap.get("trend") == "up" and (fv.get("gap") or 0) > 0:
        return "strong"
    return "hold"


# ------------------------------------------------------ next-day scenarios
def scenarios(idx_pct_today: float | None, breadth_pct: float, flow_net_5d: float, news_net: float,
              idx_trend: str) -> dict:
    """Simple, explainable probability split for tomorrow (tezi / normal / mandi)."""
    s = 0.0
    s += _clip((idx_pct_today or 0) * 8, -15, 15)
    s += (breadth_pct - 50) * 0.3
    s += _clip(flow_net_5d * 6, -12, 12)
    s += _clip(news_net * 5, -10, 10)
    s += 6 if idx_trend == "up" else (-6 if idx_trend == "down" else 0)
    up = _clip(33 + s * 0.8, 10, 70)
    down = _clip(33 - s * 0.8, 10, 70)
    mid = max(100 - up - down, 10)
    tot = up + down + mid
    return {"up": round(up / tot * 100), "flat": round(mid / tot * 100), "down": round(down / tot * 100), "score": round(s, 1)}


# ------------------------------------------------------ momentum burst
def upper_limit(ldcp: float) -> float:
    return ldcp + max(0.10 * ldcp, 1.0) if ldcp < 10 else ldcp * 1.10


def momentum_burst(row: dict, snap: dict, frac_day: float, has_news: bool, day_hi: float | None) -> dict | None:
    """Unusual surge (often with no news). High risk, short holding (1-3 days)."""
    try:
        p, ld, v = float(row["current"]), float(row["ldcp"]), float(row.get("volume") or 0)
    except Exception:
        return None
    if not ld or p <= 0 or frac_day < 0.04:
        return None
    pct = (p / ld - 1) * 100
    va = snap.get("vavg20") or 0
    pace = (v / max(frac_day, 0.08)) / va if va else 0
    if pct < 5 or pace < 4 or p * v < 5e6:
        return None
    ul = upper_limit(ld)
    atr = snap.get("atr") or p * 0.04
    hi = max(day_hi or p, p)
    if hi > p * 1.03:  # already fading from the day's high
        return None
    sl = round(max(ld, p - 1.2 * atr, p * 0.94), 2)
    return {"type": "momentum", "side": "BUY", "price": round(p, 2), "pct": round(pct, 1), "pace": round(pace, 1),
            "entry_lo": round(p * 0.99, 2), "entry_hi": round(p * 1.01, 2), "sl": sl,
            "tp1": round(min(p * 1.05, ul), 2), "tp2": round(ul if ul > p * 1.02 else p * 1.08, 2), "hold_days": 3,
            "news": has_news, "near_circuit": p >= ul * 0.985,
            "why": [f"Aaj {pct:.1f}% upar", f"Volume pace {pace:.0f}x", "Koi news nahi: bila wajah tezi" if not has_news else "News ke saath tezi",
                    "Upper circuit ke qareeb" if p >= ul * 0.985 else f"Upper circuit {ul:.2f}"]}


def momentum_exit(entry: float, price: float, day_hi: float | None, ldcp: float | None) -> str | None:
    if day_hi and day_hi > entry and price <= day_hi * 0.96:
        return f"Din ke high {day_hi:.2f} se 4% gir gaya: momentum toot raha hai"
    if ldcp and price < ldcp:
        return "Price kal ke close se neeche: tezi khatam"
    return None


# ------------------------------------------------------ timelines
def eta_days(distance: float, atr: float | None, speed: float = 0.55) -> int | None:
    """Rough trading days to move `distance` when a stock moves ~atr/day with ~55% directional efficiency."""
    if not atr or atr <= 0 or distance is None:
        return None
    return max(1, round(abs(distance) / (atr * speed)))


def trade_checks(h: dict, price: float, snap: dict, day_hi: float | None, ldcp: float | None, now, at_close: bool) -> list[dict]:
    """Monitoring for trades taken from signals (type swing / intraday / momentum)."""
    out, s, typ = [], h["symbol"], h.get("type")
    e = float(h.get("avg") or 0)
    if not e or not price:
        return out
    pl = (price / e - 1) * 100
    tid = h.get("id") or f"{s}-{h.get('date')}"
    tp1, tp2 = h.get("tp1"), h.get("tp2") or h.get("target")
    if tp2 and price >= float(tp2):
        out.append({"key": f"once:{tid}:tp2", "level": "sell", "title": f"🎯 {s} Target 2 hit",
                    "msg": f"{typ} trade ka aakhri target {float(tp2):.2f} aa gaya ({pl:+.1f}%). Becho ya poora profit lock karo."})
    elif tp1 and price >= float(tp1):
        out.append({"key": f"once:{tid}:tp1", "level": "sell", "title": f"🎯 {s} Target 1 hit",
                    "msg": f"Target 1 {float(tp1):.2f} aa gaya ({pl:+.1f}%). Aadha becho aur stop-loss entry ({e:.2f}) par le aao."})
    if typ == "intraday" and now.time() >= (time_(15, 50) if now.weekday() == 4 else time_(15, 0)):
        out.append({"key": f"once:{tid}:close", "level": "sell", "title": f"⏰ {s} intraday band karo",
                    "msg": f"Intraday trade aaj hi band karna tha. Abhi {pl:+.1f}%. Market band hone se pehle nikal jao."})
    if typ == "momentum":
        why = momentum_exit(e, price, day_hi, ldcp)
        if why:
            out.append({"key": f"{tid}:mexit", "level": "sell", "title": f"🔴 {s} momentum khatam · becho",
                        "msg": f"{why}. Abhi {pl:+.1f}%. Aisi tezi wapas girti hai, foran nikalna behtar."})
    vu = h.get("valid_until")
    if vu and now.strftime("%Y-%m-%d") > str(vu):
        out.append({"key": f"once:{tid}:expired", "level": "warn", "title": f"⏰ {s} trade ka waqt khatam",
                    "msg": f"Is {typ} trade ki muddat ({vu}) guzar gayi. Abhi {pl:+.1f}%. Setup nahi chala to nikal jao."})
    atr = snap.get("atr")
    if typ == "swing" and atr and price >= e + atr and snap.get("trend") == "up" and not (tp1 and price >= float(tp1)):
        out.append({"key": f"once:{tid}:strong", "level": "info", "title": f"➕ {s} trade mazboot",
                    "msg": f"Price entry se 1 ATR upar ({pl:+.1f}%), trend up. Hold karo; chahein to thora mazeed lein aur SL entry par rakhein."})
    return out
