"""Phoenix Impact Desk: what every news item, economic data release, event, result or merger means
for PSX sectors and shares (like Metal Guardian's news-impact, but per sector and share).

Rules are written from how PSX sectors usually react; each impact carries a short reason in
Roman Urdu. Output is public market information only (no holdings): data/impact.json.
"""
from __future__ import annotations

import re
from datetime import datetime, timedelta

# (pattern, kind, title-for-event, [(sector, direction +1/-1, strength 1-3, reason)], market_dir)
RULES = [
    (r"\b(cut|cuts|slash\w*|lower\w*|reduc\w*)\b.{0,25}\b(policy|interest|key|discount|benchmark) rates?\b|\b(policy|interest) rate cut\b|monetary easing", "macro", "Policy rate kam",
     [("Cement", 1, 3, "qarz sasta, construction demand aur interest kharcha kam"), ("Engineering", 1, 2, "leverage wali companies ka interest kharcha kam"),
      ("Auto", 1, 3, "car financing sasti, sales barh sakti hain"), ("Banks", -1, 2, "interest margin (NIM) kam hota hai"),
      ("Textile", 1, 2, "export companies ka qarz sasta"), ("Chemical", 1, 1, "qarz sasta")], 1),
    (r"\b(hike\w*|raise\w*|increase\w*)\b.{0,25}\b(policy|interest|key|discount|benchmark) rates?\b|\b(policy|interest) rate hike\b|monetary tightening", "macro", "Policy rate zyada",
     [("Banks", 1, 2, "interest margin barhta hai"), ("Cement", -1, 3, "qarz mehnga, demand kam"), ("Auto", -1, 3, "car financing mehngi"),
      ("Engineering", -1, 2, "interest kharcha barhta hai")], -1),
    (r"\b(keeps?|holds?|maintain\w*|leaves?)\b.{0,30}\b(policy|interest|key|benchmark) rates?\b|\b(policy|interest) rates? (unchanged|on hold)\b", "macro", "Policy rate wahi",
     [("Banks", 1, 1, "margin barqarar")], 0),
    (r"inflation (eases|slows|falls|drops|declines|cools)|cpi (eases|slows|falls|drops)|lower inflation", "macro", "Mehngai kam",
     [("Cement", 1, 2, "rate cut ki umeed barhti hai"), ("Auto", 1, 2, "rate cut ki umeed"), ("Banks", -1, 1, "aage rate cut ka imkaan")], 1),
    (r"inflation (rises|jumps|accelerat|surges|climbs|up)|cpi (rises|jumps|surges)|higher inflation", "macro", "Mehngai zyada",
     [("Banks", 1, 1, "rate der tak oonche"), ("Cement", -1, 2, "rate cut door"), ("Auto", -1, 2, "rate cut door")], -1),
    (r"imf (approv|releas|disburs|staff.level|agreement|deal|tranche)", "macro", "IMF deal/qist",
     [("Banks", 1, 2, "mulk ka risk kam, foreign interest"), ("E&P", 1, 1, "circular debt plan aage"), ("Cement", 1, 1, "maeeshat par bharosa")], 1),
    (r"imf (delay|halt|suspend|concern|reject)|program (stall|delay)", "macro", "IMF mein deri",
     [("Banks", -1, 2, "mulk ka risk barhta hai")], -1),
    (r"\b(rupee|pkr)\b.{0,25}\b(falls?|slides?|weakens?|depreciat\w*|record low|declines?|loses?|slips?|down)\b|dollar (rises|strengthens|gains) against (the )?(rupee|pkr)", "macro", "Rupee kamzor",
     [("E&P", 1, 2, "kamai dollar mein, rupee mein zyada"), ("Tech", 1, 2, "export kamai rupee mein barhti hai"), ("Textile", 1, 2, "exports faidemand"),
      ("Auto", -1, 2, "imported parts mehnge"), ("Pharma", -1, 2, "imported raw material mehnga"), ("OMC", -1, 1, "exchange loss ka khatra")], -1),
    (r"\b(rupee|pkr)\b.{0,25}\b(gains?|rises?|strengthens?|appreciat\w*|recovers?|upward)\b", "macro", "Rupee mazboot",
     [("Auto", 1, 2, "import sasta"), ("Pharma", 1, 1, "raw material sasta"), ("E&P", -1, 1, "dollar kamai rupee mein kam"), ("Tech", -1, 1, "export kamai kam")], 1),
    (r"(oil|crude|brent) (price )?(rises|jumps|surges|climbs|gains|up|rally|hits)|oil prices (rise|jump|surge|climb)", "macro", "Tel mehnga",
     [("E&P", 1, 3, "tel/gas ki qeemat se kamai barhti hai"), ("OMC", 1, 1, "inventory gains"), ("Refinery", 1, 1, "product prices oonchi"),
      ("Power", -1, 1, "fuel kharcha zyada")], 0),
    (r"(oil|crude|brent) (price )?(falls|drops|slumps|slides|declines|down|tumbles)|oil prices (fall|drop|slump|slide)", "macro", "Tel sasta",
     [("E&P", -1, 3, "kamai kam"), ("OMC", -1, 1, "inventory loss"), ("Refinery", -1, 1, "margins dabao")], 0),
    (r"circular debt", "macro", "Circular debt",
     [("E&P", 1, 2, "phansa hua paisa milne ki umeed"), ("Power", 1, 2, "receivables wapas"), ("OMC", 1, 1, "PSO ki receivables")], 0),
    (r"gas price (hike|increase|raised)|raises gas price", "macro", "Gas mehngi",
     [("Fertilizer", -1, 2, "feed gas kharcha zyada (aksar aage pass hota hai)"), ("Gas", 1, 2, "SNGP/SSGC ki revenue")], 0),
    (r"remittance\w* (rise|jump|surge|record|increase|up)", "macro", "Remittances zyada",
     [("Banks", 1, 2, "deposits barhte hain")], 1),
    (r"current account (surplus|improv)|reserves (rise|jump|increase|improve|swell)", "macro", "Reserves/current account behtar",
     [("Banks", 1, 1, "mulk ka risk kam"), ("Auto", 1, 1, "import ki ijazat aasaan")], 1),
    (r"current account deficit (widen|rise|jump)|reserves (fall|drop|decline|dip)", "macro", "Reserves kam",
     [("Auto", -1, 1, "import par pabandi ka khatra")], -1),
    (r"budget|super tax|tax (hike|increase|on banks|measures)|windfall tax", "macro", "Budget / tax",
     [("Banks", -1, 2, "naye tax ka bojh aksar banks par")], 0),
    (r"cement (despatch|dispatch|sales|offtake)\w* (rise|jump|surge|grow|up|increase)|cement (despatch|dispatch)es (up|rise)", "sector", "Cement sales zyada",
     [("Cement", 1, 2, "demand barh rahi hai")], 0),
    (r"cement (despatch|dispatch|sales)\w* (fall|drop|decline|down)", "sector", "Cement sales kam", [("Cement", -1, 2, "demand kamzor")], 0),
    (r"(car|auto|vehicle)s? sales (rise|jump|surge|grow|up|increase)", "sector", "Gaariyon ki sales zyada", [("Auto", 1, 2, "sales barh rahi hain")], 0),
    (r"(car|auto|vehicle)s? sales (fall|drop|decline|down|plunge)", "sector", "Gaariyon ki sales kam", [("Auto", -1, 2, "sales gir rahi hain")], 0),
    (r"(urea|fertili[sz]er) (offtake|sales) (rise|jump|up|increase)", "sector", "Fertilizer sales zyada", [("Fertilizer", 1, 2, "offtake barha")], 0),
    (r"(petroleum|oil|omc|fuel) sales (rise|jump|up|increase|grow)", "sector", "Fuel sales zyada", [("OMC", 1, 2, "volumes barhe")], 0),
    (r"textile exports? (rise|jump|surge|grow|up|increase)", "sector", "Textile exports zyada", [("Textile", 1, 2, "export orders barhe")], 0),
    (r"(it|tech) exports? (rise|jump|surge|grow|record|up)", "sector", "IT exports zyada", [("Tech", 1, 2, "export kamai barhi")], 0),
    (r"coal price\w* (fall|drop|decline|ease)", "sector", "Coal sasta", [("Cement", 1, 2, "fuel kharcha kam"), ("Power", 1, 1, "fuel kharcha kam")], 0),
    (r"coal price\w* (rise|jump|surge)", "sector", "Coal mehnga", [("Cement", -1, 2, "fuel kharcha zyada")], 0),
    (r"(merger|amalgamation|acquisition|acquire|takeover|buyout|stake (sale|purchase)|scheme of arrangement)", "corporate", "Merger / acquisition", [], 0),
    (r"(profit|earnings|eps|net income) (rises|jumps|surges|soars|up|grows|doubles|increase)", "corporate", "Munafa barha", [], 1),
    (r"(profit|earnings|eps|net income) (falls|drops|declines|slumps|down|plunges)|posts? (a )?loss|net loss", "corporate", "Munafa kam / loss", [], -1),
    (r"dividend|payout|bonus (share|issue)", "corporate", "Dividend / bonus", [], 1),
    (r"right(s)? (share|issue)", "corporate", "Right shares", [], 0),
    (r"buy.?back", "corporate", "Buyback", [], 1),
    (r"\b(psx|kse|stocks?|bourse|equities)\b.{0,40}\b(record high|all.time high|rall(y|ies)|surges?|gains?|jumps?|climbs?|up)\b", "market", "Market tezi", [], 1),
    (r"\b(psx|kse|stocks?|bourse|equities)\b.{0,40}\b(plunges?|crash\w*|sell.?off|slumps?|tumbles?|sheds?|falls?|drops?|down|red|selling)\b", "market", "Market girawat", [], -1),
    (r"\breko diq\b", "event", "Reko Diq", [("E&P", -1, 3, "Reko Diq mein OGDC/PPL ka hissa: rukawat se mustaqbil ki kamai par sawal")], -1),
    (r"\b(attacks?|terror\w*|unrest|protests?|political (crisis|uncertainty)|tensions?|clash\w*|war)\b", "event", "Siyasi/security khabar", [], -1),
]
KIND_W = {"macro": 3, "corporate": 2, "sector": 2, "market": 1, "event": 2}
KIND_UR = {"macro": "Maeeshat / data", "corporate": "Company", "sector": "Sector data", "market": "Market", "event": "Event"}


