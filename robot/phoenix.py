"""Phoenix robot - runs on GitHub Actions around the clock.

    python robot/phoenix.py            # auto: picks the job from the Pakistan clock
    python robot/phoenix.py live|close|flows|plan|night|premarket|weekly|maintenance|bootstrap

Public files go to data/ (served by GitHub Pages). Your holdings are never written
there: they are read privately (Firebase or a GitHub secret) and only used for
phone alerts.
"""
from __future__ import annotations

import logging
import os
import sys
import time
from datetime import datetime, time as dtime, timedelta

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import analysis as A  # noqa: E402
import extras as X  # noqa: E402
import company as C  # noqa: E402
import sentiment as SN  # noqa: E402
import impact as IM  # noqa: E402
import psx  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("phoenix")

APP_URL = os.environ.get("APP_URL", "")
POLICY_RATE = float(os.environ.get("POLICY_RATE") or 12)
MAX_UNIVERSE = 320  # KSE100 + KMI All Share + your holdings
HIST_KEEP = 420
IDX = ["KSE100", "KSE30", "KMI30", "ALLSHR"]

# Regular market hours (PKT). Fri has two sessions. Edit if PSX changes timings.
SESSIONS = {0: [("09:32", "15:30")], 1: [("09:32", "15:30")], 2: [("09:32", "15:30")], 3: [("09:32", "15:30")],
            4: [("09:17", "12:00"), ("14:32", "16:30")]}


def _t(s):
    h, m = s.split(":")
    return dtime(int(h), int(m))


# ------------------------------------------------------------------ clock
def session_info(now: datetime) -> dict:
    s = SESSIONS.get(now.weekday(), [])
    if not s:
        return {"trading_day": False, "open": False}
    first, last = _t(s[0][0]), _t(s[-1][1])
    total = sum((datetime.combine(now.date(), _t(b)) - datetime.combine(now.date(), _t(a))).seconds for a, b in s)
    done, is_open = 0, False
    for a, b in s:
        A0, B0 = datetime.combine(now.date(), _t(a), now.tzinfo), datetime.combine(now.date(), _t(b), now.tzinfo)
        if now >= B0:
            done += (B0 - A0).seconds
        elif now >= A0:
            done += (now - A0).seconds
            is_open = True
    return {"trading_day": True, "open": is_open, "frac": done / total if total else 0,
            "first": first, "last": last, "before": now.time() < first, "after": now.time() >= last}


def pick_jobs(now: datetime, meta: dict) -> list[str]:
    si = session_info(now)
    today = now.strftime("%Y-%m-%d")
    done = meta.get("done", {})
    t = now.time()
    jobs = []
    if not os.path.exists(X.DATA / "universe.json"):
        return ["bootstrap"]
    lhb = meta.get("live_hb")
    engine_on = bool(lhb) and (now - datetime.fromisoformat(lhb)).total_seconds() < 9 * 60
    if si["trading_day"]:
        if (si["open"] or (not si["before"] and not si["after"])) and not engine_on:  # Fri lunch break counts as live
            jobs.append("live")
        if si["before"] and t >= dtime(8, 30) and done.get("premarket") != today:
            jobs.append("premarket")
        if si["after"] and done.get("close") != today:
            jobs.append("close")
        if t >= dtime(17, 0) and done.get("dividends") != today and "close" not in jobs:
            jobs.append("dividends")
        if t >= dtime(18, 15) and done.get("flows") != today:
            jobs.append("flows")
        if t >= dtime(20, 30) and done.get("plan") != today and done.get("close") == today:
            jobs.append("plan")
    if now.weekday() == 5 and t >= dtime(10, 0) and done.get("weekly") != today:
        jobs.append("weekly")
    if now.weekday() == 6 and t >= dtime(11, 0) and done.get("maintenance") != today:
        jobs.append("maintenance")
    if not (X.DATA / "company").exists() and "live" not in jobs:
        jobs.append("company")
    if not (X.DATA / "impact.json").exists() and "live" not in jobs:
        jobs.append("impact")
    if not (X.DATA / "sentiment.json").exists() and "live" not in jobs:
        jobs.append("sentiment")
    if not (X.DATA / "flows.json").exists() or "periods" not in X.load("flows.json", {}):
        if "live" not in jobs and t >= dtime(16, 0) or now.weekday() >= 5:
            jobs.append("flowsfull")
    if "live" not in jobs:
        jobs.append("night")
    if not os.path.exists(X.DATA / "market.json") and "live" not in jobs and "close" not in jobs:
        jobs.insert(0, "marketview")
    return jobs


# ------------------------------------------------------------- settings
def private_state() -> dict:
    p = X.load_private()
    st = {"alert_level": "important", "quiet_start": "23:30", "quiet_end": "07:30", "shariah_only": False,
          "intraday_push": False}
    st.update(p.get("settings") or {})
    p["settings"] = st
    return p


def quiet(now: datetime, st: dict) -> bool:
    try:
        a, b = _t(st["quiet_start"]), _t(st["quiet_end"])
    except Exception:
        return False
    t = now.time()
    return (t >= a or t < b) if a > b else (a <= t < b)


class Alerter:
    def __init__(self, meta: dict, st: dict, now: datetime):
        self.meta, self.st, self.now = meta, st, now
        self.sent = meta.setdefault("sent", {})
        self.feed = X.load("alerts.json", [])

    def send(self, key: str, title: str, msg: str, level: str = "info", public: bool = True,
             private: bool = False, important: bool = False, sym: str | None = None):
        day = self.now.strftime("%Y-%m-%d")
        if key.startswith("once:"):
            once = self.meta.setdefault("once", [])
            if key in once:
                return
            once.append(key)
            self.meta["once"] = once[-400:]
        elif self.sent.get(key) == day:
            return
        self.sent[key] = day
        if public:
            self.feed.insert(0, {"t": self.now.isoformat(timespec="minutes"), "title": title, "msg": msg,
                                 "level": level, "sym": sym})
            self.feed = self.feed[:80]
        lvl = self.st.get("alert_level", "important")
        wants = private or lvl == "all" or (lvl == "important" and important)
        if not wants or (quiet(self.now, self.st) and level != "sell"):
            return
        prio = {"sell": 5, "buy": 4, "warn": 4}.get(level, 3)
        tags = {"sell": "rotating_light", "buy": "chart_with_upwards_trend", "warn": "warning"}.get(level, "bird")
        X.ntfy(title, msg, prio, tags, APP_URL)

    def close(self):
        cut = (self.now - timedelta(days=8)).strftime("%Y-%m-%d")
        self.meta["sent"] = {k: v for k, v in self.sent.items() if v >= cut}
        X.save("alerts.json", self.feed)


# --------------------------------------------------------------- history
def hist_path(sym):
    return X.DATA / "history" / f"{sym}.json"


def load_hist(sym) -> pd.DataFrame | None:
    j = X.load(f"history/{sym}.json", None)
    if not j or not j.get("d"):
        return None
    return pd.DataFrame({"date": pd.to_datetime(j["d"]), "open": j["o"], "high": j["h"], "low": j["l"],
                         "close": j["c"], "volume": j["v"]})


def save_hist(sym, df: pd.DataFrame):
    df = df.sort_values("date").drop_duplicates("date", keep="last").tail(HIST_KEEP)
    r = lambda s: [round(float(x), 2) for x in s]  # noqa: E731
    X.save(f"history/{sym}.json", {"d": df["date"].dt.strftime("%Y-%m-%d").tolist(), "o": r(df.open), "h": r(df.high),
                                    "l": r(df.low), "c": r(df.close), "v": [int(x) for x in df.volume.fillna(0)]})


def refresh_history(symbols: list[str], only_missing: bool):
    n = 0
    for s in symbols:
        if only_missing and hist_path(s).exists():
            continue
        df = psx.history(s)
        if df is not None and not df.empty:
            save_hist(s, df)
            n += 1
    log.info("history refreshed for %d symbols", n)


def append_today(board: pd.DataFrame, symbols: list[str], day: str):
    for s in symbols:
        if s not in board.index:
            continue
        r = board.loc[s]
        cur = float(r.get("current") or 0)
        if not cur or not float(r.get("volume") or 0):
            continue
        df = load_hist(s)
        if df is None:
            continue
        row = {"date": pd.Timestamp(day), "open": float(r.get("open") or cur), "high": float(r.get("high") or cur),
               "low": float(r.get("low") or cur), "close": cur, "volume": float(r.get("volume") or 0)}
        df = pd.concat([df[df["date"] != pd.Timestamp(day)], pd.DataFrame([row])], ignore_index=True)
        save_hist(s, df)


