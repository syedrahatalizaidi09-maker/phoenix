/* Phoenix v2 — PSX analysis app (personal use). Data: robot files in ./data + live branch. */
(() => {
'use strict';
const CFG = window.PHX_CONFIG || {};
const $ = (s, el = document) => el.querySelector(s);
const md = s => String(s ?? '').replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '• ');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n2 = (x, d = 2) => (x === null || x === undefined || x === '' || isNaN(x)) ? '–' : Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const n0 = x => n2(x, 0);
const sgn = (x, d = 2) => (x === null || x === undefined || isNaN(x)) ? '–' : (x > 0 ? '+' : '') + n2(x, d);
const cls = x => x > 0 ? 'up' : x < 0 ? 'dn' : 'mut';
const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 1 ? 'abhi' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} ghante` : `${Math.round(m / 1440)} din`; };
const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };

const IC = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  fire: '<path d="M12 3c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3-1-3-1-5 0-8z"/>',
  sig: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  hold: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  scr: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>', send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.9 2.5 2-1.1 2-2.5 2c-1.1 0-2.1-.6-2.6-1.6M12 6v2M12 16v2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  mkt: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  list: '<path d="M4 6h10M4 12h7M4 18h5M17 5v14l3-3M17 19l-3-3"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'
};
const svg = (k, s = 22, c = 'currentColor', fill = 'none') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${fill}" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const flame = `<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill="#2A1608"/><path d="M17 7c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3-1-3-1-5 0-8z" fill="none" stroke="#FF7A1A" stroke-width="2" stroke-linejoin="round"/></svg>`;

// ----------------------------------------------------------------- state
const DEF_SET = { shariah_only: false, alert_level: 'important', quiet_start: '23:30', quiet_end: '07:30', intraday_push: false,
  fee: 0.18, cgt: 15, wht: 15, zakat: false, max_stock: 15, max_sector: 30, monthly: 0, risk: 'medium', avg_budget: 100000, gemini_key: '', gemini_model: '', cash: 0, details: true };
const S = {
  d: {}, hist: {}, comp: {}, live: null, lastPx: LS.get('phx_lastpx', {}),
  holdings: LS.get('phx_holdings', []), journal: LS.get('phx_journal', []), watch: LS.get('phx_watch', []), filters: LS.get('phx_filters', []),
  set: Object.assign({}, DEF_SET, LS.get('phx_settings', {})),
  ui: { sigTab: 'swing', divTab: 'upcoming', scr: { sector: '', pmin: '', pmax: '', pe: '', dy: '', score: '', trend: '', sort: 'score', q: '', nopump: true } , chat: LS.get('phx_chat', []), st: { idx: 'all', sector: '', sort: 'vol', q: '', n: 60 }, mvTab: 'active', annF: 'all', oppTab: 'opps', flP: 'day', fgR: '1Y' },
  rowPx: {}, ai: {},
  user: null, seenAlerts: LS.get('phx_seen', '')
};
S.holdings.forEach(h => { if (!h.id) h.id = uid(); if (!h.type) h.type = 'long'; });
const FILES = ['meta', 'market', 'universe', 'signals', 'reports', 'flows', 'news', 'alerts', 'symbols', 'opportunities', 'dividends', 'sentiment', 'announcements', 'impact'];

async function getJSON(p, bust = true) { const r = await fetch(bust ? `${p}?t=${Date.now()}` : p, { cache: 'no-store' }); if (!r.ok) throw new Error(p); return r.json(); }
async function loadAll() { await Promise.all(FILES.map(f => getJSON(`data/${f}.json`).then(j => { S.d[f] = j; }).catch(() => { S.d[f] = S.d[f] || null; }))); }
async function loadLive() {
  if (!CFG.repo) return;
  // several addresses: some office networks block raw.githubusercontent.com, so fall back to the githack mirror
  const urls = [`https://raw.githubusercontent.com/${CFG.repo}/live/live.json`, `https://raw.githack.com/${CFG.repo}/live/live.json`];
  if (location.host.includes('githack') || S.liveSrc === 1) urls.reverse();
  for (let i = 0; i < urls.length; i++) {
    try { const j = await getJSON(urls[i]); if (j && j.t) { S.live = j; S.liveSrc = urls[i].includes('githack') ? 1 : 0; return; } } catch { /* try next */ }
  }
}
async function hist(sym) { if (S.hist[sym] !== undefined) return S.hist[sym]; try { S.hist[sym] = await getJSON(`data/history/${sym}.json`); } catch { S.hist[sym] = null; } return S.hist[sym]; }
async function comp(sym) { if (S.comp[sym] !== undefined) return S.comp[sym]; try { S.comp[sym] = await getJSON(`data/company/${sym}.json`); } catch { S.comp[sym] = null; } return S.comp[sym]; }
const U = s => (S.d.universe || {})[s] || null;
const SYMINFO = s => (S.d.symbols || {})[s] || null;
const liveAge = () => S.live?.t ? (Date.now() - new Date(S.live.t)) / 1000 : 1e9;

const liveFresh = () => liveAge() < 15 * 60;
// live.json is used whenever it is at least as new as the robot's market.json (also after the close)
const liveUse = () => !!(S.live && S.live.prices && S.live.t && (!S.d.market?.t || String(S.live.t).slice(0, 16) >= String(S.d.market.t).slice(0, 16)));
function Q(sym) {
  const L = liveUse() ? S.live : null, r = L?.prices?.[sym];
  if (r) {
    const [p, pct, vol, ldcp0, bid, bidv, ask, askv] = r;
    const ldcp = ldcp0 ?? (pct != null ? p / (1 + pct / 100) : null);
    return { p, pct, vol, ldcp, bid, bidv, ask, askv, hi: L.hi?.[sym] ?? null, lo: L.lo?.[sym] ?? null, open: L.open?.[sym] ?? null, flag: L.flags?.[sym] || '', ch: ldcp != null ? p - ldcp : null };
  }
  const m = S.d.market?.live?.[sym];
  if (m) { const [p, pct, vol] = m; const ldcp = pct != null ? p / (1 + pct / 100) : null; return { p, pct, vol, ldcp, ch: ldcp != null ? p - ldcp : null }; }
  const u = U(sym); if (u?.price) return { p: u.price, pct: null, vol: null, ldcp: null, ch: null };
  return null;
}

function price(sym) { return Q(sym)?.p ?? null; }

function dayPct(sym) { return Q(sym)?.pct ?? null; }
function locks(ldcp) { if (!ldcp) return null; const d = Math.max(ldcp * 0.10, 1); const r = x => Math.round(x * 100 + 1e-6) / 100; return { up: r(ldcp + d), dn: Math.max(r(ldcp - d), 0.01) }; }
function lockOf(q) {
  const L = locks(q?.ldcp); if (!L || q.p == null) return null;
  if (q.p >= L.up - 0.001) return 'U'; if (q.p <= L.dn + 0.001) return 'L';
  if (q.p >= L.up - (L.up - q.ldcp) * 0.2) return 'nu'; if (q.p <= L.dn + (q.ldcp - L.dn) * 0.2) return 'nl'; return null;
}

function indexVal(name) {
  const li = liveUse() && S.live?.indices?.[name];
  if (li) return { value: li.v, pct: li.pct, prev: li.prev, ch: li.ch ?? (li.v - li.prev), hi: li.hi, lo: li.lo };
  if (name === 'KSE100' && S.d.market?.kse100) { const k = S.d.market.kse100; return { ...k, ch: k.prev ? k.value - k.prev : null }; }
  return null;
}
const fmtVol = v => v == null ? '–' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : n0(v);
const fmtBig = v => v == null ? '–' : Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : n0(v);
function avatar(sym, sm) { let h = 7; for (const c of String(sym)) h = (h * 31 + c.charCodeAt(0)) % 360; return `<div class="av${sm ? ' sm' : ''}" style="background:hsl(${h} 42% 30%)" aria-hidden="true">${esc(String(sym).slice(0, sm ? 2 : 3))}</div>`; }
const pktTime = t => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }).replace(',', '').toUpperCase();


const px = (sym, v) => `<span data-px="${sym}">${n2(v)}</span>`;
function saveAll() { LS.set('phx_holdings', S.holdings); LS.set('phx_journal', S.journal); LS.set('phx_watch', S.watch); LS.set('phx_filters', S.filters); LS.set('phx_settings', S.set); cloudSave(); }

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
  if (p && p <= sl) alerts.push({ lv: 'sell', t: `SELL · ${h.symbol} stop-loss`, m: h.type === 'long' ? `Price ${n2(p)} stop-loss ${n2(sl)} se neeche. Bechne se pehle Recovery Desk dekhein: wahan hold / average / cut ka faisla wajah ke saath hai.` : `Price ${n2(p)} stop-loss ${n2(sl)} se neeche. Trade plan ke mutabiq nikal jao.` });
  if (p && h.tp2 && p >= h.tp2) alerts.push({ lv: 'sell', t: `${h.symbol} Target 2 hit`, m: `Aakhri target ${n2(h.tp2)} aa gaya. Becho ya profit lock karo.` });
  else if (p && h.tp1 && p >= h.tp1) alerts.push({ lv: 'sell', t: `${h.symbol} Target 1 hit`, m: `Target 1 ${n2(h.tp1)} aa gaya. Aadha becho, SL entry par.` });
  else if (p && h.target && p >= h.target) alerts.push({ lv: 'sell', t: `${h.symbol} target hit`, m: `Target ${n2(h.target)} aa gaya. Kam az kam aadha becho.` });
  else if (p && fv.gap !== undefined && fv.gap <= -15 && p > h.avg) alerts.push({ lv: 'warn', t: `${h.symbol} fair value se upar`, m: `Fair value ${n2(fv.fv)} se ${n0(-fv.gap)}% upar. Profit book karne ka socho.` });
  if (p && h.avg > p && sn.resistance && p >= sn.resistance * 0.99) alerts.push({ lv: 'warn', t: `${h.symbol} resistance par`, m: `Price resistance ${n2(sn.resistance)} par hai. Loss kam karne ke liye kuch hissa bechne ki achhi jagah.` });
  if (p && h.avg && p >= h.avg && p <= h.avg * 1.01 && (h.loss_before || 0)) alerts.push({ lv: 'warn', t: `${h.symbol} breakeven aa gaya`, m: 'Price aap ki avg par wapas aa gayi.' });
  if (pump.level === 'high') alerts.push({ lv: 'warn', t: `${h.symbol} pump risk`, m: (pump.flags || []).join('; ') });
  if (S.set.shariah_only && u.shariah === false) alerts.push({ lv: 'warn', t: `${h.symbol} Shariah list mein nahi`, m: 'KMI All Share list mein nahi hai.' });
  if (h.type === 'intraday' && h.date && h.date < today()) alerts.push({ lv: 'warn', t: `${h.symbol} intraday trade purani`, m: 'Intraday trade usi din band honi thi. Faisla karein: becho ya isay swing/long mein badal dein.' });
  if (h.valid_until && today() > h.valid_until) alerts.push({ lv: 'warn', t: `${h.symbol} trade ka waqt khatam`, m: `Muddat ${h.valid_until} guzar gayi. Setup nahi chala to nikal jao.` });
  const hk = S.hist[h.symbol];
  if (hk && h.date && sn.atr && p) {
    let peak = 0; hk.d.forEach((d, i) => { if (d >= h.date) peak = Math.max(peak, hk.c[i]); });
    if (peak - h.avg >= 2 * sn.atr) { const tr = peak - 2.5 * sn.atr; if (p <= tr && p > sl) alerts.push({ lv: 'sell', t: `SELL · ${h.symbol} trailing stop`, m: `Peak ${n2(peak)} se ${n2(p)} tak gira (trail ${n2(tr)}). Munafa bachane ke liye becho.` }); }
  }
  return { h, u, p, val, cost, gain, net, plPct: p ? (p / h.avg - 1) * 100 : null, sl, health, alerts };
}
const HEALTH = { strong: ['Strong Hold', 't-buy'], hold: ['Hold', 't-info'], weak: ['Weak', 't-warn'], exit: ['Exit zone', 't-sell'] };
const TYPE_LBL = { long: 'Long term', swing: 'Swing', intraday: 'Intraday', momentum: 'Momentum ⚡' };

// ---------------------------------------------------------------- AI
async function ai(prompt, context) {
  const key = S.set.gemini_key; if (!key) return null;
  const models = [S.set.gemini_model, 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash'].filter(Boolean);
  const sys = 'Tum Phoenix ho, PSX ke liye imandar analyst. Hamesha Roman Urdu mein, aasaan alfaz, chhote jumlay. Sirf diye gaye data par baat karo, guarantee kabhi nahi, imkaan ki zubaan. User ka paisa hai: risk saaf batao.';
  for (const m of models) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: prompt + '\n\nDATA:\n' + JSON.stringify(context).slice(0, 20000) }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 1000 } }) });
      if (r.status === 404) continue;
      const j = await r.json(); const t = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
      if (t) return t; if (j.error) return `AI error: ${j.error.message}`;
    } catch (e) { /* next */ }
  }
  return null;
}
function portfolioContext() {
  const hv = S.holdings.map(holdingView), total = hv.reduce((a, x) => a + (x.val || 0), 0);
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  return { holdings: hv.map(x => ({ s: x.h.symbol, type: x.h.type, qty: x.h.qty, avg: x.h.avg, price: x.p, pl_pct: x.plPct && +x.plPct.toFixed(1), health: x.health, sector: x.u.sector, shariah: x.u.shariah, score: x.u.score?.total, fair_value: x.u.fv?.fv })),
    sector_pct: Object.fromEntries(Object.entries(bySec).map(([k, v]) => [k, total ? +(v / total * 100).toFixed(1) : 0])), total_value: Math.round(total), avg_budget: S.set.avg_budget };
}

// -------------------------------------------------------------- firebase
let FB = null;
async function fbInit() {
  if (!CFG.firebase?.apiKey || FB) return FB;
  try {
    const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [{ initializeApp }, auth, fs] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    const app = initializeApp(CFG.firebase, 'phoenix');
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
      const localNewer = (LS.get('phx_updated', 0)) > (j.updated || 0) && S.holdings.length;
      if (!localNewer) {
        ['holdings', 'journal', 'watch', 'filters'].forEach(k => { if (j[k]) S[k] = j[k]; });
        if (j.settings) S.set = Object.assign({}, DEF_SET, j.settings, { gemini_key: S.set.gemini_key || j.settings.gemini_key || '' });
        LS.set('phx_updated', j.updated || Date.now()); saveLocalOnly();
      } else cloudSave();
    } else cloudSave();
  } catch (e) { toast('Cloud', 'Firebase se data nahi mila: ' + e.message); }
}
function saveLocalOnly() { LS.set('phx_holdings', S.holdings); LS.set('phx_journal', S.journal); LS.set('phx_watch', S.watch); LS.set('phx_filters', S.filters); LS.set('phx_settings', S.set); }
let saveT = null;
function cloudSave() {
  const upd = Date.now(); LS.set('phx_updated', upd);
  if (!FB || !S.user) return;
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const { gemini_key, ...set } = S.set;
    try { await FB.F.setDoc(FB.F.doc(FB.db, 'phoenix', S.user.uid), { data: JSON.stringify({ holdings: S.holdings, journal: S.journal, watch: S.watch, filters: S.filters, settings: set, updated: upd }) }); }
    catch (e) { toast('Cloud', 'Save nahi hua: ' + e.message); }
  }, 800);
}