def _top_shares(sector: str, uni: dict, n: int = 4) -> list[str]:
    rows = [(s, u) for s, u in uni.items() if u.get("sector") == sector]
    rows.sort(key=lambda x: (-(1 if x[1].get("kse100") else 0), -((x[1].get("score") or {}).get("total") or 0)))
    return [s for s, _ in rows[:n]]


FOREIGN = re.compile(r"\b(indian?|gulf|u\.?s\.?|fed|wall street|asian?|global|china|japan|europe\w*|saudi|uae|dubai|world)\b")
LOCAL = re.compile(r"\b(pakistan\w*|psx|kse|sbp|state bank|karachi|pkr|rupee)\b")
SPECIAL_SHARES = {r"\breko diq\b": ["OGDC", "PPL"]}


def analyse_item(n: dict, uni: dict) -> dict:
    t = " " + n.get("title", "").lower() + " "
    t = re.sub(r"\s+-\s+[^-]+$", " ", t)  # drop " - Source" suffix
    abroad = bool(FOREIGN.search(t)) and not LOCAL.search(t.replace("indian rupee", ""))
    if "indian rupee" in t or "indian shares" in t:
        abroad = True
    sectors: dict[str, dict] = {}
    kind, label, mdir, matched = "news", None, 0, False
    for pat, k, lbl, effects, md in RULES:
        if abroad and k in ("macro", "market", "event"):
            continue
        if re.search(pat, t):
            matched = True
            if label is None or KIND_W.get(k, 1) > KIND_W.get(kind, 0):
                kind, label = k, lbl
            mdir += md
            for sec, d, st, why in effects:
                cur = sectors.get(sec)
                if not cur or st > cur["st"]:
                    sectors[sec] = {"sector": sec, "dir": d, "st": st, "why": why}
    base_dir = {"up": 1, "down": -1}.get(n.get("dir"), 0)
    if kind == "corporate" and mdir == 0:
        mdir = base_dir
    for sec in n.get("sectors", []):
        if sec not in sectors and sec != "Others":
            d = base_dir if base_dir else (1 if mdir > 0 else -1 if mdir < 0 else 0)
            sectors[sec] = {"sector": sec, "dir": d, "st": 1, "why": "khabar is sector ke baare mein"}
    shares = []
    special = False
    for pat, syms in SPECIAL_SHARES.items():
        if re.search(pat, t):
            special = True
            n = dict(n); n["symbols"] = list(dict.fromkeys([x for x in n.get("symbols", []) if x != "PSX"] + syms))
    n = dict(n); n["symbols"] = [x for x in n.get("symbols", []) if x != "PSX" or "pakistan stock exchange limited" in t]
    for s in n.get("symbols", [])[:4]:
        d = mdir if kind == "corporate" else (sectors.get((uni.get(s) or {}).get("sector"), {}).get("dir", base_dir))
        top_why = (sorted(sectors.values(), key=lambda x: -x["st"])[0]["why"] if sectors else None)
        shares.append({"sym": s, "dir": d or base_dir, "why": top_why or label or "khabar mein naam"})
    for sec in ([] if special else sorted(sectors.values(), key=lambda x: -x["st"])[:3]):
        if sec["st"] >= 2:
            for s in _top_shares(sec["sector"], uni, 3):
                if s not in [x["sym"] for x in shares]:
                    shares.append({"sym": s, "dir": sec["dir"], "why": f"{sec['sector']}: {sec['why']}"})
    imp = KIND_W.get(kind, 1) + (2 if n.get("market") else 0) + abs(n.get("score", 0)) + max([s["st"] for s in sectors.values()] or [0])
    mk = 1 if mdir > 0 else -1 if mdir < 0 else (1 if base_dir > 0 and n.get("market") else -1 if base_dir < 0 and n.get("market") else 0)
    return {"t": n.get("t"), "title": n.get("title"), "src": n.get("src"), "link": n.get("link"), "kind": kind if matched else ("market" if n.get("market") else "news"),
            "label": label or ("Market khabar" if n.get("market") else "Khabar"), "market": mk, "importance": imp,
            "sectors": sorted(sectors.values(), key=lambda x: -x["st"]), "shares": shares[:8]}


