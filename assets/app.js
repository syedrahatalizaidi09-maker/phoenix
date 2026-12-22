/* Phoenix — PSX analysis app (personal use). Data comes from the robot's files in ./data */
(() => {
'use strict';
const CFG = window.PHX_CONFIG || {};
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n2 = (x, d = 2) => (x === null || x === undefined || isNaN(x)) ? '–' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const n0 = x => n2(x, 0);
const sgn = (x, d = 2) => (x === null || x === undefined || isNaN(x)) ? '–' : (x > 0 ? '+' : '') + n2(x, d);
const cls = x => x > 0 ? 'up' : x < 0 ? 'dn' : 'mut';
const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'abhi' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} ghante` : `${Math.round(m / 1440)} din`; };
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };

const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  sig: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  hold: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  flow: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  scr: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>', send: '<path d="M5 12h14M13 6l6 6-6 6"/>', chart: '<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
};
const svg = (k, s = 22, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const flame = `<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill="#2A1608"/><path d="M17 7c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3-1-3-1-5 0-8z" fill="none" stroke="#FF7A1A" stroke-width="2" stroke-linejoin="round"/></svg>`;

// ----------------------------------------------------------------- state
const DEF_SET = { shariah_only: false, alert_level: 'important', quiet_start: '23:30', quiet_end: '07:30', intraday_push: false,
  fee: 0.18, cgt: 15, max_stock: 15, max_sector: 30, monthly: 0, risk: 'medium', gemini_key: '', gemini_model: '' };
const S = {
  d: {}, hist: {}, holdings: LS.get('phx_holdings', []), set: Object.assign({}, DEF_SET, LS.get('phx_settings', {})),
  ui: { sigTab: 'swing', scr: 'Long term', q: '', chat: LS.get('phx_chat', []) }, user: null, seenAlerts: LS.get('phx_seen', '')
};
const FILES = ['meta', 'market', 'universe', 'signals', 'reports', 'flows', 'news', 'alerts', 'symbols'];
async function getJSON(p) { const r = await fetch(`${p}?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error(p); return r.json(); }
async function loadAll() {
  await Promise.all(FILES.map(f => getJSON(`data/${f}.json`).then(j => { S.d[f] = j; }).catch(() => { S.d[f] = S.d[f] || null; })));
}
async function hist(sym) {
  if (S.hist[sym]) return S.hist[sym];
  try { S.hist[sym] = await getJSON(`data/history/${sym}.json`); } catch { S.hist[sym] = null; }
  return S.hist[sym];
}
const U = s => (S.d.universe || {})[s] || null;
const SYMINFO = s => (S.d.symbols || {})[s] || null;
function price(sym) { const l = S.d.market?.live?.[sym]; return l ? l[0] : U(sym)?.price ?? null; }
function dayPct(sym) { const l = S.d.market?.live?.[sym]; return l ? l[1] : null; }
function saveHold() { LS.set('phx_holdings', S.holdings); cloudSave(); }
function saveSet() { LS.set('phx_settings', S.set); cloudSave(); }

// -------------------------------------------------------------- holdings
function holdingView(h) {
  const si = SYMINFO(h.symbol);
  const u = U(h.symbol) || (si ? { name: si[0], sector: si[1] } : {}), p = price(h.symbol), sn = u.snap || {}, fv = u.fv || {}, pump = u.pump || {};
  const fee = S.set.fee / 100, cgt = S.set.cgt / 100;
  const cost = h.qty * h.avg * (1 + fee), val = p ? h.qty * p : null;
  const proceeds = val ? val * (1 - fee) : null, gain = proceeds !== null ? proceeds - cost : null;
  const net = gain === null ? null : gain > 0 ? gain * (1 - cgt) : gain;
  const sl = h.sl || (sn.atr ? h.avg - 2 * sn.atr : h.avg * 0.9);
  let health = 'hold';
  if (p && (p <= sl || pump.level === 'high')) health = 'exit';
  else if (sn.trend === 'down' || (fv.gap ?? 0) < -20) health = 'weak';
  else if (sn.trend === 'up' && (fv.gap ?? 0) > 0) health = 'strong';
  const alerts = [];
  if (p && p <= sl) alerts.push({ lv: 'sell', t: `SELL · ${h.symbol} stop-loss`, m: `Price ${n2(p)} stop-loss ${n2(sl)} se neeche. Nuksan barhne se pehle nikalna behtar.` });
  if (p && h.target && p >= h.target) alerts.push({ lv: 'sell', t: `${h.symbol} target hit`, m: `Target ${n2(h.target)} aa gaya. Kam az kam aadha becho.` });
  else if (p && fv.gap !== undefined && fv.gap <= -15 && p > h.avg) alerts.push({ lv: 'warn', t: `${h.symbol} fair value se upar`, m: `Fair value ${n2(fv.fv)} se ${n0(-fv.gap)}% upar. Profit book karne ka socho.` });
  if (pump.level === 'high') alerts.push({ lv: 'warn', t: `${h.symbol} pump risk`, m: (pump.flags || []).join('; ') });
  if (S.set.shariah_only && u.shariah === false) alerts.push({ lv: 'warn', t: `${h.symbol} Shariah list mein nahi`, m: 'KMI All Share list mein nahi hai.' });
  const hk = S.hist[h.symbol];
  if (hk && h.date && sn.atr && p) {
    let peak = 0; hk.d.forEach((d, i) => { if (d >= h.date) peak = Math.max(peak, hk.c[i]); });
    if (peak - h.avg >= 2 * sn.atr) { const tr = peak - 2.5 * sn.atr; if (p <= tr && p > sl) alerts.push({ lv: 'sell', t: `SELL · ${h.symbol} trailing stop`, m: `Peak ${n2(peak)} se ${n2(p)} tak gira (trail ${n2(tr)}). Munafa bachane ke liye becho.` }); }
  }
  return { h, u, p, val, cost, gain, net, plPct: p ? (p / h.avg - 1) * 100 : null, sl, health, alerts };
}
const HEALTH = { strong: ['Strong Hold', 't-buy'], hold: ['Hold', 't-info'], weak: ['Weak', 't-warn'], exit: ['Exit zone', 't-sell'] };

// ---------------------------------------------------------------- AI
async function ai(prompt, context) {
  const key = S.set.gemini_key;
  if (!key) return null;
  const models = [S.set.gemini_model, 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash'].filter(Boolean);
  const sys = 'Tum Phoenix ho, PSX ke liye imandar analyst. Hamesha Roman Urdu mein, aasaan alfaz, chhote jumlay. Sirf diye gaye data par baat karo, guarantee kabhi nahi, imkaan ki zubaan. User ka paisa hai: risk saaf batao.';
  for (const m of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: prompt + '\n\nDATA:\n' + JSON.stringify(context).slice(0, 20000) }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 900 } })
      });
      if (r.status === 404) continue;
      const j = await r.json();
      const t = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
      if (t) return t;
      if (j.error) return `AI error: ${j.error.message}`;
    } catch (e) { /* try next */ }
  }
  return null;
}
function portfolioContext() {
  const hv = S.holdings.map(holdingView);
  const total = hv.reduce((a, x) => a + (x.val || 0), 0);
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  return { holdings: hv.map(x => ({ s: x.h.symbol, qty: x.h.qty, avg: x.h.avg, price: x.p, pl_pct: x.plPct && +x.plPct.toFixed(1), health: x.health, sector: x.u.sector, shariah: x.u.shariah, score: x.u.score?.total, fair_value: x.u.fv?.fv })),
    sector_pct: Object.fromEntries(Object.entries(bySec).map(([k, v]) => [k, total ? +(v / total * 100).toFixed(1) : 0])), total_value: Math.round(total) };
}