// ---------------------------------------------------------------- UI bits
function toast(title, msg, ms = 6000) {
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="b small" style="color:var(--or2)">${esc(title)}</div><div class="small sub" style="margin-top:3px;line-height:1.45">${esc(msg)}</div>`;
  document.body.appendChild(el); el.onclick = () => el.remove(); setTimeout(() => el.remove(), ms);
}
// Modals close with the phone's Back button (history state)
function modal(html, onMount) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sb" style="margin-bottom:6px"><span></span><button class="iconbtn" data-close aria-label="Band karo" style="width:36px;height:36px">✕</button></div>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  document.body.appendChild(m); history.pushState({ modal: 1 }, ''); onMount && onMount(m); return m;
}
function closeModal(fromPop) { const m = document.querySelector('.modal'); if (!m) return; m.remove(); if (!fromPop && history.state?.modal) history.back(); }
window.addEventListener('popstate', () => { if (document.querySelector('.modal')) { closeModal(true); return; } render(); });
const tagLv = { sell: ['SELL', 't-sell'], buy: ['BUY', 't-buy'], warn: ['!', 't-warn'], info: ['i', 't-info'] };
function alertRow(a) {
  const [lab, c] = tagLv[a.level || a.lv] || tagLv.info;
  return `<div class="card alert"><div class="ic tag ${c}" style="font-size:${lab.length > 1 ? 11 : 15}px">${lab}</div><div style="flex:1;min-width:0">
  <div class="sb"><div class="b small">${esc(a.title || a.t)}</div><div class="tiny mut">${a.t && a.title ? ago(a.t) : ''}</div></div>
  <div class="small sub" style="margin-top:3px;line-height:1.45">${esc(a.msg || a.m)}</div></div></div>`;
}
function liveBadge() {
  const st = liveUse() ? S.live.status : (S.d.meta?.status || 'closed'), age = liveAge();
  const time = S.live?.t ? new Date(S.live.t).toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi' }) : '';
  if (st === 'open' && age < 150) return `<span class="live"><span class="ldot ld-g"></span><span class="up">LIVE · ${time}</span></span>`;
  if (st === 'open' && age < 900) return `<span class="live"><span class="ldot ld-y"></span><span class="yl">Thora purana · ${time}</span></span>`;
  return `<span class="live"><span class="ldot ld-r"></span><span class="dn">${st === 'break' ? 'Break' : st === 'pre' ? 'Pre-market' : 'Market band'}${time ? ' · ' + time : ''}</span></span>`;
}
function topBar() {
  const st = liveUse() ? S.live.status : (S.d.meta?.status || 'closed'), age = liveAge();
  const [lbl, dot] = st === 'open' ? ['OPEN', age < 150 ? 'ld-g' : 'ld-y'] : st === 'break' ? ['BREAK', 'ld-y'] : st === 'pre' ? ['PRE-OPEN', 'ld-y'] : ['CLOSED', 'ld-m'];
  const k = indexVal('KSE100') || {};
  const t = liveUse() ? S.live.t : (S.d.market?.t || S.d.meta?.updated);
  return `<div class="top"><div class="brand"><div class="row" style="gap:8px">${flame}<span class="nm">phoenix</span></div>
  <div class="row" style="gap:4px"><button class="shbtn ${S.set.shariah_only ? 'on' : ''}" data-act="shToggle" aria-pressed="${!!S.set.shariah_only}">☪ Shariah</button>
  <a class="iconbtn" href="#/stocks" data-act="focusSearch" aria-label="Search">${svg('scr', 22)}</a><a class="iconbtn" href="#/more" aria-label="Aur features">${svg('menu', 22)}</a></div></div>
  <div class="strip"><span class="st">${lbl} <span class="ldot ${dot}"></span></span><span class="num">KSE100 <span data-px="KSE100">${k.value ? n0(k.value) : '–'}</span> <span class="${cls(k.ch)}">${k.ch != null ? sgn(k.ch, 0) + (k.ch < 0 ? '▼' : '▲') + sgn(k.pct) + '%' : ''}</span></span><span class="mut">${t ? pktTime(t) : ''}</span></div></div>`;
}
function stkRow(sym) {
  const q = Q(sym) || {}, info = SYMINFO(sym), u = U(sym), name = u?.name || info?.[0] || '', lk = lockOf(q), L = locks(q.ldcp);
  const dir = q.ch > 0 ? 'u' : q.ch < 0 ? 'd' : 'f';
  const prev = S.rowPx[sym]; const fl = prev != null && q.p != null && prev !== q.p ? (q.p > prev ? ' rf-up' : ' rf-dn') : ''; S.rowPx[sym] = q.p;
  const lkb = lk === 'U' ? '<span class="lk lk-u">🔒 UPPER LOCK</span>' : lk === 'L' ? '<span class="lk lk-d">🔒 LOWER LOCK</span>' : lk === 'nu' ? '<span class="lk lk-n">Upper lock qareeb</span>' : lk === 'nl' ? '<span class="lk lk-n">Lower lock qareeb</span>' : '';
  return `<div class="stk${fl}" data-go="#/stock/${sym}" role="link" tabindex="0">${avatar(sym)}<div class="nm"><div class="s">${sym}${u?.shariah ? ' <span class="tiny up" title="Shariah">☪</span>' : ''}${q.flag ? `<span class="flag">${esc(q.flag)}</span>` : ''}</div><div class="n">${esc(name)}</div></div>
  <div class="hl"><div><div class="l">HIGH</div><div class="v">${n2(q.hi)}</div></div><div><div class="l">LOW</div><div class="v">${n2(q.lo)}</div></div><div><div class="l">VOLUME</div><div class="v">${fmtVol(q.vol)}</div></div><div><div class="l">LDCP</div><div class="v">${n2(q.ldcp)}</div></div></div>
  <div class="tri ${dir}"></div><div class="pr"><div class="p">${n2(q.p)}</div><div class="c ${cls(q.ch)}">${q.ch != null ? `${sgn(q.ch)} (${sgn(q.pct)}%)` : ''}</div></div>
  ${S.set.details2 ? `<div class="xline">${L ? `<span>🔒 ${n2(L.dn)} – ${n2(L.up)}</span>` : ''}${q.bid ? `<span>Bid <b class="sub">${n2(q.bid)}</b>×${n0(q.bidv)}</span>` : ''}${q.ask ? `<span>Ask <b class="sub">${n2(q.ask)}</b>×${n0(q.askv)}</span>` : ''}${lkb}</div>` : ''}</div>`;
}
function allSyms() {
  const s = new Set(Object.keys((liveUse() && S.live.prices) || S.d.market?.live || {}));
  if (!s.size) Object.keys(S.d.universe || {}).forEach(x => s.add(x));
  return [...s];
}
function chgPill(ch, pct) { const d = ch > 0 ? 'u' : ch < 0 ? 'd' : 'f'; return `<span class="chg ${d}">${ch > 0 ? '▲' : ch < 0 ? '▼' : '•'} ${n2(Math.abs(pct ?? 0))}%</span>`; }
function sectionHead(icon, title, link = '', linkTxt = 'View all') { return `<div class="sec-h"><div class="t"><span class="ib">${icon}</span>${title}</div>${link ? `<a href="${link}">${linkTxt} ›</a>` : ''}</div>`; }
function zoneCls(z) { return { 'Extreme Fear': 'z-ef', 'Fear': 'z-f', 'Neutral': 'z-n', 'Greed': 'z-g', 'Extreme Greed': 'z-eg' }[z] || 'z-n'; }
function zoneUr(z) { return { 'Extreme Fear': 'Shadeed khauf', 'Fear': 'Khauf', 'Neutral': 'Neutral', 'Greed': 'Laalach', 'Extreme Greed': 'Shadeed laalach' }[z] || z; }

function shTag(u) { return u?.shariah ? '<span class="tag t-sh">Shariah ✓</span>' : ''; }
function header(title, right = '') { return `<div class="sb" style="margin-bottom:12px"><h1>${title}</h1><div class="row">${right}</div></div>`; }
function backHeader(title, sub = '') { return `<div class="row" style="margin-bottom:12px"><button class="iconbtn" onclick="history.back()" aria-label="Back">${svg('back', 18)}</button><div style="min-width:0"><div class="h" style="font-size:20px">${title}</div>${sub ? `<div class="tiny mut">${sub}</div>` : ''}</div></div>`; }
const TAGS = { swing: 'Swing', momentum: 'Momentum ⚡', value: 'Value', dividend: 'Dividend', breakout: 'Breakout' };
const tagHtml = t => `<span class="tg tg-${t}">${TAGS[t] || t}</span>`;

// ------------------------------------------------------------------ views
function upcomingEvents() {
  const t0 = today(), mine = new Set(S.holdings.map(h => h.symbol)), watch = new Set(S.watch), ev = [];
  const add = (d, sym, type, txt, why) => { if (d && d >= t0) ev.push({ d, sym, type, txt, why, mine: mine.has(sym), watch: watch.has(sym) }); };
  (S.d.dividends?.upcoming || []).forEach(r => { add(r.last_buy, r.sym, 'Dividend', `Aakhri khareed: Rs ${n2(r.rs)}/share (${r.pct}%)`, `Ex-date ${r.ex_date}, book closure ${r.bc_start}`); });
  (S.d.dividends?.actions || []).forEach(r => add(r.bc_start, r.sym, r.kind === 'bonus' ? 'Bonus' : 'Right', `${r.pct}% ${r.kind}`, 'Book closure'));
  const comps = S.d.dividends?.companies || {};
  [...mine, ...watch].forEach(s => { const c = comps[s]; if (c?.next_est) add(c.next_est.month + '-15', s, 'Dividend (andaza)', `~Rs ${n2(c.next_est.rs)} (pichle pattern se)`, 'Andaza, pakka nahi'); });
  (S.d.announcements?.items || []).filter(a => a.tag === 'Board Meeting').slice(0, 60).forEach(a => {
    const m = String(a.title).match(/(\d{1,2})(?:st|nd|rd|th)?[-\/ ]([A-Za-z]{3,9})[-\/ ,]+(\d{4})/); let d = null;
    if (m) { const dt = new Date(`${m[1]} ${m[2]} ${m[3]}`); if (!isNaN(dt)) d = new Date(dt.getTime() + 5 * 3600e3).toISOString().slice(0, 10); }
    const near = (Date.now() - new Date(a.date + 'T00:00:00+05:00')) / 864e5 <= 7;
    if (d) add(d, a.sym, 'Board Meeting', a.title.slice(0, 80), 'Results/dividend ka faisla ho sakta hai');
    else if (near && (mine.has(a.sym) || watch.has(a.sym))) add(t0, a.sym, 'Board Meeting', a.title.slice(0, 80), `Notice ${a.date}: tareekh PSX notice mein dekhein`);
  });
  const p = S.d.reports?.plan; if (p?.for) add(p.for, '', 'Kal ka plan', `Tezi ${p.scenarios?.up ?? '–'}% · Mandi ${p.scenarios?.down ?? '–'}%`, (p.hot || []).join(', '));
  return ev.sort((a, b) => a.d.localeCompare(b.d) || (b.mine - a.mine) || (b.watch - a.watch));
}
function evRow(e) {
  const ic = { 'Dividend': '💰', 'Dividend (andaza)': '💰', 'Bonus': '🎁', 'Right': '🧾', 'Board Meeting': '🏛', 'Kal ka plan': '🌙' }[e.type] || '📌';
  const d = new Date(e.d + 'T00:00:00+05:00'), days = Math.round((d - new Date(today() + 'T00:00:00+05:00')) / 864e5);
  return `<a class="li" href="${e.sym ? '#/stock/' + e.sym : '#/night'}"><div class="row" style="gap:10px;min-width:0"><div style="text-align:center;min-width:42px"><div class="h" style="font-size:18px">${d.getDate()}</div><div class="tiny mut">${d.toLocaleString('en-GB', { month: 'short' }).toUpperCase()}</div></div>
  <div style="min-width:0"><div class="small"><b>${ic} ${e.sym || ''}</b> <span class="yl">${esc(e.type)}</span>${e.mine ? ' <span class="tag t-warn">Meri</span>' : e.watch ? ' <span class="tag t-info">⭐</span>' : ''}</div><div class="tiny sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.txt)}</div></div></div><span class="tiny ${days <= 2 ? 'yl b' : 'mut'}">${days === 0 ? 'Aaj' : days === 1 ? 'Kal' : days + ' din'}</span></a>`;
}
function vEvents() {
  const ev = upcomingEvents(), f = S.ui.evF || 'all';
  const list = ev.filter(e => f === 'all' || (f === 'mine' ? e.mine : f === 'watch' ? e.watch : e.type.startsWith(f)));
  return `${backHeader('🗓 Aane wale events', 'Dividends · bonus · board meetings · plan')}<div class="col">
  <div class="hs">${[['all', 'Sab'], ['mine', 'Meri holdings'], ['watch', 'Watchlist'], ['Dividend', 'Dividend'], ['Board', 'Board meetings']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="evF" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="card list" style="padding:2px 14px">${list.map(evRow).join('') || '<div class="empty">Koi aane wala event nahi mila.</div>'}</div>
  <div class="tiny mut">Event par tap karein: share ki poori tafseel, timeline aur plan khulega.</div></div>`;
}
function dashCard(href, icon, title, body, right = '') {
  return `<div class="card" data-go="${href}" role="link" tabindex="0" style="cursor:pointer"><div class="sb" style="margin-bottom:8px"><div class="row" style="gap:8px"><span class="sec-h"><span class="ib" style="width:30px;height:30px;font-size:15px">${icon}</span></span><b style="font-size:15px">${title}</b></div><span class="small teal">${right || 'Tafseel ›'}</span></div>${body}</div>`;
}
const KIND_TAG = { macro: ['Maeeshat / data', 't-info'], corporate: ['Company', 't-warn'], sector: ['Sector data', 't-buy'], market: ['Market', 't-info'], event: ['Event', 't-sell'], news: ['Khabar', 't-info'] };
const arrowOf = d => d > 0 ? '<b class="up">⬆</b>' : d < 0 ? '<b class="dn">⬇</b>' : '<b class="mut">•</b>';
function impactCard(it, compact) {
  const mine = new Set(S.holdings.map(h => h.symbol)), mySec = new Set(S.holdings.map(h => U(h.symbol)?.sector).filter(Boolean));
  const hit = it.shares.some(s => mine.has(s.sym)) || it.sectors.some(s => s.st >= 2 && mySec.has(s.sector));
  const [kl, kc] = KIND_TAG[it.kind] || KIND_TAG.news;
  return `<div class="card" style="${hit ? 'border-color:var(--aib)' : ''}"><div class="sb"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="tag ${kc}">${esc(it.label || kl)}</span>${hit ? '<span class="tag t-warn">Aap ki holding</span>' : ''}</div><span class="tiny mut">${esc(it.src || '')} · ${ago(it.t)}</span></div>
  <div class="b" style="margin-top:6px;line-height:1.35">${it.link ? `<a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.title)}</a>` : esc(it.title)}</div>
  ${it.sectors.length ? `<div class="col" style="gap:4px;margin-top:8px">${it.sectors.slice(0, compact ? 2 : 5).map(s => `<div class="small">${arrowOf(s.dir)} <b>${esc(s.sector)}</b> <span class="sub">${esc(s.why)}</span>${s.st >= 3 ? ' <span class="tag t-info">bara asar</span>' : ''}</div>`).join('')}</div>` : ''}
  ${it.shares.length ? `<div class="chips" style="margin-top:8px">${it.shares.slice(0, compact ? 4 : 8).map(s => `<a class="pill" href="#/stock/${s.sym}" title="${esc(s.why)}">${s.dir > 0 ? '⬆' : s.dir < 0 ? '⬇' : '•'} ${s.sym}${mine.has(s.sym) ? ' ★' : ''}</a>`).join('')}</div>` : ''}</div>`;
}
function myImpact() {
  const im = S.d.impact; if (!im || !S.holdings.length) return [];
  const out = {};
  for (const it of im.items.slice(0, 40)) {
    for (const h of S.holdings) {
      const s = h.symbol, sec = U(s)?.sector; if (out[s]) continue;
      const sh = it.shares.find(x => x.sym === s), sc = it.sectors.find(x => x.sector === sec && x.st >= 2);
      if (sh && sh.dir) out[s] = { s, d: sh.dir, why: `${it.label}: ${sh.why}` };
      else if (sc && sc.dir) out[s] = { s, d: sc.dir, why: `${it.label}: ${sc.sector} (${sc.why})` };
    }
  }
  return Object.values(out);
}
function impactBlock(n = 4) {
  const im = S.d.impact; if (!im) return '';
  const mi = myImpact(), top = im.items.slice().sort((a, b) => b.importance - a.importance || String(b.t).localeCompare(String(a.t))).slice(0, n);
  return `${sectionHead('📰', 'Impact Desk', '#/impact')}
  <div class="card ai"><div class="sb"><div class="lbl">✦ KHABRON, DATA AUR EVENTS KA ASAR</div><span class="tiny mut">${ago(im.summary?.t)}</span></div><div class="txt">${esc(md(im.summary?.text || ''))}</div>
  ${mi.length ? `<div style="margin-top:10px;border-top:1px solid var(--aib);padding-top:8px"><div class="lbl">AAP KI HOLDINGS PAR</div>${mi.map(x => `<div class="small" style="margin-top:4px">${arrowOf(x.d)} <a href="#/stock/${x.s}" class="b">${x.s}</a> <span class="sub">${esc(x.why)}</span></div>`).join('')}</div>` : ''}</div>
  ${top.map(it => impactCard(it, true)).join('')}`;
}
function sectorPulse() {
  const sp = S.d.impact?.sectors || []; if (!sp.length) return '';
  const mx = Math.max(...sp.map(p => Math.abs(p.score)), 0.1);
  return `<div class="card col" style="gap:8px"><div class="sb"><b>Khabron ka sector par asar</b><span class="tiny mut">pichle 4 din</span></div>${sp.slice(0, 10).map(p => `<div><div class="sb small"><span>${esc(p.sector)} <span class="tiny mut">${esc(p.why.join(' · '))}</span></span><b class="${cls(p.score)}">${p.score > 0 ? '⬆' : p.score < 0 ? '⬇' : '•'}</b></div><div class="bar" style="margin-top:4px;display:flex;${p.score < 0 ? 'justify-content:flex-end' : ''}"><div style="width:${Math.abs(p.score) / mx * 100}%;background:${p.score >= 0 ? 'var(--up)' : 'var(--dn)'}"></div></div></div>`).join('')}</div>`;
}
function vImpact() {
  const im = S.d.impact, f = S.ui.impF || 'all';
  if (!im) return `${backHeader('📰 Impact Desk')}<div class="card empty">Robot agli news run mein yeh banayega.</div>`;
  const items = im.items.filter(it => f === 'all' || it.kind === f || (f === 'mine' && it.shares.some(s => S.holdings.some(h => h.symbol === s.sym))));
  return `${backHeader('📰 Impact Desk', 'News · data · events · results · mergers → sectors aur shares')}<div class="col">
  <div class="card ai"><div class="lbl">✦ SUMMARY</div><div class="txt">${esc(md(im.summary?.text || ''))}</div></div>
  ${sectorPulse()}
  <div class="hs">${[['all', 'Sab'], ['mine', 'Meri holdings'], ['macro', 'Maeeshat/data'], ['corporate', 'Company'], ['sector', 'Sector data'], ['event', 'Events'], ['market', 'Market']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="impF" data-v="${k}">${l}</button>`).join('')}</div>
  ${items.map(it => impactCard(it)).join('') || '<div class="card empty">Is filter mein kuch nahi.</div>'}
  <div class="tiny mut" style="line-height:1.5">Asar PSX ke aam rawaiye ke usoolon se nikala jata hai (jaise rate cut → cement/autos ⬆, banks ⬇). Yeh imkaan hai, guarantee nahi.</div></div>`;
}
function stockImpact(sym) {
  const im = S.d.impact; if (!im) return '';
  const sec = U(sym)?.sector || SYMINFO(sym)?.[1];
  const its = im.items.filter(it => it.shares.some(s => s.sym === sym) || it.sectors.some(s => s.sector === sec && s.st >= 1)).slice(0, 5);
  if (!its.length) return '';
  return `<div class="card"><div class="b small">📰 Khabron ka asar (${esc(sec || '')})</div><div class="col" style="gap:8px;margin-top:8px">${its.map(it => { const sh = it.shares.find(s => s.sym === sym), sc = it.sectors.find(s => s.sector === sec); const d = sh?.dir ?? sc?.dir ?? 0;
    return `<div class="small">${arrowOf(d)} <span class="tag ${(KIND_TAG[it.kind] || KIND_TAG.news)[1]}">${esc(it.label)}</span> ${esc(it.title)}<div class="tiny sub" style="margin-top:2px">${esc(sh?.why || sc?.why || '')} · ${ago(it.t)}</div></div>`; }).join('')}</div></div>`;
}
function dayChart(series, prev, h = 170) {
  if (!series || series.length < 2) return '';
  const W = 360, vals = series.map(x => x[1]), all = prev ? [...vals, prev] : vals;
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const X = i => 4 + i / (series.length - 1) * (W - 84), Y = v => 8 + (hi - v) / (hi - lo) * (h - 16);
  const last = vals[vals.length - 1], up = prev ? last >= prev : last >= vals[0], col = up ? '#22C08A' : '#F0484E';
  const pts = series.map((x, i) => `${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(' ');
  const base = prev ? Y(prev) : h - 8;
  const area = `M${X(0)},${base} L${pts.split(' ').join(' L')} L${X(series.length - 1)},${base} Z`;
  const grid = [0.25, 0.5, 0.75].map(f => `<line x1="0" x2="${W - 80}" y1="${(h * f).toFixed(0)}" y2="${(h * f).toFixed(0)}" stroke="#2A2C33" stroke-dasharray="6 6"/>`).join('');
  const ticks = [0, Math.floor(series.length / 2), series.length - 1].map(i => `<text x="${X(i)}" y="${h + 14}" fill="#8D919B" font-size="10" text-anchor="${i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'}">${series[i][0]}</text>`).join('');
  return `<svg class="ch" viewBox="0 0 ${W} ${h + 18}" role="img" aria-label="Aaj ka chart">${grid}
  <path d="${area}" fill="${col}" opacity=".14"/>${prev ? `<line x1="0" x2="${W - 80}" y1="${base}" y2="${base}" stroke="#B9BDC6" stroke-dasharray="3 4"/><rect x="${W - 78}" y="${base - 10}" width="76" height="20" rx="10" fill="none" stroke="#B9BDC6"/><text x="${W - 40}" y="${base + 4}" fill="#EEEFF2" font-size="10" font-weight="700" text-anchor="middle">Prev ${n0(prev)}</text>` : ''}
  <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="${X(series.length - 1)}" cy="${Y(last)}" r="4" fill="${col}"/>${ticks}</svg>`;
}
function lineChart(vals, labels, h = 140, color) {
  if (!vals || vals.length < 2) return '';
  const W = 360; let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.1 || 1; lo -= pad; hi += pad;
  const X = i => i / (vals.length - 1) * W, Y = v => 6 + (hi - v) / (hi - lo) * (h - 12);
  const col = color || (vals[vals.length - 1] >= vals[0] ? '#22C08A' : '#F0484E');
  return `<svg class="ch" viewBox="0 0 ${W} ${h + 16}" role="img" aria-label="Chart"><polyline points="${vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>
  ${labels ? `<text x="0" y="${h + 13}" fill="#8D919B" font-size="10">${esc(labels[0])}</text><text x="${W}" y="${h + 13}" fill="#8D919B" font-size="10" text-anchor="end">${esc(labels[labels.length - 1])}</text>` : ''}</svg>`;
}
function gauge(v, size = 300, mini = false) {
  const cx = 150, cy = 150, R = 120, r0 = 78;
  const ang = x => Math.PI * (1 - x / 100);
  const pt = (x, rr) => [cx + rr * Math.cos(ang(x)), cy - rr * Math.sin(ang(x))];
  const seg = (a, b, c, op) => { const [x1, y1] = pt(a, R), [x2, y2] = pt(b, R), [x3, y3] = pt(b, r0), [x4, y4] = pt(a, r0); return `<path d="M${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2} L${x3},${y3} A${r0},${r0} 0 0 0 ${x4},${y4} Z" fill="${c}" opacity="${op}"/>`; };
  const zs = [[0, 25, '#E0504A'], [25, 45, '#7A4A1A'], [45, 55, '#3A3D48'], [55, 75, '#1E4A3C'], [75, 100, '#173A30']];
  const cur = zs.findIndex(z => v >= z[0] && v < z[1] + (z[1] === 100 ? 1 : 0));
  const [nx, ny] = pt(Math.max(0, Math.min(100, v)), r0 + 22);
  const labels = mini ? '' : [['EXTREME FEAR', 12.5, '#fff'], ['FEAR', 35, '#F5A33D'], ['NEUTRAL', 50, '#9AA0AE'], ['GREED', 65, '#22C08A'], ['EXTREME GREED', 87.5, '#3CE0A8']]
    .map(([t, x, c]) => { const [lx, ly] = pt(x, (R + r0) / 2); const rot = 90 - x * 1.8; return `<text x="${lx}" y="${ly}" fill="${c}" font-size="${t.length > 8 ? 9 : 10}" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${-rot} ${lx} ${ly})">${t}</text>`; }).join('');
  const nums = [0, 25, 50, 75, 100].map(x => { const [tx, ty] = pt(x, r0 - 14); return `<text x="${tx}" y="${ty}" fill="#B9BDC6" font-size="11" text-anchor="middle" dominant-baseline="middle">${x}</text>`; }).join('');
  return `<svg viewBox="0 0 300 ${mini ? 200 : 215}" width="${size}" style="max-width:100%;display:block;margin:0 auto" role="img" aria-label="Fear and Greed ${n0(v)}">
  ${zs.map((z, i) => seg(z[0] + 0.6, z[1] - 0.6, z[2], i === cur ? 1 : 0.55)).join('')}${labels}${mini ? '' : nums}
  <line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="#EEEFF2" stroke-width="4" stroke-linecap="round"/>
  <circle cx="${cx}" cy="${cy}" r="${mini ? 40 : 46}" fill="#1E1F24" stroke="#2A2C33"/><text x="${cx}" y="${cy + 2}" fill="#EEEFF2" font-family="Space Grotesk, Inter, sans-serif" font-size="${mini ? 34 : 44}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${n0(v)}</text></svg>`;
}
function utube(foreign, local, size = 180) {
  const tot = Math.abs(foreign) + Math.abs(local) || 1;
  const lf = Math.max(8, Math.min(92, 50 + foreign / tot * 42)), ll = Math.max(8, Math.min(92, 50 + local / tot * 42));
  const H = 200, top = 20, bot = 150; const lvl = p => bot - (bot - top) * p / 100;
  return `<svg viewBox="0 0 200 ${H}" width="${size}" style="display:block;margin:0 auto" role="img" aria-label="Foreign vs local paisa">
  <path d="M40,${top} V150 A60,60 0 0 0 160,150 V${top}" fill="none" stroke="#5B6070" stroke-width="34" stroke-linecap="butt"/>
  <path d="M40,${lvl(lf)} V150 A60,60 0 0 0 100,210" fill="none" stroke="#F2A93B" stroke-width="28" transform="translate(0,-0)" clip-path="inset(0 0 0 0)"/>
  <path d="M100,210 A60,60 0 0 0 160,150 V${lvl(ll)}" fill="none" stroke="#2FA899" stroke-width="28"/>
  <line x1="10" x2="190" y1="${lvl(50)}" y2="${lvl(50)}" stroke="#B9BDC6" stroke-dasharray="5 5"/>
  <circle cx="100" cy="186" r="18" fill="#0E2B2A" stroke="#2FA899" stroke-width="2"/><text x="100" y="190" fill="#5FE0CC" font-size="10" font-weight="700" text-anchor="middle">PSX</text></svg>`;
}
function barsChart(rows, h = 120) {
  if (!rows?.length) return '';
  const W = 360, mx = Math.max(...rows.map(r => Math.abs(r[1]))) || 1, bw = W / rows.length;
  return `<svg class="ch" viewBox="0 0 ${W} ${h + 16}" role="img" aria-label="Foreign flow 15 din"><line x1="0" x2="${W}" y1="${h / 2}" y2="${h / 2}" stroke="#2A2C33"/>
  ${rows.map((r, i) => { const v = r[1], bh = Math.abs(v) / mx * (h / 2 - 4); return `<rect x="${i * bw + 3}" y="${v >= 0 ? h / 2 - bh : h / 2}" width="${bw - 6}" height="${Math.max(1.5, bh)}" rx="2" fill="${v >= 0 ? '#14A08C' : '#E0504A'}"/>`; }).join('')}
  <text x="0" y="${h + 13}" fill="#8D919B" font-size="10">${esc(rows[0][0].slice(5))}</text><text x="${W}" y="${h + 13}" fill="#8D919B" font-size="10" text-anchor="end">${esc(rows[rows.length - 1][0].slice(5))}</text></svg>`;
}
function fgHistChart(hist, h = 190) {
  if (!hist || hist.length < 2) return '';
  const W = 360, L = 26, X = i => L + i / (hist.length - 1) * (W - L - 4), Y = v => 6 + (100 - v) / 100 * (h - 12);
  const zl = [[75, 'Extreme Greed', '#3CE0A8'], [55, 'Greed', '#22C08A'], [45, 'Neutral', '#9AA0AE'], [25, 'Fear', '#F5A33D'], [0, 'Extreme Fear', '#F0645E']];
  return `<svg class="ch" viewBox="0 0 ${W} ${h + 16}" role="img" aria-label="Sentiment over time"><defs><linearGradient id="fgg" x1="0" x2="0" y1="0" y2="${h}" gradientUnits="userSpaceOnUse">
  <stop offset="0" stop-color="#22C08A"/><stop offset=".45" stop-color="#22C08A"/><stop offset=".5" stop-color="#6C7488"/><stop offset=".6" stop-color="#F5A33D"/><stop offset=".78" stop-color="#F0484E"/><stop offset="1" stop-color="#F0484E"/></linearGradient></defs>
  ${[25, 45, 55, 75].map(v => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2A2C33" stroke-dasharray="4 4"/>`).join('')}
  ${[0, 25, 50, 75, 100].map(v => `<text x="0" y="${Y(v) + 4}" fill="#8D919B" font-size="10">${v}</text>`).join('')}
  ${zl.map(([v, t, c]) => `<text x="${W - 4}" y="${Y(v === 0 ? 12 : v + 4) + 4}" fill="${c}" font-size="10" text-anchor="end" opacity=".8">${t}</text>`).join('')}
  <polyline points="${hist.map((x, i) => `${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="url(#fgg)" stroke-width="2"/>
  <circle cx="${X(hist.length - 1)}" cy="${Y(hist[hist.length - 1][1])}" r="5" fill="#F0484E"/>
  <text x="${L}" y="${h + 13}" fill="#8D919B" font-size="10">${hist[0][0].slice(5)}</text><text x="${W}" y="${h + 13}" fill="#8D919B" font-size="10" text-anchor="end">${hist[hist.length - 1][0].slice(5)}</text></svg>`;
}

function vHomeOld() {
  const rep = S.d.reports || {}, st = liveUse() ? S.live.status : S.d.meta?.status;
  const sum = st === 'open' ? rep.pulse?.[0] : (rep.closing && st !== 'pre' ? rep.closing : rep.premarket || rep.pulse?.[0]);
  const hv = S.holdings.map(holdingView), myAlerts = hv.flatMap(x => x.alerts).slice(0, 3);
  const news = (S.d.news || []).slice(0, 12), k = indexVal('KSE100') || {};
  const login = CFG.firebase?.apiKey && !S.user ? `<a class="card row" href="#/settings" style="border-color:var(--aib)"><div style="font-size:20px">🔐</div><div><div class="b small">Login karein</div><div class="tiny mut">Phone aur tablet mein ek jaisa data, aur robot khud holdings parhega</div></div></a>` : '';
  const tiles = [['#/night', '🌙', 'Night Desk', 'Kal ka plan'], ['#/dividends', '💰', 'Dividends', 'Ex-dates'], ['#/flow', '🏦', 'Smart Money', 'FIPI/LIPI'],
    ['#/recovery', '🩺', 'Recovery', 'Loss ka hal'], ['#/journal', '📒', 'Journal', 'Trades record'], ['#/fg', '🧭', 'Fear & Greed', S.d.sentiment ? n0(S.d.sentiment.score) + ' · ' + zoneUr(S.d.sentiment.zone) : '']];
  const opp = (S.d.opportunities?.sectors || []).flatMap(s => s.items.map(i => ({ ...i, sector: s.name }))).filter(i => !S.set.shariah_only || i.shariah).slice(0, 4);
  return `<div class="col">
  ${login}
  ${news.length ? `${sectionHead(svg('chat', 18), 'Latest Business News')}<div class="hs">${news.map(n => `<a class="news" href="${esc(n.link)}" target="_blank" rel="noopener"><div class="row tiny" style="gap:6px">${(n.symbols || []).slice(0, 2).map(s => `<span class="pill">${s} <span class="${cls(dayPct(s))}">${dayPct(s) != null ? sgn(dayPct(s)) + '%' : ''}</span></span>`).join('')}${(n.sectors || []).slice(0, 1).map(s => `<span class="pill">${esc(s)}</span>`).join('')}</div><div class="tt">${esc(n.title)}</div><div class="sb tiny mut"><span>${esc(n.src)} · ${ago(n.t)}</span><span class="b ${n.dir === 'up' ? 'up' : n.dir === 'down' ? 'dn' : 'mut'}">${n.dir === 'up' ? '⬆ asar' : n.dir === 'down' ? '⬇ asar' : ''}</span></div></a>`).join('')}</div>` : ''}
  <div class="sb card" style="padding:12px 14px"><span class="h teal" style="font-size:18px">KSE100</span><span class="h num" style="font-size:18px;color:#5FE0CC">${k.value ? n2(k.value) : '–'}</span><span class="b ${cls(k.ch)}">${k.ch != null ? (k.ch < 0 ? '▼ ' : '▲ ') + sgn(k.ch) : ''}</span></div>
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI SUMMARY</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseMarket">Analyse ›</button></div><div class="txt" id="mktAI">${esc(md(S.ai.mkt || sum?.text || 'Robot ki report ka intezar.'))}</div></div>
  ${impactBlock(4)}
  ${myAlerts.length ? `<div class="sb"><div class="h" style="font-size:17px">Aap ki holdings</div><a class="small teal" href="#/holdings">Sab dekho ›</a></div>${myAlerts.map(alertRow).join('')}` : ''}
  ${opp.length ? `${sectionHead('🔥', 'Aaj ke mauqe', '#/opps')}<div class="card list" style="padding:2px 14px">${opp.map(it => `<a class="li" href="#/stock/${it.sym}"><div class="row" style="gap:10px">${avatar(it.sym, 1)}<div><div class="b">${it.sym} <span class="tiny mut">${esc(it.sector)}</span></div><div>${it.tags.map(tagHtml).join('')}</div></div></div><div style="text-align:right"><div class="b">${n2(price(it.sym) || it.price)}</div><div class="tiny mut">${esc(it.plan?.eta || '')}</div></div></a>`).join('')}</div>` : ''}
  <div class="tiles">${tiles.map(([h, i, t, s]) => `<a class="tile" href="${h}"><span class="ti">${i}</span><span class="tt">${t}</span><span class="ts">${esc(s)}</span></a>`).join('')}</div>
  ${annBlock(6)}
  ${S.watch.length ? `${sectionHead('⭐', 'Watchlist', '#/stocks?w')}<div class="card" style="padding:0;overflow:hidden">${S.watch.slice(0, 6).map(stkRow).join('')}</div>` : ''}
  ${sectionHead('🔔', 'Live alerts')}${(S.d.alerts || []).slice(0, 5).map(alertRow).join('') || '<div class="card empty">Abhi koi alert nahi.</div>'}
  </div>`;
}
const ANN_ICON = { 'Dividend': '💰', 'Bonus': '🎁', 'Right Shares': '🧾', 'Board Meeting': '🏛', 'Results': '📄', 'Material Info': '📢', 'Acquisition': '🤝', 'Merger': '🤝', 'Insider/Director': '👤', 'AGM': '🗳', 'EOGM': '🗳', 'Rating': '⭐', 'Book Closure': '📕', 'Notice': '📌' };
function annBlock(n, full) {
  const items = (S.d.announcements?.items || []), f = S.ui.annF || 'all', mine = new Set(S.holdings.map(h => h.symbol));
  const list = items.filter(a => f === 'all' || (f === 'mine' ? mine.has(a.sym) : f === 'watch' ? S.watch.includes(a.sym) : a.tag === f)).slice(0, n);
  const tags = ['all', 'mine', 'watch', 'Results', 'Board Meeting', 'Dividend', 'Material Info'];
  return `${full ? '' : sectionHead('📣', 'Announcements', '#/ann')}
  <div class="hs">${tags.map(t => `<button class="chip ${f === t ? 'on' : ''}" data-act="annF" data-v="${esc(t)}">${t === 'all' ? 'Sab' : t === 'mine' ? 'Meri holdings' : t === 'watch' ? 'Watchlist' : t}</button>`).join('')}</div>
  <div class="card" style="padding:4px 14px">${list.map(a => `<a class="ann" href="#/stock/${a.sym}"><div class="tm">${esc(a.date.slice(5).split('-').reverse().join('/'))}</div>${avatar(a.sym, 1)}<div><div><b>${a.sym}</b><span class="atag">${esc(a.tag)}</span></div><div class="tt">${ANN_ICON[a.tag] || ''} ${esc(a.title)}</div></div></a>`).join('') || '<div class="empty">Abhi koi announcement nahi (robot company pages parh raha hai).</div>'}</div>`;
}
function vAnn() { return `${backHeader('📣 Announcements', 'Company pages se · ' + (S.d.announcements?.t ? ago(S.d.announcements.t) + ' pehle' : ''))}<div class="col">${annBlock(150, true)}</div>`; }

function moversData() {
  const syms = allSyms().map(s => ({ s, q: Q(s) })).filter(x => x.q && x.q.p != null && (!S.set.shariah_only || U(x.s)?.shariah));
  const traded = syms.filter(x => (x.q.vol || 0) > 0);
  return {
    active: traded.slice().sort((a, b) => (b.q.vol || 0) - (a.q.vol || 0)),
    gainers: traded.filter(x => x.q.pct > 0).sort((a, b) => b.q.pct - a.q.pct),
    losers: traded.filter(x => x.q.pct < 0).sort((a, b) => a.q.pct - b.q.pct),
    ulock: syms.filter(x => lockOf(x.q) === 'U').sort((a, b) => (b.q.vol || 0) - (a.q.vol || 0)),
    llock: syms.filter(x => lockOf(x.q) === 'L').sort((a, b) => (b.q.vol || 0) - (a.q.vol || 0)), all: syms, traded
  };
}
function vHome() {
  const rep = S.d.reports || {}, st = liveUse() ? S.live.status : S.d.meta?.status;
  const sum = st === 'open' ? rep.pulse?.[0] : (rep.closing && st !== 'pre' ? rep.closing : rep.premarket || rep.pulse?.[0]);
  const hv = S.holdings.map(holdingView), alerts = hv.flatMap(x => x.alerts);
  const login = CFG.firebase?.apiKey && !S.user ? `<a class="card row" href="#/settings" style="border-color:var(--aib)"><div style="font-size:20px">🔐</div><div><div class="b small">Login karein</div><div class="tiny mut">Login ke baad aap ka saara data yahin aa jayega</div></div></a>` : '';
  const val = hv.reduce((a, x) => a + (x.val || 0), 0), cost = hv.reduce((a, x) => a + x.h.qty * x.h.avg, 0);
  const tdy = hv.reduce((a, x) => { const q = Q(x.h.symbol); if (!q || q.ldcp == null || x.p == null) return a; return a + x.h.qty * (x.p - (x.h.date && x.h.date >= today() ? x.h.avg : q.ldcp)); }, 0);
  const sells = alerts.filter(a => a.lv === 'sell').length, rec = hv.filter(x => (x.plPct || 0) < -3).length;
  const pf = dashCard('#/holdings', '💼', 'Meri Portfolio', S.holdings.length ? `<div class="sb"><div><div class="h num" style="font-size:24px;color:#5FE0CC">Rs ${n0(val)}</div><div class="tiny mut">${S.holdings.length} shares</div></div>
    <div style="text-align:right"><div>Aaj <b class="${cls(tdy)}">${sgn(tdy, 0)}</b></div><div>Kul <b class="${cls(val - cost)}">${sgn(val - cost, 0)}</b> <span class="tiny ${cls(val - cost)}">(${cost ? sgn((val - cost) / cost * 100, 1) : 0}%)</span></div></div></div>
    ${sells || rec ? `<div class="small" style="margin-top:8px">${sells ? `<span class="tag t-sell">${sells} SELL alert</span> ` : ''}${rec ? `<span class="tag t-warn">${rec} Recovery mein</span>` : ''}</div>` : ''}` : '<div class="small sub">Abhi koi holding nahi. Tap karke add karein.</div>');
  const sig = S.d.signals || {}, sh = S.set.shariah_only;
  const sw = (sig.swing || []).filter(t => !sh || U(t.sym)?.shariah).slice(-2).reverse(), mo = (sig.momentum || []).filter(t => t.date === today() && (!sh || U(t.sym)?.shariah)).slice(-2).reverse();
  const opp = (S.d.opportunities?.sectors || []).flatMap(x => x.items.map(i => ({ ...i, sector: x.name }))).filter(i => !sh || i.shariah).slice(0, 3);
  const line = (sym, tag, cls_, sub) => `<a href="#/stock/${sym}" class="sb" style="padding:7px 0;border-top:1px solid var(--line)"><span><span class="tag ${cls_}">${tag}</span> <b>${sym}</b></span><span class="tiny sub">${sub}</span></a>`;
  const sm = dashCard('#/opps', '🔥', 'Aaj ke signals aur mauqe', (sw.length + mo.length + opp.length) ?
    sw.map(t => line(t.sym, 'BUY', 't-buy', `Entry ${n2(t.entry_lo)}–${n2(t.entry_hi)} · SL ${n2(t.sl)} · T1 ${n2(t.tp1)}`)).join('') +
    mo.map(t => line(t.sym, '⚡ BUY', 't-sell', `High risk · SL ${n2(t.sl)} · T1 ${n2(t.tp1)}`)).join('') +
    opp.map(i => line(i.sym, (i.tags[0] || 'mauqa'), 't-info', `${esc(i.sector)} · ${esc(i.plan?.eta || '')}`)).join('') : '<div class="small sub">Abhi koi naya signal ya mauqa nahi.</div>');
  const ev = upcomingEvents();
  const evs = dashCard('#/events', '🗓', 'Aane wale events', ev.length ? `<div class="list">${ev.slice(0, 4).map(evRow).join('')}</div>` : '<div class="small sub">Abhi koi aane wala event nahi.</div>', `${ev.length} ›`);
  const im = S.d.impact, mi = myImpact();
  const imp = im ? dashCard('#/impact', '📰', 'Khabron ka asar', `<div class="small sub" style="line-height:1.5;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line">${esc(md(im.summary?.text || ''))}</div>
    ${mi.length ? `<div style="margin-top:8px">${mi.slice(0, 3).map(x => `<div class="small">${arrowOf(x.d)} <b>${x.s}</b> <span class="sub">${esc(x.why)}</span></div>`).join('')}</div>` : ''}`) : '';
  const k = indexVal('KSE100') || {}, fg = S.d.sentiment;
  return `<div class="col">${login}
  <div class="card ai"><div class="sb"><div class="lbl">✦ PHOENIX AI</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseMarket">Analyse ›</button></div>
   <div class="txt" id="mktAI" style="display:-webkit-box;-webkit-line-clamp:${S.ai.mkt ? 40 : 6};-webkit-box-orient:vertical;overflow:hidden">${esc(md(S.ai.mkt || sum?.text || 'Robot ki report ka intezar.'))}</div>
   <form id="qf" class="row" style="margin-top:10px"><input id="qa" placeholder="Kuch bhi poochein…" aria-label="Phoenix se poochein" autocomplete="off" style="flex:1;min-height:44px;border-radius:12px;border:1px solid var(--aib);background:#0F0C0A;color:var(--tx);padding:0 12px"><button class="btn" aria-label="Poocho" style="width:48px;padding:0">${svg('send', 18, '#1A0E04')}</button></form></div>
  ${pf}${sm}${evs}${imp}
  <a class="card sb" href="#/market"><span><b>KSE-100</b> <span class="num">${k.value ? n0(k.value) : '–'}</span> <span class="${cls(k.ch)}">${k.pct != null ? sgn(k.pct) + '%' : ''}</span></span><span class="small">${fg ? `Mood <b class="${zoneCls(fg.zone)}">${esc(zoneUr(fg.zone))}</b>` : ''} <span class="teal">›</span></span></a>
  <a class="btn ghost" href="#/more" style="display:flex;align-items:center;justify-content:center;gap:8px;white-space:normal;text-align:center;padding:10px 14px">${svg('menu', 18)} Baqi features (Recovery, Journal, Night Desk…)</a></div>`;
}
function vMarket() {
  const k = indexVal('KSE100') || {}, md = moversData(), tab = S.ui.mvTab || 'active';
  const series = liveUse() ? S.live.series?.KSE100 : null;
  let chart = dayChart(series, k.prev);
  if (!chart && S.hist.KSE100) { const h = S.hist.KSE100; chart = lineChart(h.c.slice(-60), [h.d.slice(-60)[0], h.d[h.d.length - 1]]) + '<div class="tiny mut">Pichle 60 din (aaj ka chart market khulne par)</div>'; }
  const br = liveUse() && S.live.breadth ? S.live.breadth : (S.d.market?.breadth || {});
  const bt = (br.up || 0) + (br.down || 0) + (br.flat || 0);
  const ix = [['KSE30', 'KSE30'], ['ALLSHR', 'KSE ALL'], ['KMI30', 'KMI30']].map(([n, l]) => { const v = indexVal(n); return `<div class="icard" style="padding:10px"><div class="tiny mut b">${l}</div><div class="h num" style="font-size:16px;margin:4px 0">${v ? n2(v.value) : '–'}</div>${v ? `<div>${chgPill(v.ch, v.pct)}</div><div class="tiny b ${cls(v.ch)}" style="margin-top:4px">${sgn(v.ch)}</div>${v.hi ? `<div class="tiny mut" style="margin-top:6px">H ${n0(v.hi)} · L ${n0(v.lo)}</div>` : ''}` : '<div class="tiny mut">Data ka intezar</div>'}</div>`; }).join('');
  const tabs = [['active', 'Active'], ['gainers', 'Gainers'], ['losers', 'Losers'], ['ulock', 'Upper Lock'], ['llock', 'Lower Lock']];
  const list = (md[tab] || []).slice(0, 12);
  const fl = S.d.flows || {}, fd = fl.periods?.day, fgd = S.d.sentiment;
  const secs = (S.d.market?.sectors || []).filter(s => s.name !== 'Others');
  const secRows = [...secs.slice(0, 5), ...secs.slice(-5).reverse()];
  const mx = Math.max(...secRows.map(s => Math.abs(s.pct)), 1);
  return `<div class="col">
  <a class="srch" href="#/stocks" data-act="focusSearch"><span class="mut">${svg('scr', 18)}</span><span class="mut">Koi bhi share dhoondein / saare stocks ki list</span></a>
  <div class="card"><div class="sb"><div class="small mut">KSE 100 Index</div><a class="small teal" href="#/stock/KSE100" style="display:none">Details ›</a></div>
   <div class="row" style="gap:10px;align-items:baseline;flex-wrap:wrap"><span class="h num" style="font-size:30px">${k.value ? n2(k.value) : '–'}</span><span class="b ${cls(k.ch)}">${k.ch != null ? `${sgn(k.ch)} (${sgn(k.pct)}%)` : ''}</span></div>
   <div class="small mut">${k.hi ? `Day's range ${n2(k.lo)} – ${n2(k.hi)} · ` : ''}Prev ${n2(k.prev)}</div>
   ${k.hi && k.lo && k.hi > k.lo ? `<div class="range" style="margin:12px 0 14px"><div class="mk" style="left:${((k.value - k.lo) / (k.hi - k.lo) * 100).toFixed(1)}%"></div></div>` : ''}
   <div style="margin-top:8px">${chart || '<div class="empty">Chart ka data aa raha hai…</div>'}</div></div>
  ${sectionHead('📈', 'Indices')}<div class="grid3">${ix}</div>
  ${sectionHead('📊', 'Top movers', `#/stocks?s=${tab === 'active' ? 'vol' : tab === 'gainers' ? 'gain' : tab === 'losers' ? 'lose' : tab}`)}
  <div class="ul">${tabs.map(([kk, l]) => `<button class="${tab === kk ? 'on' : ''}" data-act="mvTab" data-v="${kk}">${l}${kk.includes('lock') ? ` (${md[kk].length})` : ''}</button>`).join('')}</div>
  <div class="hs">${list.map(({ s, q }) => `<a class="mvc" href="#/stock/${s}"><div class="row" style="gap:8px">${avatar(s, 1)}<b>${s}</b></div><div class="h num" style="font-size:20px">${n2(q.p)}</div><div class="row" style="gap:6px">${chgPill(q.ch, q.pct)}<span class="small b ${cls(q.ch)}">${sgn(q.ch)}</span></div><div class="tiny mut">Vol ${fmtVol(q.vol)}</div></a>`).join('') || '<div class="card empty" style="flex:1">Is list mein abhi koi share nahi.</div>'}</div>
  <div class="card"><div class="sb"><div class="h" style="font-size:17px">Market breadth</div><a class="small teal" href="#/stocks">${bt} traded ›</a></div>
   ${bt ? `<div class="brd" style="margin-top:12px"><div style="flex:${br.up};background:var(--up)"></div><div style="flex:${Math.max(br.flat || 0, bt * 0.01)};background:#8D919B"></div><div style="flex:${br.down};background:var(--dn)"></div></div>
   <div class="sb" style="margin-top:8px"><span class="b up">${br.up} up</span><span class="mut">${br.flat || 0} flat</span><span class="b dn">${br.down} down</span></div>` : '<div class="empty">Data ka intezar</div>'}</div>
  ${sectionHead('⇄', 'Flows & sentiment', '', '')}
  <div class="grid2"><a class="card" href="#/flow" style="padding:12px"><div class="sb"><b>FIPI · LIPI</b><span class="teal">›</span></div>${fd ? utube(fd.foreign_cr, -fd.foreign_cr, 130) : '<div class="empty">Shaam ko</div>'}
   ${fd ? `<div class="sb" style="margin-top:4px"><div><div class="tiny" style="color:#F2A93B">Foreign</div><div class="b ${cls(fd.foreign_cr)}">${sgn(fd.foreign_cr, 1)} cr</div></div><div style="text-align:right"><div class="tiny teal">Local</div><div class="b ${cls(-fd.foreign_cr)}">${sgn(-fd.foreign_cr, 1)} cr</div></div></div><div class="tiny mut" style="margin-top:4px">${esc(fl.date || '')}</div>` : ''}</a>
   <a class="card" href="#/fg" style="padding:12px"><div class="sb"><b>Fear & Greed</b><span class="teal">›</span></div>${fgd ? gauge(fgd.score, 150, true) + `<div class="sb" style="margin-top:4px"><span class="tag ${fgd.score < 45 ? 't-sell' : fgd.score > 55 ? 't-buy' : 't-info'}">${esc(fgd.zone)}</span><span class="small b ${cls(fgd.prev ? fgd.score - fgd.prev.v : 0)}">${fgd.prev ? (fgd.score - fgd.prev.v >= 0 ? '▲ ' : '▼ ') + n2(Math.abs(fgd.score - fgd.prev.v), 1) : ''}</span></div>` : '<div class="empty">Agli closing run ke baad</div>'}</a></div>
  ${sectorPulse()}
  ${secRows.length ? `${sectionHead('🏭', 'Sectors aaj')}<div class="card col" style="gap:8px">${secRows.map(s => `<div><div class="sb small"><span>${esc(s.name)}</span><b class="${cls(s.pct)}">${sgn(s.pct)}%</b></div><div class="bar" style="margin-top:4px;display:flex;${s.pct < 0 ? 'justify-content:flex-end' : ''}"><div style="width:${Math.abs(s.pct) / mx * 100}%;background:${s.pct >= 0 ? 'var(--up)' : 'var(--dn)'}"></div></div></div>`).join('')}</div>` : ''}
  </div>`;
}
const ST_SORT = { vol: 'Highest Volume', gain: 'Top Gainers', lose: 'Top Losers', value: 'Highest Value', ulock: 'Upper Lock', llock: 'Lower Lock', near: 'Lock ke qareeb', alpha: 'A → Z', score: 'Phoenix Score', dy: 'Dividend yield' };
function vStocks() {
  const F = S.ui.st, q = (F.q || '').toUpperCase(), mine = new Set(S.holdings.map(h => h.symbol));
  const sectors = [...new Set(Object.values(S.d.symbols || {}).map(v => v[1]).filter(Boolean))].sort();
  let rows = allSyms().map(s => ({ s, q: Q(s), u: U(s), i: SYMINFO(s) })).filter(r => r.q && r.q.p != null);
  if (F.idx === 'mine') { mine.forEach(s => { if (!rows.find(r => r.s === s)) rows.push({ s, q: Q(s) || {}, u: U(s), i: SYMINFO(s) }); }); }
  rows = rows.filter(({ s, u, i }) => {
    if (S.set.shariah_only && !u?.shariah) return false;
    if (F.idx === 'kse100' && !u?.kse100) return false; if (F.idx === 'kse30' && !u?.kse30) return false; if (F.idx === 'kmi30' && !u?.kmi30) return false;
    if (F.idx === 'shariah' && !u?.shariah) return false; if (F.idx === 'mine' && !mine.has(s)) return false; if (F.idx === 'watch' && !S.watch.includes(s)) return false;
    if (F.sector && (u?.sector || i?.[1]) !== F.sector) return false;
    if (q && !s.includes(q) && !String(u?.name || i?.[0] || '').toUpperCase().includes(q)) return false;
    return true;
  });
  const key = { vol: r => r.q.vol || 0, gain: r => r.q.pct ?? -99, lose: r => -(r.q.pct ?? 99), value: r => (r.q.vol || 0) * r.q.p,
    ulock: r => (lockOf(r.q) === 'U' ? 1e12 : 0) + (r.q.pct || 0) * 1e6 + (r.q.vol || 0) / 1e3, llock: r => (lockOf(r.q) === 'L' ? 1e12 : 0) - (r.q.pct || 0) * 1e6,
    near: r => { const l = lockOf(r.q); return l === 'U' || l === 'L' ? 2 : l ? 1 : 0; }, alpha: r => -r.s.charCodeAt(0) * 1e4 - (r.s.charCodeAt(1) || 0) * 100 - (r.s.charCodeAt(2) || 0),
    score: r => r.u?.score?.total ?? -1, dy: r => r.u?.dy ?? -1 }[F.sort || 'vol'];
  rows.sort((a, b) => key(b) - key(a) || (b.q.vol || 0) - (a.q.vol || 0));
  if (F.sort === 'ulock') rows = rows.filter(r => lockOf(r.q) === 'U'); if (F.sort === 'llock') rows = rows.filter(r => lockOf(r.q) === 'L');
  if (F.sort === 'near') rows = rows.filter(r => lockOf(r.q));
  const n = F.n || 60;
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="col" style="gap:10px">
  <div class="srch"><span class="mut">${svg('scr', 18)}</span><input id="sq" value="${esc(F.q || '')}" placeholder="Share dhoondein (symbol ya naam)" autocomplete="off" aria-label="Share dhoondein"></div>
  <div class="sel"><select data-st="idx" aria-label="Index" class="${F.idx && F.idx !== 'all' ? 'hi' : ''}">${opt('all', '📈 KSE All', F.idx)}${opt('kse100', 'KSE-100', F.idx)}${opt('kse30', 'KSE-30', F.idx)}${opt('kmi30', 'KMI-30', F.idx)}${opt('shariah', 'Shariah', F.idx)}${opt('mine', 'Meri holdings', F.idx)}${opt('watch', '⭐ Watchlist', F.idx)}</select>
  <select data-st="sector" aria-label="Sector" class="${F.sector ? 'hi' : ''}">${opt('', '▦ All Sectors', F.sector)}${sectors.map(s => opt(s, s, F.sector)).join('')}</select>
  <select data-st="sort" aria-label="Sort" class="hi">${Object.entries(ST_SORT).map(([kk, l]) => opt(kk, '⇅ ' + l, F.sort || 'vol')).join('')}</select></div>
  <div class="sb tiny mut"><span>${rows.length} shares${S.set.shariah_only ? ' · Shariah' : ''}</span><a href="#/screener" class="teal b">Advanced screener (P/E, dividend, score) ›</a></div>
  </div></div><div style="margin:8px 0 0;border-top:1px solid var(--line)">${rows.slice(0, n).map(r => stkRow(r.s)).join('') || '<div class="empty">Is filter mein koi share nahi.</div>'}
  ${rows.length > n ? `<div style="padding:14px"><button class="btn ghost" style="width:100%" data-act="stMore">Aur ${Math.min(60, rows.length - n)} dikhao</button></div>` : ''}</div><div>`;
}
function vFG() {
  const s = S.d.sentiment;
  if (!s) return `${backHeader('PSX Fear & Greed')}<div class="card empty">Robot pehli closing run ke baad yeh index banayega.</div>`;
  const rng = S.ui.fgR || '1Y', n = { '1M': 22, '3M': 66, '6M': 130, '1Y': 260 }[rng];
  const hist = s.history.slice(-n), ch = hist.length > 1 ? hist[hist.length - 1][1] - hist[0][1] : 0;
  const cmp = [['PREV CLOSE', s.prev], ['1 WEEK', s.week], ['1 MONTH', s.month], ['1 YEAR', s.year]];
  const icons = { momentum: '↗', breadth: '⇅', strength: '▮▯', volume: '〰', volatility: '≋', advance: '±', foreign: '✈' };
  const what = s.score < 25 ? 'Market mein shadeed khauf hai. Taareekh batati hai ke aise waqt mazboot shares sasti milti hain, lekin girawat aur bhi ho sakti hai. Kiston mein khareedna aur stop-loss rakhna behtar.' :
    s.score < 45 ? 'Khauf ka mahol hai. Naye trades chhote rakhein, sirf mazboot setups lein.' : s.score <= 55 ? 'Market neutral hai. Har share ko us ke apne setup se dekhein.' :
    s.score <= 75 ? 'Laalach barh raha hai. Profit book karne aur stop-loss upar karne ka socho.' : 'Shadeed laalach: market garam hai. Naye khareed mein ehtiyat, munafa mehfooz karo.';
  return `${backHeader('PSX Fear & Greed', 'Phoenix ka apna index · ' + esc(s.date))}<div class="col">
  <div class="card" style="background:radial-gradient(circle at 50% 30%,#2A1A18,#18191D 70%)">${gauge(s.score, 320)}
   <div style="text-align:center"><div class="small teal b">● PSX SENTIMENT · ${esc(s.date)}</div><div class="h ${zoneCls(s.zone)}" style="font-size:34px;margin-top:6px">${esc(s.zone)}</div><div class="sub">${n2(s.score, 1)} out of 100 · ${zoneUr(s.zone)}</div></div>
   <div class="grid4" style="margin-top:14px">${cmp.map(([l, v]) => `<div class="stat"><div class="l">${l}</div><div class="v">${v ? n2(v.v, 1) : '–'}</div><div class="tiny ${v ? zoneCls(v.zone) : ''}">${v ? esc(v.zone) : ''}</div></div>`).join('')}</div></div>
  <div class="card ai"><div class="lbl">✦ IS KA MATLAB</div><div class="txt">${what}</div></div>
  <div class="card"><div class="sb"><div><div class="h" style="font-size:18px">Sentiment over time</div><div class="tiny mut">${hist[0][0]} – ${hist[hist.length - 1][0]}</div></div><b class="${cls(ch)}">${sgn(ch, 1)} pts</b></div>
   <div class="chips" style="margin:10px 0">${['1M', '3M', '6M', '1Y'].map(r => `<button class="chip ${rng === r ? 'on' : ''}" data-act="fgR" data-v="${r}">${r}</button>`).join('')}</div>${fgHistChart(hist)}</div>
  <div class="card"><div class="h" style="font-size:18px">What's driving it</div>${s.drivers.map(d => `<div class="drv"><div class="ib">${icons[d.key] || '•'}</div><div><div class="b">${esc(d.name)}</div><div class="zbar" style="margin-top:10px"><div class="mk" style="left:${d.v}%;border-color:${d.v < 25 ? '#F0645E' : d.v < 45 ? '#F5A33D' : d.v <= 55 ? '#9AA0AE' : '#22C08A'}"></div></div><div class="tiny mut" style="margin-top:10px">${esc(d.about)}</div></div><div style="text-align:right"><div class="h" style="font-size:20px">${n2(d.v, 1)}</div><div class="small ${zoneCls(d.zone)}">${esc(d.zone)}</div></div></div>`).join('')}</div>
  <div class="card small sub" style="line-height:1.6"><b>Zones:</b> 0–25 Extreme Fear · 25–45 Fear · 45–55 Neutral · 55–75 Greed · 75–100 Extreme Greed.<br>Yeh Phoenix ka apna formula hai (Investify ka nahi), is liye number un se mukhtalif ho sakta hai. Har closing par update hota hai.</div></div>`;
}
function quoteBlock(sym) {
  const q = Q(sym) || {}, L = locks(q.ldcp), h = S.hist[sym];
  let w52 = null; if (h && h.c?.length) { const c = h.c.slice(-250), hh = h.h ? h.h.slice(-250) : c, ll = h.l ? h.l.slice(-250) : c; w52 = [Math.min(...ll), Math.max(...hh)]; }
  const rng = (lo, hi, v) => lo != null && hi != null && hi > lo && v != null ? `<div class="sb tiny mut"><span>${n2(lo)}</span><span>${n2(hi)}</span></div><div class="range" style="margin:4px 0 12px"><div class="mk" style="left:${Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1)}%"></div></div>` : '<div class="tiny mut">–</div>';
  const lk = lockOf(q);
  return `<div class="card"><div class="grid2"><div><div class="tiny mut">CURRENT</div><div class="h num ${cls(q.ch)}" style="font-size:28px">${px(sym, q.p)}</div></div><div><div class="tiny mut">VOLUME</div><div class="h num" style="font-size:24px;color:#8FB0FF">${q.vol != null ? n0(q.vol) : '–'}</div></div>
   <div><div class="tiny mut">CHANGE</div><div class="b ${cls(q.ch)}" style="font-size:18px">${q.ch != null ? (q.ch < 0 ? '↓ ' : '↑ ') + sgn(q.ch) : '–'}</div></div><div><div class="tiny mut">CHANGE (%)</div><div class="b ${cls(q.ch)}" style="font-size:18px">${q.pct != null ? sgn(q.pct) + '%' : '–'}</div></div></div>
   ${lk === 'U' || lk === 'L' ? `<div class="lk ${lk === 'U' ? 'lk-u' : 'lk-d'}" style="display:block;text-align:center;margin-top:10px;font-size:12px;padding:6px">🔒 ${lk === 'U' ? 'UPPER LOCK lag gaya: is price par bechne wale nahi' : 'LOWER LOCK lag gaya: is price par khareedne wale nahi'}</div>` : ''}
   <div class="grid4" style="margin-top:12px"><div class="stat"><div class="l">Open</div><div class="v">${n2(q.open)}</div></div><div class="stat"><div class="l">LDCP</div><div class="v">${n2(q.ldcp)}</div></div><div class="stat"><div class="l">Upper lock</div><div class="v up">${L ? n2(L.up) : '–'}</div></div><div class="stat"><div class="l">Lower lock</div><div class="v dn">${L ? n2(L.dn) : '–'}</div></div></div>
   <div class="grid2" style="margin-top:10px"><div class="plan"><div class="tiny mut">BUY (bid)</div><div class="b up">${n2(q.bid)} <span class="tiny mut">× ${q.bidv != null ? n0(q.bidv) : '–'}</span></div></div><div class="plan"><div class="tiny mut">SELL (offer)</div><div class="b dn">${n2(q.ask)} <span class="tiny mut">× ${q.askv != null ? n0(q.askv) : '–'}</span></div></div></div>
   <div class="small b" style="margin-top:12px">Day's Range</div>${rng(q.lo, q.hi, q.p)}<div class="small b">52-Week Range</div>${rng(w52?.[0], w52?.[1], q.p)}
   <div class="tiny mut">${liveUse() ? 'Live · ' + new Date(S.live.t).toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi' }) : 'Aakhri close'} · High/Low Phoenix ki minute-readings se (broker se thora farq ho sakta hai)</div></div>`;
}

