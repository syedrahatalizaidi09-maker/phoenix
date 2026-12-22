"""Phoenix Fear & Greed index for PSX (0 = extreme fear, 100 = extreme greed).

Built only from data the robot already keeps: KSE-100 history, the daily history of the
analysed universe (~300 shares) and NCCPL foreign flows. Each driver is scored 0-100 and the
index is their average. A one-year daily history is rebuilt every close so the chart and the
1-week / 1-month / 1-year comparisons are always available.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

ZONES = [(25, "Extreme Fear"), (45, "Fear"), (55, "Neutral"), (75, "Greed"), (101, "Extreme Greed")]
DRIVERS = {
    "momentum": ("Momentum", "KSE-100 apni 125-din average se kitna upar/neeche"),
    "breadth": ("Breadth", "Kitne % shares 50-din average se upar hain"),
    "strength": ("Price Strength", "52-hafte ke high ke qareeb vs low ke qareeb shares"),
    "volume": ("Volume Momentum", "Pichle 5 din mein barhne wale shares ka volume hissa"),
    "volatility": ("Volatility", "Index ki 20-din tezi-mandi, saal ki average ke muqable (kam = greed)"),
    "advance": ("Advance/Decline", "Pichle 10 din mein barhne vs girne wale shares"),
    "foreign": ("Foreign Flows", "Pichle 5 din mein foreign investors ka net paisa"),
}


def zone(v: float) -> str:
    for lim, name in ZONES:
        if v < lim:
            return name
    return "Extreme Greed"


def _clip(x):
    return float(np.clip(x, 0, 100))


def _panel(hists: dict) -> tuple[pd.DataFrame, pd.DataFrame]:
    closes, vols = {}, {}
    for s, h in hists.items():
        if h is None or len(h) < 60:
            continue
        d = h.set_index("date")
        closes[s] = d["close"]
        vols[s] = d["volume"]
    return pd.DataFrame(closes).sort_index(), pd.DataFrame(vols).sort_index()


def compute(kse: pd.DataFrame, hists: dict, foreign_5d_cr: float | None = None, days: int = 260) -> dict:
    if kse is None or len(kse) < 140:
        return {}
    k = kse.set_index("date")["close"].astype(float)
    C, V = _panel(hists)
    if C.empty:
        return {}
    C = C.reindex(k.index).ffill(limit=3)
    V = V.reindex(k.index).fillna(0)
    ret = C.pct_change(fill_method=None)
    # drivers as daily series
    mom = ((k / k.rolling(125).mean() - 1) * 100).apply(lambda x: _clip(50 + x * 5) if pd.notna(x) else np.nan)
    sma50 = C.rolling(50, min_periods=40).mean()
    valid = C.notna() & sma50.notna()
    above = ((C > sma50) & valid).sum(axis=1) / valid.sum(axis=1).replace(0, np.nan) * 100
    breadth = above.apply(lambda x: _clip((x - 20) / 60 * 100) if pd.notna(x) else np.nan)
    hh = C.rolling(250, min_periods=120).max()
    ll = C.rolling(250, min_periods=120).min()
    near_h = (C >= hh * 0.97).sum(axis=1)
    near_l = (C <= ll * 1.03).sum(axis=1)
    n_ok = hh.notna().sum(axis=1)
    tot = np.maximum(near_h + near_l, n_ok * 0.2).replace(0, np.nan)
    strength = ((near_h - near_l) / tot).apply(lambda x: _clip(50 + x * 50) if pd.notna(x) else 50.0)
    upv = (V.where(ret > 0, 0)).sum(axis=1).rolling(5).sum()
    dnv = (V.where(ret < 0, 0)).sum(axis=1).rolling(5).sum()
    volume = (upv / (upv + dnv).replace(0, np.nan) * 100).apply(lambda x: _clip((x - 30) / 40 * 100) if pd.notna(x) else np.nan)
    kr = k.pct_change()
    v20 = kr.rolling(20).std()
    v250 = kr.rolling(250, min_periods=120).std()
    volatility = (v20 / v250).apply(lambda x: _clip(50 - (x - 1) * 60) if pd.notna(x) else np.nan)
    adv = (ret > 0).sum(axis=1).rolling(10).sum()
    dec = (ret < 0).sum(axis=1).rolling(10).sum()
    advance = (adv / (adv + dec).replace(0, np.nan) * 100).apply(lambda x: _clip((x - 30) / 40 * 100) if pd.notna(x) else np.nan)
    df = pd.DataFrame({"momentum": mom, "breadth": breadth, "strength": strength, "volume": volume,
                       "volatility": volatility, "advance": advance}).dropna(how="all")
    df["score"] = df.mean(axis=1, skipna=True)
    df = df.dropna(subset=["score"]).tail(days)
    if df.empty:
        return {}
    last = df.iloc[-1].to_dict()
    drivers = {kk: round(float(last[kk]), 1) for kk in DRIVERS if kk in last and pd.notna(last[kk])}
    if foreign_5d_cr is not None:
        drivers["foreign"] = round(_clip(50 + 50 * float(np.tanh(foreign_5d_cr / 60))), 1)
    score = round(float(np.mean(list(drivers.values()))), 1)

    def back(n):
        if len(df) > n:
            v = float(df["score"].iloc[-1 - n])
            return {"v": round(v, 1), "zone": zone(v)}
        return None

    return {
        "date": pd.Timestamp(df.index[-1]).strftime("%Y-%m-%d"), "score": score, "zone": zone(score),
        "prev": back(1), "week": back(5), "month": back(21), "year": back(250),
        "drivers": [{"key": kk, "name": DRIVERS[kk][0], "about": DRIVERS[kk][1], "v": vv, "zone": zone(vv)}
                    for kk, vv in drivers.items()],
        "history": [[pd.Timestamp(i).strftime("%Y-%m-%d"), round(float(v), 1)] for i, v in df["score"].items()],
    }