# --------------------------------------------------------------- universe
def build_universe(holding_syms: list[str]) -> dict:
    syms = psx.symbols()
    kse100 = psx.index_members("KSE100")
    kmi = set(psx.index_members("KMIALLSHR"))
    kmi30 = set(psx.index_members("KMI30"))
    kse30 = set(psx.index_members("KSE30"))
    old = X.load("universe_base.json", {})
    if not syms.empty:
        X.save("symbols.json", {str(k): [str(r.get("name") or k), X.short_sector(r.get("sector_name"))]
                                 for k, r in syms.iterrows()})
    if not kse100 and old:
        for s in holding_syms:
            if s not in old:
                nm, sec = s, "Others"
                if not syms.empty and s in syms.index:
                    nm, sec = str(syms.loc[s].get("name") or s), X.short_sector(syms.loc[s].get("sector_name"))
                old[s] = {"name": nm, "sector": sec, "shariah": False, "kmi30": False, "kse100": False, "kse30": False}
        X.save("universe_base.json", old)
        return old
    members = list(dict.fromkeys(kse100 + sorted(kmi) + holding_syms))[:MAX_UNIVERSE]
    base = {}
    for s in members:
        nm, sec = s, "Others"
        if not syms.empty and s in syms.index:
            nm = str(syms.loc[s].get("name") or s)
            sec = X.short_sector(syms.loc[s].get("sector_name"))
        base[s] = {"name": nm, "sector": sec, "shariah": s in kmi, "kmi30": s in kmi30, "kse100": s in kse100,
                   "kse30": s in kse30}
    X.save("universe_base.json", base)
    return base


def weights_kse100(meta: dict | None = None) -> dict:
    t = psx.index_table("KSE100")
    if t is None or t.empty or "idx_weight" not in t.columns:
        return {}
    t["symbol"] = t["symbol"].astype(str).str.upper()
    if meta is not None and "current_index" in t.columns and not meta.get("kse_close"):
        v = pd.to_numeric(t["current_index"], errors="coerce").dropna()
        if len(v) and v.iloc[0] > 1000:
            meta["kse_close"] = float(v.iloc[0])
    return pd.to_numeric(t.set_index("symbol")["idx_weight"], errors="coerce").dropna().to_dict()


# ------------------------------------------------------------ market view
def market_view(board: pd.DataFrame, base: dict, now: datetime, meta: dict, live: bool = False) -> dict:
    uni = [s for s in base if s in board.index]
    b = board.loc[uni].copy()
    b["pct"] = (b["current"] / b["ldcp"] - 1) * 100
    b["value"] = b["current"] * b["volume"].fillna(0)
    w = meta.get("kse_w") or {}
    wsum = sum(w.get(s, 0) for s in b.index)
    if wsum > 0:
        idx_pct = sum(b.loc[s, "pct"] * w.get(s, 0) for s in b.index if s in w) / wsum
    else:
        idx_pct = float(np.average(b["pct"].fillna(0), weights=b["value"].clip(lower=1)))
    kv, kprev = None, None
    k = load_hist("KSE100")
    if k is not None and len(k) >= 2:
        if live:
            kprev = float(k["close"].iloc[-1]) if k["date"].iloc[-1].strftime("%Y-%m-%d") != now.strftime("%Y-%m-%d") else float(k["close"].iloc[-2])
            kv = kprev * (1 + idx_pct / 100)
        else:
            kv, kprev = float(k["close"].iloc[-1]), float(k["close"].iloc[-2])
            idx_pct = (kv / kprev - 1) * 100
    b["sector"] = [base[s]["sector"] for s in b.index]
    sec = b.groupby("sector").apply(lambda g: pd.Series({
        "pct": float(np.average(g["pct"].fillna(0), weights=g["value"].clip(lower=1))),
        "value": float(g["value"].sum()), "n": int(len(g))}), include_groups=False)
    sec = sec.sort_values("pct", ascending=False)
    movers = b.sort_values("pct", ascending=False)
    top = lambda d: [{"s": s, "p": round(float(r.current), 2), "pct": round(float(r.pct), 2), "v": int(r.volume or 0)}  # noqa: E731
                     for s, r in d.iterrows()]
    return {
        "t": now.isoformat(timespec="minutes"),
        "kse100": {"value": round(kv, 2) if kv else None, "pct": round(idx_pct, 2), "prev": round(kprev, 2) if kprev else None},
        "breadth": {"up": int((b.pct > 0).sum()), "down": int((b.pct < 0).sum()), "flat": int((b.pct == 0).sum())},
        "sectors": [{"name": n, "pct": round(r.pct, 2), "value_cr": round(r.value / 1e7, 1)} for n, r in sec.iterrows()],
        "gainers": top(movers.head(6)), "losers": top(movers.tail(6).iloc[::-1]),
        "active": top(b.sort_values("value", ascending=False).head(6)),
        "live": {s: [round(float(r.current), 2), round(float((r.current / r.ldcp - 1) * 100) if r.ldcp else 0, 2), int(r.volume or 0)]
                 for s, r in board.iterrows() if pd.notna(r.current)},
    }


def regime(base: dict) -> tuple[bool, float, str]:
    above, tot = 0, 0
    for s in base:
        df = load_hist(s)
        if df is None or len(df) < 60:
            continue
        c = df["close"]
        tot += 1
        above += int(c.iloc[-1] > c.iloc[-50:].mean())
    br = 100 * above / tot if tot else 50
    k = load_hist("KSE100")
    trend = "side"
    if k is not None and len(k) > 60:
        c = k["close"]
        trend = "up" if c.iloc[-1] > c.iloc[-50:].mean() else "down"
    ok = br >= 50 or trend == "up"
    return ok, round(br, 1), trend