function planBox(p, sym) {
  if (!p) return '';
  const cur = price(sym);
  const sz = sizeHint(sym, p);
  return `<div class="plan col" style="gap:8px">
   <div class="sb"><span class="b small">${esc(p.kind)}</span><span class="tiny mut">${esc(p.eta || '')}</span></div>
   <div class="grid4"><div class="stat"><div class="l">Entry</div><div class="v small">${n2(p.entry?.[0])}–${n2(p.entry?.[1])}</div></div><div class="stat"><div class="l">Stop-loss</div><div class="v small dn">${n2(p.sl)}</div></div>
   <div class="stat"><div class="l">Target 1</div><div class="v small up">${n2(p.tp1)}</div></div><div class="stat"><div class="l">Target 2</div><div class="v small up">${n2(p.tp2)}</div></div></div>
   ${(p.why || []).length ? `<div class="chips">${p.why.map(w => `<span class="pill">${esc(w)}</span>`).join('')}</div>` : ''}
   <div class="tiny sub" style="line-height:1.5">❌ Plan ghalat hoga agar price <b>${n2(p.invalid ?? p.sl)}</b> se neeche band ho.${cur && p.sl ? ` Abhi risk fi share: Rs ${n2(cur - p.sl)}.` : ''}${sz ? ' ' + sz : ''}</div></div>`;
}
function sizeHint(sym, p) {
  const hv = S.holdings.map(holdingView), tot = hv.reduce((a, x) => a + (x.val || 0), 0); const cur = price(sym);
  if (!tot || !cur || !p.sl || cur <= p.sl) return '';
  const riskRs = tot * 0.01, qty = Math.floor(riskRs / (cur - p.sl)), cap = Math.floor(tot * S.set.max_stock / 100 / cur);
  const q = Math.max(0, Math.min(qty, cap)); return q ? `Size ka mashwara: ~${n0(q)} shares (portfolio ka 1% risk, max ${S.set.max_stock}%).` : '';
}

