"""Phoenix Live Engine - runs inside one GitHub Actions job during market hours.

Every ~60 seconds: reads the PSX live board, works out KSE-100 / KSE-30 / KMI-30 / All Share,
and force-pushes a small live.json to the `live` branch (the app reads it every 30 s).
Every ~5 minutes: runs the full live analysis (alerts, holdings/trade monitoring, momentum
bursts) and commits data/ to main.
"""
from __future__ import annotations

import json
import logging
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta, time as dtime

import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import extras as X  # noqa: E402
import phoenix as P  # noqa: E402
import psx  # noqa: E402

log = logging.getLogger("phoenix.live")
REPO = os.environ.get("GITHUB_REPOSITORY", "")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE_DIR = "/tmp/phx_live"
INDICES = ["KSE100", "KSE30", "KMI30", "ALLSHR"]
TICK = int(os.environ.get("LIVE_TICK", "60"))
FULL_EVERY = 5  # ticks


def sh(cmd, cwd=None, check=False):
    r = subprocess.run(cmd, cwd=cwd, shell=True, capture_output=True, text=True)
    if check and r.returncode:
        log.warning("cmd failed: %s\n%s", cmd, r.stderr[-500:])
    return r.returncode


def push_live(payload: dict) -> None:
    os.makedirs(LIVE_DIR, exist_ok=True)
    if not os.path.exists(f"{LIVE_DIR}/.git"):
        sh("git init -q && git checkout -q -b live", LIVE_DIR)
        sh('git config user.name "phoenix-robot" && git config user.email "phoenix-robot@users.noreply.github.com"', LIVE_DIR)
        sh(f"git remote add origin https://x-access-token:{TOKEN}@github.com/{REPO}.git", LIVE_DIR)
    with open(f"{LIVE_DIR}/live.json", "w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"))
    first = sh("git rev-parse -q --verify HEAD", LIVE_DIR) != 0
    sh("git add live.json && git commit -q " + ("" if first else "--amend ") + "-m live", LIVE_DIR)
    sh("git push -q -f origin live", LIVE_DIR, check=True)


def commit_main(msg: str) -> None:
    sh("git add data", ROOT)
    if sh("git diff --cached --quiet", ROOT) == 0:
        return
    sh(f'git -c user.name="phoenix-robot" -c user.email="phoenix-robot@users.noreply.github.com" commit -q -m "{msg}"', ROOT)
    for _ in range(4):
        if sh("git pull -q --rebase -X theirs", ROOT) != 0:
            sh("git rebase --abort", ROOT)
        if sh("git push -q", ROOT, check=True) == 0:
            return
        time.sleep(5)


def _num(x):
    try:
        v = round(float(x), 2)
        return v if v == v else None
    except (TypeError, ValueError):
        return None


def index_tables() -> dict:
    """Constituent tables (symbol -> weight %, change %, points) for every live index."""
    out = {}
    for name in INDICES:
        t = psx.index_table(name)
        if t is None or t.empty or "idx_weight" not in t.columns:
            log.info("no index table for %s", name)
            continue
        t = t.copy()
        t["symbol"] = t["symbol"].astype(str).str.upper().str.split().str[0]
        for c in ("idx_weight", "idx_point", "change_pct"):
            if c in t.columns:
                t[c] = pd.to_numeric(t[c].astype(str).str.replace("%", "").str.replace(",", ""), errors="coerce")
        out[name] = t.set_index("symbol")
    return out


def index_weights(tables: dict) -> dict:
    return {n: t["idx_weight"].dropna().to_dict() for n, t in tables.items()}


def estimate_prev(t: pd.DataFrame) -> float | None:
    """Back out yesterday's index close from points = weight * prev * change%."""
    if t is None or "idx_point" not in t or "change_pct" not in t:
        return None
    d = t.dropna(subset=["idx_point", "change_pct", "idx_weight"])
    d = d[(d.change_pct.abs() > 0.3) & (d.idx_weight > 0.3)]
    den = (d.idx_weight / 100 * d.change_pct.abs() / 100).sum()
    return float(d.idx_point.abs().sum() / den) if den > 0 else None


def prev_closes(today: str, tables: dict) -> dict:
    out = {}
    for name in INDICES:
        k = P.load_hist(name)
        if k is None or len(k) < 2:
            try:
                k = psx.history(name)
            except Exception:  # noqa: BLE001
                k = None
        if k is not None and len(k) >= 2:
            last = pd.Timestamp(k["date"].iloc[-1]).strftime("%Y-%m-%d")
            out[name] = float(k["close"].iloc[-2] if last == today else k["close"].iloc[-1])
            continue
        est = estimate_prev(tables.get(name))
        if est:
            out[name] = round(est, 2)
            log.info("prev close for %s estimated: %.2f", name, est)
    return out


def end_time(start: datetime) -> datetime:
    si = P.session_info(start)
    last = datetime.combine(start.date(), si.get("last") or dtime(15, 30), start.tzinfo) + timedelta(minutes=4)
    if start.time() < dtime(12, 0):  # morning slot hands over to the afternoon job
        return min(last, datetime.combine(start.date(), dtime(14, 40), start.tzinfo), start + timedelta(hours=5, minutes=45))
    return min(last, start + timedelta(hours=5, minutes=45))


def ticks_hilo(sym: str):
    ts = psx.timeseries_int(sym)
    if not ts:
        return None
    px = [r[1] for r in ts if r[1] > 0]
    return (max(px), min(px), px[0], ts) if px else None