def announcement_item(a: dict, uni: dict, comp: dict | None) -> dict | None:
    tag, sym = a.get("tag"), a.get("sym")
    u = uni.get(sym) or {}
    if tag not in ("Results", "Dividend", "Bonus", "Right Shares", "Merger", "Acquisition", "Material Info", "Board Meeting", "Insider/Director"):
        return None
    d, why = 0, tag
    if tag == "Results" and comp and comp.get("eps_growth") is not None:
        g = comp["eps_growth"]
        d, why = (1, f"EPS {g:+.0f}% (pichle saal se)") if g > 5 else ((-1, f"EPS {g:+.0f}%") if g < -5 else (0, f"EPS {g:+.0f}%"))
    elif tag in ("Dividend", "Bonus"):
        d, why = 1, "shareholders ko faida"
    elif tag in ("Merger", "Acquisition"):
        why = "merger/acquisition: share mein tezi-mandi aa sakti hai, tafseel dekhein"
    elif tag == "Board Meeting":
        why = "board meeting: results/dividend aa sakta hai (catalyst)"
    elif tag == "Right Shares":
        why = "right issue: naya paisa maanga, short term mein dabao ho sakta hai"; d = -1
    return {"t": a.get("date") + "T09:00:00+05:00", "title": f"{sym}: {a.get('title')}", "src": "PSX", "link": a.get("link"), "kind": "corporate",
            "label": tag, "market": 0, "importance": 2 + (1 if u.get("kse100") else 0),
            "sectors": [{"sector": u.get("sector"), "dir": d, "st": 1, "why": f"{sym} ki khabar"}] if u.get("sector") else [],
            "shares": [{"sym": sym, "dir": d, "why": why}]}