function oppsBody() {
  const o = S.d.opportunities || {}, sh = S.set.shariah_only;
  const secs = (o.sectors || []).map(s => ({ ...s, items: s.items.filter(i => !sh || i.shariah) })).filter(s => s.items.length);
  const live = (S.d.signals?.momentum || []).filter(t => t.date === today());
  return `<div class="col">
  <div class="small mut" style="margin-top:-6px;line-height:1.5">Sectors sab se mazboot pehle (momentum + institutions + news + score). Share par tap karein: entry, exit, timeline aur wajah.</div>
  ${live.length ? `<div class="card" style="border-color:#5A2222"><div class="b small" style="color:#FFB3B3">⚡ Aaj ke Momentum Burst (HIGH RISK)</div>${live.map(t => `<a class="li" href="#/stock/${t.sym}"><div><div class="b">${t.sym} <span class="tiny dn">+${t.pct}%</span></div><div class="tiny mut">Vol ${t.pace}x · ${t.news ? 'news ke saath' : 'bila wajah'} · SL ${n2(t.sl)}</div></div><span class="tiny">T1 ${n2(t.tp1)}</span></a>`).join('')}</div>` : ''}
  ${secs.map((s, i) => `<details class="sec" ${i < 3 ? 'open' : ''}><summary><div><div class="b">${esc(s.name)} <span class="tiny mut">· ${s.items.length} mauqe</span></div>
   <div class="tiny mut">Institutions 5-din ${sgn(s.flow_cr, 1)} cr · news ${s.news > 0 ? '⬆' : s.news < 0 ? '⬇' : '•'}</div></div><span class="h ${s.score >= 0 ? 'up' : 'dn'}" style="font-size:16px">${sgn(s.score, 1)}</span></summary>
   <div class="body list">${s.items.map(it => `<a class="li" href="#/stock/${it.sym}"><div style="min-width:0"><div class="b">${it.sym} ${it.shariah ? '<span class="tiny up">Shariah ✓</span>' : ''}</div>
   <div style="margin-top:3px">${it.tags.map(tagHtml).join('')}</div><div class="tiny mut" style="margin-top:3px">${esc(it.plan?.eta || '')}${it.thin ? ' · ⚠️ kam liquidity' : ''}${it.rr > 0 && it.rr <= 10 ? ' · R:R 1:' + it.rr : ''}</div></div>
   <div style="text-align:right"><div class="b small">${px(it.sym, price(it.sym) || it.price)}</div><div class="tiny mut">Score ${it.score ?? '–'}</div></div></a>`).join('')}</div></details>`).join('') || '<div class="card empty">Robot ki agli closing run ke baad opportunities aayengi.</div>'}
  </div>`;
}
function vOpps() {
  const tab = S.ui.oppTab || 'opps';
  const tabs = [['opps', 'Mauqe'], ['swing', 'Swing'], ['mom', 'Momentum'], ['intra', 'Intraday'], ['long', 'Long term']];
  const head = `<div class="sb"><h1>🔥 Mauqe & Signals</h1><span class="tiny mut">${ago((tab === 'opps' ? S.d.opportunities : S.d.signals)?.t)}</span></div>
  <div class="ul">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="oppTab" data-v="${k}">${l}</button>`).join('')}</div>`;
  if (tab === 'opps') return `<div class="col">${head}${oppsBody()}</div>`;
  S.ui.sigTab = tab;
  return `<div class="col">${head}${signalsBody()}</div>`;
}

function etaLine(t) {
  if (t.type === 'momentum') return '⏱ 1–3 din · tezi tootne par foran exit';
  if (t.type === 'intraday') return '⏱ Aaj close tak (3:00 PM tak exit)';
  return `⏱ Entry: agla din 11:00 tak · T1 ~${t.eta1 || '?'} din · T2 ~${t.eta2 || '?'} din · max 20 din`;
}
function sigCard(t) {
  const u = U(t.sym) || {}; const mom = t.type === 'momentum';
  const st = t.status === 'open' ? `<span class="tag t-info">Open · ${sgn(t.pnl_open)}%</span>` : '<span class="tag t-buy">Naya</span>';
  return `<div class="card" style="border-color:${mom ? '#5A2222' : '#1F4A37'}">
  <div class="sb"><div class="row" style="gap:8px"><span class="tag ${mom ? 't-sell' : 't-buy'}">${mom ? '⚡ BUY' : 'BUY'}</span><a class="b" style="font-size:17px" href="#/stock/${t.sym}">${t.sym}</a>${shTag(u)}</div><div class="tiny mut">${esc(t.sector || '')}</div></div>
  ${mom ? '<div class="tiny" style="color:#FFB3B3;margin-top:6px">⚠️ HIGH RISK: tezi achanak palat sakti hai. Chhoti raqam, SL zaroor.</div>' : ''}
  <div class="small sub" style="margin-top:6px">${etaLine(t)}</div>
  <div style="margin-top:10px;background:#0F1116;border-radius:12px;padding:10px"><div class="stat sb"><div class="l">Entry zone</div><div class="v">${n2(t.entry_lo)} – ${n2(t.entry_hi)}</div></div>
  <div class="grid3" style="margin-top:8px"><div class="stat"><div class="l">Stop-loss</div><div class="v dn">${n2(t.sl)}</div></div><div class="stat"><div class="l">Target 1</div><div class="v up">${n2(t.tp1)}</div></div><div class="stat"><div class="l">Target 2</div><div class="v up">${n2(t.tp2)}</div></div></div></div>
  <div class="chips" style="margin-top:10px">${(t.why || []).map(w => `<span class="pill">${esc(w)}</span>`).join('')}</div>
  <div class="sb" style="margin-top:12px"><div class="small mut">${mom ? 'Record: Signal report' : 'Tested win <b style="color:var(--tx)">46%</b> · R:R 1:2'} · ${st}</div>
  <button class="btn sm" data-act="took" data-id="${t.id}">Maine trade li</button></div></div>`;
}
function signalsBody() {
  const sig = S.d.signals || {}, tab = S.ui.sigTab, sh = S.set.shariah_only;
  const filt = a => (a || []).filter(t => !sh || (U(t.sym)?.shariah ?? t.shariah));
  const tabs = [['swing', 'Swing'], ['mom', 'Momentum'], ['intra', 'Intraday'], ['long', 'Long']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="sigtab" data-v="${k}">${l}</button>`).join('');
  let body = '';
  if (tab === 'swing') {
    const sw = filt(sig.swing).slice().reverse().map(t => ({ ...t, type: 'swing' }));
    body = (!sig.regime?.ok ? `<div class="card" style="background:#1F1A0C;border-color:#4A3D12"><div class="b small yl">Market filter: KAMZOR</div><div class="small" style="color:#D9D2BC;margin-top:4px;line-height:1.5">Breakout tab chalte hain jab market ka trend theek ho (${sig.regime?.breadth ?? '–'}% shares 50-din average se upar). Is liye abhi naye swing signals kam ya band hain. Yeh hifazat hai.</div></div>` : '')
      + (sw.length ? sw.map(sigCard).join('') : '<div class="card empty">Abhi koi active swing signal nahi. Robot har din close par check karta hai.</div>');
  } else if (tab === 'mom') {
    const st = sig.stats?.momentum || {};
    body = `<div class="card" style="border-color:#5A2222"><div class="b small" style="color:#FFB3B3">⚡ MOMENTUM BURST · HIGH RISK</div><div class="small sub" style="line-height:1.5;margin-top:4px">Bila wajah tezi (volume 4x+, 5%+ upar). Live engine har minute dekhta hai. Exit ka alert sab se zaroori: din ke high se 4% girte hi "becho" aayega.</div>
    <div class="grid3" style="margin-top:8px"><div class="stat"><div class="l">Record</div><div class="v">${st.n ?? 0}</div></div><div class="stat"><div class="l">Win rate</div><div class="v">${st.win ?? '–'}%</div></div><div class="stat"><div class="l">Avg</div><div class="v ${cls(st.avg)}">${st.avg != null ? sgn(st.avg) + '%' : '–'}</div></div></div></div>
    ${filt(sig.momentum).slice().reverse().map(t => sigCard({ ...t, type: 'momentum' })).join('') || '<div class="card empty">Abhi koi momentum burst nahi.</div>'}`;
  } else if (tab === 'intra') {
    const st = sig.stats?.intraday || {};
    body = `<div class="card" style="background:#1F1A0C;border-color:#4A3D12"><div class="b small yl">TEST MODE</div><div class="small" style="color:#D9D2BC;line-height:1.5;margin-top:4px">Intraday signals record ho rahe hain. Backtest mein kharche ke baad loss tha. Neeche live record dekh kar faisla karein.</div></div>
    <div class="card"><div class="sb"><div class="b">Live record</div><div class="small mut">Paper</div></div><div class="grid3" style="margin-top:10px"><div class="stat"><div class="l">Signals</div><div class="v">${st.n ?? 0}</div></div><div class="stat"><div class="l">Win rate</div><div class="v">${st.win ?? '–'}%</div></div><div class="stat"><div class="l">Avg</div><div class="v ${cls(st.avg)}">${st.avg != null ? sgn(st.avg) + '%' : '–'}</div></div></div></div>
    ${filt(sig.intraday).map(t => { const lp = price(t.sym) || t.prev_close; return sigCard({ ...t, type: 'intraday', entry_lo: lp * 0.995, entry_hi: lp * 1.005, sl: lp - t.atr, tp1: lp + t.atr * 0.6, tp2: lp + t.atr }); }).join('') || '<div class="card empty">Aaj ke liye koi intraday setup nahi.</div>'}`;
  } else {
    body = filt(sig.long).slice(0, 25).map(x => `<a class="card" href="#/stock/${x.sym}"><div class="sb"><div class="row" style="gap:8px"><span class="b" style="font-size:16px">${x.sym}</span>${shTag(U(x.sym))}</div><div class="b up">Score ${x.score}/100</div></div>
    <div class="small sub" style="margin-top:4px">${esc(x.sector)} · Price ${n2(price(x.sym) || x.price)} · Fair value ${n2(x.fv)} (${x.gap > 0 ? x.gap + '% discount' : -x.gap + '% premium'})${x.dy ? ' · Dividend ' + n2(x.dy, 1) + '%' : ''}</div>
    <div class="tiny mut" style="margin-top:6px">⏱ 6–12 mahine · Exit: fair value, fundamental break ya trend toota</div></a>`).join('') || '<div class="card empty">Data ka intezar.</div>';
  }
  return body;
}

function holdRow(x, i) {
  return `<div class="li" data-act="editHolding" data-i="${i}"><div style="min-width:0"><div class="row" style="gap:6px"><span class="b" style="font-size:15px">${x.h.symbol}</span>${x.h.type !== 'long' ? `<span class="tag t-info">${TYPE_LBL[x.h.type]}</span>` : ''}${x.u.shariah ? '<span class="tiny up">Shariah ✓</span>' : ''}</div>
   <div class="tiny mut">${n0(x.h.qty)} · avg ${n2(x.h.avg)} · abhi ${px(x.h.symbol, x.p)}${x.h.tp1 ? ` · T1 ${n2(x.h.tp1)}` : ''} · SL ${n2(x.sl)}</div></div>
   <div style="text-align:right"><div class="b small ${cls(x.plPct)}">${sgn(x.plPct, 1)}%</div><span class="tag ${HEALTH[x.health][1]}" style="margin-top:3px">${HEALTH[x.health][0]}</span></div></div>`;
}
function vHoldings() {
  const hv = S.holdings.map(holdingView);
  const val = hv.reduce((a, x) => a + (x.val || 0), 0), cost = hv.reduce((a, x) => a + x.h.qty * x.h.avg, 0);
  const tdy = hv.reduce((a, x) => { const q = Q(x.h.symbol); if (!q || q.ldcp == null || x.p == null) return a; const base = x.h.date && x.h.date >= today() ? x.h.avg : q.ldcp; return a + x.h.qty * (x.p - base); }, 0);
  const prevVal = val - tdy, tot = val - cost, realized = S.journal.reduce((a, j) => a + (j.pnl || 0), 0);
  const jcost = S.journal.reduce((a, j) => a + j.qty * j.buy, 0);
  const box = (l, v, p) => `<div class="pnl ${v > 0 ? 'u' : v < 0 ? 'd' : 'f'}"><div class="l">${l} <span style="font-weight:500;font-size:10px">HOLDING</span></div><div class="v num">${sgn(v, 0)} <span style="font-size:15px">(${sgn(p)}%)</span></div></div>`;
  const cash = +S.set.cash || 0;
  const trades = hv.map((x, i) => [x, i]).filter(([x]) => x.h.type !== 'long'), losers = hv.filter(x => (x.plPct || 0) < -3).length;
  const card = ([x, i]) => { const q = Q(x.h.symbol) || {}; const dpl = q.ldcp != null && x.p != null ? x.h.qty * (x.p - (x.h.date && x.h.date >= today() ? x.h.avg : q.ldcp)) : null; const tpl = x.p != null ? x.h.qty * (x.p - x.h.avg) : null;
    return `<div class="hcard"><div data-go="#/stock/${x.h.symbol}" style="cursor:pointer"><div class="h" style="font-size:19px">${x.h.symbol}</div>${x.h.type !== 'long' ? `<span class="tag t-info">${TYPE_LBL[x.h.type]}</span>` : ''}<div class="k" style="margin-top:6px">PRICE</div><div class="v b" style="font-size:18px">${px(x.h.symbol, x.p)}</div><span class="tag ${HEALTH[x.health][1]}" style="margin-top:6px">${HEALTH[x.health][0]}</span></div>
    <div><div class="k">TOTAL COST</div><div class="v">${n0(x.h.qty * x.h.avg)}</div><div class="k" style="margin-top:6px">AVG BUY</div><div class="v">${n2(x.h.avg)}</div><div class="k" style="margin-top:6px">SHARES</div><div class="v">${n0(x.h.qty)}</div></div>
    <div><div class="k">MARKET VALUE</div><div class="v b" style="font-size:17px;color:#5FE0CC">Rs ${n0(x.val)}</div>
     <div class="grid2" style="gap:6px;margin-top:6px"><div><div class="k">DAY'S P&L</div><div class="v b ${cls(dpl)}">${sgn(dpl, 0)}</div><div class="tiny ${cls(dpl)}">${q.pct != null ? sgn(q.pct) + '%' : ''}</div></div><div><div class="k">TOTAL P&L</div><div class="v b ${cls(tpl)}">${sgn(tpl, 0)}</div><div class="tiny ${cls(tpl)}">${sgn(x.plPct)}%</div></div></div>
     <div class="tiny mut" style="margin-top:6px">SL ${n2(x.sl)}${x.h.tp1 ? ' · T1 ' + n2(x.h.tp1) : ''}${(x.plPct || 0) < -3 ? ` · <a href="#/recovery" class="or b">Kya karun? ›</a>` : ''}</div></div>
    <div class="col" style="gap:10px;align-items:center"><button class="iconbtn box" data-go="#/stock/${x.h.symbol}" aria-label="${x.h.symbol} chart">${svg('sig', 18)}</button><button class="iconbtn box" data-act="sellH" data-i="${i}" aria-label="${x.h.symbol} becho" style="font-size:9px;font-weight:800;color:#5FE0CC">SELL</button><button class="iconbtn box" data-act="editHolding" data-i="${i}" aria-label="${x.h.symbol} edit">✎</button></div></div>`; };
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  const cols = ['#FF7A1A', '#F5B83D', '#5B8CFF', '#22C08A', '#C77DFF', '#F0484E', '#8D919B'], secs = Object.entries(bySec).sort((a, b) => b[1] - a[1]);
  return `<div class="col">
  <div class="sb"><div><div class="tiny mut">PORTFOLIO</div><div class="h or" style="font-size:22px">My Portfolio</div></div><div style="text-align:right"><div class="tiny mut">CURRENT MARKET VALUE</div><div class="h num" style="font-size:26px;color:#5FE0CC"><span class="small">Rs.</span> ${n0(val)}</div></div></div>
  <div class="grid2">${box("DAY'S P&L", tdy, prevVal ? tdy / prevVal * 100 : 0)}${box('TOTAL P&L', tot, cost ? tot / cost * 100 : 0)}</div>
  <table class="sumt"><tr><th>SUMMARY</th><th>COST</th><th>P&L</th></tr>
   <tr><td class="b">TOTAL</td><td>${n0(cost + jcost)}</td><td class="${cls(tot + realized)}">${sgn(tot + realized, 0)}</td></tr>
   <tr><td class="teal">HOLDING</td><td>${n0(cost)}</td><td class="${cls(tot)}">${sgn(tot, 0)} <span class="tiny">(${cost ? sgn(tot / cost * 100) : '0'}%)</span></td></tr>
   <tr><td class="teal">HISTORY</td><td>${jcost ? n0(jcost) : '-'}</td><td class="${cls(realized)}">${S.journal.length ? sgn(realized, 0) : '-'}</td></tr>
   ${cash ? `<tr><td class="teal">CASH</td><td>${n0(cash)}</td><td class="b">Net worth ${n0(val + cash)}</td></tr>` : ''}</table>
  ${val ? `<div><div class="alloc">${secs.map(([s, v], i) => `<div style="width:${v / val * 100}%;background:${cols[i % cols.length]}"></div>`).join('')}</div><div class="chips" style="margin-top:8px;gap:10px">${secs.map(([s, v], i) => `<span class="tiny mut"><span style="color:${cols[i % cols.length]}">■</span> ${esc(s)} ${n0(v / val * 100)}%</span>`).join('')}</div></div>` : ''}
  <div class="grid3"><a class="tile" href="#/recovery"><span class="ti">🩺</span><span class="tt">Recovery</span><span class="ts">${losers} loss mein</span></a><a class="tile" href="#/plan"><span class="ti">🧭</span><span class="tt">Plan</span><span class="ts">Rebalance</span></a><a class="tile" href="#/journal"><span class="ti">📒</span><span class="tt">Journal</span><span class="ts">${S.journal.length} trades</span></a></div>
  ${hv.flatMap(x => x.alerts).slice(0, 4).map(alertRow).join('')}
  </div></div>
  ${trades.length ? `<div class="holdhead" style="margin-top:14px"><div><span class="h" style="font-size:18px">ACTIVE TRADES</span> <span class="small">monitoring</span></div></div>${trades.map(card).join('')}` : ''}
  <div class="holdhead" style="margin-top:14px"><div><span class="h" style="font-size:20px">HOLDING</span> <span class="small">Shares In Hand</span></div><button class="iconbtn" data-act="addHolding" aria-label="Add" style="color:#fff">+</button></div>
  ${hv.map((x, i) => [x, i]).filter(([x]) => x.h.type === 'long').map(card).join('') || '<div class="empty">Koi holding nahi. Neeche wala + dabayen ya Settings mein "Backup wapas daalo".</div>'}
  <div class="pg"><div class="tiny mut" style="line-height:1.5;margin-top:8px">P&L Investify ki tarah (fees/tax ke baghair). Bechne par Journal mein fees + CGT kaat kar asal munafa likha jata hai. ${S.user ? '☁️ Cloud sync on (' + esc(S.user.email) + ').' : 'Settings mein login karein taake tablet aur robot ke saath sync ho.'}</div></div>
  <button class="fab" data-act="addHolding" aria-label="Naya share add karo">+</button><div>`;
}