// -------------------------------------------------------------- firebase
let FB = null;
async function fbInit() {
  if (!CFG.firebase?.apiKey || FB) return FB;
  try {
    const v = '10.12.2', base = `https://www.gstatic.com/firebasejs/${v}/`;
    const [{ initializeApp }, auth, fs] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    const app = initializeApp(CFG.firebase);
    FB = { auth: auth.getAuth(app), A: auth, db: fs.getFirestore(app), F: fs };
    auth.onAuthStateChanged(FB.auth, async u => { S.user = u; if (u) await cloudLoad(); render(); });
  } catch (e) { console.warn('firebase', e); }
  return FB;
}
async function cloudLoad() {
  if (!FB || !S.user) return;
  try {
    const snap = await FB.F.getDoc(FB.F.doc(FB.db, 'phoenix', S.user.uid));
    if (snap.exists()) {
      const j = JSON.parse(snap.data().data || '{}');
      if ((j.updated || 0) > (LS.get('phx_updated', 0))) {
        if (j.holdings) { S.holdings = j.holdings; LS.set('phx_holdings', S.holdings); }
        if (j.settings) { S.set = Object.assign({}, DEF_SET, j.settings, { gemini_key: S.set.gemini_key }); LS.set('phx_settings', S.set); }
        LS.set('phx_updated', j.updated);
      } else cloudSave();
    } else cloudSave();
  } catch (e) { toast('Cloud', 'Firebase se data nahi mila: ' + e.message); }
}
let saveT = null;
function cloudSave() {
  const upd = Date.now(); LS.set('phx_updated', upd);
  if (!FB || !S.user) return;
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const { gemini_key, ...set } = S.set;
    try { await FB.F.setDoc(FB.F.doc(FB.db, 'phoenix', S.user.uid), { data: JSON.stringify({ holdings: S.holdings, settings: set, updated: upd }) }); }
    catch (e) { toast('Cloud', 'Save nahi hua: ' + e.message); }
  }, 800);
}

// ---------------------------------------------------------------- UI bits
function toast(title, msg, ms = 6000) {
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="b small" style="color:var(--or2)">${esc(title)}</div><div class="small sub" style="margin-top:3px;line-height:1.45">${esc(msg)}</div>`;
  document.body.appendChild(el); el.onclick = () => el.remove(); setTimeout(() => el.remove(), ms);
}
function modal(html, onMount) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) m.remove(); });
  document.body.appendChild(m); onMount && onMount(m); return m;
}
const tagLv = { sell: ['SELL', 't-sell'], buy: ['BUY', 't-buy'], warn: ['!', 't-warn'], info: ['i', 't-info'] };
function alertRow(a) {
  const [lab, c] = tagLv[a.level || a.lv] || tagLv.info;
  return `<div class="card alert"><div class="ic tag ${c}" style="font-size:${lab.length > 1 ? 11 : 15}px">${lab}</div><div style="flex:1;min-width:0">
  <div class="sb"><div class="b small">${esc(a.title || a.t)}</div><div class="tiny mut">${a.t && a.title ? ago(a.t) : ''}</div></div>
  <div class="small sub" style="margin-top:3px;line-height:1.45">${esc(a.msg || a.m)}</div></div></div>`;
}
function statusChip() {
  const st = S.d.meta?.status || 'closed';
  const m = { open: ['Market open', 'st-open'], pre: ['Pre-market', 'st-pre'], closed: ['Market band', 'st-closed'] }[st] || ['–', 'st-closed'];
  return `<span class="status ${m[1]}">${m[0]}</span>`;
}
function shTag(u) { return u?.shariah ? '<span class="tag t-sh">Shariah ✓</span>' : ''; }
function header(title, right = '') {
  return `<div class="sb" style="margin-bottom:12px"><h1>${title}</h1><div class="row">${right}</div></div>`;
}
function backHeader(title, sub = '') {
  return `<div class="row" style="margin-bottom:12px"><button class="iconbtn" onclick="history.back()" aria-label="Back">${svg('back', 18)}</button><div><div class="h" style="font-size:20px">${title}</div>${sub ? `<div class="tiny mut">${sub}</div>` : ''}</div></div>`;
}

// ------------------------------------------------------------------ views
function vHome() {
  const m = S.d.market || {}, k = m.kse100 || {}, rep = S.d.reports || {}, sig = S.d.signals || {};
  const hv = S.holdings.map(holdingView);
  const myAlerts = hv.flatMap(x => x.alerts).slice(0, 3);
  const feed = (S.d.alerts || []).slice(0, 5);
  const st = S.d.meta?.status;
  const sum = st === 'open' ? rep.pulse?.[0] : (rep.closing && st !== 'pre' ? rep.closing : rep.premarket || rep.pulse?.[0]);
  const spark = (() => { const h = S.hist.KSE100; if (!h) return ''; const c = h.c.slice(-40); const lo = Math.min(...c), hi = Math.max(...c); const pts = c.map((v, i) => `${(i / (c.length - 1) * 120).toFixed(1)},${(44 - (v - lo) / ((hi - lo) || 1) * 40).toFixed(1)}`).join(' '); return `<svg width="120" height="48" viewBox="0 0 120 48" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${(k.pct ?? 0) >= 0 ? '#3DDC97' : '#FF6B6B'}" stroke-width="2.5" stroke-linecap="round"/></svg>`; })();
  return `<div class="col">
  <div class="sb"><div class="row">${flame}<div><div class="h" style="font-size:20px;letter-spacing:.5px">PHOENIX</div><div class="tiny mut">${statusChip()} · ${ago(S.d.meta?.updated)} pehle update</div></div></div>
  <div class="row"><a class="iconbtn" href="#/night" aria-label="Night Desk">${svg('moon', 19)}</a><a class="iconbtn" href="#/settings" aria-label="Settings">${svg('gear', 19)}</a></div></div>
  <div class="card sb"><div><div class="tiny mut" style="letter-spacing:1px">KSE-100</div><div class="h" style="font-size:28px">${k.value ? n2(k.value) : '–'}</div><div class="small b ${cls(k.pct)}">${k.pct !== undefined ? (k.pct >= 0 ? '▲ ' : '▼ ') + sgn(k.pct) + '%' : ''}</div></div>${spark}</div>
  <div class="grid3">
   <div class="card stat" style="padding:10px"><div class="l">Breadth</div><div class="v"><span class="up">${m.breadth?.up ?? '–'}</span> / <span class="dn">${m.breadth?.down ?? '–'}</span></div><div class="tiny mut">up / down</div></div>
   <div class="card stat" style="padding:10px"><div class="l">Trend (50 din)</div><div class="v">${sig.regime ? (sig.regime.ok ? '<span class="up">Positive</span>' : '<span class="dn">Kamzor</span>') : '–'}</div><div class="tiny mut">${sig.regime ? sig.regime.breadth + '% upar' : ''}</div></div>
   <div class="card stat" style="padding:10px"><div class="l">Top sector</div><div class="v">${esc(m.sectors?.[0]?.name || '–')}</div><div class="tiny ${cls(m.sectors?.[0]?.pct)}">${m.sectors?.[0] ? sgn(m.sectors[0].pct) + '%' : ''}</div></div>
  </div>
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI SUMMARY</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseMarket">Analyse ›</button></div>
   <div class="txt" id="mktAI">${esc(sum?.text || 'Robot ki pehli report ka intezar. Pehli dafa chalne ke baad yahan market ka khulasa aayega.')}</div></div>
  ${myAlerts.length ? `<div class="sb"><div class="h" style="font-size:16px">Aap ki holdings</div><a class="small mut" href="#/holdings">Sab dekho</a></div>${myAlerts.map(a => alertRow(a)).join('')}` : ''}
  <div class="sb"><div class="h" style="font-size:16px">Live alerts</div><a class="small mut" href="#/signals">Signals</a></div>
  ${feed.length ? feed.map(alertRow).join('') : '<div class="card empty">Abhi koi alert nahi.</div>'}
  <div class="grid2"><a class="card" href="#/night"><div class="b small">🌙 Night Desk</div><div class="tiny mut">Closing report, news, kal ka plan</div></a><a class="card" href="#/report"><div class="b small">📋 Signal report</div><div class="tiny mut">Kitne sahi, kitne ghalat</div></a></div>
  <a class="card row" href="#/chat"><div style="color:var(--or2)">${svg('chat', 20)}</div><div><div class="b small">Phoenix AI se poochein</div><div class="tiny mut">Apni holdings aur market ke baare mein</div></div></a>
  </div>`;
}