def main():
    start = X.now()
    si = P.session_info(start)
    if not si.get("trading_day"):
        log.info("not a trading day")
        return
    stop = end_time(start)
    today = start.strftime("%Y-%m-%d")
    psx.KNOWN = set(X.load("symbols.json", {}).keys())
    tables = index_tables()
    weights, prev = index_weights(tables), prev_closes(today, tables)
    log.info("weights %s | prev %s", {k: len(v) for k, v in weights.items()}, prev)
    saved = X.load("intraday.json", {})
    same = str(saved.get("t", ""))[:10] == today
    hi, lo = (saved.get("hi", {}), saved.get("lo", {})) if same else ({}, {})
    op = saved.get("open", {}) if same else {}
    ihl = saved.get("ihl", {}) if same else {}
    series = saved.get("series", {}) if same else {}
    # backfill the KSE-100 day chart from PSX ticks when available
    for name in ("KSE100",):
        tk = psx.timeseries_int(name)
        if tk:
            pts = {}
            for t, v, _ in tk:
                hm = datetime.fromtimestamp(t, start.tzinfo).strftime("%H:%M")
                pts[hm] = round(v, 2)
            series[name] = [[k, v] for k, v in sorted(pts.items())]
            vals = [v for _, v in series[name]]
            ihl[name] = [max(vals), min(vals)]
    priv = X.load_private()
    mine = sorted({str(h.get("symbol", "")).upper() for h in priv.get("holdings", []) if h.get("symbol")})
    tick = 0
    log.info("live engine %s -> %s (%d holdings)", start.strftime("%H:%M"), stop.strftime("%H:%M"), len(mine))
    while X.now() < stop:
        now = X.now()
        si = P.session_info(now)
        if si.get("before"):
            time.sleep(30)
            continue
        board = psx.live_board()
        if not board.empty:
            b = board.copy()
            b["pct"] = (b["current"] / b["ldcp"] - 1) * 100
            idx = {}
            for name, w in weights.items():
                ws = sum(w.get(s, 0) for s in b.index)
                if ws <= 0 or name not in prev:
                    continue
                pct = sum(float(b.at[s, "pct"]) * w.get(s, 0) for s in b.index if s in w and pd.notna(b.at[s, "pct"])) / ws
                v = round(prev[name] * (1 + pct / 100), 2)
                h_, l_ = ihl.get(name, [v, v])
                ihl[name] = [max(h_, v), min(l_, v)]
                idx[name] = {"v": v, "pct": round(pct, 2), "prev": round(prev[name], 2), "ch": round(v - prev[name], 2),
                             "hi": ihl[name][0], "lo": ihl[name][1]}
            if "KSE100" in idx:
                hm = now.strftime("%H:%M")
                s_ = series.setdefault("KSE100", [])
                d_ = {k_: v_ for k_, v_ in s_}
                d_[hm] = idx["KSE100"]["v"]
                series["KSE100"] = [[k_, d_[k_]] for k_ in sorted(d_)]
            prices = {}
            for s, r in b.iterrows():
                if pd.isna(r.current):
                    continue
                p = round(float(r.current), 2)
                vol = int(r.volume or 0) if pd.notna(r.volume) else 0
                if vol > 0:
                    hi[s] = max(hi.get(s, p), p)
                    lo[s] = min(lo.get(s, p), p)
                    op.setdefault(s, p)
                prices[s] = [p, round(float(r.pct), 2) if pd.notna(r.pct) else 0, vol, _num(r.ldcp),
                             _num(r.get("bid")), int(_num(r.get("bid_vol")) or 0), _num(r.get("ask")), int(_num(r.get("ask_vol")) or 0)]
            # exact day high/low for my shares (PSX ticks) every 5 minutes
            if tick % FULL_EVERY == 0:
                for s in mine[:25]:
                    got = ticks_hilo(s)
                    if got:
                        hi[s], lo[s], op[s] = got[0], got[1], got[2]
            flags = {s: f for s, f in b.get("flag", pd.Series(dtype=str)).items() if f}
            pct_s = b.pct.dropna()
            payload = {"t": now.isoformat(timespec="seconds"), "status": "open" if si.get("open") else "break",
                       "indices": idx,
                       "breadth": {"up": int((pct_s > 0).sum()), "down": int((pct_s < 0).sum()), "flat": int((pct_s == 0).sum())},
                       "fields": ["p", "pct", "vol", "ldcp", "bid", "bidv", "ask", "askv"],
                       "prices": prices, "hi": {s: round(v, 2) for s, v in hi.items()},
                       "lo": {s: round(v, 2) for s, v in lo.items()}, "open": op, "series": series, "flags": flags}
            try:
                push_live(payload)
            except Exception as e:  # noqa: BLE001
                log.warning("live push failed: %s", e)
            X.save("intraday.json", {"t": payload["t"], "hi": payload["hi"], "lo": payload["lo"], "open": op,
                                     "indices": idx, "ihl": ihl, "series": series})
        if tick % FULL_EVERY == 0:
            try:
                meta = X.load("meta.json", {})
                meta["live_hb"] = now.isoformat(timespec="minutes")
                meta["ticks_ok"] = psx.TS_OK["ok"]
                X.save("meta.json", meta)
                P.main(["phoenix.py", "live"])
                commit_main(f"Phoenix live {now.strftime('%H:%M')}")
            except Exception as e:  # noqa: BLE001
                log.exception("full live run failed: %s", e)
        tick += 1
        time.sleep(max(5, TICK - (X.now() - now).seconds))
    final = X.now()
    try:
        push_live({**(json.load(open(f"{LIVE_DIR}/live.json")) if os.path.exists(f"{LIVE_DIR}/live.json") else {}),
                   "t": final.isoformat(timespec="seconds"), "status": "closed" if P.session_info(final).get("after") else "break"})
    except Exception:  # noqa: BLE001
        pass
    commit_main(f"Phoenix live end {final.strftime('%H:%M')}")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    main()