# ---------------------------------------------------------------- jobs
def job_bootstrap(ctx):
    base = build_universe([h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")])
    ctx["base"] = base
    refresh_history(list(base) + IDX, only_missing=True)
    ctx["meta"]["kse_w"] = weights_kse100(ctx["meta"])
    k = load_hist("KSE100")
    if k is not None and len(k):
        ctx["meta"]["kse_close"] = float(k["close"].iloc[-1])
    job_close(ctx, bootstrap=True)
    for extra in (lambda: job_news(ctx, force=True), lambda: job_flows(ctx)):
        try:
            extra()
        except Exception as e:  # noqa: BLE001
            log.warning("bootstrap extra failed: %s", e)


def job_live(ctx):
    now, meta, base, al = ctx["now"], ctx["meta"], ctx["base"], ctx["al"]
    board = psx.live_board()
    if board.empty:
        log.info("live board empty (holiday or PSX down)")
        return
    si = session_info(now)
    mv = market_view(board, base, now, meta, live=True)
    mv["status"] = "open" if si["open"] else "break"
    X.save("market.json", mv)
    uni = X.load("universe.json", {})
    priv, st = ctx["priv"], ctx["priv"]["settings"]
    # 1) swing breakouts forming
    for s, u in uni.items():
        if s not in board.index:
            continue
        if st.get("shariah_only") and not u.get("shariah"):
            continue
        f = A.swing_forming(board.loc[s].to_dict(), u.get("snap", {}), si.get("frac", 0))
        if f:
            al.send(f"form:{s}", f"🔥 Breakout ban raha hai · {s}",
                    f"{s} ({u['sector']}) {f['price']:.2f} par, 55-din high {f['hh55']:.2f} ke upar. Volume pace {f['pace']}x. "
                    f"Close par confirm hoga, phir swing signal aayega.", "info", sym=s)
    # 2) intraday paper trades: record entries at the open
    track = X.load("track.json", [])
    today = now.strftime("%Y-%m-%d")
    for t in track:
        if t.get("type") == "intraday" and t.get("status") == "pending" and t["date"] < today and t["sym"] in board.index:
            r = board.loc[t["sym"]]
            op = float(r.get("open") or r.current)
            g = op / t["prev_close"] - 1
            t["live_entry"] = round(op, 2)
            t["live_ok"] = bool(-0.01 <= g <= 0.02)
            if t["live_ok"] and st.get("intraday_push"):
                al.send(f"intra:{t['sym']}", f"⚡ Intraday (test) · {t['sym']}",
                        f"Entry ~{op:.2f}, SL {op - t['atr']:.2f}, TP {op + t['atr']:.2f}. Aaj close tak. "
                        "Yeh model abhi TEST MODE mein hai.", "buy", private=True, sym=t["sym"])
    X.save("track.json", track)
    # 3) holdings + active trades
    intr = X.load("intraday.json", {})
    ctx["day_hi"] = intr.get("hi", {}) if str(intr.get("t", ""))[:10] == today else {}
    check_holdings(ctx, board, at_close=False)
    # 3b) momentum bursts (all listed shares, high risk)
    momentum_scan(ctx, board, uni, si, today)
    # 4) pump scan (public)
    hot = 0
    for s, r in board.iterrows():
        if s not in uni or hot >= 3:
            continue
        lim = max(0.095 * float(r.ldcp or 0), 0.99 if (r.ldcp or 0) < 10 else 0)
        if (r.current - r.ldcp) >= lim and (uni[s].get("pump", {}).get("score", 0) >= 30):
            hot += 1
            al.send(f"pump:{s}", f"⚠️ Pump warning · {s}",
                    f"{s} upper circuit par. Pehle se: {', '.join(uni[s]['pump'].get('flags', [])[:2])}. Ehtiyat.",
                    "warn", sym=s)
    # 5) opening check + hourly pulse, news every ~hour
    pulse(ctx, mv, si)
    job_news(ctx)


def momentum_scan(ctx, board, uni, si, today):
    al, now = ctx["al"], ctx["now"]
    scr = psx.screener()
    news = X.load("news.json", [])
    news_syms = {s for n in news[:60] for s in n.get("symbols", [])}
    track = X.load("track.json", [])
    have = {t["sym"] for t in track if t.get("type") == "momentum" and t.get("date") == today}
    names = X.load("symbols.json", {})
    hi = ctx.get("day_hi", {})
    found = 0
    for s, r in board.iterrows():
        if s in have or found >= 4:
            continue
        snap = (uni.get(s) or {}).get("snap") or {}
        if not snap.get("vavg20") and not scr.empty and s in scr.index:
            snap = {"vavg20": scr.at[s, "volume_avg_30d"] if "volume_avg_30d" in scr.columns else None}
        if not snap.get("vavg20"):
            continue
        mb = A.momentum_burst(r.to_dict(), snap, si.get("frac", 0), s in news_syms, hi.get(s))
        if not mb:
            continue
        found += 1
        sec = (uni.get(s) or {}).get("sector") or (names.get(s) or ["", "Others"])[1]
        mb.update(sym=s, date=today, id=f"mo-{s}-{today}", status="pending", sector=sec,
                  shariah=bool((uni.get(s) or {}).get("shariah")), t=now.isoformat(timespec="minutes"))
        track.append(mb)
        if ctx["priv"]["settings"].get("shariah_only") and not mb["shariah"]:
            continue
        al.send(f"mo:{s}", f"⚡ MOMENTUM BURST · {s} · HIGH RISK",
                f"{s} aaj {mb['pct']}% upar, volume {mb['pace']}x. " + ("Koi news nahi: bila wajah tezi. " if not mb["news"] else "")
                + f"Entry {mb['entry_lo']}–{mb['entry_hi']} · SL {mb['sl']} · T1 {mb['tp1']} · T2 {mb['tp2']} · 1–3 din. "
                  "Chhoti raqam, SL zaroor. Aisi tezi achanak palat sakti hai.", "buy", important=True, sym=s)
    if found:
        X.save("track.json", track[-800:])
        sigs = X.load("signals.json", {})
        sigs["momentum"] = [t for t in track if t.get("type") == "momentum" and t.get("status") in ("pending", "open")][-15:]
        X.save("signals.json", sigs)


def pulse(ctx, mv, si):
    now, meta, al = ctx["now"], ctx["meta"], ctx["al"]
    rep = X.load("reports.json", {})
    last = rep.get("pulse", [{}])[0].get("t", "") if rep.get("pulse") else ""
    if last and (now - datetime.fromisoformat(last)).total_seconds() < 3300:
        return
    top = mv["sectors"][:3]
    bot = mv["sectors"][-3:]
    plan = rep.get("plan", {})
    ctx_ai = {"kse100_pct": mv["kse100"]["pct"], "breadth": mv["breadth"], "top_sectors": top, "weak_sectors": bot,
              "gainers": mv["gainers"][:4], "losers": mv["losers"][:4], "active": mv["active"][:4],
              "plan_bias": plan.get("bias"), "minutes_since_open": int(si.get("frac", 0) * 360)}
    txt = X.ai_write("Market ki abhi ki halat 3-4 jumlon mein batao: index, kaunse sector chal rahe hain, "
                     "kaun dabao mein hain, aur subah ke plan ke muqable mein market kaisi ja rahi hai.", ctx_ai, 90)
    if not txt:
        txt = (f"KSE-100 abhi {mv['kse100']['pct']:+.2f}%. Upar: {', '.join(x['name'] for x in top)}. "
               f"Dabao: {', '.join(x['name'] for x in bot)}. Breadth {mv['breadth']['up']} up / {mv['breadth']['down']} down.")
    rep.setdefault("pulse", []).insert(0, {"t": now.isoformat(timespec="minutes"), "text": txt})
    rep["pulse"] = rep["pulse"][:12]
    X.save("reports.json", rep)
    first = len([p for p in rep["pulse"] if p["t"][:10] == now.strftime("%Y-%m-%d")]) == 1
    al.send(f"pulse:{now.hour}", "📈 Market Pulse" + (" · Opening" if first else ""), txt, "info", public=False,
            important=first)


def check_holdings(ctx, board: pd.DataFrame | None, at_close: bool):
    priv, al = ctx["priv"], ctx["al"]
    hs = [h for h in priv.get("holdings", []) if h.get("symbol") and float(h.get("qty") or 0) > 0]
    if not hs:
        return
    uni = X.load("universe.json", {})
    flows = X.load("flows.json", {})
    smart = flows.get("smart_5d_by_sector", {})
    for h in hs:
        s = h["symbol"].upper()
        h["symbol"] = s
        u = uni.get(s, {})
        price = None
        if board is not None and not board.empty and s in board.index:
            price = float(board.loc[s, "current"])
        price = price or (u.get("price"))
        if not price:
            continue
        df = load_hist(s)
        sec_flow = (smart.get(u.get("sector", ""), 0) or 0) / 10  # per 10 crore
        for a in A.holding_checks(h, price, u.get("snap", {}), df, u.get("fv", {}), u.get("pump", {}),
                                  u.get("shariah", True), priv["settings"].get("shariah_only", False), sec_flow, at_close):
            al.send(f"h:{s}:{a['rule']}", a["title"], a["msg"], a["level"], public=False, private=True, sym=s)
        if h.get("type") in ("swing", "intraday", "momentum"):
            ldcp = float(board.loc[s, "ldcp"]) if (board is not None and not board.empty and s in board.index) else None
            for a in A.trade_checks(h, price, u.get("snap", {}), ctx.get("day_hi", {}).get(s), ldcp, ctx["now"], at_close):
                al.send(a["key"], a["title"], a["msg"], a["level"], public=False, private=True, sym=s)


def job_close(ctx, bootstrap=False):
    now, meta, base, al = ctx["now"], ctx["meta"], ctx["base"], ctx["al"]
    today = now.strftime("%Y-%m-%d")
    board = psx.live_board()
    traded = not board.empty and board["volume"].fillna(0).sum() > 0
    if traded and bootstrap:
        try:
            mv = market_view(board, base, now, meta)
            mv["status"] = "closed"
            X.save("market.json", mv)
        except Exception as e:  # noqa: BLE001
            log.warning("bootstrap market view failed: %s", e)
    if traded and not bootstrap:
        refresh_history(list(base) + IDX, only_missing=False)  # real OHLC from PSX
        stale = [s_ for s_ in base if (load_hist(s_) is not None and load_hist(s_)["date"].iloc[-1].strftime("%Y-%m-%d") != today)]
        append_today(board, stale, today)
        if meta.get("kse_w") is None or now.weekday() == 0:
            meta["kse_w"] = weights_kse100(meta)
        mv = market_view(board, base, now, meta)
        mv["status"] = "closed"
        if mv["kse100"]["value"]:
            meta["kse_close"] = mv["kse100"]["value"]
        X.save("market.json", mv)
    mv = X.load("market.json", {})
    scr = psx.screener()
    ok_regime, breadth50, ktrend = regime(base)
    flows = X.load("flows.json", {})
    smart = flows.get("smart_5d_by_sector", {})
    # sector P/E medians
    sec_pe = {}
    if not scr.empty and "pe_ratio" in scr.columns:
        tmp = pd.DataFrame({"sector": [base.get(s, {}).get("sector") for s in scr.index], "pe": scr["pe_ratio"]},
                           index=scr.index)
        tmp = tmp[tmp.index.isin(base.keys()) & (tmp.pe > 0) & (tmp.pe < 80)]
        sec_pe = tmp.groupby("sector")["pe"].median().round(2).to_dict()
    mcaps = scr["market_cap"].reindex(list(base)).rank(pct=True).to_dict() if (not scr.empty and "market_cap" in scr) else {}
    uni, new_sw, intra_setups = {}, [], []
    track = X.load("track.json", [])
    open_syms = {t["sym"] for t in track if t.get("status") in ("open", "pending") and t["type"] == "swing"}
    bad = []
    for s, b in base.items():
      try:
        raw = load_hist(s)
        if raw is None or len(raw) < 30:
            continue
        df = A.indicators(A.clean_history(raw))
        snap = A.snapshot(df)
        if not snap:
            continue
        sc = scr.loc[s].to_dict() if (not scr.empty and s in scr.index) else {}
        sc = {k: (None if (not isinstance(v, str) and pd.api.types.is_scalar(v) and pd.isna(v)) else v) for k, v in sc.items()}
        sc["mc_rank"] = mcaps.get(s)
        spe = sec_pe.get(b["sector"])
        price = snap["close"]
        fv = A.fair_value(price, sc.get("pe_ratio"), sc.get("dividend_yield"), spe, snap.get("sma200"), POLICY_RATE)
        pump = A.pump_risk(df, None, sc, spe)
        flow = (smart.get(b["sector"], 0) or 0) / 10
        scs = A.scores(snap, sc, fv, spe, flow)
        uni[s] = {**b, "price": price, "pe": sc.get("pe_ratio"), "dy": sc.get("dividend_yield"),
                  "ff": sc.get("free_float"), "mcap": sc.get("market_cap"), "sector_pe": spe,
                  "snap": snap, "fv": fv, "pump": pump, "score": scs}
        sig = A.swing_signal(df, ok_regime)
        if sig:
            atr_ = snap.get("atr")
            sig["eta1"] = A.eta_days(sig["tp1"] - price, atr_)
            sig["eta2"] = A.eta_days(sig["tp2"] - price, atr_)
        if sig and s not in open_syms:
            sig.update(sym=s, date=today, sector=b["sector"], shariah=b["shariah"], id=f"sw-{s}-{today}",
                       status="pending")
            new_sw.append(sig)
        it = A.intraday_setup(df, ok_regime)
        if it:
            it.update(sym=s, date=today, type="intraday", id=f"in-{s}-{today}", status="pending",
                      sector=b["sector"], shariah=b["shariah"])
            intra_setups.append(it)
        # evaluate tracked signals
        for t in track:
            if t["sym"] == s and t.get("status") in ("pending", "open"):
                X.evaluate_signal(t, df)
      except Exception as e:  # noqa: BLE001
        import traceback
        bad.append({"sym": s, "error": repr(e), "trace": traceback.format_exc()[-1200:]})
    if bad:
        errs = X.load("errors.json", [])
        errs.insert(0, {"t": now.isoformat(timespec="minutes"), "job": "close-symbols", "error": f"{len(bad)} shares fail",
                        "trace": "\n".join(f"{b['sym']}: {b['error']}" for b in bad[:10]) + "\n" + bad[0]["trace"]})
        X.save("errors.json", errs[:20])
    # momentum / other tracked trades outside the universe
    for t in track:
        if t.get("status") in ("pending", "open") and t["sym"] not in base and t.get("type") == "momentum":
            hdf = psx.history(t["sym"])
            if hdf is not None and not hdf.empty:
                X.evaluate_signal(t, hdf)
    X.save("universe.json", uni)
    track = [t for t in track if not (t["type"] == "intraday" and t["date"] == today)] + new_sw + intra_setups
    seen_ids, dedup = set(), []
    for t in reversed(track):
        if t.get("id") in seen_ids:
            continue
        seen_ids.add(t.get("id")); dedup.append(t)
    track = list(reversed(dedup))[-600:]
    X.save("track.json", track)
    # long-term list
    lt = sorted(uni.items(), key=lambda kv: kv[1]["score"]["total"], reverse=True)
    longs = [{"sym": s, "sector": u["sector"], "shariah": u["shariah"], "score": u["score"]["total"],
              "fv": u["fv"].get("fv"), "gap": u["fv"].get("gap"), "dy": u.get("dy"), "price": u["price"]}
             for s, u in lt if u["pump"]["level"] != "high" and (u.get("pe") or 0) > 0][:30]
    sigs = {"t": now.isoformat(timespec="minutes"), "regime": {"ok": ok_regime, "breadth": breadth50, "kse_trend": ktrend},
            "momentum": [t for t in track if t.get("type") == "momentum" and t.get("status") in ("pending", "open")][-15:],
            "swing": [t for t in track if t["type"] == "swing" and t.get("status") in ("pending", "open")][-20:],
            "intraday": [t for t in track if t["type"] == "intraday" and t.get("status") == "pending"][-15:],
            "long": longs, "stats": X.tracker_stats(track),
            "recent": [t for t in track if t.get("status") in ("win", "loss")][-40:]}
    X.save("signals.json", sigs)
    try:
        if not bootstrap:
            hold = [h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")]
            rot = sorted(base)
            k = (now.toordinal() % 4)
            job_company(ctx, list(dict.fromkeys(hold + rot[k::4])))
        build_dividends(base)
        build_opps(uni, sigs, flows, smart)
    except Exception as e:  # noqa: BLE001
        log.warning("opps/dividends failed: %s", e)
    try:
        build_sentiment(base)
    except Exception as e:  # noqa: BLE001
        log.warning("sentiment failed: %s", e)
    if bootstrap:
        return
    st = ctx["priv"]["settings"]
    for sg in new_sw:
        if st.get("shariah_only") and not sg["shariah"]:
            continue
        al.send(f"sw:{sg['sym']}", f"🟢 SWING BUY · {sg['sym']} ({sg['sector']})",
                f"Kal entry {sg['entry_lo']}–{sg['entry_hi']} · SL {sg['sl']} · T1 {sg['tp1']} · T2 {sg['tp2']} · "
                f"~20 din. Wajah: {sg['why'][0]}, {sg['why'][1]}. Tested win ~46%, R:R 1:2.", "buy",
                important=True, sym=sg["sym"])
    check_holdings(ctx, board if traded else None, at_close=True)
    plan_check(ctx, mv)
    filings_check(ctx, uni)
    closing_report(ctx, mv, uni, flows, ok_regime, breadth50)
    try:
        dividend_alerts(ctx)
    except Exception as e:  # noqa: BLE001
        log.warning("dividend alerts failed: %s", e)


def job_company(ctx, symbols: list[str]):
    import requests as _rq
    ses = _rq.Session()
    n = 0
    for s in symbols:
        d = C.fetch_company(s, ses)
        if d:
            X.save(f"company/{s}.json", d)
            n += 1
        time.sleep(0.3)
    log.info("company pages: %d/%d", n, len(symbols))
    build_dividends(X.load("universe_base.json", {}))
    try:
        build_announcements()
        build_impact(ctx, ai=False)
    except Exception as e:  # noqa: BLE001
        log.warning("announcements failed: %s", e)


def build_sentiment(base: dict):
    """Phoenix Fear & Greed (data/sentiment.json)."""
    kse = load_hist("KSE100")
    hists = {s: load_hist(s) for s in base}
    fl = X.load("flows.json", {})
    f5 = None
    if fl.get("grid"):
        f5 = sum(float(v.get("Foreign", 0) or 0) for v in fl["grid"].values())
    out = SN.compute(kse, hists, f5)
    if out:
        out["t"] = X.now().isoformat(timespec="minutes")
        out["flows_date"] = fl.get("date")
        X.save("sentiment.json", out)
        log.info("fear&greed %s (%s)", out["score"], out["zone"])
    return out


ANN_TAGS = [("dividend", "Dividend"), ("bonus", "Bonus"), ("right", "Right Shares"), ("board meeting", "Board Meeting"),
            ("financial result", "Results"), ("results", "Results"), ("material", "Material Info"),
            ("acquisition", "Acquisition"), ("merger", "Merger"), ("director", "Insider/Director"),
            ("agm", "AGM"), ("eogm", "EOGM"), ("credit rating", "Rating"), ("book closure", "Book Closure")]


def build_announcements():
    """Market-wide announcement timeline from the company pages the robot keeps (data/announcements.json)."""
    rows = []
    folder = X.DATA / "company"
    if not folder.exists():
        return
    for f in folder.glob("*.json"):
        d = X.load(f"company/{f.name}", {})
        sym = f.stem
        for a in (d.get("announcements") or [])[:12]:
            dt = _d(a.get("date"))
            if not dt:
                continue
            title = str(a.get("title", ""))
            low = title.lower()
            tag = next((t for k, t in ANN_TAGS if k in low), {"results": "Results", "board": "Board Meeting"}.get(a.get("kind"), "Notice"))
            rows.append({"sym": sym, "date": dt.strftime("%Y-%m-%d"), "title": title[:220], "tag": tag,
                         "kind": a.get("kind", "other"), "link": a.get("link") or a.get("pdf")})
    rows.sort(key=lambda r: r["date"], reverse=True)
    X.save("announcements.json", {"t": X.now().isoformat(timespec="minutes"), "items": rows[:150]})


def _d(s):
    for fmt in ("%B %d, %Y %I:%M %p", "%B %d, %Y", "%b %d, %Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(str(s).strip(), fmt)
        except ValueError:
            continue
    return None


def build_dividends(base: dict):
    names = X.load("symbols.json", {})
    uni = X.load("universe.json", {})
    today = X.now().strftime("%Y-%m-%d")
    upcoming, comp, actions = [], {}, []
    for f in (X.DATA / "company").glob("*.json") if (X.DATA / "company").exists() else []:
        c = X.load(f"company/{f.name}", {})
        s = c.get("sym") or f.stem
        pays = c.get("payouts") or []
        nm, sec = (names.get(s) or [s, (base.get(s) or {}).get("sector", "Others")])[:2]
        price = (uni.get(s) or {}).get("price")
        hist = []
        for p in pays:
            for it in p.get("items", []):
                row = {"sym": s, "name": nm, "sector": sec, "kind": it["kind"], "pct": it["pct"], "rs": it.get("rs"),
                       "final": it.get("final"), "period": p.get("period"), "announced": p.get("announced"),
                       "ex_date": p.get("ex_date"), "last_buy": p.get("last_buy"), "bc_start": p.get("bc_start"),
                       "bc_end": p.get("bc_end"), "shariah": bool((base.get(s) or {}).get("shariah")), "price": price}
                hist.append(row)
                if p.get("bc_start") and p["bc_start"] >= today:
                    (upcoming if it["kind"] == "cash" else actions).append(row)
        if not hist:
            continue
        cash = [h for h in hist if h["kind"] == "cash" and h.get("rs")]
        nxt = None
        for h in cash:
            a = _d(h.get("announced"))
            if a:
                guess = a.replace(year=a.year + 1)
                if guess.strftime("%Y-%m-%d") >= today and (nxt is None or guess < nxt[0]):
                    nxt = (guess, h["rs"], h["period"])
        yr = {}
        for h in cash:
            a = _d(h.get("announced"))
            if a:
                yr[a.year] = round(yr.get(a.year, 0) + h["rs"], 2)
        comp[s] = {"name": nm, "sector": sec, "pattern": c.get("div_pattern"), "face": c.get("face"),
                   "history": hist[:8], "yearly_rs": yr, "price": price, "dy": (uni.get(s) or {}).get("dy"),
                   "eps": c.get("eps_last"), "next_est": {"month": nxt[0].strftime("%Y-%m"), "rs": nxt[1], "period": nxt[2]} if nxt else None}
    # whole-market list from PSX (covers shares outside the analysed universe too)
    try:
        mk = C.market_payouts(150)
        if mk:
            X.save("payouts_market.json", {"t": X.now().isoformat(timespec="minutes"), "items": mk})
        else:
            mk = X.load("payouts_market.json", {}).get("items", [])
    except Exception as e:  # noqa: BLE001
        log.warning("market payouts failed: %s", e)
        mk = []
    seen = {(r["sym"], r["bc_start"], r["kind"]) for r in upcoming + actions}
    for p in mk:
        if not p.get("bc_start") or p["bc_start"] < today:
            continue
        s = p["sym"]
        cj = X.load(f"company/{s}.json", {}) if (X.DATA / "company" / f"{s}.json").exists() else {}
        face = None
        try:
            face = float(cj.get("face")) if cj.get("face") else None
        except (TypeError, ValueError):
            face = None
        nm, sec = (names.get(s) or [p["name"], X.short_sector(p["sector_name"])])[:2]
        for it in p["items"]:
            if (s, p["bc_start"], it["kind"]) in seen:
                continue
            row = {"sym": s, "name": nm, "sector": sec, "kind": it["kind"], "pct": it["pct"],
                   "rs": round(it["pct"] / 100 * (face or 10), 2) if it["kind"] == "cash" else None, "face_guess": face is None,
                   "final": it.get("final"), "period": "", "announced": p["announced"], "ex_date": p["ex_date"], "last_buy": p["last_buy"],
                   "bc_start": p["bc_start"], "bc_end": p["bc_end"], "shariah": bool((base.get(s) or {}).get("shariah")),
                   "price": (uni.get(s) or {}).get("price")}
            (upcoming if it["kind"] == "cash" else actions).append(row)
    upcoming.sort(key=lambda r: r["bc_start"])
    actions.sort(key=lambda r: r["bc_start"])
    X.save("dividends.json", {"t": X.now().isoformat(timespec="minutes"), "upcoming": upcoming, "actions": actions,
                              "companies": comp})


def _bdays_until(day: str, today_: datetime) -> int:
    d = _d(day)
    if not d:
        return 99
    n, cur = 0, today_.date()
    while cur < d.date():
        cur += timedelta(days=1)
        if cur.weekday() < 5:
            n += 1
    return n


def dividend_alerts(ctx):
    """💰 alerts: last day to buy coming up, and new dividend announcements for my holdings."""
    dv = X.load("dividends.json", {})
    al, now = ctx["al"], ctx["now"]
    hold = {h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")}
    st = ctx["priv"]["settings"]
    wht = float(st.get("wht", 15) or 15) / 100
    for r in dv.get("upcoming", []) + dv.get("actions", []):
        if not r.get("last_buy"):
            continue
        n = _bdays_until(r["last_buy"], now)
        mine = r["sym"] in hold
        if 0 <= n <= 2:
            if r["kind"] == "cash" and r.get("rs"):
                y = f", yield {r['rs'] / r['price'] * 100:.1f}%" if r.get("price") else ""
                msg = (f"{r['sym']} Rs {r['rs']}/share ({r['pct']:g}%){y}. Tax ke baad ~Rs {r['rs'] * (1 - wht):.2f}. "
                       f"Aakhri khareed {r['last_buy']}, ex-date {r['ex_date']}. Ex-date par price aksar itni hi gir jati hai.")
            else:
                msg = f"{r['sym']} {r['pct']:g}% {r['kind']}. Aakhri khareed {r['last_buy']}, book closure {r['bc_start']}."
            when = "aaj" if n == 0 else "kal" if n == 1 else "2 din mein"
            al.send(f"once:div:{r['sym']}:{r['bc_start']}:{r['kind']}", f"💰 Dividend · {r['sym']} · aakhri khareed {when}",
                    msg, "info", public=not mine, private=mine, important=True, sym=r["sym"])
    for r in X.load("payouts_market.json", {}).get("items", [])[:40]:
        a = _d(r.get("announced"))
        if r["sym"] in hold and a and (now.date() - a.date()).days <= 2 and r.get("items"):
            al.send(f"once:divann:{r['sym']}:{r.get('bc_start')}", f"💰 {r['sym']} ne dividend announce kiya",
                    f"{r['details']} · book closure {r.get('bc_start') or '-'} · aakhri khareed {r.get('last_buy') or '-'}.",
                    "buy", public=False, private=True, important=True, sym=r["sym"])


def build_opps(uni: dict, sigs: dict, flows: dict, smart: dict):
    news = X.load("news.json", [])[:60]
    divs = X.load("dividends.json", {}).get("companies", {})
    sec_news = {}
    for n in news:
        for sct in n.get("sectors", []):
            sec_news[sct] = sec_news.get(sct, 0) + (1 if n["dir"] == "up" else -1 if n["dir"] == "down" else 0)
    sw = {t["sym"]: t for t in sigs.get("swing", [])}
    mo = {t["sym"]: t for t in sigs.get("momentum", [])}
    by = {}
    for s, u in uni.items():
        sn, fv, sc = u.get("snap", {}), u.get("fv", {}), u.get("score", {})
        price, atr = u.get("price"), sn.get("atr") or 0
        if not price:
            continue
        tags, plan = [], None
        liq = round((sn.get("vavg20") or 0) * price / 1e7, 2)
        if s in sw:
            t = sw[s]
            tags.append("swing")
            plan = {"kind": "Swing", "entry": [t["entry_lo"], t["entry_hi"]], "sl": t["sl"], "tp1": t["tp1"], "tp2": t["tp2"],
                    "eta": f"T1 ~{t.get('eta1') or '?'} din, T2 ~{t.get('eta2') or '?'} din", "why": t.get("why", [])}
        if s in mo:
            t = mo[s]
            tags.append("momentum")
            plan = plan or {"kind": "Momentum (high risk)", "entry": [t["entry_lo"], t["entry_hi"]], "sl": t["sl"],
                            "tp1": t["tp1"], "tp2": t["tp2"], "eta": "1–3 din", "why": t.get("why", [])}
        hh = sn.get("hh55")
        if hh and sn.get("trend") == "up" and 0.97 * hh <= price <= hh:
            tags.append("breakout")
            plan = plan or {"kind": "Breakout watch", "entry": [round(hh * 1.002, 2), round(hh * 1.02, 2)],
                            "sl": round(hh - 2 * atr, 2) if atr else None, "tp1": round(hh + 2 * atr, 2) if atr else None,
                            "tp2": round(hh + 4 * atr, 2) if atr else None,
                            "eta": f"Breakout ke baad T1 ~{A.eta_days(2 * atr, atr) or '?'} din", "why": [f"55-din high {hh} ke qareeb, trend up"]}
        if sc.get("total", 0) >= 65 and (fv.get("gap") or 0) >= 15 and sn.get("trend") != "down" and (u.get("pe") or 0) > 0:
            tags.append("value")
            plan = plan or {"kind": "Long-term value", "entry": [sn.get("support") or round(price * 0.97, 2), price],
                            "sl": round(price - 2.5 * atr, 2) if atr else None, "tp1": fv.get("fv"), "tp2": None,
                            "eta": "6–12 mahine (fair value tak)", "why": [f"Fair value {fv.get('fv')} ({fv.get('gap')}% discount)", f"Score {sc.get('total')}"]}
        dyv = u.get("dy") or 0
        if dyv >= 6 and (u.get("pe") or 0) > 0:
            tags.append("dividend")
            nx = (divs.get(s) or {}).get("next_est")
            plan = plan or {"kind": "Dividend", "entry": [sn.get("support") or round(price * 0.97, 2), price],
                            "sl": round(price - 2.5 * atr, 2) if atr else None,
                            "tp1": fv.get("fv") if (fv.get("fv") or 0) > price else None, "tp2": None,
                            "eta": f"Agla dividend ~{nx['month']} (andaza Rs {nx['rs']})" if nx else "Dividend + 6–12 mahine",
                            "why": [f"Dividend yield {dyv}%"]}
        if not tags:
            continue
        plan["invalid"] = plan.get("sl")
        rr = None
        if plan.get("sl") and plan.get("tp1") and price > plan["sl"] and plan["tp1"] > price:
            rr = round((plan["tp1"] - price) / (price - plan["sl"]), 1)
        by.setdefault(u["sector"], []).append({"sym": s, "name": u.get("name"), "tags": tags, "score": sc.get("total"),
                                               "price": price, "shariah": u.get("shariah"), "liq_cr": liq, "rr": rr,
                                               "thin": liq < 0.5, "plan": plan, "pump": u.get("pump", {}).get("level")})
    sectors = []
    for name, items in by.items():
        r5 = [uni[i["sym"]]["snap"].get("r5") or 0 for i in items]
        score = round(sum(r5) / len(r5) + (smart.get(name, 0) or 0) / 20 + sec_news.get(name, 0) * 0.5
                      + sum(i["score"] or 0 for i in items) / len(items) / 20, 2)
        items.sort(key=lambda i: (-len(i["tags"]), -(i["score"] or 0)))
        sectors.append({"name": name, "score": score, "flow_cr": round(smart.get(name, 0) or 0, 1), "news": sec_news.get(name, 0),
                        "n": len(items), "items": items[:12]})
    sectors.sort(key=lambda x: -x["score"])
    X.save("opportunities.json", {"t": X.now().isoformat(timespec="minutes"), "sectors": sectors})


def plan_check(ctx, mv):
    rep = X.load("reports.json", {})
    plan = rep.get("plan")
    today = ctx["now"].strftime("%Y-%m-%d")
    if not plan or plan.get("for") != today or plan.get("checked"):
        return
    pct = (mv.get("kse100") or {}).get("pct")
    if pct is None:
        return
    actual = "up" if pct > 0.3 else ("down" if pct < -0.3 else "flat")
    hit = actual == plan.get("bias")
    plan["checked"] = {"actual": actual, "pct": pct, "hit": hit}
    rep["plan"] = plan
    X.save("reports.json", rep)
    track = X.load("track.json", [])
    track.append({"type": "plan", "sym": "KSE100", "date": today, "status": "win" if hit else "loss", "pnl": 0,
                  "bias": plan.get("bias"), "actual": actual, "id": f"plan-{today}"})
    X.save("track.json", track)


def filings_check(ctx, uni):
    f = psx.filings()
    if f is None or f.empty or "symbol" not in f.columns:
        return
    today = ctx["now"].strftime("%Y-%m-%d")
    f["symbol"] = f["symbol"].astype(str).str.upper()
    f["pd"] = pd.to_datetime(f.get("posting_date"), errors="coerce").dt.strftime("%Y-%m-%d")
    hold = {h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")}
    for _, r in f[f["pd"] == today].iterrows():
        s = r["symbol"]
        if s in uni:
            ctx["al"].send(f"fil:{s}", f"📄 Results aaye · {s}", f"{s} ne {r.get('type', '')} {r.get('period_ended', '')} "
                           "ke results jari kiye. Kal ki price par asar aa sakta hai.", "info",
                           private=s in hold, important=s in hold, sym=s)


def closing_report(ctx, mv, uni, flows, ok_regime, breadth50):
    now = ctx["now"]
    rep = X.load("reports.json", {})
    news = X.load("news.json", [])[:12]
    data = {"kse100": mv.get("kse100"), "breadth": mv.get("breadth"), "sectors_top": mv.get("sectors", [])[:4],
            "sectors_weak": mv.get("sectors", [])[-4:], "gainers": mv.get("gainers", [])[:5],
            "losers": mv.get("losers", [])[:5], "most_active": mv.get("active", [])[:5],
            "institutions_last_day": flows.get("today_by_client"), "institutions_date": flows.get("date"),
            "smart_money_5d_by_sector": flows.get("smart_5d_by_sector"), "regime_ok": ok_regime,
            "pct_stocks_above_50d": breadth50, "news": [n["title"] for n in news]}
    txt = X.ai_write("Aaj ki PSX closing report likho: (1) index aur breadth, (2) kaunse sector chale aur kyun "
                     "(news se jor kar), (3) bade institutions ka rujhan, (4) kal ke liye 2 cheezein jin par nazar rakhni hai.",
                     data, 200)
    if not txt:
        k = mv.get("kse100") or {}
        txt = (f"KSE-100 aaj {k.get('pct', 0):+.2f}% ({k.get('value') or ''}). Breadth {mv.get('breadth', {}).get('up')} up / "
               f"{mv.get('breadth', {}).get('down')} down. Aage: {', '.join(x['name'] for x in mv.get('sectors', [])[:3])}. "
               f"Peeche: {', '.join(x['name'] for x in mv.get('sectors', [])[-3:])}.")
    rep["closing"] = {"t": now.isoformat(timespec="minutes"), "date": now.strftime("%Y-%m-%d"), "text": txt, "data": data}
    X.save("reports.json", rep)
    ctx["al"].send("closing", "📊 Closing report tayyar", txt[:300], "info", public=False, important=True)


def job_flows(ctx):
    df = X.fetch_flows()
    if df.empty:
        log.info("flows not available yet")
        return False
    sm = X.summarize_flows(df)
    if sm.get("date") != ctx["now"].strftime("%Y-%m-%d"):
        X.save("flows.json", sm)
        log.info("flows still for %s", sm.get("date"))
        return False
    X.save("flows.json", sm)
    try:
        build_sentiment(ctx["base"])
    except Exception as e:  # noqa: BLE001
        log.warning("sentiment failed: %s", e)
    tc = sm.get("today_by_client", {})
    s5 = sm.get("smart_5d_by_sector", {})
    buy = [k for k, v in sorted(s5.items(), key=lambda kv: -kv[1]) if v > 0 and k != "Others"][:3]
    sell = [k for k, v in sorted(s5.items(), key=lambda kv: kv[1]) if v < 0 and k != "Others"][:3]
    msg = (f"Aaj: Foreign {tc.get('Foreign', 0):+.1f} cr, Funds {tc.get('Funds', 0):+.1f} cr, Banks {tc.get('Banks', 0):+.1f} cr, "
           f"Individuals {tc.get('Individuals', 0):+.1f} cr. 5-din buying: {', '.join(buy) or '-'}. Selling: {', '.join(sell) or '-'}.")
    ctx["al"].send("flows", "🏦 Smart Money report", msg, "info", important=True)
    return True


def job_news(ctx, force=False):
    last = ctx["meta"].get("news_t")
    if not force and last and (ctx["now"] - datetime.fromisoformat(last)).total_seconds() < 50 * 60:
        return
    ctx["meta"]["news_t"] = ctx["now"].isoformat(timespec="minutes")
    base = ctx["base"]
    names = {s: v.get("name", "") for s, v in base.items()}
    fresh = X.fetch_news(names)
    old = X.load("news.json", [])
    seen = {n["title"] for n in old}
    new = [n for n in fresh if n["title"] not in seen]
    X.save("news.json", (new + old)[:80])
    imp = build_impact(ctx, ai=bool(new))
    if imp:
        hold = {h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")}
        uni = X.load("universe.json", {})
        hsec = {}
        for h_ in hold:
            hsec.setdefault((uni.get(h_) or {}).get("sector"), []).append(h_)
        fresh_t = {n["title"] for n in new}
        for it in imp["items"]:
            if it["title"] not in fresh_t:
                continue
            for sc in it["sectors"]:
                mine_ = [x for x in hsec.get(sc["sector"], []) if x not in it.get("_alerted", [])]
                if sc["st"] >= 2 and sc["dir"] and mine_:
                    arrow = "⬆" if sc["dir"] > 0 else "⬇"
                    ctx["al"].send(f"imp:{hash(it['title'] + sc['sector']) % 10**8}", f"📰 {arrow} Asar · {', '.join(mine_[:3])}",
                                   f"{it['label']}: {it['title'][:120]} → {sc['sector']} {arrow} ({sc['why']}).",
                                   "warn" if sc["dir"] < 0 else "info", public=False, private=True, important=True)
    if not new:
        return
    hold = {h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")}
    for n in new[:8]:
        mine = [s for s in n["symbols"] if s in hold]
        big = n["market"] and abs(n["score"]) >= 2
        if mine or big:
            arrow = "⬆" if n["dir"] == "up" else ("⬇" if n["dir"] == "down" else "•")
            ctx["al"].send(f"news:{hash(n['title']) % 10**8}", f"🔔 {arrow} News" + (f" · {', '.join(mine)}" if mine else ""),
                           n["title"] + (f" (Sectors: {', '.join(n['sectors'])})" if n["sectors"] else ""),
                           "warn" if n["dir"] == "down" else "info", public=False, private=bool(mine), important=True)
    txt = X.ai_write("In nayi khabron ka PSX par asar batao: har ahem khabar ke liye kaunsa sector ya share, "
                     "upar ya neeche, aur kyun. Phir ek line mein kal ke liye kul asar.",
                     {"news": [{k: n[k] for k in ("title", "src", "sectors", "symbols", "dir")} for n in new[:15]]}, 170)
    if txt:
        rep = X.load("reports.json", {})
        rep.setdefault("night", []).insert(0, {"t": ctx["now"].isoformat(timespec="minutes"), "text": txt,
                                               "count": len(new)})
        rep["night"] = rep["night"][:12]
        X.save("reports.json", rep)


def build_impact(ctx, ai: bool = True):
    """Impact Desk: news + data + events + results/mergers -> sectors and shares (data/impact.json)."""
    try:
        uni = X.load("universe.json", {})
        ann = X.load("announcements.json", {}).get("items", [])
        comps = {a["sym"]: X.load(f"company/{a['sym']}.json", {}) for a in ann[:60]}
        imp = IM.build(X.load("news.json", []), ann, uni, comps, ctx["now"])
        old = X.load("impact.json", {})
        txt = None
        if ai:
            top = [{k: it[k] for k in ("title", "label", "kind", "market", "sectors", "shares")} for it in imp["items"][:18]]
            txt = X.ai_write("Yeh PSX ki taaza khabrein, maeeshat ka data, events, results aur mergers hain, har ek ke saath andazan sector/share asar. "
                             "Metal Guardian ki tarah 'Impact summary' likho: pehle 3-5 sab se ahem cheezein (har ek: kya hua, kis sector par ⬆/⬇, kaunse shares, kyun). "
                             "Phir 'Sectors par kul asar' (faida / nuksan) aur 'Aage kya dekhna hai'. Guarantee nahi, imkaan ki zubaan.",
                             {"items": top, "sector_pulse": imp["sectors"][:10]}, 230)
        imp["summary"] = {"t": ctx["now"].isoformat(timespec="minutes"), "text": txt, "ai": True} if txt else \
            (old.get("summary") if old.get("summary", {}).get("ai") and not ai else {"t": ctx["now"].isoformat(timespec="minutes"), "text": IM.fallback_text(imp), "ai": False})
        X.save("impact.json", imp)
        return imp
    except Exception as e:  # noqa: BLE001
        log.warning("impact failed: %s", e)
        return None


def next_trading_day(now: datetime) -> str:
    d = now.date() + timedelta(days=1)
    while d.weekday() >= 5:
        d += timedelta(days=1)
    return d.strftime("%Y-%m-%d")


def job_plan(ctx):
    now, al = ctx["now"], ctx["al"]
    mv = X.load("market.json", {})
    uni = X.load("universe.json", {})
    sigs = X.load("signals.json", {})
    flows = X.load("flows.json", {})
    news = X.load("news.json", [])[:25]
    reg = sigs.get("regime", {})
    smart = flows.get("smart_5d_by_sector", {})
    news_net = sum((1 if n["dir"] == "up" else -1 if n["dir"] == "down" else 0) for n in news if n.get("market"))
    sc = A.scenarios((mv.get("kse100") or {}).get("pct"), reg.get("breadth", 50),
                     sum(smart.values()) / 50 if smart else 0, news_net / 3, reg.get("kse_trend", "side"))
    bias = "up" if sc["up"] >= sc["down"] + 10 else ("down" if sc["down"] >= sc["up"] + 10 else "flat")
    # sectors to watch: relative strength (5d) + smart money
    sec_rs = {}
    for s, u in uni.items():
        r5 = u.get("snap", {}).get("r5")
        if r5 is not None:
            sec_rs.setdefault(u["sector"], []).append(r5)
    sec_score = {k: (np.mean(v) + (smart.get(k, 0) or 0) / 20) for k, v in sec_rs.items() if len(v) >= 3}
    hot = sorted(sec_score, key=sec_score.get, reverse=True)[:4]
    cold = [k for k in sorted(sec_score, key=sec_score.get) if k not in hot][:3]
    watch = []
    for t in sigs.get("swing", []):
        if t.get("date") == now.strftime("%Y-%m-%d"):
            watch.append({"sym": t["sym"], "why": "Naya swing breakout", "entry": f"{t['entry_lo']}–{t['entry_hi']}",
                          "sl": t["sl"], "tp": t["tp2"]})
    for s, u in uni.items():
        sn = u.get("snap", {})
        if sn.get("hh55") and sn.get("close") and 0.98 * sn["hh55"] <= sn["close"] <= sn["hh55"] and sn.get("trend") == "up":
            watch.append({"sym": s, "why": f"Breakout ke qareeb ({sn['hh55']})", "entry": f"> {sn['hh55']}",
                          "sl": round(sn["hh55"] - 2 * (sn.get("atr") or 0), 2), "tp": None})
    watch = watch[:10]
    data = {"scenario_probabilities": sc, "bias": bias, "hot_sectors": hot, "weak_sectors": cold,
            "smart_money_5d": smart, "today": mv.get("kse100"), "watchlist": watch,
            "overnight_news": [{"t": n["title"], "dir": n["dir"], "sectors": n["sectors"]} for n in news[:12]],
            "pct_stocks_above_50d": reg.get("breadth")}
    txt = X.ai_write("Kal (agle trading din) ka PSX plan likho: teen scenarios (tezi/normal/mandi) diye gaye imkaan ke "
                     "saath aur har ek ki wajah; kaunse sector dauray ga ka imkaan aur kyun; watchlist mein se 3 shares "
                     "aur un par kya dekhna hai; kis cheez se plan badal sakta hai.", data, 230)
    if not txt:
        txt = (f"Kal ka imkaan: tezi {sc['up']}%, normal {sc['flat']}%, mandi {sc['down']}%. "
               f"Nazar: {', '.join(hot)}. Kamzor: {', '.join(cold)}.")
    rep = X.load("reports.json", {})
    rep["plan"] = {"t": now.isoformat(timespec="minutes"), "for": next_trading_day(now), "bias": bias,
                   "scenarios": sc, "hot": hot, "cold": cold, "watch": watch, "text": txt}
    X.save("reports.json", rep)
    al.send("plan", f"🌙 Kal ka plan ({rep['plan']['for']})",
            f"Tezi {sc['up']}% · Normal {sc['flat']}% · Mandi {sc['down']}%. Sectors: {', '.join(hot[:3])}.",
            "info", public=False, important=True)
    holdings_note(ctx, uni, smart)


def holdings_note(ctx, uni, smart):
    hs = [h for h in ctx["priv"].get("holdings", []) if h.get("symbol")]
    if not hs:
        return
    lines = []
    for h in hs[:12]:
        s = h["symbol"].upper()
        u = uni.get(s)
        if not u:
            continue
        hl = A.health(h, u["price"], u.get("snap", {}), u.get("fv", {}), u.get("pump", {}))
        tag = {"strong": "Strong Hold", "hold": "Hold", "weak": "Weak", "exit": "Exit zone"}[hl]
        sl = h.get("sl") or round(float(h.get("avg", 0)) - 2 * (u.get("snap", {}).get("atr") or 0), 2)
        lines.append(f"{s}: {tag}, SL {sl}")
    if lines:
        ctx["al"].send("hplan", "🧭 Kal aap ki holdings", " · ".join(lines), "info", public=False, private=True)


def job_premarket(ctx):
    base = build_universe([h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")])
    ctx["base"] = base
    refresh_history(list(base), only_missing=True)
    rep = X.load("reports.json", {})
    plan = rep.get("plan", {})
    news = [n for n in X.load("news.json", [])[:20]]
    data = {"plan": {k: plan.get(k) for k in ("for", "bias", "scenarios", "hot", "cold", "watch")},
            "latest_news": [{"t": n["title"], "dir": n["dir"], "sectors": n["sectors"]} for n in news[:12]]}
    txt = X.ai_write("Market khulne se pehle ka chhota brief: raat ke plan ke baad kya badla (news), aaj ki opening "
                     "ka imkaan, aur pehle 30 minute mein kis cheez par nazar rakhni hai.", data, 120)
    if not txt:
        sc = plan.get("scenarios", {})
        txt = f"Aaj ka imkaan: tezi {sc.get('up', '-')}%, mandi {sc.get('down', '-')}%. Nazar: {', '.join(plan.get('hot', []))}."
    rep["premarket"] = {"t": ctx["now"].isoformat(timespec="minutes"), "text": txt}
    X.save("reports.json", rep)
    ctx["al"].send("premarket", "☀️ Market khulne se pehle", txt[:300], "info", public=False, important=True)


def job_weekly(ctx):
    sigs = X.load("signals.json", {})
    track = X.load("track.json", [])
    week_ago = (ctx["now"] - timedelta(days=7)).strftime("%Y-%m-%d")
    done = [t for t in track if t.get("closed", t.get("date", "")) >= week_ago and t.get("status") in ("win", "loss")]
    k = load_hist("KSE100")
    wk = None
    if k is not None and len(k) > 6:
        wk = round((k["close"].iloc[-1] / k["close"].iloc[-6] - 1) * 100, 2)
    uni = X.load("universe.json", {})
    sec = {}
    for s, u in uni.items():
        if u.get("snap", {}).get("r5") is not None:
            sec.setdefault(u["sector"], []).append(u["snap"]["r5"])
    sec = {k2: round(float(np.mean(v)), 2) for k2, v in sec.items() if len(v) >= 3}
    data = {"kse100_week_pct": wk, "sector_week_pct": dict(sorted(sec.items(), key=lambda kv: -kv[1])),
            "signals_closed_this_week": [{k2: t.get(k2) for k2 in ("type", "sym", "status", "pnl")} for t in done],
            "all_time_stats": sigs.get("stats"), "flows": X.load("flows.json", {}).get("smart_5d_by_sector")}
    txt = X.ai_write("Hafte ka review: market ne kya kiya, kaunse sector aage/peeche rahe, signals kaise chale "
                     "(sach sach, nuksan bhi), aur agle hafte ki strategy 3 points mein.", data, 230)
    if not txt:
        txt = f"KSE-100 is hafte {wk}%. Signals band hue: {len(done)}."
    rep = X.load("reports.json", {})
    rep["weekly"] = {"t": ctx["now"].isoformat(timespec="minutes"), "text": txt, "data": data}
    X.save("reports.json", rep)
    ctx["al"].send("weekly", "🗓️ Hafte ka review", txt[:300], "info", public=False, important=True)


def job_maintenance(ctx):
    base = build_universe([h["symbol"].upper() for h in ctx["priv"]["holdings"] if h.get("symbol")])
    job_company(ctx, list(base))
    refresh_history(list(base) + IDX, only_missing=False)
    ctx["meta"]["kse_w"] = weights_kse100(ctx["meta"])
    k = load_hist("KSE100")
    if k is not None and len(k):
        ctx["meta"]["kse_close"] = float(k["close"].iloc[-1])


# ------------------------------------------------------------------ main
def main(argv):
    now = X.now()
    meta = X.load("meta.json", {})
    priv = private_state()
    jobs = argv[1:] or pick_jobs(now, meta)
    log.info("Phoenix %s jobs=%s holdings=%d (%s)", now.isoformat(timespec="minutes"), jobs,
             len(priv.get("holdings", [])), priv.get("source", "none"))
    base = X.load("universe_base.json", {})
    psx.KNOWN = set(X.load("symbols.json", {}).keys())
    hsyms = [str(h["symbol"]).upper() for h in priv.get("holdings", []) if h.get("symbol")]
    missing = [s for s in hsyms if s not in base]
    if base and (missing or not os.path.exists(X.DATA / "symbols.json")):
        try:
            base = build_universe(hsyms)
            refresh_history(missing, only_missing=True)
        except Exception as e:  # noqa: BLE001
            log.warning("adding holdings to universe failed: %s", e)
    al = Alerter(meta, priv["settings"], now)
    ctx = {"now": now, "meta": meta, "priv": priv, "base": base, "al": al}
    done = meta.setdefault("done", {})
    today = now.strftime("%Y-%m-%d")
    for j in jobs:
        try:
            if j == "bootstrap":
                job_bootstrap(ctx); ctx["base"] = X.load("universe_base.json", {})
            elif j == "live":
                job_live(ctx)
            elif j == "marketview":
                b_ = psx.live_board()
                if not b_.empty:
                    mv_ = market_view(b_, ctx["base"], now, meta)
                    mv_["status"] = "closed"
                    X.save("market.json", mv_)
            elif j == "close":
                job_close(ctx); done["close"] = today
            elif j == "flows":
                if job_flows(ctx):
                    done["flows"] = today
            elif j == "plan":
                job_plan(ctx); done["plan"] = today
            elif j == "night":
                job_news(ctx)
            elif j == "premarket":
                job_premarket(ctx); done["premarket"] = today
            elif j == "weekly":
                job_weekly(ctx); done["weekly"] = today
            elif j == "maintenance":
                job_maintenance(ctx); done["maintenance"] = today
            elif j == "testalert":
                ok_ = X.ntfy("🔥 Phoenix test alert", "Agar yeh message aap ke phone par aa gaya to Phoenix ke alerts theek kaam kar rahe hain.", 4, "bird", APP_URL)
                meta["ntfy_test"] = {"t": now.isoformat(timespec="minutes"), "ok": bool(ok_)}
            elif j == "dividends":
                build_dividends(ctx["base"]); dividend_alerts(ctx); done["dividends"] = today
            elif j == "companydebug":
                h_ = C.get_html("LUCK")
                i_ = h_.find('id="payouts"')
                p1 = C.post_html("/company/payouts", {"symbol": "LUCK"})
                p2 = C.post_html("/payouts", {"symbol": "", "count": 25, "offset": 0})
                X.save("debug_company.json", {"len": len(h_), "company_payouts": p1[:1500], "market_payouts": p2[:3000],
                                              "parsed": len(C.fetch_company("LUCK").get("payouts") or [])})
            elif j == "impact":
                build_impact(ctx, ai=True)
            elif j == "sentiment":
                build_sentiment(ctx["base"])
            elif j == "flowsfull":
                df_ = X.fetch_flows()
                if not df_.empty:
                    X.save("flows.json", X.summarize_flows(df_))
                    build_sentiment(ctx["base"])
            elif j == "company":
                job_company(ctx, list(dict.fromkeys([h["symbol"].upper() for h in priv.get("holdings", []) if h.get("symbol")]
                                                    + sorted(ctx["base"]))))
        except Exception as e:  # noqa: BLE001
            import traceback
            log.exception("job %s failed: %s", j, e)
            errs = X.load("errors.json", [])
            errs.insert(0, {"t": now.isoformat(timespec="minutes"), "job": j, "error": repr(e),
                            "trace": traceback.format_exc()[-3000:]})
            X.save("errors.json", errs[:20])
    si = session_info(now)
    if psx.LAST_BOARD_COLS:
        meta["board_cols"] = psx.LAST_BOARD_COLS
    meta.update({"updated": now.isoformat(timespec="minutes"), "last_jobs": jobs,
                 "status": "open" if si.get("open") else ("pre" if si.get("before") and now.time() >= dtime(8, 0) else "closed"),
                 "holdings_source": priv.get("source", "none"),
                 "holdings_count": len(priv.get("holdings", [])), "holdings_note": priv.get("note", ""),
                 "fb_missing": priv.get("fb_missing", [])})
    al.close()
    X.save("meta.json", meta)


if __name__ == "__main__":
    main(sys.argv)