function sigCard(t) {
  const u = U(t.sym) || {};
  const st = t.status === 'open' ? `<span class="tag t-info">Open · ${sgn(t.pnl_open)}%</span>` : '<span class="tag t-buy">Naya</span>';
  return `<div class="card" style="border-color:#1F4A37">
  <div class="sb"><div class="row" style="gap:8px"><span class="tag t-buy">BUY</span><a class="b" style="font-size:17px" href="#/stock/${t.sym}">${t.sym}</a>${shTag(u)}</div><div class="tiny mut">${esc(t.sector || '')}</div></div>
  <div class="small sub" style="margin-top:6px">Breakout · ${t.date} · Validity: agla din 11:00 tak entry · Hold ~20 din</div>
  <div style="margin-top:10px;background:#0F1116;border-radius:12px;padding:10px"><div class="stat sb"><div class="l">Entry zone</div><div class="v">${n2(t.entry_lo)} – ${n2(t.entry_hi)}</div></div>
  <div class="grid3" style="margin-top:8px">
   <div class="stat"><div class="l">Stop-loss</div><div class="v dn">${n2(t.sl)}</div></div>
   <div class="stat"><div class="l">Target 1</div><div class="v up">${n2(t.tp1)}</div></div>
   <div class="stat"><div class="l">Target 2</div><div class="v up">${n2(t.tp2)}</div></div></div></div>
  <div class="chips" style="margin-top:10px">${(t.why || []).map(w => `<span class="pill">${esc(w)}</span>`).join('')}</div>
  <div class="sb" style="margin-top:12px"><div class="small mut">Tested win <b style="color:var(--tx)">46%</b> · R:R 1:2 · ${st}</div>
  <button class="btn sm" data-act="took" data-id="${t.id}">Maine trade li</button></div></div>`;
}
function vSignals() {
  const sig = S.d.signals || {}, tab = S.ui.sigTab, sh = S.set.shariah_only;
  const filt = a => (a || []).filter(t => !sh || (U(t.sym)?.shariah ?? t.shariah));
  const tabs = [['swing', 'Swing'], ['intra', 'Intraday'], ['long', 'Long term']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="sigtab" data-v="${k}">${l}</button>`).join('');
  let body = '';
  if (tab === 'swing') {
    const sw = filt(sig.swing).slice().reverse();
    body = (!sig.regime?.ok ? `<div class="card" style="background:#1F1A0C;border-color:#4A3D12"><div class="b small yl">Market filter: KAMZOR</div><div class="small" style="color:#D9D2BC;margin-top:4px;line-height:1.5">Test ke mutabiq breakout tab chalte hain jab market ka trend theek ho (${sig.regime?.breadth ?? '–'}% shares 50-din average se upar). Is liye abhi naye swing signals kam ya band hain. Yeh hifazat hai, kharabi nahi.</div></div>` : '')
      + (sw.length ? sw.map(sigCard).join('') : '<div class="card empty">Abhi koi active swing signal nahi. Robot har din close par check karta hai.</div>');
  } else if (tab === 'intra') {
    const st = sig.stats?.intraday || {};
    body = `<div class="card" style="background:#1F1A0C;border-color:#4A3D12"><div class="b small yl">TEST MODE</div><div class="small" style="color:#D9D2BC;line-height:1.5;margin-top:4px">Intraday signals sirf record ho rahe hain. Backtest mein kharche ke baad yeh model loss mein tha. Asli paisa tab lagayen jab neeche ka live record kharche ke baad profit dikhaye.</div></div>
    <div class="card"><div class="sb"><div class="b">Live record</div><div class="small mut">Paper</div></div><div class="grid3" style="margin-top:10px">
    <div class="stat"><div class="l">Signals</div><div class="v">${st.n ?? 0}</div></div><div class="stat"><div class="l">Win rate</div><div class="v">${st.win ?? '–'}%</div></div><div class="stat"><div class="l">Avg (kharche ke baad)</div><div class="v ${cls(st.avg)}">${st.avg !== undefined && st.avg !== null ? sgn(st.avg) + '%' : '–'}</div></div></div></div>
    ${filt(sig.intraday).map(t => `<div class="card"><div class="sb"><a class="b" href="#/stock/${t.sym}">${t.sym} · momentum</a><span class="tiny mut">${t.date} ke baad wala din</span></div>
    <div class="small sub" style="margin-top:4px">Entry: open par (agar gap −1% se +2% ho) · SL open − ${n2(t.atr)} · TP open + ${n2(t.atr)} · close tak</div>
    <div class="chips" style="margin-top:8px">${(t.why || []).map(w => `<span class="pill">${esc(w)}</span>`).join('')}</div></div>`).join('') || '<div class="card empty">Kal ke liye koi intraday setup nahi.</div>'}`;
  } else {
    body = filt(sig.long).slice(0, 25).map(x => `<a class="card" href="#/stock/${x.sym}"><div class="sb"><div class="row" style="gap:8px"><span class="b" style="font-size:16px">${x.sym}</span>${shTag(U(x.sym))}</div><div class="b up">Score ${x.score}/100</div></div>
    <div class="small sub" style="margin-top:4px">${esc(x.sector)} · Price ${n2(x.price)} · Fair value ${n2(x.fv)} (${x.gap > 0 ? x.gap + '% discount' : -x.gap + '% premium'})${x.dy ? ' · Dividend ' + n2(x.dy, 1) + '%' : ''}</div>
    <div class="tiny mut" style="margin-top:6px">Hold: 6–12 mahine · Exit: fair value, fundamental break ya trend toota</div></a>`).join('') || '<div class="card empty">Data ka intezar.</div>';
  }
  return `${header('Signals', `<span class="tiny mut">${ago(sig.t)}</span>`)}<div class="col"><div class="tabs">${tabs}</div>${body}</div>`;
}

function vHoldings() {
  const hv = S.holdings.map(holdingView);
  const tot = hv.reduce((a, x) => a + (x.val || 0), 0), cost = hv.reduce((a, x) => a + x.cost, 0), net = hv.reduce((a, x) => a + (x.net || 0), 0);
  const today = hv.reduce((a, x) => a + (x.val && dayPct(x.h.symbol) !== null ? x.val * dayPct(x.h.symbol) / (100 + dayPct(x.h.symbol)) : 0), 0);
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  const cols = ['#FF7A1A', '#F5C542', '#5B8CFF', '#3DDC97', '#C77DFF', '#FF6B6B', '#8A8F9C'];
  const secs = Object.entries(bySec).sort((a, b) => b[1] - a[1]);
  const alerts = hv.flatMap(x => x.alerts);
  return `${header('My Holdings', '<button class="btn" data-act="addHolding">+ Add stock</button>')}<div class="col">
  <div class="card ai"><div class="tiny" style="color:#C9A88C;letter-spacing:1px">PORTFOLIO VALUE</div><div class="h" style="font-size:30px">Rs ${n0(tot)}</div>
   <div class="row small" style="gap:14px;flex-wrap:wrap;margin-top:4px"><div>Aaj <b class="${cls(today)}">${sgn(today, 0)}</b></div><div>Net P/L <b class="${cls(net)}">${sgn(net, 0)} (${cost ? sgn(net / cost * 100, 1) : 0}%)</b></div><div style="color:#C9A88C">CGT ${S.set.cgt}% + fees kaat kar</div></div>
   ${tot ? `<div class="alloc">${secs.map(([s, v], i) => `<div style="width:${v / tot * 100}%;background:${cols[i % cols.length]}"></div>`).join('')}</div><div class="chips" style="margin-top:8px;gap:10px">${secs.map(([s, v], i) => `<span class="tiny" style="color:#C9A88C"><span style="color:${cols[i % cols.length]}">■</span> ${esc(s)} ${n0(v / tot * 100)}%</span>`).join('')}</div>` : ''}</div>
  ${alerts.map(a => alertRow(a)).join('')}
  <div class="card list" style="padding:4px 14px">${hv.map((x, i) => `<div class="li" data-act="editHolding" data-i="${i}"><div><div class="row" style="gap:6px"><span class="b" style="font-size:15px">${x.h.symbol}</span>${x.u.shariah ? '<span class="tiny up">Shariah ✓</span>' : ''}</div><div class="tiny mut">${n0(x.h.qty)} shares · avg ${n2(x.h.avg)} · abhi ${n2(x.p)}</div></div>
   <div style="text-align:right"><div class="b small ${cls(x.plPct)}">${sgn(x.plPct, 1)}%</div><span class="tag ${HEALTH[x.health][1]}" style="margin-top:3px">${HEALTH[x.health][0]}</span></div></div>`).join('') || '<div class="empty">Abhi koi holding nahi. "+ Add stock" dabayen.</div>'}</div>
  <a class="card sb" href="#/plan"><div><div class="b small">Investment Plan</div><div class="tiny mut">Limits, rebalance aur har mahine ki raqam kahan lagani hai</div></div><div style="color:var(--or2);font-size:20px">›</div></a>
  <div class="tiny mut" style="line-height:1.5">Holdings sirf aap ke phone${S.user ? ' aur aap ke Firebase account' : ''} mein hain. Public data folder mein kabhi nahi jatin.</div></div>`;
}

function holdingForm(i) {
  const h = i !== undefined ? S.holdings[i] : { symbol: '', qty: '', avg: '', date: new Date().toISOString().slice(0, 10) };
  const all = Object.assign({}, S.d.symbols || {}); Object.entries(S.d.universe || {}).forEach(([k, v]) => { all[k] = all[k] || [v.name, v.sector]; });
  const opts = Object.keys(all).sort().map(s => `<option value="${s}">${esc(all[s][0])}</option>`).join('');
  modal(`<div class="h" style="font-size:18px;margin-bottom:12px">${i !== undefined ? 'Holding edit' : 'Naya stock'}</div>
  <form id="hf" class="col">
   <label class="field">Symbol<input name="symbol" list="syms" required value="${esc(h.symbol)}" autocapitalize="characters" placeholder="e.g. LUCK"></label><datalist id="syms">${opts}</datalist>
   <div class="grid2"><label class="field">Quantity<input name="qty" type="number" min="1" step="1" required value="${esc(h.qty)}"></label><label class="field">Avg price (Rs)<input name="avg" type="number" min="0" step="0.01" required value="${esc(h.avg)}"></label></div>
   <label class="field">Khareed ki tareekh<input name="date" type="date" value="${esc(h.date || '')}"></label>
   <div class="grid2"><label class="field">Stop-loss (optional)<input name="sl" type="number" step="0.01" value="${esc(h.sl || '')}" placeholder="auto"></label><label class="field">Target (optional)<input name="target" type="number" step="0.01" value="${esc(h.target || '')}" placeholder="fair value"></label></div>
   <div class="tiny mut">Stop-loss khali chhoren to app avg − 2×ATR use karegi. Koi share list mein na aaye to symbol khud type kar dein: robot agli run mein us ka analysis shuru kar dega.</div>
   <div class="row"><button class="btn" type="submit" style="flex:1">Save</button>${i !== undefined ? '<button class="btn ghost" type="button" id="hdel">Delete</button>' : ''}</div>
  </form>`, m => {
    $('#hf', m).onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target);
      const rec = { symbol: f.get('symbol').trim().toUpperCase(), qty: +f.get('qty'), avg: +f.get('avg'), date: f.get('date') || null, sl: f.get('sl') ? +f.get('sl') : null, target: f.get('target') ? +f.get('target') : null };
      if (i !== undefined) S.holdings[i] = rec; else S.holdings.push(rec);
      saveHold(); hist(rec.symbol).then(render); m.remove(); render();
    };
    const d = $('#hdel', m); if (d) d.onclick = () => { if (confirm(`${h.symbol} ko list se hata dein?`)) { S.holdings.splice(i, 1); saveHold(); m.remove(); render(); } };
  });
}

function vPlan() {
  const hv = S.holdings.map(holdingView), tot = hv.reduce((a, x) => a + (x.val || 0), 0);
  const ms = S.set.max_stock, mx = S.set.max_sector, sh = S.set.shariah_only;
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  const tips = [];
  hv.forEach(x => { const w = tot ? x.val / tot * 100 : 0; if (w > ms) tips.push(['warn', `${x.h.symbol} portfolio ka ${n0(w)}% hai (limit ${ms}%). Kuch hissa kam karo.`]); if (x.health === 'exit') tips.push(['sell', `${x.h.symbol} exit zone mein. Stop-loss ka ehtiram karo.`]); if (x.health === 'weak') tips.push(['warn', `${x.h.symbol} kamzor. Naya paisa yahan na lagao.`, 'Dhyan']); });
  Object.entries(bySec).forEach(([s, v]) => { const w = tot ? v / tot * 100 : 0; if (w > mx) tips.push(['warn', `${s} sector ${n0(w)}% (limit ${mx}%). Is sector mein mazeed na khareedo.`]); });
  const own = new Set(S.holdings.map(h => h.symbol));
  const cands = ((S.d.signals || {}).long || []).filter(x => (!sh || U(x.sym)?.shariah) && !own.has(x.sym) && ((bySec[x.sector] || 0) / (tot || 1) * 100) < mx).slice(0, 4);
  const amt = +S.set.monthly || 0, sc = cands.reduce((a, x) => a + x.score, 0);
  const alloc = cands.map(x => ({ ...x, amt: sc ? amt * x.score / sc : 0 }));
  const cash = { low: 25, medium: 15, high: 5 }[S.set.risk] || 15;
  return `${backHeader('Investment Plan', 'Portfolio mazboot banane ke usool')}<div class="col">
  <div class="card"><div class="b small">Aap ke usool</div><div class="small sub" style="line-height:1.6;margin-top:6px">• Ek share max <b>${ms}%</b> · ek sector max <b>${mx}%</b><br>• Cash reserve ~<b>${cash}%</b> (risk: ${S.set.risk})<br>• Har mahine ek din review · stop-loss hamesha<br>${sh ? '• Sirf Shariah compliant shares' : ''}</div>
  <div class="grid2" style="margin-top:10px"><label class="field">Har mahine ki raqam (Rs)<input id="mAmt" type="number" min="0" step="1000" value="${amt || ''}"></label><label class="field">Risk<select id="mRisk">${['low', 'medium', 'high'].map(r => `<option ${S.set.risk === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label></div></div>
  ${tips.length ? tips.map(([lv, m, lab]) => alertRow({ lv, t: lab || (lv === 'sell' ? 'Zaroori' : 'Rebalance'), m })).join('') : '<div class="card small sub">Portfolio limits ke andar hai. 👍</div>'}
  <div class="card"><div class="b small">Is mahine kahan lagayen${amt ? ` (Rs ${n0(amt)})` : ''}</div><div class="list" style="margin-top:6px">${alloc.map(x => `<a class="li" href="#/stock/${x.sym}"><div><div class="b">${x.sym} <span class="tiny mut">${esc(x.sector)}</span></div><div class="tiny mut">Score ${x.score} · fair value ${n2(x.fv)}${x.dy ? ' · div ' + n2(x.dy, 1) + '%' : ''}</div></div><div class="b">${amt ? 'Rs ' + n0(x.amt) : ''}</div></a>`).join('') || '<div class="empty">Data ka intezar.</div>'}</div>
  <div class="tiny mut" style="margin-top:8px;line-height:1.5">Score ke hisaab se baant. Ek saath sab na lagayen: 2–3 hisson mein khareedna (girawat par zyada) behtar hai.</div></div></div>`;
}

let chartRef = null;
function vStock(sym) {
  const u = U(sym);
  if (!u) { const si = SYMINFO(sym), p = price(sym), dp = dayPct(sym);
    return `${backHeader(sym, si ? esc(si[0]) + ' · ' + esc(si[1]) : '')}<div class="card"><div class="h" style="font-size:24px">${n2(p)}</div><div class="small ${cls(dp)}">${dp !== null ? sgn(dp) + '%' : ''}</div>
    <div class="small sub" style="margin-top:10px;line-height:1.5">Is share ka poora analysis (score, fair value, chart) abhi nahi. Agar yeh aap ki holdings mein hai to robot agli run mein is ka analysis shuru kar dega.</div></div>
    <button class="btn ghost" data-act="addFromStock" data-s="${sym}">+ Holdings mein daalo</button>`; }
  const sn = u.snap || {}, fv = u.fv || {}, sc = u.score || {}, p = price(sym), dp = dayPct(sym);
  const bars = [['Fundamentals', sc.fund], ['Valuation', sc.val], ['Technical', sc.tech], ['Smart money flow', sc.flow]];
  const col = v => v >= 65 ? 'var(--up)' : v >= 45 ? 'var(--yl)' : 'var(--dn)';
  hist(sym).then(h => { if (h && location.hash === `#/stock/${sym}`) drawChart(h, sn); });
  const pl = { low: ['Low', 'up'], medium: ['Medium', 'yl'], high: ['High', 'dn'] }[u.pump?.level || 'low'];
  return `<div class="col"><div class="row"><button class="iconbtn" onclick="history.back()" aria-label="Back">${svg('back', 18)}</button>
  <div style="flex:1"><div class="row" style="gap:8px"><span class="h" style="font-size:22px">${sym}</span>${shTag(u)}</div><div class="tiny mut">${esc(u.name)} · ${esc(u.sector)}</div></div>
  <div style="text-align:right"><div class="b" style="font-size:18px">${n2(p)}</div><div class="small ${cls(dp)}">${dp !== null ? sgn(dp) + '%' : ''}</div></div></div>
  <div class="card" style="padding:10px 12px"><canvas id="chart" height="150" aria-label="${sym} price chart" role="img"></canvas>
  <div class="sb tiny" style="margin-top:4px"><span class="dn">Resistance ${n2(sn.resistance)}</span><span class="mut">— 50 din avg</span><span class="up">Support ${n2(sn.support)}</span></div></div>
  <div class="card"><div class="sb" style="margin-bottom:10px"><div class="b small">Phoenix Score</div><div class="h" style="font-size:22px;color:${col(sc.total)}">${sc.total ?? '–'}<span class="small mut">/100</span></div></div>
  <div class="col" style="gap:8px">${bars.map(([l, v]) => `<div><div class="sb small"><span class="sub">${l}</span><b>${v ?? '–'}</b></div><div class="bar" style="margin-top:4px"><div style="width:${v || 0}%;background:${col(v)}"></div></div></div>`).join('')}</div></div>
  <div class="grid2">
   <div class="card stat" style="padding:12px"><div class="l">Fair value (andaza)</div><div class="v" style="font-size:16px">${n2(fv.fv)}</div><div class="tiny ${cls(fv.gap)}">${fv.gap !== undefined ? (fv.gap >= 0 ? fv.gap + '% discount' : -fv.gap + '% premium') : ''}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">Pump risk</div><div class="v ${pl[1]}" style="font-size:16px">${pl[0]}</div><div class="tiny mut">${esc((u.pump?.flags || [])[0] || 'Normal')}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">P/E · sector</div><div class="v" style="font-size:16px">${n2(u.pe, 1)} · ${n2(u.sector_pe, 1)}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">Dividend yield</div><div class="v" style="font-size:16px">${u.dy ? n2(u.dy, 1) + '%' : '–'}</div><div class="tiny mut">Free float ${u.ff ? n0(u.ff) + '%' : '–'}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">Trend · RSI</div><div class="v" style="font-size:16px">${{ up: 'Up', down: 'Down', side: 'Sideways' }[sn.trend] || '–'} · ${n0(sn.rsi)}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">6 mahine · 1 saal</div><div class="v" style="font-size:16px"><span class="${cls(sn.r120)}">${sgn(sn.r120, 0)}%</span> · <span class="${cls(sn.r250)}">${sgn(sn.r250, 0)}%</span></div></div>
  </div>
  ${fv.methods ? `<div class="card small sub">Fair value ke tareeqe: ${fv.methods.map(m => `${esc(m.name)} ${n2(m.value)}`).join(' · ')}</div>` : ''}
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI analysis</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseStock" data-s="${sym}">Analyse</button></div><div class="txt" id="stockAI">${esc(ruleText(sym))}</div></div>
  <button class="btn ghost" data-act="addFromStock" data-s="${sym}">+ Holdings mein daalo</button></div>`;
}
function ruleText(sym) {
  const u = U(sym), sn = u.snap || {}, fv = u.fv || {}, t = [];
  t.push(sn.trend === 'up' ? 'Price 50 aur 200 din average se upar: trend mazboot.' : sn.trend === 'down' ? 'Trend neeche ka hai: jaldi mat karo.' : 'Price ek range mein hai.');
  if (fv.gap !== undefined) t.push(fv.gap > 10 ? `Fair value se ~${fv.gap}% sasta lag raha hai.` : fv.gap < -10 ? `Fair value se ~${-fv.gap}% mehnga.` : 'Price fair value ke qareeb.');
  if (u.dy) t.push(`Dividend yield ${n2(u.dy, 1)}%.`);
  if (u.pump?.level !== 'low') t.push('Ehtiyat: ' + (u.pump.flags || []).join(', ') + '.');
  return t.join(' ');
}
function drawChart(h, sn) {
  const cv = $('#chart'); if (!cv) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = 150;
  cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const c = h.c.slice(-180), n = c.length; if (n < 2) return;
  const ma = c.map((_, i) => i < 49 ? null : c.slice(i - 49, i + 1).reduce((a, b) => a + b, 0) / 50);
  const lv = [sn.resistance, sn.support].filter(Boolean);
  const lo = Math.min(...c, ...lv) * 0.98, hi = Math.max(...c, ...lv) * 1.02;
  const X = i => i / (n - 1) * (W - 4) + 2, Y = v => H - 6 - (v - lo) / (hi - lo) * (H - 12);
  const line = (y, col) => { g.strokeStyle = col; g.setLineDash([4, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(W, Y(y)); g.stroke(); g.setLineDash([]); };
  if (sn.resistance) line(sn.resistance, '#FF6B6B'); if (sn.support) line(sn.support, '#3DDC97');
  g.strokeStyle = '#5B6070'; g.lineWidth = 1.5; g.beginPath(); let s = false; ma.forEach((v, i) => { if (v === null) return; s ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)); s = true; }); g.stroke();
  g.strokeStyle = '#FF7A1A'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); c.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
}

function vFlow() {
  const f = S.d.flows || {}, m = S.d.market || {};
  const clients = ['Foreign', 'Funds', 'Banks', 'Individuals'];
  const grid = f.grid || {};
  const secs = Object.keys(grid).filter(s => s !== 'Others').sort((a, b) => clients.reduce((x, c) => x + Math.abs(grid[b][c] || 0), 0) - clients.reduce((x, c) => x + Math.abs(grid[a][c] || 0), 0)).slice(0, 9);
  const cell = v => { v = v || 0; const a = Math.abs(v); const c = v > 0 ? (a > 5 ? ['#1C6B4A', '#E8FFF3'] : ['#123D2C', '#8FF0C4']) : v < 0 ? (a > 5 ? ['#7A2426', '#FFE5E5'] : ['#43191A', '#FFB3B3']) : ['#1B1E27', '#8A8F9C']; return `<div class="cell" style="background:${c[0]};color:${c[1]}">${v ? sgn(v, a >= 10 ? 0 : 1) : '0'}</div>`; };
  const today = f.today_by_client || {};
  const unusual = Object.entries(m.live || {}).map(([s, [p, pct, v]]) => ({ s, p, pct, v, r: (U(s)?.snap?.vavg20 ? v / U(s).snap.vavg20 : 0) })).filter(x => x.r >= 3).sort((a, b) => b.r - a.r).slice(0, 6);
  return `${header('Smart Money')}<div class="col">
  <div class="small mut" style="margin-top:-6px">NCCPL FIPI/LIPI (Business Recorder se) · ${f.date ? 'aakhri din ' + f.date : 'intezar'} · 5-din net, Rs crore</div>
  <div class="card" style="padding:12px">${secs.length ? `<div class="heat"><div></div>${clients.map(c => `<div class="tiny mut" style="text-align:center">${c === 'Funds' ? 'M. Funds' : c === 'Individuals' ? 'Indiv.' : c}</div>`).join('')}
  ${secs.map(s => `<div class="small b">${esc(s)}</div>${clients.map(c => cell(grid[s][c])).join('')}`).join('')}</div>
  <div class="row tiny" style="margin-top:10px;gap:12px"><span class="up">■ Net buying</span><span class="dn">■ Net selling</span></div>` : '<div class="empty">Flows ka data shaam 6–7 baje ke baad aata hai.</div>'}</div>
  <div class="card"><div class="b small">Aakhri din: kaun kitna (Rs crore)</div><div class="grid4" style="margin-top:8px">${clients.map(c => `<div class="stat"><div class="l">${c}</div><div class="v ${cls(today[c])}">${sgn(today[c] || 0, 1)}</div></div>`).join('')}</div>
  <div class="tiny mut" style="margin-top:8px;line-height:1.5">Note: data sector level par hota hai. Kis company mein institution aaya, yeh andaza sector flow + volume se lagaya jata hai.</div></div>
  <div class="h" style="font-size:16px">Live unusual activity</div>
  ${unusual.map(x => `<a class="card" href="#/stock/${x.s}" style="padding:12px"><div class="sb"><div class="b">${x.s}</div><div class="tiny b ${x.pct >= 0 ? 'up' : 'dn'}">${x.pct >= 0 ? 'Institutional buying ka imkaan' : 'Bari selling'}</div></div>
  <div class="small sub" style="margin-top:4px">Volume ${n2(x.r, 1)}x (20-din avg) · ${n2(x.p)} (${sgn(x.pct)}%) · sector ${esc(U(x.s)?.sector || '')} flow ${sgn((f.smart_5d_by_sector || {})[U(x.s)?.sector] || 0, 1)} cr</div></a>`).join('') || '<div class="card empty">Abhi koi ghair-mamooli volume nahi.</div>'}
  </div>`;
}

function vScreener() {
  const uni = S.d.universe || {}, f = S.ui.scr, sh = S.set.shariah_only, q = S.ui.q.toUpperCase();
  const chips = ['Long term', 'Dividend', 'Blue chip', 'Penny', 'Swing', 'Undervalued', 'Pump risk', 'Sab'];
  let rows = Object.entries(uni).map(([s, u]) => ({ s, u }));
  if (sh) rows = rows.filter(r => r.u.shariah);
  if (q) rows = rows.filter(r => r.s.includes(q) || (r.u.name || '').toUpperCase().includes(q));
  const why = { 'Long term': r => `${r.u.sector} · score ${r.u.score.total}`, 'Dividend': r => `Dividend ${n2(r.u.dy, 1)}% · P/E ${n2(r.u.pe, 1)}`, 'Blue chip': r => `${r.u.kse30 ? 'KSE-30' : 'KSE-100'} · ${r.u.sector}`,
    'Penny': r => `Rs ${n2(r.u.price)} · pump ${r.u.pump.level}`, 'Swing': r => `55-din high ${n2(r.u.snap.hh55)} · trend ${r.u.snap.trend}`, 'Undervalued': r => `Fair value ${n2(r.u.fv.fv)} (${r.u.fv.gap}% discount)`,
    'Pump risk': r => (r.u.pump.flags || []).slice(0, 2).join(' · '), 'Sab': r => r.u.sector };
  const val = { 'Long term': r => r.u.score.total, 'Dividend': r => r.u.dy || 0, 'Blue chip': r => r.u.score.total, 'Penny': r => r.u.score.total, 'Swing': r => -(Math.abs((r.u.snap.close || 0) / (r.u.snap.hh55 || 1) - 1)), 'Undervalued': r => r.u.fv.gap || -99, 'Pump risk': r => r.u.pump.score, 'Sab': r => r.u.score.total };
  const keep = { 'Long term': r => r.u.pump.level !== 'high' && (r.u.pe || 0) > 0, 'Dividend': r => (r.u.dy || 0) >= 5 && (r.u.pe || 0) > 0, 'Blue chip': r => r.u.kse30, 'Penny': r => r.u.price < 20 && r.u.pump.level !== 'high',
    'Swing': r => r.u.snap.trend === 'up' && r.u.snap.hh55 && r.u.snap.close >= 0.96 * r.u.snap.hh55, 'Undervalued': r => (r.u.fv.gap || 0) > 15 && (r.u.pe || 0) > 0 && r.u.snap.trend !== 'down', 'Pump risk': r => r.u.pump.score >= 30, 'Sab': () => true };
  rows = rows.filter(r => r.u.score && keep[f](r)).sort((a, b) => val[f](b) - val[f](a)).slice(0, 40);
  const extra = q ? Object.entries(S.d.symbols || {}).filter(([s, v]) => !uni[s] && (s.includes(q) || String(v[0]).toUpperCase().includes(q))).slice(0, 15) : [];
  const right = r => f === 'Pump risk' ? `<span class="b yl">⚠ ${r.u.pump.score}</span>` : `<span class="h up" style="font-size:16px">${r.u.score.total}</span>`;
  return `${header('Screener')}<div class="col">
  <label class="field" style="margin-top:-4px"><span class="tiny">Share dhoondein</span><input id="q" value="${esc(S.ui.q)}" placeholder="Symbol ya naam" autocomplete="off"></label>
  <div class="chips">${chips.map(c => `<button class="chip ${c === f ? 'on' : ''}" data-act="scr" data-v="${c}">${c}</button>`).join('')}</div>
  <label class="switch"><span>Sirf Shariah compliant</span><input type="checkbox" data-act="shToggle" ${sh ? 'checked' : ''}></label>
  <div class="card list" style="padding:4px 14px">${rows.map(r => `<a class="li" href="#/stock/${r.s}"><div style="min-width:0"><div class="b" style="font-size:14px">${r.s} ${r.u.shariah ? '<span class="tiny up" style="font-weight:600">Shariah ✓</span>' : ''}</div><div class="tiny mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(why[f](r))}</div></div>${right(r)}</a>`).join('') || '<div class="empty">Is filter mein abhi koi share nahi.</div>'}</div>
  ${extra.length ? `<div class="small mut">Baqi listed shares (abhi analysis nahi):</div><div class="card list" style="padding:4px 14px">${extra.map(([s, v]) => `<a class="li" href="#/stock/${s}"><div><div class="b">${s}</div><div class="tiny mut">${esc(v[0])} · ${esc(v[1])}</div></div><span class="small">${n2(price(s))}</span></a>`).join('')}</div>` : ''}</div>`;
}

function vNight() {
  const r = S.d.reports || {}, news = (S.d.news || []).slice(0, 15), p = r.plan || {};
  const sc = p.scenarios || {};
  const scBar = sc.up !== undefined ? `<div class="sc-bar" style="margin-top:8px"><div style="width:${sc.up}%;background:var(--up)"></div><div style="width:${sc.flat}%;background:#5B6070"></div><div style="width:${sc.down}%;background:var(--dn)"></div></div>
   <div class="sb tiny" style="margin-top:4px"><span class="up">Tezi ${sc.up}%</span><span class="mut">Normal ${sc.flat}%</span><span class="dn">Mandi ${sc.down}%</span></div>` : '';
  const chk = p.checked ? `<div class="tiny ${p.checked.hit ? 'up' : 'dn'}" style="margin-top:6px">Natija: market ${p.checked.actual} (${sgn(p.checked.pct)}%) · plan ${p.checked.hit ? 'sahi' : 'ghalat'} nikla</div>` : '';
  const acc = S.d.signals?.stats?.plan;
  return `${header('🌙 Night Desk', `<span class="tiny mut">${statusChip()}</span>`)}<div class="col">
  <div class="card ai"><div class="sb"><div class="lbl">KAL KA PLAN ${p.for ? '· ' + p.for : ''}</div><span class="tiny mut">${ago(p.t)}</span></div>${scBar}<div class="txt" style="margin-top:8px">${esc(p.text || 'Plan raat ~8:30 ke baad banta hai.')}</div>${chk}
   ${acc?.n ? `<div class="tiny mut" style="margin-top:6px">Plan ki ab tak ki accuracy: ${acc.win}% (${acc.n} din)</div>` : ''}</div>
  ${p.hot ? `<div class="grid2"><div class="card"><div class="tiny mut">Dauray ga (imkaan)</div><div class="b small up" style="margin-top:4px">${p.hot.map(esc).join(', ')}</div></div><div class="card"><div class="tiny mut">Kamzor</div><div class="b small dn" style="margin-top:4px">${(p.cold || []).map(esc).join(', ')}</div></div></div>` : ''}
  ${(p.watch || []).length ? `<div class="card"><div class="b small">Watchlist</div><div class="list" style="margin-top:4px">${p.watch.map(w => `<a class="li" href="#/stock/${w.sym}"><div><div class="b">${w.sym}</div><div class="tiny mut">${esc(w.why)}</div></div><div class="tiny" style="text-align:right">Entry ${esc(w.entry)}<br><span class="dn">SL ${n2(w.sl)}</span></div></a>`).join('')}</div></div>` : ''}
  ${r.premarket ? `<div class="card ai"><div class="lbl">☀️ PRE-MARKET · ${ago(r.premarket.t)}</div><div class="txt">${esc(r.premarket.text)}</div></div>` : ''}
  ${r.closing ? `<div class="card ai"><div class="lbl">📊 CLOSING REPORT · ${r.closing.date}</div><div class="txt">${esc(r.closing.text)}</div></div>` : ''}
  ${(r.night || []).slice(0, 2).map(x => `<div class="card ai"><div class="lbl">📰 NEWS KA ASAR · ${ago(x.t)}</div><div class="txt">${esc(x.text)}</div></div>`).join('')}
  <div class="h" style="font-size:16px">Taaza news</div>
  <div class="card list" style="padding:4px 14px">${news.map(x => `<a class="li" href="${esc(x.link)}" target="_blank" rel="noopener"><div style="min-width:0"><div class="small" style="line-height:1.4">${esc(x.title)}</div><div class="tiny mut" style="margin-top:3px">${esc(x.src)} · ${ago(x.t)}${x.sectors?.length ? ' · ' + x.sectors.map(esc).join(', ') : ''}${x.symbols?.length ? ' · ' + x.symbols.join(', ') : ''}</div></div><span class="b ${x.dir === 'up' ? 'up' : x.dir === 'down' ? 'dn' : 'mut'}">${x.dir === 'up' ? '⬆' : x.dir === 'down' ? '⬇' : '•'}</span></a>`).join('') || '<div class="empty">News ka intezar.</div>'}</div>
  ${r.weekly ? `<div class="card ai"><div class="lbl">🗓️ HAFTE KA REVIEW</div><div class="txt">${esc(r.weekly.text)}</div></div>` : ''}
  </div>`;
}

function vReport() {
  const s = S.d.signals || {}, st = s.stats || {}, rec = (s.recent || []).slice().reverse();
  const box = (k, l, note) => { const x = st[k] || {}; return `<div class="card"><div class="sb"><div class="b">${l}</div><span class="tiny mut">${note}</span></div><div class="grid3" style="margin-top:8px"><div class="stat"><div class="l">Band hue</div><div class="v">${x.n || 0}</div></div><div class="stat"><div class="l">Win rate</div><div class="v">${x.win ?? '–'}%</div></div><div class="stat"><div class="l">Avg / trade</div><div class="v ${cls(x.avg)}">${x.avg !== undefined && x.avg !== null ? sgn(x.avg) + '%' : '–'}</div></div></div></div>`; };
  return `${backHeader('Signal report', 'Live record: har signal ka natija')}<div class="col">
  <div class="card small sub" style="line-height:1.55">Backtest (2016–2026): Swing breakout ~46% win, +1.23%/trade (kharche ke baad). Intraday: loss (is liye Test Mode). Neeche asli live record hai.</div>
  ${box('swing', 'Swing', 'Live alerts')}${box('intraday', 'Intraday', 'Test Mode')}${box('plan', 'Kal ka plan', 'Direction')}
  <div class="card list" style="padding:4px 14px">${rec.map(t => `<div class="li"><div><div class="b small">${t.sym} · ${t.type}</div><div class="tiny mut">${t.date} → ${t.closed || ''}${t.entry ? ` · ${n2(t.entry)} → ${n2(t.exit)}` : ''}</div></div><span class="tag ${t.status === 'win' ? 't-buy' : 't-sell'}">${t.status === 'win' ? 'WIN' : 'LOSS'} ${t.pnl ? sgn(t.pnl) + '%' : ''}</span></div>`).join('') || '<div class="empty">Abhi koi signal band nahi hua.</div>'}</div></div>`;
}

function vChat() {
  const msgs = S.ui.chat;
  return `${backHeader('Phoenix AI', S.set.gemini_key ? 'Aap ki holdings aur market data ke saath' : 'Settings mein Gemini key daalein')}<div class="col">
  <div class="card ai col" style="gap:8px;min-height:260px">${msgs.length ? msgs.map(m => `<div class="msg ${m.r}">${esc(m.t)}</div>`).join('') : '<div class="small sub">Misaal: "Kya mujhe abhi OGDC mein aur lena chahiye?" · "Kal ka plan aasaan alfaz mein batao" · "Meri holdings mein sab se kamzor kaun?"</div>'}</div>
  <form id="cf" class="row"><label for="ask" style="position:absolute;width:1px;height:1px;overflow:hidden">Sawal</label><input id="ask" placeholder="Sawal likhein…" style="flex:1;min-height:44px;border-radius:12px;border:1px solid var(--aib);background:#0F0C0A;color:var(--tx);padding:0 12px" autocomplete="off">
  <button class="btn" aria-label="Send" style="width:48px;padding:0">${svg('send', 18, '#1A0E04')}</button></form>
  ${msgs.length ? '<button class="btn ghost sm" data-act="clearChat">Chat saaf karo</button>' : ''}</div>`;
}

function vSettings() {
  const s = S.set, fb = !!CFG.firebase?.apiKey;
  return `${backHeader('Settings')}<div class="col">
  <div class="card col"><div class="b small">Account aur sync</div>
  ${!fb ? '<div class="small sub">Firebase config abhi nahi (assets/config.js). Holdings sirf is phone mein hain.</div>' : S.user ? `<div class="small">Login: <b>${esc(S.user.email)}</b> · holdings cloud mein sync</div><button class="btn ghost sm" data-act="logout">Logout</button>` :
   `<form id="lf" class="col"><label class="field">Email<input name="e" type="email" autocomplete="username" required></label><label class="field">Password<input name="p" type="password" autocomplete="current-password" required></label><div class="row"><button class="btn" style="flex:1">Login</button><button class="btn ghost" type="button" data-act="signup">Naya account</button></div></form>`}</div>
  <div class="card col"><div class="b small">Alerts (robot)</div>
  <label class="field">Kitne alerts<select id="s_alert"><option value="all" ${s.alert_level === 'all' ? 'selected' : ''}>Sab</option><option value="important" ${s.alert_level === 'important' ? 'selected' : ''}>Sirf ahem</option><option value="holdings" ${s.alert_level === 'holdings' ? 'selected' : ''}>Sirf meri holdings</option></select></label>
  <div class="grid2"><label class="field">Quiet hours shuru<input id="s_qs" type="time" value="${s.quiet_start}"></label><label class="field">Khatam<input id="s_qe" type="time" value="${s.quiet_end}"></label></div>
  <label class="switch"><span>Intraday (test) alerts bhi bhejo</span><input type="checkbox" id="s_intra" ${s.intraday_push ? 'checked' : ''}></label>
  <label class="switch"><span>Sirf Shariah compliant</span><input type="checkbox" id="s_sh" ${s.shariah_only ? 'checked' : ''}></label>
  <div class="tiny mut" style="line-height:1.5">Robot yeh settings Firebase se parhta hai. Firebase nahi to neeche wala "Robot ke liye copy" use karein. Sell alerts quiet hours mein bhi aate hain.</div></div>
  <div class="card col"><div class="b small">Hisaab</div><div class="grid2"><label class="field">Fee per side %<input id="s_fee" type="number" step="0.01" value="${s.fee}"></label><label class="field">CGT %<input id="s_cgt" type="number" step="0.5" value="${s.cgt}"></label>
  <label class="field">Ek share max %<input id="s_ms" type="number" value="${s.max_stock}"></label><label class="field">Ek sector max %<input id="s_mx" type="number" value="${s.max_sector}"></label></div></div>
  <div class="card col"><div class="b small">AI (Google Gemini)</div><label class="field">API key (sirf is phone mein save)<input id="s_key" type="password" value="${esc(s.gemini_key)}" placeholder="AIza…" autocomplete="off"></label>
  <label class="field">Model (khali = auto)<input id="s_model" value="${esc(s.gemini_model)}" placeholder="gemini-3.5-flash-lite"></label></div>
  <button class="btn" data-act="saveSettings">Settings save karo</button>
  <div class="card col"><div class="b small">Robot ke liye copy (agar Firebase nahi)</div><div class="tiny mut" style="line-height:1.5">Yeh JSON GitHub repo ke Settings › Secrets › Actions mein <b>PHOENIX_HOLDINGS</b> naam se paste karein. Holdings badlen to dobara karein.</div><button class="btn ghost sm" data-act="copyRobot">JSON copy karo</button></div>
  <div class="card col"><div class="b small">Phone notifications</div><div class="tiny mut" style="line-height:1.5">ntfy app mein wahi topic subscribe karein jo GitHub secret NTFY_TOPIC mein hai. Jab app khuli ho to naye alerts popup mein bhi aate hain.</div><button class="btn ghost sm" data-act="notifPerm">Browser notification allow karo</button></div>
  <div class="tiny mut">Data: ${S.d.meta?.updated ? 'robot ' + ago(S.d.meta.updated) + ' pehle chala' : 'robot abhi nahi chala'} · holdings source robot: ${esc(S.d.meta?.holdings_source || '–')}</div></div>`;
}

// ---------------------------------------------------------------- router
const ROUTES = { home: vHome, signals: vSignals, holdings: vHoldings, plan: vPlan, flow: vFlow, screener: vScreener, night: vNight, report: vReport, chat: vChat, settings: vSettings };
const NAV = [['home', 'Home', 'home'], ['signals', 'Signals', 'sig'], ['holdings', 'Holdings', 'hold'], ['flow', 'Flow', 'flow'], ['screener', 'Screener', 'scr']];
function render() {
  const [, r = 'home', arg] = location.hash.split('/');
  const view = r === 'stock' ? vStock(decodeURIComponent(arg || '').toUpperCase()) : (ROUTES[r] || vHome)();
  const active = r === 'stock' ? 'screener' : r === 'plan' ? 'holdings' : r;
  $('#app').innerHTML = view + `<nav class="bn" aria-label="Main">${NAV.map(([k, l, i]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${svg(i)}${l}</a>`).join('')}</nav>`;
  bindForms();
}
function bindForms() {
  const q = $('#q'); if (q) { q.oninput = e => { S.ui.q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); }; }
  const cf = $('#cf'); if (cf) cf.onsubmit = async e => {
    e.preventDefault(); const v = $('#ask').value.trim(); if (!v) return;
    S.ui.chat.push({ r: 'me', t: v }); render();
    const ctx = { question: v, portfolio: portfolioContext(), market: { kse100: S.d.market?.kse100, sectors: S.d.market?.sectors?.slice(0, 8), breadth: S.d.market?.breadth },
      plan: S.d.reports?.plan, flows: S.d.flows?.smart_5d_by_sector, top_long: S.d.signals?.long?.slice(0, 10), swing: S.d.signals?.swing,
      mentioned: Object.fromEntries(Object.keys(S.d.universe || {}).filter(s => v.toUpperCase().includes(s)).slice(0, 4).map(s => [s, U(s)])), history: S.ui.chat.slice(-6) };
    const ans = await ai('User ka sawal neeche hai. Diye gaye data se jawab do: wajah, risk, aur agar trade ki baat ho to entry/stop-loss ka usool. Faisla user ka hai.', ctx) || 'AI ke liye Settings mein Gemini API key daalein.';
    S.ui.chat.push({ r: 'bot', t: ans }); LS.set('phx_chat', S.ui.chat.slice(-30)); render();
  };
  const lf = $('#lf'); if (lf) lf.onsubmit = async e => { e.preventDefault(); const f = new FormData(lf); try { await FB.A.signInWithEmailAndPassword(FB.auth, f.get('e'), f.get('p')); toast('Login', 'Ho gaya. Holdings sync ho rahi hain.'); } catch (er) { toast('Login nahi hua', er.message); } };
  const ma = $('#mAmt'), mr = $('#mRisk'); if (ma) { ma.onchange = () => { S.set.monthly = +ma.value; saveSet(); render(); }; mr.onchange = () => { S.set.risk = mr.value; saveSet(); render(); }; }
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (a === 'sigtab') { S.ui.sigTab = el.dataset.v; render(); }
  else if (a === 'scr') { S.ui.scr = el.dataset.v; render(); }
  else if (a === 'shToggle') { S.set.shariah_only = el.checked; saveSet(); render(); }
  else if (a === 'addHolding') holdingForm();
  else if (a === 'editHolding') holdingForm(+el.dataset.i);
  else if (a === 'addFromStock') { holdingForm(); setTimeout(() => { const i = document.querySelector('[name=symbol]'); if (i) i.value = el.dataset.s; }, 30); }
  else if (a === 'took') {
    const t = (S.d.signals?.swing || []).find(x => x.id === el.dataset.id); if (!t) return;
    holdingForm(); setTimeout(() => { const f = $('#hf'); f.symbol.value = t.sym; f.avg.value = price(t.sym) || t.entry_hi; f.sl.value = t.sl; f.target.value = t.tp2; f.qty.focus(); }, 30);
  }
  else if (a === 'analyseMarket') {
    const box = $('#mktAI'); box.textContent = 'AI soch raha hai…';
    const t = await ai('PSX ki abhi ki halat 5-6 jumlon mein: index, sectors, institutions, news ka asar, aur aage kya dekhna hai.', { market: S.d.market && { ...S.d.market, live: undefined }, reports: S.d.reports, flows: S.d.flows, news: (S.d.news || []).slice(0, 10).map(n => n.title) });
    box.textContent = t || 'AI ke liye Settings mein Gemini key daalein. Neeche robot ki report: ' + (S.d.reports?.closing?.text || S.d.reports?.pulse?.[0]?.text || '');
  }
  else if (a === 'analyseStock') {
    const s = el.dataset.s, box = $('#stockAI'); box.textContent = 'AI soch raha hai…';
    const h = await hist(s);
    const t = await ai(`${s} ka analysis: kya yeh abhi khareedne, rakhne ya bechne layak hai aur kyun? Trend, valuation, dividend, pump risk, sector flow. Entry aur stop-loss ka usool bhi.`, { stock: U(s), last_30_closes: h ? h.c.slice(-30) : null, sector_flow: S.d.flows?.smart_5d_by_sector?.[U(s)?.sector], mine: S.holdings.find(x => x.symbol === s) || null });
    box.textContent = t || ruleText(s);
  }
  else if (a === 'saveSettings') {
    Object.assign(S.set, { alert_level: $('#s_alert').value, quiet_start: $('#s_qs').value, quiet_end: $('#s_qe').value, intraday_push: $('#s_intra').checked, shariah_only: $('#s_sh').checked,
      fee: +$('#s_fee').value, cgt: +$('#s_cgt').value, max_stock: +$('#s_ms').value, max_sector: +$('#s_mx').value, gemini_key: $('#s_key').value.trim(), gemini_model: $('#s_model').value.trim() });
    saveSet(); toast('Settings', 'Save ho gayin.');
  }
  else if (a === 'copyRobot') { const { gemini_key, ...set } = S.set; const txt = JSON.stringify({ holdings: S.holdings, settings: set }); try { await navigator.clipboard.writeText(txt); toast('Copy', 'JSON copy ho gaya. Ab GitHub secret PHOENIX_HOLDINGS mein paste karein.'); } catch { modal(`<div class="b">Yeh copy karein</div><textarea style="width:100%;height:200px;margin-top:10px;background:#0F1116;color:var(--tx);border-radius:12px;border:1px solid var(--line)">${esc(txt)}</textarea>`); } }
  else if (a === 'notifPerm') { if ('Notification' in window) { const p = await Notification.requestPermission(); toast('Notifications', p === 'granted' ? 'Allow ho gaya.' : 'Allow nahi hua.'); } }
  else if (a === 'logout') { await FB.A.signOut(FB.auth); }
  else if (a === 'signup') { const f = $('#lf'); try { await FB.A.createUserWithEmailAndPassword(FB.auth, f.e.value, f.p.value); toast('Account', 'Ban gaya.'); } catch (er) { toast('Account nahi bana', er.message); } }
  else if (a === 'clearChat') { S.ui.chat = []; LS.set('phx_chat', []); render(); }
});

// ------------------------------------------------------------ live loop
function newAlerts() {
  const feed = S.d.alerts || []; if (!feed.length) return;
  const last = S.seenAlerts;
  const fresh = last ? feed.filter(a => a.t > last) : [];
  S.seenAlerts = feed[0].t; LS.set('phx_seen', S.seenAlerts);
  fresh.slice(0, 2).reverse().forEach(a => {
    toast(a.title, a.msg, 9000);
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(a.title, { body: a.msg });
  });
}
async function refresh() {
  await loadAll();
  if (S.holdings.length) await Promise.all(S.holdings.map(h => hist(h.symbol)));
  if (!S.hist.KSE100) await hist('KSE100');
  newAlerts();
  if (!document.querySelector('.modal') && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') render();
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
(async () => {
  render(); await refresh(); fbInit();
  setInterval(refresh, 60000);
  setInterval(() => { S.hist = {}; }, 15 * 60000);
})();
})();
