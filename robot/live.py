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


def index_weights() -> dict:
    w = {}
    scr = psx.screener()
    for name in INDICES:
        if name == "ALLSHR":
            if not scr.empty and "market_cap" in scr:
                w[name] = scr["market_cap"].dropna().to_dict()
            continue
        t = psx.index_table(name)
        if t is not None and not t.empty and "idx_weight" in t.columns:
            t["symbol"] = t["symbol"].astype(str).str.upper()
            w[name] = pd.to_numeric(t.set_index("symbol")["idx_weight"], errors="coerce").dropna().to_dict()
        if not w.get(name) and not scr.empty and "market_cap" in scr:
            mem = [str(m).upper() for m in (psx.index_members(name) or [])]
            mc = scr["market_cap"].dropna()
            w[name] = {s: float(mc[s]) for s in mem if s in mc.index}
        log.info("weights %s: %d", name, len(w.get(name) or {}))
    return w


def prev_closes(today: str) -> dict:
    out = {}
    for name in INDICES:
        k = P.load_hist(name)
        if k is None or len(k) < 2:
            try:
                k = psx.history(name)
            except Exception:
                k = None
            if k is None or len(k) < 2:
                log.info("no prev close for %s", name)
                continue
        last = k["date"].iloc[-1].strftime("%Y-%m-%d")
        out[name] = float(k["close"].iloc[-2] if last == today else k["close"].iloc[-1])
    return out


def end_time(start: datetime) -> datetime:
    si = P.session_info(start)
    last = datetime.combine(start.date(), si.get("last") or dtime(15, 30), start.tzinfo) + timedelta(minutes=4)
    if start.time() < dtime(12, 0):  # morning slot hands over to the afternoon job
        return min(last, datetime.combine(start.date(), dtime(14, 40), start.tzinfo), start + timedelta(hours=5, minutes=45))
    return min(last, start + timedelta(hours=5, minutes=45))


def main():
    start = X.now()
    si = P.session_info(start)
    if not si.get("trading_day"):
        log.info("not a trading day")
        return
    stop = end_time(start)
    today = start.strftime("%Y-%m-%d")
    weights, prev = index_weights(), prev_closes(today)
    hi, lo, tick = {}, {}, 0
    log.info("live engine %s -> %s", start.strftime("%H:%M"), stop.strftime("%H:%M"))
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
                idx[name] = {"v": round(prev[name] * (1 + pct / 100), 2), "pct": round(pct, 2), "prev": round(prev[name], 2)}
            prices = {}
            for s, r in b.iterrows():
                if pd.isna(r.current):
                    continue
                p = float(r.current)
                hi[s] = max(hi.get(s, p), p)
                lo[s] = min(lo.get(s, p), p)
                prices[s] = [round(p, 2), round(float(r.pct), 2) if pd.notna(r.pct) else 0, int(r.volume or 0)]
            payload = {"t": now.isoformat(timespec="seconds"), "status": "open" if si.get("open") else "break",
                       "indices": idx, "breadth": {"up": int((b.pct > 0).sum()), "down": int((b.pct < 0).sum())},
                       "prices": prices, "hi": {s: round(v, 2) for s, v in hi.items()},
                       "lo": {s: round(v, 2) for s, v in lo.items()}}
            try:
                push_live(payload)
            except Exception as e:  # noqa: BLE001
                log.warning("live push failed: %s", e)
            X.save("intraday.json", {"t": payload["t"], "hi": payload["hi"], "lo": payload["lo"], "indices": idx})
        if tick % FULL_EVERY == 0:
            try:
                meta = X.load("meta.json", {})
                meta["live_hb"] = now.isoformat(timespec="minutes")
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