function symOptions() {
  const all = Object.assign({}, S.d.symbols || {}); Object.entries(S.d.universe || {}).forEach(([k, v]) => { all[k] = all[k] || [v.name, v.sector]; });
  return Object.keys(all).sort().map(s => `<option value="${s}">${esc(all[s][0])}</option>`).join('');
}
function holdingForm(i, pre = {}) {
  const h = i !== undefined ? S.holdings[i] : Object.assign({ symbol: '', qty: '', avg: '', date: today(), type: 'long' }, pre);
  modal(`<div class="h" style="font-size:18px;margin-bottom:12px">${i !== undefined ? 'Holding / trade' : pre.type && pre.type !== 'long' ? 'Maine trade li' : 'Naya stock'}</div>
  <form id="hf" class="col">
   <label class="field">Symbol<input name="symbol" list="syms" required value="${esc(h.symbol)}" autocapitalize="characters" placeholder="e.g. LUCK"></label><datalist id="syms">${symOptions()}</datalist>
   <div class="grid2"><label class="field">Quantity<input name="qty" type="number" min="1" step="1" required value="${esc(h.qty)}"></label><label class="field">Avg / entry price<input name="avg" type="number" min="0" step="0.01" required value="${esc(h.avg)}"></label></div>
   <div class="grid2"><label class="field">Qisam<select name="type">${Object.entries(TYPE_LBL).map(([k, l]) => `<option value="${k}" ${h.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="field">Tareekh<input name="date" type="date" value="${esc(h.date || '')}"></label></div>
   <div class="grid3"><label class="field">Stop-loss<input name="sl" type="number" step="0.01" value="${esc(h.sl || '')}" placeholder="auto"></label><label class="field">Target 1<input name="tp1" type="number" step="0.01" value="${esc(h.tp1 || '')}"></label><label class="field">Target 2<input name="tp2" type="number" step="0.01" value="${esc(h.tp2 || h.target || '')}"></label></div>
   <label class="field">Trade ki muddat (optional)<input name="valid_until" type="date" value="${esc(h.valid_until || '')}"></label>
   <div class="tiny mut" style="line-height:1.5">Swing/Intraday/Momentum trades par robot targets, stop-loss aur waqt ki monitoring karke alerts dega. Koi share list mein na aaye to symbol khud type karein.</div>
   <div class="row"><button class="btn" type="submit" style="flex:1">Save</button>${i !== undefined ? '<button class="btn ghost" type="button" id="hsell">Becha (sell)</button><button class="btn ghost" type="button" id="hdel" aria-label="Delete">🗑</button>' : ''}</div>
  </form>`, m => {
    $('#hf', m).onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target); const num = k => f.get(k) ? +f.get(k) : null;
      const rec = Object.assign({}, i !== undefined ? S.holdings[i] : { id: uid(), signal_id: pre.signal_id || null }, { symbol: f.get('symbol').trim().toUpperCase(), qty: +f.get('qty'), avg: +f.get('avg'), date: f.get('date') || null, type: f.get('type'),
        sl: num('sl'), tp1: num('tp1'), tp2: num('tp2'), target: num('tp2'), valid_until: f.get('valid_until') || null });
      if (i !== undefined) S.holdings[i] = rec; else S.holdings.push(rec);
      saveAll(); S.hist[rec.symbol] = undefined; hist(rec.symbol).then(render); closeModal(); render();
      if (rec.type !== 'long') toast('Monitoring shuru', `${rec.symbol} ${TYPE_LBL[rec.type]} trade: robot ab is par alerts dega.`);
    };
    const d = $('#hdel', m); if (d) d.onclick = () => { if (confirm(`${h.symbol} ko bina journal ke hata dein?`)) { S.holdings.splice(i, 1); saveAll(); closeModal(); render(); } };
    const sl = $('#hsell', m); if (sl) sl.onclick = () => { closeModal(); setTimeout(() => sellForm(i), 60); };
  });
}
function sellForm(i) {
  const h = S.holdings[i]; const p = price(h.symbol) || h.avg;
  modal(`<div class="h" style="font-size:18px;margin-bottom:12px">Becha: ${h.symbol}</div><form id="sf" class="col">
   <div class="grid2"><label class="field">Kitne share<input name="qty" type="number" min="1" max="${h.qty}" step="1" value="${h.qty}" required></label><label class="field">Sell price<input name="price" type="number" step="0.01" value="${n2(p).replace(/,/g, '')}" required></label></div>
   <label class="field">Tareekh<input name="date" type="date" value="${today()}"></label><label class="field">Note (optional)<input name="note" placeholder="kyun becha?"></label>
   <button class="btn">Journal mein save karo</button></form>`, m => {
    $('#sf', m).onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target); const q = Math.min(+f.get('qty'), h.qty), sp = +f.get('price');
      const fee = S.set.fee / 100, buy = q * h.avg * (1 + fee), sell = q * sp * (1 - fee), g = sell - buy, net = g > 0 ? g * (1 - S.set.cgt / 100) : g;
      S.journal.unshift({ id: uid(), symbol: h.symbol, type: h.type, qty: q, buy: h.avg, sell: sp, date_in: h.date, date_out: f.get('date'), pnl: Math.round(net), pnl_pct: +((sp / h.avg - 1) * 100).toFixed(2), note: f.get('note') || '', signal_id: h.signal_id || null });
      if (q >= h.qty) S.holdings.splice(i, 1); else S.holdings[i].qty = h.qty - q;
      saveAll(); closeModal(); render(); toast('Journal', `${h.symbol}: ${sgn(net, 0)} Rs (${sgn((sp / h.avg - 1) * 100, 1)}%) save ho gaya.`);
    };
  });
}

function vJournal() {
  const j = S.journal, wins = j.filter(x => x.pnl > 0), tot = j.reduce((a, x) => a + x.pnl, 0);
  const byType = {}; j.forEach(x => { const t = byType[x.type] = byType[x.type] || { n: 0, w: 0, pnl: 0 }; t.n++; t.w += x.pnl > 0; t.pnl += x.pnl; });
  return `${backHeader('📒 Trade Journal', 'Har band trade ka record')}<div class="col">
  <div class="grid3"><div class="card stat"><div class="l">Trades</div><div class="v">${j.length}</div></div><div class="card stat"><div class="l">Win rate</div><div class="v">${j.length ? n0(wins.length / j.length * 100) : '–'}%</div></div><div class="card stat"><div class="l">Net P/L</div><div class="v ${cls(tot)}">${sgn(tot, 0)}</div></div></div>
  ${Object.keys(byType).length ? `<div class="card"><table class="t"><tr><th>Qisam</th><th>Trades</th><th>Win</th><th>P/L Rs</th></tr>${Object.entries(byType).map(([k, v]) => `<tr><td>${TYPE_LBL[k] || k}</td><td>${v.n}</td><td>${n0(v.w / v.n * 100)}%</td><td class="${cls(v.pnl)}">${sgn(v.pnl, 0)}</td></tr>`).join('')}</table></div>` : ''}
  <div class="card list" style="padding:4px 14px">${j.map(x => `<div class="li"><div><div class="b small">${x.symbol} · ${TYPE_LBL[x.type] || x.type}</div><div class="tiny mut">${x.date_in || '?'} → ${x.date_out} · ${n0(x.qty)} @ ${n2(x.buy)} → ${n2(x.sell)}${x.note ? ' · ' + esc(x.note) : ''}</div></div><span class="tag ${x.pnl > 0 ? 't-buy' : 't-sell'}">${sgn(x.pnl_pct, 1)}%</span></div>`).join('') || '<div class="empty">Holding edit karke "Becha (sell)" dabayen to yahan record banega.</div>'}</div>
  <button class="btn ghost" data-act="exportCSV" data-w="journal">Journal Excel (CSV) mein nikalo</button></div>`;
}

function recoveryOf(x) {
  const u = x.u, sn = u.snap || {}, fv = u.fv || {}, p = x.p, h = x.h;
  if (!p) return null;
  const flow = (S.d.flows?.smart_5d_by_sector || {})[u.sector] || 0;
  const goodCo = (u.score?.fund ?? 50) >= 50 && (u.pe || 0) > 0;
  const atSupport = sn.support && p <= sn.support * 1.04;
  const stabil = sn.rsi && sn.rsi > 30 && (sn.r5 ?? 0) > -3;
  const notPump = (u.pump?.level || 'low') !== 'high';
  const conds = [['Company ke fundamentals theek (score ' + (u.score?.fund ?? '–') + ', P/E ' + n2(u.pe, 1) + ')', goodCo], ['Price support ke qareeb (' + n2(sn.support) + ')', !!atSupport],
    ['Girawat ruk rahi hai (RSI ' + n0(sn.rsi) + ', 5-din ' + sgn(sn.r5, 1) + '%)', !!stabil], ['Sector mein institutions ka paisa (' + sgn(flow, 1) + ' cr)', flow >= 0], ['Pump/jua share nahi', notPump]];
  const ok = conds.filter(c => c[1]).length;
  let verdict = 'hold', vtxt = 'HOLD: company theek hai, sabr karo';
  if (!goodCo || !notPump) { verdict = 'cut'; vtxt = 'CUT LOSS / SWITCH: company kamzor, paisa behtar jagah lagao'; }
  else if (ok >= 4) { verdict = 'avg'; vtxt = 'AVERAGE: shartein poori, kiston mein khareed sakte hain'; }
  else if (sn.trend === 'down' && flow < 0) { verdict = 'switch'; vtxt = 'SWITCH: isi sector ka mazboot share behtar'; }
  const loss = (h.avg - p) * h.qty;
  const newAvg = n => (h.qty * h.avg + n * p) / (h.qty + n);
  const budget = S.set.avg_budget || 100000;
  const nb = Math.floor(budget * 0.4 / p), nb2 = Math.floor(budget / p);
  const target = Math.max(sn.resistance || 0, fv.fv && fv.fv > p ? Math.min(fv.fv, p * 1.25) : 0, p * 1.08);
  let nBest = 0; for (let n = 0; n < 2e6; n += Math.max(1, Math.round(h.qty / 20))) { if (newAvg(n) <= target * 0.97) { nBest = n; break; } }
  const peers = Object.entries(S.d.universe || {}).filter(([s, v]) => v.sector === u.sector && s !== h.symbol && (v.score?.total || 0) > (u.score?.total || 0) + 8 && v.snap?.trend !== 'down' && (!S.set.shariah_only || v.shariah))
    .sort((a, b) => b[1].score.total - a[1].score.total).slice(0, 3);
  return { conds, ok, verdict, vtxt, loss, p, newAvg, nb, nb2, nBest, target, peers, budget };
}
function vRecovery() {
  const hv = S.holdings.map(holdingView).filter(x => (x.plPct || 0) < -3).sort((a, b) => a.plPct - b.plPct);
  return `${backHeader('🩺 Recovery Desk', 'Loss wale shares ka hal · budget Rs ' + n0(S.set.avg_budget))}<div class="col">
  <div class="card small sub" style="line-height:1.55">Har share ka diagnosis aur faisla. <b>Average</b> sirf tab jab shartein poori hon, girte hue kamzor share mein average karna nuksan barhata hai. Budget Settings mein badlein.</div>
  ${hv.map(x => { const r = recoveryOf(x); if (!r) return ''; const h = x.h;
    const bud = r.nb ? `Pehli kist: <b>${n0(r.nb)}</b> share @ ${n2(r.p)} = Rs ${n0(r.nb * r.p)} → naya avg <b>${n2(r.newAvg(r.nb))}</b> (breakeven ${sgn((r.newAvg(r.nb) / r.p - 1) * 100, 1)}%). Poora budget: ${n0(r.nb2)} share → avg ${n2(r.newAvg(r.nb2))}.` : 'Budget is share ke liye kam hai.';
    const best = r.nBest ? `Behtareen plan: ${n0(r.nBest)} share (Rs ${n0(r.nBest * r.p)}) se avg ${n2(r.newAvg(r.nBest))} ho jayegi, aur recovery target ${n2(r.target)} par profit${r.nBest * r.p > r.budget ? ` — <b>budget se Rs ${n0(r.nBest * r.p - r.budget)} zyada</b>, risk bhi utna zyada` : ''}.` : '';
    return `<div class="card col" style="gap:8px"><div class="sb"><div><a class="b" style="font-size:16px" href="#/stock/${h.symbol}">${h.symbol}</a> <span class="tiny mut">${esc(x.u.sector || '')}</span></div><div class="b dn">${sgn(x.plPct, 1)}% · Rs ${n0(-r.loss)}</div></div>
    <div class="tiny mut">${n0(h.qty)} share · avg ${n2(h.avg)} · abhi ${px(h.symbol, r.p)}</div>
    <div class="verdict v-${r.verdict}">${r.vtxt}</div>
    <div class="col" style="gap:4px">${r.conds.map(([t, ok]) => `<div class="tiny ${ok ? 'up' : 'dn'}">${ok ? '✓' : '✗'} <span class="sub">${esc(t)}</span></div>`).join('')}</div>
    ${r.verdict === 'avg' || r.verdict === 'hold' ? `<div class="plan tiny sub" style="line-height:1.6">🧮 ${bud}${best ? '<br>⭐ ' + best : ''}<br>Doosri kist tab jab price ${n2(x.u.snap?.sma20)} (20-din avg) ke upar band ho.</div>` : ''}
    ${r.peers.length ? `<div class="tiny sub">🔁 Switch ke liye isi sector mein behtar: ${r.peers.map(([s, v]) => `<a href="#/stock/${s}" class="b" style="color:var(--or2)">${s}</a> (score ${v.score.total})`).join(', ')}</div>` : ''}
    <div class="tiny mut">🎯 Bechne ki jagahein: breakeven ${n2(h.avg)} · resistance ${n2(x.u.snap?.resistance)} · fair value ${n2(x.u.fv?.fv)}. In par alert aayega.</div></div>`; }).join('') || '<div class="card empty">Koi share 3% se zyada loss mein nahi. 👍</div>'}
  <button class="btn ghost" data-act="aiRecovery">✦ AI se poora recovery plan</button><div class="card ai" id="recAI" style="${S.ai.rec ? '' : 'display:none'}"><div class="lbl">✦ AI RECOVERY PLAN</div><div class="txt">${esc(md(S.ai.rec || ''))}</div></div></div>`;
}

function vPlan() {
  const hv = S.holdings.map(holdingView), tot = hv.reduce((a, x) => a + (x.val || 0), 0);
  const ms = S.set.max_stock, mx = S.set.max_sector, sh = S.set.shariah_only;
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  const tips = [];
  hv.forEach(x => { const w = tot ? x.val / tot * 100 : 0; if (w > ms) tips.push(['warn', `${x.h.symbol} portfolio ka ${n0(w)}% hai (limit ${ms}%). Kuch hissa kam karo.`]); if (x.health === 'exit') tips.push(['sell', `${x.h.symbol} exit zone mein. Recovery Desk dekhein.`]); if (x.health === 'weak') tips.push(['warn', `${x.h.symbol} kamzor. Naya paisa yahan na lagao.`, 'Dhyan']); });
  Object.entries(bySec).forEach(([s, v]) => { const w = tot ? v / tot * 100 : 0; if (w > mx) tips.push(['warn', `${s} sector ${n0(w)}% (limit ${mx}%). Is sector mein mazeed na khareedo.`]); });
  const own = new Set(S.holdings.map(h => h.symbol));
  const cands = ((S.d.signals || {}).long || []).filter(x => (!sh || U(x.sym)?.shariah) && !own.has(x.sym) && ((bySec[x.sector] || 0) / (tot || 1) * 100) < mx).slice(0, 4);
  const amt = +S.set.monthly || 0, sc = cands.reduce((a, x) => a + x.score, 0);
  const cash = { low: 25, medium: 15, high: 5 }[S.set.risk] || 15;
  return `${backHeader('🧭 Investment Plan', 'Portfolio mazboot banane ke usool')}<div class="col">
  <div class="card"><div class="b small">Aap ke usool</div><div class="small sub" style="line-height:1.6;margin-top:6px">• Ek share max <b>${ms}%</b> · ek sector max <b>${mx}%</b><br>• Cash reserve ~<b>${cash}%</b> (risk: ${S.set.risk})<br>• Har mahine ek din review · stop-loss hamesha${sh ? '<br>• Sirf Shariah compliant' : ''}</div>
  <div class="grid2" style="margin-top:10px"><label class="field">Har mahine ki raqam (Rs)<input id="mAmt" type="number" min="0" step="1000" value="${amt || ''}"></label><label class="field">Risk<select id="mRisk">${['low', 'medium', 'high'].map(r => `<option ${S.set.risk === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label></div></div>
  ${tips.length ? tips.map(([lv, m, lab]) => alertRow({ lv, t: lab || (lv === 'sell' ? 'Zaroori' : 'Rebalance'), m })).join('') : '<div class="card small sub">Portfolio limits ke andar hai. 👍</div>'}
  <div class="card"><div class="b small">Is mahine kahan lagayen${amt ? ` (Rs ${n0(amt)})` : ''}</div><div class="list" style="margin-top:6px">${cands.map(x => `<a class="li" href="#/stock/${x.sym}"><div><div class="b">${x.sym} <span class="tiny mut">${esc(x.sector)}</span></div><div class="tiny mut">Score ${x.score} · fair value ${n2(x.fv)}${x.dy ? ' · div ' + n2(x.dy, 1) + '%' : ''}</div></div><div class="b">${amt ? 'Rs ' + n0(amt * x.score / sc) : ''}</div></a>`).join('') || '<div class="empty">Data ka intezar.</div>'}</div>
  <div class="tiny mut" style="margin-top:8px;line-height:1.5">2–3 kiston mein khareedna (girawat par zyada) behtar hai.</div></div></div>`;
}

function vStock(sym) {
  const u = U(sym), si = SYMINFO(sym), p = price(sym), dp = dayPct(sym);
  if (S.hist[sym] === undefined) hist(sym).then(() => location.hash === `#/stock/${sym}` && render());
  const c = S.comp[sym]; if (c === undefined) comp(sym).then(() => location.hash === `#/stock/${sym}` && render());
  const starred = S.watch.includes(sym);
  const head = `<div class="row"><button class="iconbtn" onclick="history.back()" aria-label="Back">${svg('back', 18)}</button>
  <div style="flex:1;min-width:0"><div class="row" style="gap:8px"><span class="h" style="font-size:22px">${sym}</span>${shTag(u)}</div><div class="tiny mut">${esc(u?.name || si?.[0] || '')} · ${esc(u?.sector || si?.[1] || '')}</div></div>
  <button class="iconbtn" data-act="star" data-s="${sym}" aria-label="Watchlist" style="color:${starred ? 'var(--yl)' : 'var(--mut)'}">${svg('star', 18, 'currentColor', starred ? 'currentColor' : 'none')}</button>
  <div style="text-align:right"><div class="b" style="font-size:18px">${px(sym, p)}</div><div class="small ${cls(dp)}">${dp !== null ? sgn(dp) + '%' : ''}</div></div></div>`;
  const opp = (S.d.opportunities?.sectors || []).flatMap(s => s.items).find(i => i.sym === sym);
  const desc = c?.desc ? `<div class="card"><div class="b small">Company</div><div class="small sub" style="line-height:1.55;margin-top:6px">${esc(c.desc)}</div>
   <div class="tiny mut" style="margin-top:6px">${c.fy_end ? 'Fiscal year: ' + esc(c.fy_end) : ''}${c.face ? ' · Face value Rs ' + n2(c.face) : ''}${c.ff_pct ? ' · Free float ' + n0(c.ff_pct) + '%' : ''}${c.website ? ' · ' + esc(c.website) : ''}</div></div>` : (c === null ? '' : '<div class="card empty">Company ki details load ho rahi hain…</div>');
  const finT = (obj, title, scale) => { const rows = Object.entries(obj || {}); if (!rows.length) return ''; const cols = Object.keys(rows[0][1]);
    return `<div class="b small" style="margin-top:8px">${title}</div><div class="tscroll"><table class="t"><tr><th></th>${cols.map(k => `<th>${esc(k)}</th>`).join('')}</tr>${rows.map(([k, v]) => `<tr><td>${esc(k.replace('Profit after Taxation', 'Profit'))}</td>${cols.map(cc => `<td>${v[cc] == null ? '–' : (k === 'EPS' || scale === 1 ? n2(v[cc]) : n2(v[cc] / 1e6, 2))}</td>`).join('')}</tr>`).join('')}</table></div>`; };
  const nums = c && (Object.keys(c.fin_annual || {}).length) ? `<div class="card">${finT(c.fin_annual, 'Saalana (Sales/Profit: Rs arab)')}${finT(c.fin_quarterly, 'Quarterly (Rs arab)')}${finT(c.ratios, 'Ratios', 1)}
   <div class="tiny mut" style="margin-top:6px">${c.eps_growth != null ? 'EPS growth pichle saal: ' + sgn(c.eps_growth, 1) + '%' : ''}</div></div>` : '';
  const dv = (S.d.dividends?.companies || {})[sym];
  const divs = dv ? `<div class="card"><div class="sb"><div class="b small">💰 Dividend</div><span class="tiny mut">${esc(dv.pattern || '')}</span></div><div class="list" style="margin-top:4px">${dv.history.slice(0, 5).map(h => `<div class="li"><div><div class="small b">${h.kind === 'cash' ? 'Rs ' + n2(h.rs) + ' / share' : h.pct + '% ' + h.kind}</div><div class="tiny mut">${esc(h.period)} · ex-date ${h.ex_date || '–'}</div></div><span class="tiny">${h.pct}%</span></div>`).join('')}</div>
   ${dv.next_est ? `<div class="tiny sub" style="margin-top:6px">Agla dividend ka andaza: ~${dv.next_est.month}, Rs ${n2(dv.next_est.rs)}</div>` : ''}</div>` : '';
  if (!u) return `<div class="col">${head}${quoteBlock(sym)}<div class="card small sub" style="line-height:1.5">Is share ka score/chart abhi nahi (robot sirf bade + aap ke shares ka poora analysis karta hai). Holdings mein daalen to agli run se shuru.</div>${desc}${nums}${divs}${stockImpact(sym)}${timeline(sym, c)}<button class="btn ghost" data-act="addFromStock" data-s="${sym}">+ Holdings mein daalo</button></div>`;
  const sn = u.snap || {}, fv = u.fv || {}, sc = u.score || {};
  const bars = [['Fundamentals', sc.fund], ['Valuation', sc.val], ['Technical', sc.tech], ['Smart money flow', sc.flow]];
  const col = v => v >= 65 ? 'var(--up)' : v >= 45 ? 'var(--yl)' : 'var(--dn)';
  hist(sym).then(h => { if (h && location.hash === `#/stock/${sym}`) drawChart(h, sn); });
  const pl = { low: ['Low', 'up'], medium: ['Medium', 'yl'], high: ['High', 'dn'] }[u.pump?.level || 'low'];
  const peers = Object.entries(S.d.universe || {}).filter(([s, v]) => v.sector === u.sector && s !== sym).sort((a, b) => (b[1].score?.total || 0) - (a[1].score?.total || 0)).slice(0, 5);
  return `<div class="col">${head}${quoteBlock(sym)}
  <div class="card" style="padding:10px 12px"><canvas id="chart" height="150" aria-label="${sym} price chart" role="img"></canvas>
  <div class="sb tiny" style="margin-top:4px"><span class="dn">Resistance ${n2(sn.resistance)}</span><span class="mut">— 50 din avg</span><span class="up">Support ${n2(sn.support)}</span></div></div>
  ${opp ? `<div class="card" style="border-color:#1F4A37"><div class="sb"><div class="b small">🔥 Opportunity</div><div>${opp.tags.map(tagHtml).join('')}</div></div><div style="margin-top:8px">${planBox(opp.plan, sym)}</div>${opp.thin ? '<div class="tiny yl" style="margin-top:6px">⚠️ Volume kam: bechte waqt khareedar mushkil se mil sakta hai.</div>' : `<div class="tiny mut" style="margin-top:6px">Liquidity: ~Rs ${n2(opp.liq_cr)} crore rozana</div>`}</div>` : ''}
  ${desc}
  <div class="card"><div class="sb" style="margin-bottom:10px"><div class="b small">Phoenix Score</div><div class="h" style="font-size:22px;color:${col(sc.total)}">${sc.total ?? '–'}<span class="small mut">/100</span></div></div>
  <div class="col" style="gap:8px">${bars.map(([l, v]) => `<div><div class="sb small"><span class="sub">${l}</span><b>${v ?? '–'}</b></div><div class="bar" style="margin-top:4px"><div style="width:${v || 0}%;background:${col(v)}"></div></div></div>`).join('')}</div></div>
  <div class="grid2">
   <div class="card stat" style="padding:12px"><div class="l">Fair value (andaza)</div><div class="v" style="font-size:16px">${n2(fv.fv)}</div><div class="tiny ${cls(fv.gap)}">${fv.gap !== undefined ? (fv.gap >= 0 ? fv.gap + '% discount' : -fv.gap + '% premium') : ''}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">Pump risk</div><div class="v ${pl[1]}" style="font-size:16px">${pl[0]}</div><div class="tiny mut">${esc((u.pump?.flags || [])[0] || 'Normal')}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">P/E · sector</div><div class="v" style="font-size:16px">${n2(u.pe, 1)} · ${n2(u.sector_pe, 1)}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">Dividend yield</div><div class="v" style="font-size:16px">${u.dy ? n2(u.dy, 1) + '%' : '–'}</div><div class="tiny mut">Free float ${u.ff ? n0(u.ff) + '%' : '–'}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">Trend · RSI</div><div class="v" style="font-size:16px">${{ up: 'Up', down: 'Down', side: 'Sideways' }[sn.trend] || '–'} · ${n0(sn.rsi)}</div></div>
   <div class="card stat" style="padding:12px"><div class="l">6 mahine · 1 saal</div><div class="v" style="font-size:16px"><span class="${cls(sn.r120)}">${sgn(sn.r120, 0)}%</span> · <span class="${cls(sn.r250)}">${sgn(sn.r250, 0)}%</span></div></div></div>
  ${nums}${divs}${stockImpact(sym)}${timeline(sym, c)}
  ${peers.length ? `<div class="card"><div class="b small">Sector ke doosre shares</div><div class="tscroll"><table class="t" style="margin-top:6px"><tr><th>Share</th><th>Price</th><th>P/E</th><th>Div%</th><th>Score</th></tr>${peers.map(([s, v]) => `<tr><td><a href="#/stock/${s}" class="b">${s}</a></td><td>${n2(price(s) || v.price)}</td><td>${n2(v.pe, 1)}</td><td>${n2(v.dy, 1)}</td><td>${v.score?.total ?? '–'}</td></tr>`).join('')}</table></div></div>` : ''}
  ${fv.methods ? `<div class="card small sub">Fair value ke tareeqe: ${fv.methods.map(m => `${esc(m.name)} ${n2(m.value)}`).join(' · ')}</div>` : ''}
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI analysis</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseStock" data-s="${sym}">Analyse</button></div><div class="txt" id="stockAI">${esc(md(S.ai['s:' + sym] || ruleText(sym)))}</div></div>
  <button class="btn ghost" data-act="addFromStock" data-s="${sym}">+ Holdings mein daalo</button></div>`;
}
function timeline(sym, c) {
  const ev = [], t0 = today();
  const pd = s => { const d = new Date(s); return isNaN(d) ? null : d.toISOString().slice(0, 10); };
  (c?.announcements || []).slice(0, 6).forEach(a => { const d = pd(a.date); if (d) ev.push({ d, t: (a.kind === 'board' ? '🏛 ' : a.kind === 'results' ? '📄 ' : '📢 ') + a.title }); });
  (c?.payouts || []).forEach(p => { if (p.ex_date) ev.push({ d: p.ex_date, t: `💰 Ex-date: ${p.details} (aakhri khareed ${p.last_buy})` }); });
  const dv = (S.d.dividends?.companies || {})[sym]; if (dv?.next_est) ev.push({ d: dv.next_est.month + '-15', t: `💰 Agla dividend ka andaza (~Rs ${n2(dv.next_est.rs)})`, est: 1 });
  const reps = c?.reports || []; if (reps.length) { const last = reps[0]; const nx = new Date(last.posted); if (!isNaN(nx)) { nx.setMonth(nx.getMonth() + 3); ev.push({ d: nx.toISOString().slice(0, 10), t: '📄 Agle results ka andaza (pichle pattern se)', est: 1 }); } }
  const u = U(sym); (S.d.news || []).filter(n => (n.symbols || []).includes(sym) || (u && (n.sectors || []).includes(u.sector))).slice(0, 4).forEach(n => ev.push({ d: String(n.t).slice(0, 10), t: `📰 ${n.title}`, link: n.link }));
  if (!ev.length) return '';
  ev.sort((a, b) => b.d.localeCompare(a.d));
  return `<div class="card"><div class="b small">🗓 Timeline · catalysts</div><div class="tl" style="margin-top:8px">${ev.slice(0, 12).map(e => `<div class="${e.d < t0 ? 'past' : ''}"><div class="tiny mut">${e.d}${e.est ? ' · andaza' : ''}${e.d >= t0 ? ' · aane wala' : ''}</div><div class="small">${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.t)}</a>` : esc(e.t)}</div></div>`).join('')}</div></div>`;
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
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = 150; cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const c = h.c.slice(-180), n = c.length; if (n < 2) return;
  const ma = c.map((_, i) => i < 49 ? null : c.slice(i - 49, i + 1).reduce((a, b) => a + b, 0) / 50);
  const lv = [sn.resistance, sn.support].filter(Boolean); const lo = Math.min(...c, ...lv) * 0.98, hi = Math.max(...c, ...lv) * 1.02;
  const X = i => i / (n - 1) * (W - 4) + 2, Y = v => H - 6 - (v - lo) / (hi - lo) * (H - 12);
  const line = (y, col) => { g.strokeStyle = col; g.setLineDash([4, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(W, Y(y)); g.stroke(); g.setLineDash([]); };
  if (sn.resistance) line(sn.resistance, '#FF6B6B'); if (sn.support) line(sn.support, '#3DDC97');
  g.strokeStyle = '#5B6070'; g.lineWidth = 1.5; g.beginPath(); let s = false; ma.forEach((v, i) => { if (v === null) return; s ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)); s = true; }); g.stroke();
  g.strokeStyle = '#FF7A1A'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); c.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
}

function vDividends() {
  const d = S.d.dividends || {}, tab = S.ui.divTab, sh = S.set.shariah_only, t0 = today();
  const wht = S.set.wht / 100, zak = S.set.zakat ? 0.025 : 0;
  const netRs = rs => rs * (1 - wht) * (1 - zak);
  const own = Object.fromEntries(S.holdings.map(h => [h.symbol, (S.holdings.filter(x => x.symbol === h.symbol).reduce((a, x) => a + x.qty, 0))]));
  const tabs = [['upcoming', 'Aane wale'], ['cal', 'Calendar'], ['mine', 'Meri income'], ['all', 'Companies']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="divtab" data-v="${k}">${l}</button>`).join('');
  const filt = a => a.filter(r => !sh || r.shariah);
  let body = '';
  if (tab === 'upcoming') {
    const up = filt(d.upcoming || []);
    body = up.map(r => { const days = Math.round((new Date(r.last_buy) - new Date(t0)) / 864e5); const mine = own[r.sym];
      return `<a class="card" href="#/stock/${r.sym}"><div class="sb"><div class="b">${r.sym} <span class="tiny mut">${esc(r.sector)}</span></div><div class="b up">Rs ${n2(r.rs)}</div></div>
      <div class="tiny mut" style="margin-top:3px">${esc(r.name)} · ${r.pct}% ${r.final ? '(final)' : '(interim)'} · ${esc(r.period)}</div>
      <div class="grid3" style="margin-top:8px"><div class="stat"><div class="l">Aakhri khareed</div><div class="v small">${r.last_buy}</div></div><div class="stat"><div class="l">Ex-date</div><div class="v small">${r.ex_date}</div></div><div class="stat"><div class="l">Book closure</div><div class="v small">${r.bc_start}</div></div></div>
      <div class="tiny ${days <= 3 ? 'yl' : 'sub'}" style="margin-top:6px">${days >= 0 ? `⏳ ${days} din baqi khareedne ke liye` : 'Khareed ka waqt guzar gaya'} · Net (tax${zak ? '+zakat' : ''} ke baad) Rs ${n2(netRs(r.rs))}${r.price ? ` · yield ${n2(r.rs / r.price * 100, 1)}%` : ''}${mine ? ` · <b class="up">Aap ko ~Rs ${n0(netRs(r.rs) * mine)}</b>` : ''}</div></a>`; }).join('') || '<div class="card empty">Abhi koi aane wala dividend announce nahi hua.</div>';
    const ac = filt(d.actions || []);
    if (ac.length) body += `<div class="h" style="font-size:16px">Bonus / Right shares</div>` + ac.map(r => `<div class="card small"><b>${r.sym}</b> · ${r.pct}% ${r.kind} · book closure ${r.bc_start}</div>`).join('');
    body += `<div class="card tiny sub" style="line-height:1.55">ℹ️ Ex-date par price aksar dividend jitni gir jati hai. Sirf dividend ke liye khareed kar foran bechna aksar faidemand nahi. Bohot zyada yield kabhi "trap" hota hai (price is liye giri ke company mushkil mein hai).</div>`;
  } else if (tab === 'cal') {
    const ev = []; Object.entries(d.companies || {}).forEach(([s, c]) => { if (sh && !U(s)?.shariah) return; if (c.next_est) ev.push({ m: c.next_est.month, s, rs: c.next_est.rs, est: 1 }); });
    filt(d.upcoming || []).forEach(r => ev.push({ m: r.bc_start.slice(0, 7), s: r.sym, rs: r.rs }));
    const by = {}; ev.forEach(e => (by[e.m] = by[e.m] || []).push(e));
    body = Object.keys(by).sort().filter(m => m >= t0.slice(0, 7)).slice(0, 12).map(m => `<div class="card"><div class="b small">${new Date(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div><div class="chips" style="margin-top:6px">${by[m].map(e => `<a class="pill" href="#/stock/${e.s}">${e.s} Rs ${n2(e.rs)}${e.est ? ' ~' : ''}</a>`).join('')}</div></div>`).join('') || '<div class="card empty">Data ka intezar.</div>';
    body += '<div class="tiny mut">~ = pichle saal ke pattern se andaza</div>';
  } else if (tab === 'mine') {
    let year = 0; const rows = S.holdings.map(h => { const c = (d.companies || {})[h.symbol]; if (!c) return null; const yr = Object.entries(c.yearly_rs || {}).sort().pop(); const rs = yr ? yr[1] : 0; year += netRs(rs) * h.qty; return { h, c, rs }; }).filter(Boolean);
    body = `<div class="card"><div class="tiny mut">Saalana dividend income ka andaza (net)</div><div class="h up" style="font-size:26px">Rs ${n0(year)}</div><div class="tiny mut">Har mahine ~Rs ${n0(year / 12)} · tax ${S.set.wht}%${S.set.zakat ? ' + zakat 2.5%' : ''} kaat kar</div></div>
    <div class="card list" style="padding:4px 14px">${rows.map(r => `<a class="li" href="#/stock/${r.h.symbol}"><div><div class="b">${r.h.symbol}</div><div class="tiny mut">${esc(r.c.pattern || '?')} · pichle saal Rs ${n2(r.rs)}/share</div></div><div class="b up small">Rs ${n0(netRs(r.rs) * r.h.qty)}</div></a>`).join('') || '<div class="empty">Aap ki holdings ka dividend data nahi mila.</div>'}</div>
    ${S.holdings.some(h => U(h.symbol)?.shariah) ? '<div class="tiny mut">☪ Shariah shares ke dividend mein se non-compliant income ka hissa sadqa karna chahiye (purification).</div>' : ''}`;
  } else {
    const list = Object.entries(d.companies || {}).filter(([s]) => !sh || U(s)?.shariah).map(([s, c]) => ({ s, c, dy: c.dy || 0 })).sort((a, b) => b.dy - a.dy).slice(0, 60);
    body = `<div class="card list" style="padding:4px 14px">${list.map(x => `<a class="li" href="#/stock/${x.s}"><div><div class="b">${x.s} ${x.dy >= 15 ? '<span class="tag t-warn">trap?</span>' : ''}</div><div class="tiny mut">${esc(x.c.pattern || '?')} · ${Object.entries(x.c.yearly_rs || {}).slice(-3).map(([y, v]) => y + ': Rs ' + n2(v)).join(' · ')}</div></div><div class="b small">${x.dy ? n2(x.dy, 1) + '%' : '–'}</div></a>`).join('') || '<div class="empty">Data ka intezar.</div>'}</div>`;
  }
  return `${backHeader('💰 Dividend Desk', ago(d.t) ? 'Update ' + ago(d.t) + ' pehle' : '')}<div class="col"><div class="tabs">${tabs}</div>${body}</div>`;
}