def build(news: list, announcements: list, uni: dict, comps: dict, now: datetime) -> dict:
    items = [analyse_item(n, uni) for n in news]
    cutoff = (now - timedelta(days=5)).strftime("%Y-%m-%d")
    for a in announcements:
        if a.get("date", "") >= cutoff:
            it = announcement_item(a, uni, comps.get(a.get("sym")))
            if it:
                items.append(it)
    items.sort(key=lambda x: (str(x["t"])[:10], x["importance"]), reverse=True)
    pulse: dict[str, dict] = {}
    for it in items:
        try:
            age_h = max(0.0, (now - datetime.fromisoformat(str(it["t"]))).total_seconds() / 3600)
        except Exception:  # noqa: BLE001
            age_h = 48
        w = max(0.1, 1 - age_h / 96)
        for s in it["sectors"]:
            if not s.get("sector"):
                continue
            p = pulse.setdefault(s["sector"], {"sector": s["sector"], "score": 0.0, "n": 0, "why": []})
            p["score"] += s["dir"] * s["st"] * w
            p["n"] += 1
            if s["dir"] and len(p["why"]) < 3 and s["why"] not in p["why"]:
                p["why"].append(s["why"])
    sp = sorted(pulse.values(), key=lambda x: -abs(x["score"]))
    for p in sp:
        p["score"] = round(p["score"], 2)
    return {"t": now.isoformat(timespec="minutes"), "items": items[:80], "sectors": sp[:16]}


def fallback_text(imp: dict) -> str:
    top = sorted(imp["items"][:25], key=lambda x: -x["importance"])[:5]
    lines = []
    for it in top:
        secs = ", ".join(f"{s['sector']} {'⬆' if s['dir'] > 0 else '⬇' if s['dir'] < 0 else '•'}" for s in it["sectors"][:3])
        shs = ", ".join(x["sym"] for x in it["shares"][:3])
        lines.append(f"• {it['label']}: {it['title'][:90]}" + (f" → {secs}" if secs else "") + (f" (shares: {shs})" if shs else ""))
    up = [p["sector"] for p in imp["sectors"] if p["score"] > 0][:3]
    dn = [p["sector"] for p in imp["sectors"] if p["score"] < 0][:3]
    lines.append(f"Kul asar: faida {', '.join(up) or '-'} · nuksan {', '.join(dn) or '-'}.")
    return "\n".join(lines)