function vFlow() {
  const f = S.d.flows || {}, per = S.ui.flP || 'day', P = f.periods?.[per];
  const clients = ['Foreign', 'Funds', 'Banks', 'Individuals'], grid = f.grid || {};
  const secs = Object.keys(grid).filter(s => s !== 'Others').sort((a, b) => clients.reduce((x, c) => x + Math.abs(grid[b][c] || 0), 0) - clients.reduce((x, c) => x + Math.abs(grid[a][c] || 0), 0)).slice(0, 10);
  const cell = v => { v = v || 0; const a = Math.abs(v); const c = v > 0 ? (a > 5 ? ['#1C6B4A', '#E8FFF3'] : ['#123D2C', '#8FF0C4']) : v < 0 ? (a > 5 ? ['#7A2426', '#FFE5E5'] : ['#43191A', '#FFB3B3']) : ['#1F2126', '#8D919B']; return `<div class="cell" style="background:${c[0]};color:${c[1]}">${v ? sgn(v, a >= 10 ? 0 : 1) : '0'}</div>`; };
  const usd = v => v == null ? '' : (Math.abs(v) >= 1 ? '$' + n2(Math.abs(v), 2) + 'M' : '$' + n0(Math.abs(v) * 1000) + 'K');
  const fc = P?.foreign_cr ?? 0, fu = P?.foreign_usd_m;
  const word = { day: 'aaj', week: 'is hafte', month: 'is mahine' }[per];
  const streak = f.foreign_streak || 0;
  const rows = P?.rows || [], mx = Math.max(...rows.map(r => Math.abs(r.cr)), 1);
  const bar = r => `<div style="padding:8px 0"><div class="sb"><span>${esc(r.type)}</span><b class="${cls(r.cr)}">${sgn(r.cr, 1)} cr${r.usd_m ? ` <span class="tiny">(${r.cr < 0 ? '-' : '+'}${usd(r.usd_m)})</span>` : ''}</b></div>
   <div style="position:relative;height:10px;background:#23252B;border-radius:5px;margin-top:6px"><div style="position:absolute;top:-3px;bottom:-3px;left:50%;width:2px;background:#8D919B"></div><div style="position:absolute;top:0;bottom:0;border-radius:5px;background:${r.cr >= 0 ? '#14A08C' : '#E0504A'};${r.cr >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(r.cr) / mx * 50}%"></div></div></div>`;
  const livep = (liveUse() && S.live.prices) || S.d.market?.live || {};
  const unusual = Object.entries(livep).map(([s, r]) => ({ s, p: r[0], pct: r[1], v: r[2], x: (U(s)?.snap?.vavg20 ? r[2] / U(s).snap.vavg20 : 0) })).filter(x => x.x >= 3).sort((a, b) => b.x - a.x).slice(0, 8);
  const fsec = Object.entries(f.foreign_by_sector_month || {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8);
  return `${backHeader('FIPI / LIPI', 'NCCPL data · roz shaam ~6 baje')}<div class="col">
  ${P ? `<div class="card" style="background:linear-gradient(180deg,#14201F,#18191D)">${utube(fc, -fc, 190)}
   <div style="text-align:center"><div class="small teal b">● ${esc(f.date || '')}</div><div class="h num" style="font-size:36px">${sgn(fc, 1)} cr</div>
   <div class="sub small" style="margin-top:4px">Foreign investors ne ${word} ${fc >= 0 ? 'khareeda' : 'becha'}: Rs ${n2(Math.abs(fc), 1)} crore${fu ? ` (${usd(fu)})` : ''}.</div>
   ${streak && Math.abs(streak) >= 2 ? `<div class="tag ${streak > 0 ? 't-buy' : 't-sell'}" style="margin-top:8px;font-size:12px;padding:6px 12px">Foreign ${streak > 0 ? 'buying' : 'selling'} ${Math.abs(streak)} din se lagataar</div>` : ''}</div></div>` : '<div class="card empty">Client-wise data agli flows run (shaam) ke baad aayega.</div>'}
  <div class="tabs teal">${[['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => `<button class="${per === k ? 'on' : ''}" data-act="flP" data-v="${k}">${l}</button>`).join('')}</div>
  ${P ? `<div class="grid3"><div class="stat"><div class="l">Foreign · FIPI</div><div class="v ${cls(fc)}">${sgn(fc, 1)} cr</div><div class="tiny mut">${fc >= 0 ? 'bought' : 'sold'} ${word}</div></div><div class="stat"><div class="l">Local · LIPI</div><div class="v ${cls(-fc)}">${sgn(-fc, 1)} cr</div><div class="tiny mut">${-fc >= 0 ? 'bought' : 'sold'} ${word}</div></div><div class="stat"><div class="l">KSE-100</div><div class="v">${n0(indexVal('KSE100')?.value)}</div><div class="tiny ${cls(indexVal('KSE100')?.pct)}">${sgn(indexVal('KSE100')?.pct)}%</div></div></div>
  <div class="card"><div class="sb"><div class="h" style="font-size:18px">Kis ne khareeda, kis ne becha</div><span class="tiny mut">${word}</span></div><div class="sb tiny mut" style="margin-top:4px"><span>Selling</span><span>Buying</span></div>
   <div class="small b" style="color:#F2A93B;margin-top:10px">FOREIGN</div>${rows.filter(r => r.side === 'foreign').map(bar).join('')}
   <div class="small b teal" style="margin-top:12px">LOCAL</div>${rows.filter(r => r.side === 'local').map(bar).join('')}</div>` : ''}
  ${f.foreign_daily?.length ? `<div class="card"><div class="h" style="font-size:18px">Foreign flow, pichle ${f.foreign_daily.length} din</div><div class="small mut">${esc(f.foreign_daily[f.foreign_daily.length - 1][0])} · <b class="${cls(f.foreign_daily[f.foreign_daily.length - 1][1])}">${sgn(f.foreign_daily[f.foreign_daily.length - 1][1], 1)} cr</b></div>${barsChart(f.foreign_daily)}</div>` : ''}
  ${fsec.length ? `<div class="card"><div class="sb"><div class="h" style="font-size:18px">Foreign paisa sector-wise</div><span class="tiny mut">is mahine</span></div><div class="list">${fsec.map(([s, v]) => `<div class="li" style="cursor:default"><span>${esc(s)}</span><b class="${cls(v)}">${sgn(v, 1)} cr</b></div>`).join('')}</div></div>` : ''}
  <div class="card" style="padding:12px"><div class="b small" style="margin-bottom:8px">Sector × client (5 din, Rs crore)</div>${secs.length ? `<div class="heat"><div></div>${clients.map(c => `<div class="tiny mut" style="text-align:center">${c === 'Funds' ? 'M. Funds' : c === 'Individuals' ? 'Indiv.' : c}</div>`).join('')}${secs.map(s => `<div class="small b">${esc(s)}</div>${clients.map(c => cell(grid[s][c])).join('')}`).join('')}</div>` : '<div class="empty">Data ka intezar.</div>'}</div>
  <div class="h" style="font-size:16px">Live ghair-mamooli volume</div>
  ${unusual.map(x => `<a class="card" href="#/stock/${x.s}" style="padding:12px"><div class="sb"><div class="b">${x.s}</div><div class="tiny b ${x.pct >= 0 ? 'up' : 'dn'}">${x.pct >= 0 ? 'Bari khareed ka imkaan' : 'Bari selling'}</div></div><div class="small sub" style="margin-top:4px">Volume ${n2(x.x, 1)}x · ${px(x.s, x.p)} (${sgn(x.pct)}%) · ${esc(U(x.s)?.sector || '')}</div></a>`).join('') || '<div class="card empty">Abhi koi ghair-mamooli volume nahi.</div>'}
  <div class="tiny mut" style="line-height:1.5">NCCPL data sector level par hota hai. Kis company mein institution aaya, yeh andaza sector flow + volume se lagaya jata hai.</div></div>`;
}

const SCR_PRESETS = { 'Long term': { score: 60, nopump: true, sort: 'score' }, 'Dividend': { dy: 6, sort: 'dy' }, 'Undervalued': { gap: 15, sort: 'gap' }, 'Penny': { pmax: 20, sort: 'score' }, 'Swing': { trend: 'up', near: 1, sort: 'near' }, 'Pump risk': { pump: 1, sort: 'pump' } };
function vScreener() {
  const uni = S.d.universe || {}, F = S.ui.scr, sh = S.set.shariah_only, q = (F.q || '').toUpperCase();
  let rows = Object.entries(uni).map(([s, u]) => ({ s, u })).filter(r => r.u.score);
  const P = v => v === '' || v === undefined || v === null ? null : +v;
  rows = rows.filter(({ s, u }) => (!sh || u.shariah) && (!q || s.includes(q) || (u.name || '').toUpperCase().includes(q)) && (!F.sector || u.sector === F.sector)
    && (P(F.pmin) === null || (price(s) || u.price) >= P(F.pmin)) && (P(F.pmax) === null || (price(s) || u.price) <= P(F.pmax)) && (P(F.pe) === null || ((u.pe || 0) > 0 && u.pe <= P(F.pe)))
    && (P(F.dy) === null || (u.dy || 0) >= P(F.dy)) && (P(F.score) === null || u.score.total >= P(F.score)) && (!F.trend || u.snap.trend === F.trend)
    && (P(F.gap) === null || (u.fv.gap || -99) >= P(F.gap)) && (!F.nopump || u.pump.level !== 'high') && (!F.pump || u.pump.score >= 30)
    && (!F.near || (u.snap.hh55 && (price(s) || u.price) >= 0.96 * u.snap.hh55)));
  const key = { score: r => r.u.score.total, dy: r => r.u.dy || 0, gap: r => r.u.fv.gap || -99, pump: r => r.u.pump.score, near: r => -Math.abs((r.u.snap.close || 0) / (r.u.snap.hh55 || 1) - 1), pct: r => dayPct(r.s) || 0, pe: r => -(r.u.pe > 0 ? r.u.pe : 999) }[F.sort || 'score'];
  rows.sort((a, b) => key(b) - key(a)); rows = rows.slice(0, 60);
  const extra = q ? Object.entries(S.d.symbols || {}).filter(([s, v]) => !uni[s] && (s.includes(q) || String(v[0]).toUpperCase().includes(q))).slice(0, 15) : [];
  return `${header('Screener', `<button class="iconbtn" data-act="scrFilters" aria-label="Filters">${svg('filter', 18)}</button>`)}<div class="col">
  <label class="field" style="margin-top:-4px"><span class="tiny">Share dhoondein (saare 1,000+ listed)</span><input id="q" value="${esc(F.q || '')}" placeholder="Symbol ya naam" autocomplete="off"></label>
  <div class="chips">${Object.keys(SCR_PRESETS).map(c => `<button class="chip" data-act="preset" data-v="${c}">${c}</button>`).join('')}${S.filters.map((f, i) => `<button class="chip on" data-act="loadFilter" data-i="${i}">★ ${esc(f.name)}</button>`).join('')}</div>
  <div class="tiny mut">${rows.length} shares · sort: ${esc(F.sort || 'score')}${F.sector ? ' · ' + esc(F.sector) : ''}${sh ? ' · Shariah' : ''} · <a href="#" data-act="scrReset" style="color:var(--or2)">reset</a></div>
  <div class="card list" style="padding:4px 14px">${rows.map(r => `<a class="li" href="#/stock/${r.s}"><div style="min-width:0"><div class="b" style="font-size:14px">${r.s} ${r.u.shariah ? '<span class="tiny up" style="font-weight:600">Shariah ✓</span>' : ''}</div><div class="tiny mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.u.sector)} · P/E ${n2(r.u.pe, 1)} · div ${n2(r.u.dy, 1)}% · FV ${sgn(r.u.fv.gap, 0)}%</div></div>
   <div style="text-align:right"><div class="small b">${px(r.s, price(r.s) || r.u.price)}</div><div class="tiny ${F.sort === 'pump' ? 'yl' : 'up'}">${F.sort === 'pump' ? '⚠ ' + r.u.pump.score : 'Score ' + r.u.score.total}</div></div></a>`).join('') || '<div class="empty">Is filter mein koi share nahi.</div>'}</div>
  ${extra.length ? `<div class="small mut">Baqi listed shares:</div><div class="card list" style="padding:4px 14px">${extra.map(([s, v]) => `<a class="li" href="#/stock/${s}"><div><div class="b">${s}</div><div class="tiny mut">${esc(v[0])} · ${esc(v[1])}</div></div><span class="small">${n2(price(s))}</span></a>`).join('')}</div>` : ''}</div>`;
}
function filterSheet() {
  const F = S.ui.scr, uni = S.d.universe || {}, sectors = [...new Set(Object.values(uni).map(u => u.sector))].sort();
  const inp = (k, l, ph) => `<label class="field">${l}<input name="${k}" type="number" step="any" value="${esc(F[k] ?? '')}" placeholder="${ph}"></label>`;
  modal(`<div class="h" style="font-size:18px;margin-bottom:10px">Filters</div><form id="ff" class="col">
  <label class="field">Sector<select name="sector"><option value="">Sab</option>${sectors.map(s => `<option ${F.sector === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
  <div class="grid2">${inp('pmin', 'Price min', '0')}${inp('pmax', 'Price max', '∞')}${inp('pe', 'P/E max', 'e.g. 10')}${inp('dy', 'Dividend % min', 'e.g. 6')}${inp('score', 'Score min', 'e.g. 60')}${inp('gap', 'Fair value discount % min', 'e.g. 15')}</div>
  <div class="grid2"><label class="field">Trend<select name="trend"><option value="">Koi bhi</option>${['up', 'side', 'down'].map(t => `<option ${F.trend === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <label class="field">Sort<select name="sort">${[['score', 'Score'], ['dy', 'Dividend'], ['gap', 'Sasta (FV)'], ['pct', 'Aaj ki tezi'], ['pe', 'Kam P/E'], ['near', 'Breakout ke qareeb'], ['pump', 'Pump risk']].map(([k, l]) => `<option value="${k}" ${F.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <label class="switch"><span>Pump wale share chhupao</span><input type="checkbox" name="nopump" ${F.nopump ? 'checked' : ''}></label>
  <label class="switch"><span>Sirf 55-din high ke qareeb</span><input type="checkbox" name="near" ${F.near ? 'checked' : ''}></label>
  <label class="field">Is filter ko naam de kar save karein (optional)<input name="fname" placeholder="e.g. Mera dividend filter"></label>
  <button class="btn">Lagao</button></form>`, m => {
    $('#ff', m).onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); const nf = { q: F.q };
      ['sector', 'pmin', 'pmax', 'pe', 'dy', 'score', 'gap', 'trend', 'sort'].forEach(k => nf[k] = f.get(k)); nf.nopump = !!f.get('nopump'); nf.near = !!f.get('near');
      S.ui.scr = nf; const nm = (f.get('fname') || '').trim(); if (nm) { S.filters.push({ name: nm, f: nf }); saveAll(); } closeModal(); render(); };
  });
}

function vNight() {
  const r = S.d.reports || {}, news = (S.d.news || []).slice(0, 15), p = r.plan || {}, sc = p.scenarios || {};
  const scBar = sc.up !== undefined ? `<div class="sc-bar" style="margin-top:8px"><div style="width:${sc.up}%;background:var(--up)"></div><div style="width:${sc.flat}%;background:#5B6070"></div><div style="width:${sc.down}%;background:var(--dn)"></div></div><div class="sb tiny" style="margin-top:4px"><span class="up">Tezi ${sc.up}%</span><span class="mut">Normal ${sc.flat}%</span><span class="dn">Mandi ${sc.down}%</span></div>` : '';
  const chk = p.checked ? `<div class="tiny ${p.checked.hit ? 'up' : 'dn'}" style="margin-top:6px">Natija: market ${p.checked.actual} (${sgn(p.checked.pct)}%) · plan ${p.checked.hit ? 'sahi' : 'ghalat'} nikla</div>` : '';
  const acc = S.d.signals?.stats?.plan;
  return `${backHeader('🌙 Night Desk', '')}<div class="col">
  <div class="card ai"><div class="sb"><div class="lbl">KAL KA PLAN ${p.for ? '· ' + p.for : ''}</div><span class="tiny mut">${ago(p.t)}</span></div>${scBar}<div class="txt" style="margin-top:8px">${esc(md(p.text || 'Plan raat ~8:30 ke baad banta hai.'))}</div>${chk}${acc?.n ? `<div class="tiny mut" style="margin-top:6px">Plan accuracy: ${acc.win}% (${acc.n} din)</div>` : ''}</div>
  ${p.hot ? `<div class="grid2"><div class="card"><div class="tiny mut">Dauray ga (imkaan)</div><div class="b small up" style="margin-top:4px">${p.hot.map(esc).join(', ')}</div></div><div class="card"><div class="tiny mut">Kamzor</div><div class="b small dn" style="margin-top:4px">${(p.cold || []).map(esc).join(', ')}</div></div></div>` : ''}
  ${(p.watch || []).length ? `<div class="card"><div class="b small">Watchlist</div><div class="list" style="margin-top:4px">${p.watch.map(w => `<a class="li" href="#/stock/${w.sym}"><div><div class="b">${w.sym}</div><div class="tiny mut">${esc(w.why)}</div></div><div class="tiny" style="text-align:right">Entry ${esc(w.entry)}<br><span class="dn">SL ${n2(w.sl)}</span></div></a>`).join('')}</div></div>` : ''}
  ${r.premarket ? `<div class="card ai"><div class="lbl">☀️ PRE-MARKET · ${ago(r.premarket.t)}</div><div class="txt">${esc(md(r.premarket.text))}</div></div>` : ''}
  ${r.closing ? `<div class="card ai"><div class="lbl">📊 CLOSING REPORT · ${r.closing.date}</div><div class="txt">${esc(md(r.closing.text))}</div></div>` : ''}
  ${(r.night || []).slice(0, 2).map(x => `<div class="card ai"><div class="lbl">📰 NEWS KA ASAR · ${ago(x.t)}</div><div class="txt">${esc(md(x.text))}</div></div>`).join('')}
  <div class="h" style="font-size:16px">Taaza news</div>
  <div class="card list" style="padding:4px 14px">${news.map(x => `<a class="li" href="${esc(x.link)}" target="_blank" rel="noopener"><div style="min-width:0"><div class="small" style="line-height:1.4">${esc(x.title)}</div><div class="tiny mut" style="margin-top:3px">${esc(x.src)} · ${ago(x.t)}${x.sectors?.length ? ' · ' + x.sectors.map(esc).join(', ') : ''}${x.symbols?.length ? ' · ' + x.symbols.join(', ') : ''}</div></div><span class="b ${x.dir === 'up' ? 'up' : x.dir === 'down' ? 'dn' : 'mut'}">${x.dir === 'up' ? '⬆' : x.dir === 'down' ? '⬇' : '•'}</span></a>`).join('') || '<div class="empty">News ka intezar.</div>'}</div>
  ${r.weekly ? `<div class="card ai"><div class="lbl">🗓️ HAFTE KA REVIEW</div><div class="txt">${esc(md(r.weekly.text))}</div></div>` : ''}</div>`;
}

function vReport() {
  const s = S.d.signals || {}, st = s.stats || {}, rec = (s.recent || []).slice().reverse();
  const box = (k, l, note) => { const x = st[k] || {}; return `<div class="card"><div class="sb"><div class="b">${l}</div><span class="tiny mut">${note}</span></div><div class="grid3" style="margin-top:8px"><div class="stat"><div class="l">Band hue</div><div class="v">${x.n || 0}</div></div><div class="stat"><div class="l">Win rate</div><div class="v">${x.win ?? '–'}%</div></div><div class="stat"><div class="l">Avg / trade</div><div class="v ${cls(x.avg)}">${x.avg != null ? sgn(x.avg) + '%' : '–'}</div></div></div></div>`; };
  return `${backHeader('📋 Signal report', 'Live record: har signal ka natija')}<div class="col">
  <div class="card small sub" style="line-height:1.55">Backtest (2016–2026): Swing ~46% win, +1.23%/trade (kharche ke baad). Intraday: loss (Test Mode). Momentum: naya, live record ban raha hai.</div>
  ${box('swing', 'Swing', 'Live alerts')}${box('momentum', 'Momentum ⚡', 'High risk')}${box('intraday', 'Intraday', 'Test Mode')}${box('plan', 'Kal ka plan', 'Direction')}
  <div class="card list" style="padding:4px 14px">${rec.map(t => `<div class="li"><div><div class="b small">${t.sym} · ${t.type}</div><div class="tiny mut">${t.date} → ${t.closed || ''}${t.entry ? ` · ${n2(t.entry)} → ${n2(t.exit)}` : ''}</div></div><span class="tag ${t.status === 'win' ? 't-buy' : 't-sell'}">${t.status === 'win' ? 'WIN' : 'LOSS'} ${t.pnl ? sgn(t.pnl) + '%' : ''}</span></div>`).join('') || '<div class="empty">Abhi koi signal band nahi hua.</div>'}</div>
  <button class="btn ghost" data-act="exportCSV" data-w="signals">Signals record CSV mein nikalo</button></div>`;
}

function vChat() {
  const msgs = S.ui.chat;
  return `${backHeader('Phoenix AI', S.set.gemini_key ? 'Aap ki holdings aur market data ke saath' : 'Settings mein Gemini key daalein')}<div class="col">
  <div class="card ai col" style="gap:8px;min-height:260px">${msgs.length ? msgs.map(m => `<div class="msg ${m.r}">${esc(m.t)}</div>`).join('') : '<div class="small sub">Misaal: "Meri holdings mein sab se kamzor kaun?" · "MLCF mein average karun?" · "Kal ka plan aasaan alfaz mein"</div>'}</div>
  <form id="cf" class="row"><label for="ask" style="position:absolute;width:1px;height:1px;overflow:hidden">Sawal</label><input id="ask" placeholder="Sawal likhein…" style="flex:1;min-height:44px;border-radius:12px;border:1px solid var(--aib);background:#0F0C0A;color:var(--tx);padding:0 12px" autocomplete="off">
  <button class="btn" aria-label="Send" style="width:48px;padding:0">${svg('send', 18, '#1A0E04')}</button></form>
  ${msgs.length ? '<button class="btn ghost sm" data-act="clearChat">Chat saaf karo</button>' : ''}</div>`;
}

function vSettings() {
  const s = S.set, fb = !!CFG.firebase?.apiKey;
  return `${backHeader('Settings')}<div class="col">
  <div class="card col"><div class="b small">🔐 Account aur cloud sync</div>
  ${!fb ? '<div class="small sub">Firebase config nahi.</div>' : S.user ? `<div class="small">Login: <b>${esc(S.user.email)}</b> · holdings, trades, journal cloud mein</div><button class="btn ghost sm" data-act="logout">Logout</button>` :
   `<div class="tiny mut" style="line-height:1.5">Pehli dafa: email aur naya password daal kar <b>Naya account</b> dabayen. Tablet par baad mein sirf <b>Login</b>.</div><form id="lf" class="col"><label class="field">Email<input name="e" type="email" autocomplete="username" required value="${esc(CFG.loginEmail || '')}"></label><label class="field">Password<input name="p" type="password" autocomplete="current-password" required minlength="6"></label><div class="row"><button class="btn" style="flex:1">Login</button><button class="btn ghost" type="button" data-act="signup">Naya account</button></div></form>`}</div>
  <div class="card col"><div class="b small">Alerts (robot)</div>
  <label class="field">Kitne alerts<select id="s_alert"><option value="all" ${s.alert_level === 'all' ? 'selected' : ''}>Sab</option><option value="important" ${s.alert_level === 'important' ? 'selected' : ''}>Sirf ahem</option><option value="holdings" ${s.alert_level === 'holdings' ? 'selected' : ''}>Sirf meri holdings</option></select></label>
  <div class="grid2"><label class="field">Quiet hours shuru<input id="s_qs" type="time" value="${s.quiet_start}"></label><label class="field">Khatam<input id="s_qe" type="time" value="${s.quiet_end}"></label></div>
  <label class="switch"><span>Intraday (test) alerts bhi bhejo</span><input type="checkbox" id="s_intra" ${s.intraday_push ? 'checked' : ''}></label>
  <label class="switch"><span>Sirf Shariah compliant</span><input type="checkbox" id="s_sh" ${s.shariah_only ? 'checked' : ''}></label></div>
  <div class="card col"><div class="b small">Hisaab</div><div class="grid2"><label class="field">Fee per side %<input id="s_fee" type="number" step="0.01" value="${s.fee}"></label><label class="field">CGT %<input id="s_cgt" type="number" step="0.5" value="${s.cgt}"></label>
  <label class="field">Dividend tax %<input id="s_wht" type="number" step="0.5" value="${s.wht}"></label><label class="field">Recovery budget (Rs)<input id="s_bud" type="number" step="5000" value="${s.avg_budget}"></label>
  <label class="field">Ek share max %<input id="s_ms" type="number" value="${s.max_stock}"></label><label class="field">Ek sector max %<input id="s_mx" type="number" value="${s.max_sector}"></label></div>
  <label class="field">Cash balance broker mein (Rs, Net worth ke liye)<input id="s_cash" type="number" step="100" value="${s.cash || 0}"></label></div>
  <label class="switch"><span>Stocks list mein Bid/Ask aur Lock limits dikhao</span><input type="checkbox" id="s_det" ${s.details2 ? 'checked' : ''}></label>
  <div><label class="switch"><span>Dividend par Zakat katti hai (CZ-50 jama nahi)</span><input type="checkbox" id="s_zak" ${s.zakat ? 'checked' : ''}></label></div>
  <div class="card col"><div class="b small">AI (Google Gemini)</div><label class="field">API key (sirf is device par)<input id="s_key" type="password" value="${esc(s.gemini_key)}" placeholder="AIza…" autocomplete="off"></label><label class="field">Model (khali = auto)<input id="s_model" value="${esc(s.gemini_model)}" placeholder="gemini-3.5-flash-lite"></label></div>
  <button class="btn" data-act="saveSettings">Settings save karo</button>
  <div class="card col"><div class="b small">📤 Data export / backup</div><div class="grid2"><button class="btn ghost sm" data-act="exportCSV" data-w="holdings">Holdings CSV</button><button class="btn ghost sm" data-act="exportCSV" data-w="journal">Journal CSV</button><button class="btn ghost sm" data-act="exportCSV" data-w="signals">Signals CSV</button><button class="btn ghost sm" data-act="backup">Poora backup</button></div>
  <label class="btn ghost sm" style="display:flex;align-items:center;justify-content:center">Backup wapas daalo<input type="file" id="restore" accept="application/json" style="display:none"></label></div>
  ${!S.user ? `<div class="card col"><div class="b small">Robot ke liye copy (agar login nahi)</div><div class="tiny mut" style="line-height:1.5">GitHub secret <b>PHOENIX_HOLDINGS</b> mein paste karein. Login kar liya to iski zaroorat nahi.</div><button class="btn ghost sm" data-act="copyRobot">JSON copy karo</button></div>` : ''}
  <div class="tiny mut">Robot ${S.d.meta?.updated ? ago(S.d.meta.updated) + ' pehle chala' : 'abhi nahi chala'} · holdings: ${esc(S.d.meta?.holdings_source || '–')} (${S.d.meta?.holdings_count ?? '–'}) · live: ${S.live?.t ? ago(S.live.t) + ' pehle' : '–'}</div></div>`;
}

// ---------------------------------------------------------------- export
function download(name, text, type = 'text/csv') {
  const b = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const csv = (rows, cols) => [cols.join(','), ...rows.map(r => cols.map(c => { const v = r[c] ?? ''; return /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v; }).join(','))].join('\n');
function exportCSV(w) {
  if (w === 'holdings') download(`phoenix-holdings-${today()}.csv`, csv(S.holdings.map(h => { const x = holdingView(h); return { ...h, price: x.p, pl_pct: x.plPct?.toFixed(2), value: Math.round(x.val || 0), sector: x.u.sector, health: x.health }; }), ['symbol', 'type', 'qty', 'avg', 'date', 'sl', 'tp1', 'tp2', 'valid_until', 'price', 'pl_pct', 'value', 'sector', 'health']));
  if (w === 'journal') download(`phoenix-journal-${today()}.csv`, csv(S.journal, ['symbol', 'type', 'qty', 'buy', 'sell', 'date_in', 'date_out', 'pnl', 'pnl_pct', 'note']));
  if (w === 'signals') download(`phoenix-signals-${today()}.csv`, csv(S.d.signals?.recent || [], ['type', 'sym', 'date', 'closed', 'entry', 'exit', 'pnl', 'status', 'days']));
}

// ---------------------------------------------------------------- router
// ---------------------------------------------------------- dividend tab
function divInfo(sym) {
  const dv = S.d.dividends || {}, c = (dv.companies || {})[sym] || null, u = U(sym), q = Q(sym) || {};
  const p = q.p ?? c?.price ?? u?.price ?? null;
  const yr = c ? Object.entries(c.yearly_rs || {}).sort((a, b) => a[0] - b[0]) : [];
  const now = Date.now(), cash = (c?.history || []).filter(r => r.kind === 'cash' && r.rs).map(r => ({ rs: r.rs, t: Date.parse(r.announced) })).filter(r => !isNaN(r.t));
  const sumIn = (from, to) => cash.filter(r => now - r.t >= from * 864e5 && now - r.t < to * 864e5).reduce((a, r) => a + r.rs, 0);
  const ttm = sumIn(0, 365), prev = sumIn(365, 730);
  const lastYr = ttm || (yr.length ? yr[yr.length - 1][1] : null);
  const eps = c?.eps != null && !isNaN(+c.eps) ? +c.eps : null;
  const payout = eps && eps > 0 && lastYr ? lastYr / eps : null;
  const growth = ttm && prev ? (ttm / prev - 1) * 100 : null;
  const dy = p && lastYr ? lastYr / p * 100 : (c?.dy ?? u?.dy ?? null);
  const epsG = (S.comp[sym]?.eps_growth) ?? null;
  const years = yr.length;
  return { c, u, q, p, yr, last5: yr, lastYr, eps, payout, growth, dy, epsG, years, ttm, prev };
}
function divScore(sym) {
  const x = divInfo(sym); if (!x.c || !x.dy) return null;
  let sc = Math.min(x.dy, 14) * 4 + Math.min(x.years, 3) * 8;
  if (x.payout != null) sc += x.payout < 0.8 ? 10 : x.payout > 1 ? -15 : 0;
  if (x.growth != null) sc += x.growth >= 0 ? 6 : -6;
  if (x.dy > 16) sc -= 15;
  if ((x.u?.snap?.trend) === 'down') sc -= 6;
  return Math.round(sc);
}
function netRs(rs) { return rs * (1 - S.set.wht / 100) * (S.set.zakat ? 0.975 : 1); }
function daysTo(d) { if (!d) return null; return Math.round((new Date(d + 'T00:00:00+05:00') - new Date(today() + 'T00:00:00+05:00')) / 864e5); }
function divCard(r) {
  const own = S.holdings.filter(h => h.symbol === r.sym).reduce((a, h) => a + h.qty, 0);
  const p = Q(r.sym)?.p ?? r.price, n = daysTo(r.last_buy);
  const cash = r.kind === 'cash' && r.rs;
  return `<div class="card" data-go="#/div/${r.sym}" role="link" tabindex="0" style="cursor:pointer">
  <div class="sb"><div class="row" style="gap:10px">${avatar(r.sym, 1)}<div><div class="b" style="font-size:17px">${r.sym}${U(r.sym)?.shariah ? ' <span class="tiny up">☪</span>' : ''}</div><div class="tiny mut">${esc(r.name || '')}</div></div></div>
   <div style="text-align:right">${cash ? `<div class="h up" style="font-size:22px">Rs ${n2(r.rs)}</div><div class="tiny mut">${r.pct}% ${r.final ? 'final' : 'interim'}${r.face_guess ? ' · face Rs10 andaza' : ''}</div>` : `<div class="h yl" style="font-size:20px">${r.pct}% ${r.kind}</div>`}</div></div>
  <div class="grid3" style="margin-top:10px"><div class="stat"><div class="l">Aakhri khareed</div><div class="v ${n != null && n <= 2 ? 'yl' : ''}">${esc(r.last_buy || '–')}</div></div><div class="stat"><div class="l">Ex-date</div><div class="v">${esc(r.ex_date || '–')}</div></div><div class="stat"><div class="l">Book closure</div><div class="v">${esc(r.bc_start || '–')}</div></div></div>
  <div class="sb small" style="margin-top:10px"><span>${n != null ? (n < 0 ? '<span class="mut">Khareed ka waqt guzar gaya</span>' : `⏳ <b class="${n <= 2 ? 'yl' : ''}">${n === 0 ? 'Aaj aakhri din' : n + ' din baqi'}</b>`) : ''}</span>
   <span>${cash && p ? `Price ${n2(p)} · yield <b class="up">${n2(r.rs / p * 100, 1)}%</b>` : ''}</span></div>
  ${cash ? `<div class="tiny sub" style="margin-top:4px">Tax${S.set.zakat ? ' + zakat' : ''} ke baad ~Rs ${n2(netRs(r.rs))}/share${own ? ` · <b class="up">Aap ko ~Rs ${n0(netRs(r.rs) * own)}</b>` : ''} · Paisa ~book closure ke 2–3 hafte baad</div>` : ''}
  <div class="small teal b" style="margin-top:8px">Poora analysis ›</div></div>`;
}
function vDiv() {
  const d = S.d.dividends || {}, tab = S.ui.divTab || 'upcoming', sh = S.set.shariah_only, t0 = today();
  const tabs = [['upcoming', 'Aane wale'], ['best', 'Behtareen'], ['mine', 'Meri income'], ['cal', 'Calendar']];
  const filt = a => a.filter(r => !sh || U(r.sym)?.shariah);
  let body = '';
  if (tab === 'upcoming') {
    const up = filt((d.upcoming || []).filter(r => !r.last_buy || r.last_buy >= t0));
    const done = filt((d.upcoming || []).filter(r => r.last_buy && r.last_buy < t0));
    body = (up.map(divCard).join('') || '<div class="card empty">Abhi koi aane wala dividend nahi. Naya announce hote hi yahan aa jayega aur alert bhi aayega.</div>')
      + (filt(d.actions || []).length ? `<div class="h" style="font-size:16px">Bonus / Right shares</div>${filt(d.actions).map(r => `<a class="card small" href="#/div/${r.sym}"><b>${r.sym}</b> · ${r.pct}% ${r.kind} · aakhri khareed ${esc(r.last_buy || '-')} · book closure ${esc(r.bc_start || '-')}</a>`).join('')}` : '')
      + (done.length ? `<div class="tiny mut">Khareed ka waqt guzar gaya (book closure baqi): ${done.map(r => r.sym).join(', ')}</div>` : '');
  } else if (tab === 'best') {
    const rows = Object.keys(d.companies || {}).filter(s => !sh || U(s)?.shariah).map(s => ({ s, sc: divScore(s), x: divInfo(s) })).filter(r => r.sc != null).sort((a, b) => b.sc - a.sc).slice(0, 40);
    body = `<div class="card small sub" style="line-height:1.5">Ranking: yield, pichle 5 saal mein kitni dafa diya, munafe ke muqable dividend (payout), barhotri, aur trend. Bohot zyada yield (16%+) ko "trap" ka khatra maan kar number kam kiya jata hai.</div>
    <div class="card list" style="padding:2px 14px">${rows.map((r, i) => `<a class="li" href="#/div/${r.s}"><div class="row" style="gap:10px"><span class="mut b" style="width:20px">${i + 1}</span>${avatar(r.s, 1)}<div><div class="b">${r.s} ${r.x.dy > 16 ? '<span class="tag t-warn">trap?</span>' : ''}</div><div class="tiny mut">${esc(r.x.c.pattern || '?')} · ${r.x.years} saal ka record · ${r.x.payout != null ? 'payout ' + n0(r.x.payout * 100) + '%' : ''}</div></div></div><div style="text-align:right"><div class="b up">${n2(r.x.dy, 1)}%</div><div class="tiny mut">Rs ${n2(r.x.lastYr)}/saal</div></div></a>`).join('') || '<div class="empty">Data aa raha hai (robot company pages parh raha hai).</div>'}</div>`;
  } else if (tab === 'mine') {
    let year = 0; const rows = S.holdings.map(h => { const x = divInfo(h.symbol); if (!x.lastYr) return null; year += netRs(x.lastYr) * h.qty; return { h, x }; }).filter(Boolean);
    body = `<div class="card"><div class="tiny mut">SAALANA DIVIDEND INCOME (andaza, tax ke baad)</div><div class="h up" style="font-size:28px">Rs ${n0(year)}</div><div class="tiny mut">Har mahine ~Rs ${n0(year / 12)} · tax ${S.set.wht}%${S.set.zakat ? ' + zakat 2.5%' : ''}</div></div>
    <div class="card list" style="padding:2px 14px">${rows.map(r => `<a class="li" href="#/div/${r.h.symbol}"><div><div class="b">${r.h.symbol}</div><div class="tiny mut">${esc(r.x.c.pattern || '?')} · pichle saal Rs ${n2(r.x.lastYr)}/share${r.x.c.next_est ? ' · agla ~' + r.x.c.next_est.month : ''}</div></div><div class="b up">Rs ${n0(netRs(r.x.lastYr) * r.h.qty)}</div></a>`).join('') || '<div class="empty">Aap ki holdings ka dividend data abhi nahi mila.</div>'}</div>`;
  } else {
    const ev = []; Object.entries(d.companies || {}).forEach(([s, c]) => { if (sh && !U(s)?.shariah) return; if (c.next_est) ev.push({ m: c.next_est.month, s, rs: c.next_est.rs, est: 1 }); });
    filt(d.upcoming || []).forEach(r => r.bc_start && ev.push({ m: r.bc_start.slice(0, 7), s: r.sym, rs: r.rs }));
    const by = {}; ev.forEach(e => (by[e.m] = by[e.m] || []).push(e));
    body = Object.keys(by).sort().filter(m => m >= t0.slice(0, 7)).slice(0, 12).map(m => `<div class="card"><div class="b small">${new Date(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div><div class="chips" style="margin-top:6px">${by[m].map(e => `<a class="pill" href="#/div/${e.s}">${e.s} ${e.rs ? 'Rs ' + n2(e.rs) : ''}${e.est ? ' ~' : ''}</a>`).join('')}</div></div>`).join('') || '<div class="card empty">Data aa raha hai.</div>';
    body += '<div class="tiny mut">~ = pichle saal ke pattern se andaza</div>';
  }
  return `<div class="col"><div class="sb"><h1>💰 Dividend</h1><span class="tiny mut">${d.t ? ago(d.t) + ' pehle' : ''}</span></div>
  <div class="ul">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="divtab" data-v="${k}">${l}</button>`).join('')}</div>${body}
  <div class="tiny mut" style="line-height:1.5">Ex-date se ek din pehle tak khareedne par hi dividend milta hai (aakhri khareed). Ex-date par price aksar dividend jitni gir jati hai.</div></div>`;
}
function vDivStock(sym) {
  const x = divInfo(sym), dv = S.d.dividends || {}, rows = [...(dv.upcoming || []), ...(dv.actions || [])].filter(r => r.sym === sym);
  if (S.comp[sym] === undefined) comp(sym).then(() => location.hash === `#/div/${sym}` && render());
  if (S.hist[sym] === undefined) hist(sym).then(() => location.hash === `#/div/${sym}` && render());
  const up = rows.find(r => r.kind === 'cash' && r.rs), sn = x.u?.snap || {}, fv = x.u?.fv || {};
  const p = x.p, n = 100 * Math.max(1, Math.round((S.set.avg_budget || 100000) / (p || 1) / 100));
  const qty = p ? Math.floor((S.set.avg_budget || 100000) / p) : 0;
  // past ex-date behaviour from price history
  let exHist = [];
  const h = S.hist[sym];
  if (h && x.c) (x.c.history || []).filter(r => r.ex_date && r.kind === 'cash').slice(0, 5).forEach(r => {
    const i = h.d.findIndex(d => d >= r.ex_date); if (i < 1) return;
    const before = h.c[i - 1], at = h.c[i], j = Math.min(h.c.length - 1, i + 10), after = h.c[j];
    exHist.push({ ex: r.ex_date, rs: r.rs, drop: (at / before - 1) * 100, rec: (after / before - 1) * 100 });
  });
  const entryLo = Math.max(sn.support || 0, p ? p * 0.96 : 0), entryHi = p;
  const checks = [
    ['Dividend lagataar', x.years ? x.years >= 2 : null, x.years ? `PSX record ke ${x.years} saal mein har saal diya` : 'record nahi'],
    ['Munafe se zyada nahi', x.payout != null ? x.payout <= 0.9 : null, x.payout != null ? `kamai ka ${n0(x.payout * 100)}% dividend mein` : 'EPS data nahi'],
    ['Dividend barh raha', x.growth != null ? x.growth >= 0 : null, x.growth != null ? `pichle 12 mahine Rs ${n2(x.ttm)} vs us se pehle Rs ${n2(x.prev)} (${sgn(x.growth, 0)}%)` : '–'],
    ['Company ki kamai', x.epsG != null ? x.epsG >= 0 : null, x.epsG != null ? `EPS ${sgn(x.epsG, 0)}%` : '–'],
    ['Trap nahi', x.dy != null ? x.dy <= 16 : null, x.dy != null ? `yield ${n2(x.dy, 1)}%` : '–'],
    ['Price ka trend', sn.trend ? sn.trend !== 'down' : null, { up: 'upar', down: 'neeche', side: 'range mein' }[sn.trend] || '–'],
  ];
  const good = checks.filter(c => c[1] === true).length, bad = checks.filter(c => c[1] === false).length;
  const verdict = good >= 4 && bad <= 1 ? ['v-avg', 'ACHHA DIVIDEND SHARE: rakhne ke liye munasib'] : bad >= 3 ? ['v-cut', 'EHTIYAT: dividend chalte rehne par shak'] : ['v-hold', 'THEEK: shartein milijuli'];
  const cap = up && qty ? (() => { const net = netRs(up.rs) * qty, cost = qty * p, drop = qty * up.rs; return { net, cost, drop, res: net - drop }; })() : null;
  return `${backHeader(`💰 ${sym}`, esc(x.u?.name || SYMINFO(sym)?.[0] || ''))}<div class="col">
  <div class="card"><div class="sb"><div><div class="tiny mut">PRICE</div><div class="h num" style="font-size:26px">${px(sym, p)}</div><div class="small ${cls(x.q.ch)}">${x.q.pct != null ? sgn(x.q.pct) + '%' : ''}</div></div>
   <div style="text-align:right"><div class="tiny mut">PICHLE 12 MAHINE</div><div class="h up" style="font-size:22px">${x.lastYr ? 'Rs ' + n2(x.lastYr) : '–'}</div><div class="small">yield <b class="up">${x.dy != null ? n2(x.dy, 1) + '%' : '–'}</b> · ${esc(x.c?.pattern || '?')}</div></div></div>
   <div class="verdict ${verdict[0]}" style="margin-top:10px">${verdict[1]}</div></div>
  ${up ? `<div class="card" style="border-color:#1F4A37"><div class="b">📅 Aane wala dividend</div>
   <div class="grid2" style="margin-top:8px"><div class="stat"><div class="l">Dividend</div><div class="v up">Rs ${n2(up.rs)} (${up.pct}%)</div></div><div class="stat"><div class="l">Tax ke baad</div><div class="v">Rs ${n2(netRs(up.rs))}</div></div>
   <div class="stat"><div class="l">Aakhri khareed</div><div class="v yl">${esc(up.last_buy)} <span class="tiny">(${daysTo(up.last_buy)} din)</span></div></div><div class="stat"><div class="l">Ex-date</div><div class="v">${esc(up.ex_date)}</div></div>
   <div class="stat"><div class="l">Book closure</div><div class="v">${esc(up.bc_start)} – ${esc(up.bc_end || '')}</div></div><div class="stat"><div class="l">Paisa kab</div><div class="v">~2–3 hafte baad</div></div></div></div>` :
   rows.length ? `<div class="card small"><b>${rows.map(r => `${r.pct}% ${r.kind}`).join(', ')}</b> · aakhri khareed ${esc(rows[0].last_buy || '-')}</div>` : `<div class="card small sub">Abhi koi naya dividend announce nahi.${x.c?.next_est ? ` Pichle pattern se agla ~<b>${x.c.next_est.month}</b> mein, takreeban Rs ${n2(x.c.next_est.rs)}.` : ''}</div>`}
  ${p ? `<div class="card"><div class="b">🎯 Entry plan</div><div class="small sub" style="line-height:1.6;margin-top:6px">
   Behtar entry: <b>Rs ${n2(entryLo)} – ${n2(entryHi)}</b>${sn.support ? ` (support ${n2(sn.support)})` : ''}.${fv.fv ? ` Fair value andaza <b>${n2(fv.fv)}</b> (${fv.gap >= 0 ? fv.gap + '% sasta' : -fv.gap + '% mehnga'}).` : ''}
   ${up ? `<br>Dividend lene ke liye <b>${esc(up.last_buy)}</b> tak khareedna zaroori. Ex-date par price ~Rs ${n2(up.rs)} gir sakti hai.` : ''}
   ${sn.trend === 'down' ? '<br>⚠️ Trend neeche hai: kiston mein khareedein.' : ''}</div></div>` : ''}
  ${cap ? `<div class="card"><div class="b">🧮 Ex-date ka hisaab (Rs ${n0(S.set.avg_budget || 100000)} ke ${n0(qty)} shares)</div>
   <table class="t" style="margin-top:6px"><tr><td>Lagaya</td><td>Rs ${n0(cap.cost)}</td></tr><tr><td>Dividend (tax ke baad)</td><td class="up">+Rs ${n0(cap.net)}</td></tr><tr><td>Ex-date par andazan girawat</td><td class="dn">−Rs ${n0(cap.drop)}</td></tr><tr><td class="b">Sirf dividend le kar nikle to</td><td class="b ${cls(cap.res)}">${sgn(cap.res, 0)}</td></tr></table>
   <div class="tiny mut" style="margin-top:6px;line-height:1.5">Tax ki wajah se "sirf dividend ke liye khareed kar bechna" aksar thora ghata deta hai. Faida tab hai jab share achha ho aur aap rakhein (price wapas aaye) aur har saal dividend milta rahe.</div></div>` : ''}
  ${exHist.length ? `<div class="card"><div class="b">📉 Pichli dafa ex-date par kya hua</div><table class="t" style="margin-top:6px"><tr><th>Ex-date</th><th>Dividend</th><th>Us din</th><th>10 din baad</th></tr>${exHist.map(e => `<tr><td>${e.ex}</td><td>Rs ${n2(e.rs)}</td><td class="${cls(e.drop)}">${sgn(e.drop, 1)}%</td><td class="${cls(e.rec)}">${sgn(e.rec, 1)}%</td></tr>`).join('')}</table></div>` : ''}
  <div class="card"><div class="b">🔍 Trap check</div><div class="col" style="gap:6px;margin-top:8px">${checks.map(([t, ok, d]) => `<div class="small">${ok === true ? '<b class="up">✓</b>' : ok === false ? '<b class="dn">✗</b>' : '<b class="mut">•</b>'} <b>${t}</b> <span class="sub">${esc(d)}</span></div>`).join('')}</div></div>
  ${x.c ? `<div class="card"><div class="b">🗓 History</div>${x.yr.length ? `<div class="chips" style="margin-top:8px">${x.yr.slice(-6).map(([y, v]) => `<span class="pill">${y}: Rs ${n2(v)}</span>`).join('')}</div>` : ''}
   <div class="list" style="margin-top:6px">${(x.c.history || []).slice(0, 8).map(r => `<div class="li" style="cursor:default"><div><div class="small b">${r.kind === 'cash' ? 'Rs ' + n2(r.rs) + ' / share' : r.pct + '% ' + r.kind}</div><div class="tiny mut">${esc(r.period || '')} · ex-date ${esc(r.ex_date || '–')}</div></div><span class="tiny">${r.pct}%${r.final ? ' F' : ''}</span></div>`).join('')}</div></div>` : ''}
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI DIVIDEND ANALYSIS</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="aiDiv" data-s="${sym}">Analyse</button></div><div class="txt" id="divAI">${esc(md(S.ai['d:' + sym] || 'Analyse dabayen: AI dividend ki mazbooti, entry aur hold/sell ka mashwara dega.'))}</div></div>
  <a class="btn ghost" href="#/stock/${sym}" style="display:flex;align-items:center;justify-content:center">Share ki poori tafseel ›</a></div>`;
}
// ---------------------------------------------------------- more menu
function vMore() {
  const items = [['#/dividends', '💰', 'Dividend', 'Ex-dates, analysis'], ['#/recovery', '🩺', 'Recovery Desk', 'Loss ka hal'], ['#/journal', '📒', 'Journal', 'Band trades'],
    ['#/plan', '🧭', 'Investment plan', 'Rebalance'], ['#/night', '🌙', 'Night Desk', 'Kal ka plan, reports'], ['#/impact', '📰', 'Impact Desk', 'Khabron ka asar'],
    ['#/flow', '🏦', 'Smart Money', 'FIPI / LIPI'], ['#/fg', '🧭', 'Fear & Greed', 'Market ka mood'], ['#/events', '🗓', 'Aane wale events', 'Dividends, meetings'],
    ['#/ann', '📣', 'Announcements', 'Company notices'], ['#/stocks', '📋', 'Saare stocks', 'Market watch'], ['#/screener', '🔎', 'Screener', 'Filters'],
    ['#/report', '📋', 'Signal report', 'Sahi / ghalat'], ['#/chat', '✦', 'Phoenix AI', 'Sawal poochein'], ['#/settings', '⚙️', 'Settings', 'Login, alerts, backup']];
  return `${backHeader('☰ Aur')}<div class="grid2">${items.map(([h, i, t, s]) => `<a class="tile" href="${h}" style="min-height:84px"><span class="ti">${i}</span><span class="tt" style="font-size:14px">${t}</span><span class="ts">${s}</span></a>`).join('')}</div>`;
}

const ROUTES = { home: vHome, div: vDiv, more: vMore, market: vMarket, opps: vOpps, signals: vOpps, holdings: vHoldings, portfolio: vHoldings, stocks: vStocks, plan: vPlan, recovery: vRecovery, journal: vJournal, flow: vFlow, fg: vFG, ann: vAnn, impact: vImpact, events: vEvents, screener: vScreener, dividends: vDiv, night: vNight, report: vReport, chat: vChat, settings: vSettings };
const NAV = [['home', 'Home', 'home'], ['div', 'Dividend', 'coin'], ['opps', 'Mauqe', 'fire'], ['holdings', 'Portfolio', 'hold'], ['market', 'Market', 'mkt']];
const MAIN = new Set(['home', 'market', 'opps', 'signals', 'holdings', 'portfolio', 'stocks', 'div', 'dividends']);


function render() {
  const [path, qs] = location.hash.split('?'); const [, r = 'home', arg] = path.split('/');
  if (r === 'stocks' && qs) { const p = new URLSearchParams(qs); if (p.has('w')) S.ui.st = { ...S.ui.st, idx: 'watch' }; if (p.get('s')) S.ui.st = { ...S.ui.st, sort: p.get('s') }; history.replaceState(history.state, '', '#/stocks'); }
  if (r === 'signals' && !S.ui.oppTab) S.ui.oppTab = 'swing';
  const view = r === 'stock' ? vStock(decodeURIComponent(arg || '').toUpperCase()) : (r === 'div' && arg) ? vDivStock(decodeURIComponent(arg).toUpperCase()) : (ROUTES[r] || vHome)();
  const active = ['stock', 'stocks', 'flow', 'fg', 'screener'].includes(r) ? 'market' : ['plan', 'recovery', 'journal', 'portfolio'].includes(r) ? 'holdings' : r === 'signals' ? 'opps' : r === 'dividends' ? 'div' : ['night', 'report', 'chat', 'settings', 'ann', 'impact', 'events', 'more'].includes(r) ? 'home' : r;
  const y = window.scrollY;
  $('#app').innerHTML = ((MAIN.has(r) && !(r === 'div' && arg)) || r === 'stock' ? topBar() : '') + `<div class="pg">${view}</div>` + `<nav class="bn" aria-label="Main">${NAV.map(([k, l, i]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${svg(i)}${l}</a>`).join('')}</nav>`;
  window.scrollTo(0, y); bindForms(); flashPrices();
}

function flashPrices() {
  document.querySelectorAll('[data-px]').forEach(el => {
    const s = el.dataset.px, v = parseFloat(el.textContent.replace(/,/g, '')); if (isNaN(v)) return;
    const old = S.lastPx[s]; if (old !== undefined && old !== v) el.classList.add(v > old ? 'flash-up' : 'flash-dn');
    S.lastPx[s] = v;
  });
  setTimeout(() => document.querySelectorAll('.flash-up,.flash-dn').forEach(el => el.classList.remove('flash-up', 'flash-dn')), 1500);
}
function bindForms() {
  const qf = $('#qf'); if (qf) qf.onsubmit = e => { e.preventDefault(); const v = $('#qa').value.trim(); if (!v) return; S.ui.pendingQ = v; location.hash = '#/chat'; };
  if (S.ui.pendingQ && $('#cf')) { const pq = S.ui.pendingQ; S.ui.pendingQ = null; setTimeout(() => { const i = $('#ask'); if (i) { i.value = pq; $('#cf').requestSubmit(); } }, 30); }
  const sq = $('#sq'); if (sq) sq.oninput = e => { S.ui.st.q = e.target.value; S.ui.st.n = 60; const pos = e.target.selectionStart; render(); const n = $('#sq'); n.focus(); n.setSelectionRange(pos, pos); };
  document.querySelectorAll('select[data-st]').forEach(el => el.onchange = () => { S.ui.st[el.dataset.st] = el.value; S.ui.st.n = 60; render(); window.scrollTo(0, 0); });
  const q = $('#q'); if (q) q.oninput = e => { S.ui.scr.q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
  const cf = $('#cf'); if (cf) cf.onsubmit = async e => {
    e.preventDefault(); const v = $('#ask').value.trim(); if (!v) return; S.ui.chat.push({ r: 'me', t: v }); render();
    const ctx = { question: v, portfolio: portfolioContext(), market: { kse100: indexVal('KSE100'), sectors: S.d.market?.sectors?.slice(0, 8) }, plan: S.d.reports?.plan, flows: S.d.flows?.smart_5d_by_sector,
      opportunities: (S.d.opportunities?.sectors || []).slice(0, 4).map(s => ({ sector: s.name, items: s.items.slice(0, 4).map(i => ({ sym: i.sym, tags: i.tags, plan: i.plan })) })), top_long: S.d.signals?.long?.slice(0, 8),
      mentioned: Object.fromEntries(Object.keys(S.d.universe || {}).filter(s => v.toUpperCase().includes(s)).slice(0, 4).map(s => [s, U(s)])), history: S.ui.chat.slice(-6) };
    const ans = await ai('User ka sawal neeche hai. Data se jawab do: wajah, risk, aur trade ho to entry/stop-loss/timeline. Faisla user ka hai.', ctx) || 'AI ke liye Settings mein Gemini API key daalein.';
    S.ui.chat.push({ r: 'bot', t: md(ans) }); LS.set('phx_chat', S.ui.chat.slice(-30)); render();
  };
  const lf = $('#lf'); if (lf) lf.onsubmit = async e => { e.preventDefault(); const f = new FormData(lf); try { await fbInit(); await FB.A.signInWithEmailAndPassword(FB.auth, f.get('e'), f.get('p')); toast('Login', 'Ho gaya. Data sync ho raha hai.'); } catch (er) { toast('Login nahi hua', er.code === 'auth/invalid-credential' ? 'Email/password ghalat, ya account abhi bana hi nahi (to "Naya account" dabayen).' : er.message); } };
  const ma = $('#mAmt'), mr = $('#mRisk'); if (ma) { ma.onchange = () => { S.set.monthly = +ma.value; saveAll(); render(); }; mr.onchange = () => { S.set.risk = mr.value; saveAll(); render(); }; }
  const rs = $('#restore'); if (rs) rs.onchange = async () => { try { const j = JSON.parse(await rs.files[0].text()); ['holdings', 'journal', 'watch', 'filters'].forEach(k => { if (Array.isArray(j[k])) S[k] = j[k]; }); if (j.settings) S.set = Object.assign({}, DEF_SET, j.settings, { gemini_key: S.set.gemini_key }); saveAll(); toast('Backup', 'Data wapas aa gaya.'); render(); } catch (e) { toast('Backup', 'File sahi nahi: ' + e.message); } };
}
document.addEventListener('click', async e => {
  const go = e.target.closest('[data-go]');
  const ia = e.target.closest('a');
  if (go && !e.target.closest('[data-act]') && !(ia && go.contains(ia))) { location.hash = go.dataset.go; return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (['scrReset'].includes(a)) e.preventDefault();
  if (a === 'shToggle') { S.set.shariah_only = !S.set.shariah_only; saveAll(); render(); toast('Shariah', S.set.shariah_only ? 'Sirf Shariah compliant shares dikhenge.' : 'Saare shares dikhenge.', 2500); return; }
  if (a === 'focusSearch') { setTimeout(() => $('#sq')?.focus(), 80); return; }
  if (a === 'aiDiv') { const s_ = el.dataset.s, box = $('#divAI'); box.textContent = 'AI soch raha hai…'; const x = divInfo(s_);
    const t = await ai(`${s_} ka dividend analysis: kya yeh achha dividend share hai? Dividend kitna mehfooz hai (payout, munafa, history), aane wala dividend aur aakhri khareed, ex-date par kya hoga, entry kis price par, aur hold karun ya sirf dividend lun? Tax ${S.set.wht}% ke baad hisaab.`, { info: { price: x.p, yearly_rs: x.c?.yearly_rs, history: x.c?.history?.slice(0, 8), eps: x.eps, payout: x.payout, dy: x.dy, pattern: x.c?.pattern, next_est: x.c?.next_est }, upcoming: [...(S.d.dividends?.upcoming || []), ...(S.d.dividends?.actions || [])].filter(r => r.sym === s_), stock: U(s_), mine: S.holdings.filter(h => h.symbol === s_) });
    box.textContent = md(t) || 'AI ke liye Settings mein Gemini key daalein.'; if (t) S.ai['d:' + s_] = t; return; }
  if (a === 'evF') { S.ui.evF = el.dataset.v; render(); return; }
  if (a === 'askAI') { S.ui.pendingQ = el.dataset.q; location.hash = '#/chat'; return; }
  if (a === 'impF') { S.ui.impF = el.dataset.v; render(); return; }
  if (a === 'mvTab') { S.ui.mvTab = el.dataset.v; render(); return; }
  if (a === 'annF') { S.ui.annF = el.dataset.v; render(); return; }
  if (a === 'oppTab') { S.ui.oppTab = el.dataset.v; render(); return; }
  if (a === 'flP') { S.ui.flP = el.dataset.v; render(); return; }
  if (a === 'fgR') { S.ui.fgR = el.dataset.v; render(); return; }
  if (a === 'stMore') { S.ui.st.n = (S.ui.st.n || 60) + 60; render(); return; }
  if (a === 'sellH') { sellForm(+el.dataset.i); return; }
  if (a === 'sigtab') { S.ui.sigTab = el.dataset.v; render(); }
  else if (a === 'divtab') { S.ui.divTab = el.dataset.v; render(); }
  else if (a === 'preset') { S.ui.scr = Object.assign({ q: S.ui.scr.q, nopump: true }, SCR_PRESETS[el.dataset.v]); render(); }
  else if (a === 'loadFilter') { S.ui.scr = Object.assign({}, S.filters[+el.dataset.i].f); render(); }
  else if (a === 'scrReset') { S.ui.scr = { q: '', nopump: true, sort: 'score' }; render(); }
  else if (a === 'scrFilters') filterSheet();
  else if (a === 'addHolding') holdingForm();
  else if (a === 'editHolding') holdingForm(+el.dataset.i);
  else if (a === 'addFromStock') holdingForm(undefined, { symbol: el.dataset.s, avg: price(el.dataset.s) || '' });
  else if (a === 'star') { const s = el.dataset.s; S.watch = S.watch.includes(s) ? S.watch.filter(x => x !== s) : [...S.watch, s]; saveAll(); render(); }
  else if (a === 'took') {
    const sig = S.d.signals || {}; const all = [...(sig.swing || []).map(t => ({ ...t, type: 'swing' })), ...(sig.momentum || []).map(t => ({ ...t, type: 'momentum' })), ...(sig.intraday || []).map(t => ({ ...t, type: 'intraday' }))];
    const t = all.find(x => x.id === el.dataset.id); if (!t) return;
    const p = price(t.sym) || t.entry_hi || t.prev_close; const days = t.type === 'swing' ? 28 : t.type === 'momentum' ? 4 : 0;
    const vu = new Date(Date.now() + 5 * 3600e3 + days * 864e5).toISOString().slice(0, 10);
    const isIntra = t.type === 'intraday';
    holdingForm(undefined, { symbol: t.sym, avg: p, type: t.type, sl: isIntra ? +(p - t.atr).toFixed(2) : t.sl, tp1: isIntra ? +(p + t.atr * 0.6).toFixed(2) : t.tp1, tp2: isIntra ? +(p + t.atr).toFixed(2) : t.tp2, valid_until: vu, signal_id: t.id });
  }
  else if (a === 'analyseMarket') { const box = $('#mktAI'); box.textContent = 'AI soch raha hai…';
    const t = await ai('PSX ki abhi ki halat 5-6 jumlon mein: index, sectors, institutions, news ka asar, aur aage kya dekhna hai.', { live: S.live && { indices: S.live.indices, breadth: S.live.breadth, t: S.live.t }, sectors: S.d.market?.sectors, reports: S.d.reports, flows: S.d.flows?.smart_5d_by_sector, news: (S.d.news || []).slice(0, 10).map(n => n.title) });
    box.textContent = md(t) || 'AI ke liye Settings mein Gemini key daalein. Robot ki report: ' + (S.d.reports?.closing?.text || S.d.reports?.pulse?.[0]?.text || ''); if (t) S.ai.mkt = t; }
  else if (a === 'analyseStock') { const s = el.dataset.s, box = $('#stockAI'); box.textContent = 'AI soch raha hai…'; const h = await hist(s); const c = await comp(s);
    const t = await ai(`${s} ka analysis: kya yeh abhi khareedne, rakhne ya bechne layak hai aur kyun? Company ka kaam, numbers (sales/profit/EPS growth), valuation, dividend, catalysts aur timeline, pump risk, sector flow. Entry, stop-loss aur andazan waqt bhi.`, { stock: U(s), company: c && { desc: c.desc, fin_annual: c.fin_annual, fin_quarterly: c.fin_quarterly, ratios: c.ratios, payouts: c.payouts, announcements: c.announcements?.slice(0, 6) }, last_30_closes: h ? h.c.slice(-30) : null, sector_flow: S.d.flows?.smart_5d_by_sector?.[U(s)?.sector], mine: S.holdings.find(x => x.symbol === s) || null });
    box.textContent = md(t) || ruleText(s); if (t) S.ai['s:' + s] = t; }
  else if (a === 'aiRecovery') { const box = $('#recAI'); box.style.display = ''; box.querySelector('.txt').textContent = 'AI soch raha hai…';
    const losers = S.holdings.map(holdingView).filter(x => (x.plPct || 0) < -3).map(x => { const r = recoveryOf(x); return { sym: x.h.symbol, qty: x.h.qty, avg: x.h.avg, price: x.p, pl: x.plPct, sector: x.u.sector, verdict: r?.vtxt, conditions: r?.conds, score: x.u.score, fv: x.u.fv, snap: x.u.snap }; });
    const t = await ai(`Mere loss wale shares ka recovery plan banao. Budget Rs ${S.set.avg_budget} (zaroorat ho to zyada ka bhi batao, risk ke saath). Har share: hold/average/switch/cut, kitne share kab, naya avg, breakeven, aur bechne ki jagahein. Aakhir mein poore portfolio ke liye 3 qadam.`, { losers, portfolio: portfolioContext() });
    box.querySelector('.txt').textContent = md(t) || 'AI ke liye Settings mein Gemini key daalein.'; if (t) S.ai.rec = t; }
  else if (a === 'saveSettings') {
    Object.assign(S.set, { alert_level: $('#s_alert').value, quiet_start: $('#s_qs').value, quiet_end: $('#s_qe').value, intraday_push: $('#s_intra').checked, shariah_only: $('#s_sh').checked,
      fee: +$('#s_fee').value, cgt: +$('#s_cgt').value, wht: +$('#s_wht').value, avg_budget: +$('#s_bud').value, zakat: $('#s_zak').checked, cash: +$('#s_cash').value || 0, details2: $('#s_det').checked, max_stock: +$('#s_ms').value, max_sector: +$('#s_mx').value, gemini_key: $('#s_key').value.trim(), gemini_model: $('#s_model').value.trim() });
    saveAll(); toast('Settings', 'Save ho gayin.'); }
  else if (a === 'exportCSV') exportCSV(el.dataset.w);
  else if (a === 'backup') { const { gemini_key, ...set } = S.set; download(`phoenix-backup-${today()}.json`, JSON.stringify({ holdings: S.holdings, journal: S.journal, watch: S.watch, filters: S.filters, settings: set, at: new Date().toISOString() }, null, 1), 'application/json'); }
  else if (a === 'copyRobot') { const { gemini_key, ...set } = S.set; const txt = JSON.stringify({ holdings: S.holdings, settings: set }); try { await navigator.clipboard.writeText(txt); toast('Copy', 'JSON copy ho gaya.'); } catch { modal(`<div class="b">Yeh copy karein</div><textarea style="width:100%;height:200px;margin-top:10px;background:#0F1116;color:var(--tx);border-radius:12px;border:1px solid var(--line)">${esc(txt)}</textarea>`); } }
  else if (a === 'logout') { await FB.A.signOut(FB.auth); }
  else if (a === 'signup') { const f = $('#lf'); try { await fbInit(); await FB.A.createUserWithEmailAndPassword(FB.auth, f.e.value, f.p.value); toast('Account', 'Ban gaya aur login ho gaya. Aap ka data cloud mein save ho raha hai.'); } catch (er) { toast('Account nahi bana', er.code === 'auth/email-already-in-use' ? 'Is email ka account pehle se hai: "Login" dabayen.' : er.message); } }
  else if (a === 'clearChat') { S.ui.chat = []; LS.set('phx_chat', []); render(); }
});

document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.go) location.hash = e.target.dataset.go; });

// ------------------------------------------------------------ live loop
function newAlerts() {
  const feed = S.d.alerts || []; if (!feed.length) return;
  const last = S.seenAlerts, fresh = last ? feed.filter(a => a.t > last) : [];
  S.seenAlerts = feed[0].t; LS.set('phx_seen', S.seenAlerts);
  fresh.slice(0, 2).reverse().forEach(a => toast(a.title, a.msg, 9000));
}
const busy = () => document.querySelector('.modal') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
const AUTO = new Set(['home', 'market', 'stocks', 'holdings', 'portfolio', 'opps', 'signals', '']);
const curRoute = () => location.hash.split('?')[0].split('/')[1] || 'home';
function softUpdate() {
  // reading pages (recovery, stock, dividends, AI text...) are never rebuilt automatically: only prices change in place
  document.querySelectorAll('[data-px]').forEach(el => {
    const s = el.dataset.px, v = s === 'KSE100' ? indexVal('KSE100')?.value : price(s);
    if (v == null) return; const old = parseFloat(el.textContent.replace(/,/g, ''));
    el.textContent = s === 'KSE100' ? n0(v) : n2(v);
    if (!isNaN(old) && old !== +n2(v).replace(/,/g, '')) { el.classList.add(v > old ? 'flash-up' : 'flash-dn'); setTimeout(() => el.classList.remove('flash-up', 'flash-dn'), 1500); }
  });
}
function autoRender() { if (busy()) return; if (AUTO.has(curRoute()) && !document.querySelector('details[open]')) render(); else softUpdate(); }
async function refresh(force) {
  await Promise.all([loadAll(), loadLive()]);
  if (S.holdings.length) await Promise.all([...new Set(S.holdings.map(h => h.symbol))].map(hist));
  if (S.hist.KSE100 === undefined) await hist('KSE100');
  newAlerts(); LS.set('phx_lastpx', S.lastPx);
  if (force) render(); else autoRender();
}
async function liveTick() { if (document.hidden) return; await loadLive(); autoRender(); }
window.addEventListener('hashchange', () => { if (document.querySelector('.modal')) { document.querySelector('.modal').remove(); } render(); window.scrollTo(0, 0); });
(async () => {
  render(); await refresh(true); fbInit();
  setInterval(refresh, 120000); setInterval(liveTick, 30000);
  setInterval(() => { S.hist = {}; S.comp = {}; }, 15 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) liveTick(); });
})();
})();
