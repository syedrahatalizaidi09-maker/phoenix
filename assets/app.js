/* Phoenix v2 — PSX analysis app (personal use). Data: robot files in ./data + live branch. */
(() => {
'use strict';
const CFG = window.PHX_CONFIG || {};
const $ = (s, el = document) => el.querySelector(s);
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
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'
};
const svg = (k, s = 22, c = 'currentColor', fill = 'none') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${fill}" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const flame = `<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill="#2A1608"/><path d="M17 7c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 3 3 3-1-3-1-5 0-8z" fill="none" stroke="#FF7A1A" stroke-width="2" stroke-linejoin="round"/></svg>`;

// ----------------------------------------------------------------- state
const DEF_SET = { shariah_only: false, alert_level: 'important', quiet_start: '23:30', quiet_end: '07:30', intraday_push: false,
  fee: 0.18, cgt: 15, wht: 15, zakat: false, max_stock: 15, max_sector: 30, monthly: 0, risk: 'medium', avg_budget: 100000, gemini_key: '', gemini_model: '' };
const S = {
  d: {}, hist: {}, comp: {}, live: null, lastPx: LS.get('phx_lastpx', {}),
  holdings: LS.get('phx_holdings', []), journal: LS.get('phx_journal', []), watch: LS.get('phx_watch', []), filters: LS.get('phx_filters', []),
  set: Object.assign({}, DEF_SET, LS.get('phx_settings', {})),
  ui: { sigTab: 'swing', divTab: 'upcoming', scr: { sector: '', pmin: '', pmax: '', pe: '', dy: '', score: '', trend: '', sort: 'score', q: '', nopump: true } , chat: LS.get('phx_chat', []) },
  user: null, seenAlerts: LS.get('phx_seen', '')
};
S.holdings.forEach(h => { if (!h.id) h.id = uid(); if (!h.type) h.type = 'long'; });
const FILES = ['meta', 'market', 'universe', 'signals', 'reports', 'flows', 'news', 'alerts', 'symbols', 'opportunities', 'dividends'];
async function getJSON(p, bust = true) { const r = await fetch(bust ? `${p}?t=${Date.now()}` : p, { cache: 'no-store' }); if (!r.ok) throw new Error(p); return r.json(); }
async function loadAll() { await Promise.all(FILES.map(f => getJSON(`data/${f}.json`).then(j => { S.d[f] = j; }).catch(() => { S.d[f] = S.d[f] || null; }))); }
async function loadLive() {
  if (!CFG.repo) return;
  try { S.live = await getJSON(`https://raw.githubusercontent.com/${CFG.repo}/live/live.json`); } catch { /* keep last */ }
}
async function hist(sym) { if (S.hist[sym] !== undefined) return S.hist[sym]; try { S.hist[sym] = await getJSON(`data/history/${sym}.json`); } catch { S.hist[sym] = null; } return S.hist[sym]; }
async function comp(sym) { if (S.comp[sym] !== undefined) return S.comp[sym]; try { S.comp[sym] = await getJSON(`data/company/${sym}.json`); } catch { S.comp[sym] = null; } return S.comp[sym]; }
const U = s => (S.d.universe || {})[s] || null;
const SYMINFO = s => (S.d.symbols || {})[s] || null;
const liveAge = () => S.live?.t ? (Date.now() - new Date(S.live.t)) / 1000 : 1e9;
const liveFresh = () => liveAge() < 15 * 60;
function price(sym) { const lp = liveFresh() && S.live?.prices?.[sym]; if (lp) return lp[0]; const l = S.d.market?.live?.[sym]; return l ? l[0] : U(sym)?.price ?? null; }
function dayPct(sym) { const lp = liveFresh() && S.live?.prices?.[sym]; if (lp) return lp[1]; const l = S.d.market?.live?.[sym]; return l ? l[1] : null; }
function indexVal(name) { const li = liveFresh() && S.live?.indices?.[name]; if (li) return { value: li.v, pct: li.pct }; if (name === 'KSE100' && S.d.market?.kse100) return S.d.market.kse100; return null; }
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
  const age = liveAge(), st = S.live?.status;
  const time = S.live?.t ? new Date(S.live.t).toLocaleTimeString('en-GB', { timeZone: 'Asia/Karachi' }) : '';
  if (S.live && st === 'open' && age < 150) return `<span class="live"><span class="ldot ld-g"></span><span class="up">LIVE · ${time}</span></span>`;
  if (S.live && st === 'open' && age < 360) return `<span class="live"><span class="ldot ld-y"></span><span class="yl">Thora purana · ${time}</span></span>`;
  const ms = S.d.meta?.status;
  return `<span class="live"><span class="ldot ld-r"></span><span class="dn">${st === 'break' ? 'Break' : ms === 'pre' ? 'Pre-market' : 'Market band'}${time ? ' · ' + time : ''}</span></span>`;
}
function shTag(u) { return u?.shariah ? '<span class="tag t-sh">Shariah ✓</span>' : ''; }
function header(title, right = '') { return `<div class="sb" style="margin-bottom:12px"><h1>${title}</h1><div class="row">${right}</div></div>`; }
function backHeader(title, sub = '') { return `<div class="row" style="margin-bottom:12px"><button class="iconbtn" onclick="history.back()" aria-label="Back">${svg('back', 18)}</button><div style="min-width:0"><div class="h" style="font-size:20px">${title}</div>${sub ? `<div class="tiny mut">${sub}</div>` : ''}</div></div>`; }
const TAGS = { swing: 'Swing', momentum: 'Momentum ⚡', value: 'Value', dividend: 'Dividend', breakout: 'Breakout' };
const tagHtml = t => `<span class="tg tg-${t}">${TAGS[t] || t}</span>`;

// ------------------------------------------------------------------ views
function vHome() {
  const m = S.d.market || {}, rep = S.d.reports || {}, sig = S.d.signals || {};
  const k = indexVal('KSE100') || {};
  const br = (liveFresh() && S.live?.breadth) || m.breadth || {};
  const hv = S.holdings.map(holdingView);
  const myAlerts = hv.flatMap(x => x.alerts).slice(0, 3);
  const feed = (S.d.alerts || []).slice(0, 5);
  const st = S.d.meta?.status;
  const sum = st === 'open' ? rep.pulse?.[0] : (rep.closing && st !== 'pre' ? rep.closing : rep.premarket || rep.pulse?.[0]);
  const spark = (() => { const h = S.hist.KSE100; if (!h) return ''; const c = h.c.slice(-40); const lo = Math.min(...c), hi = Math.max(...c); const pts = c.map((v, i) => `${(i / (c.length - 1) * 110).toFixed(1)},${(44 - (v - lo) / ((hi - lo) || 1) * 40).toFixed(1)}`).join(' '); return `<svg width="110" height="48" viewBox="0 0 110 48" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${(k.pct ?? 0) >= 0 ? '#3DDC97' : '#FF6B6B'}" stroke-width="2.5" stroke-linecap="round"/></svg>`; })();
  const idx = [['KSE30', 'KSE-30'], ['KMI30', 'KMI-30'], ['ALLSHR', 'All Share']].map(([n, l]) => { const v = indexVal(n); return `<div><div class="tiny mut">${l}</div><div class="small b"><span data-px="${n}">${v ? n0(v.value) : '–'}</span></div><div class="tiny ${cls(v?.pct)}">${v ? sgn(v.pct) + '%' : ''}</div></div>`; }).join('');
  const login = CFG.firebase?.apiKey && !S.user ? `<a class="card row" href="#/settings" style="border-color:var(--aib)"><div style="color:var(--or2)">🔐</div><div><div class="b small">Login karein</div><div class="tiny mut">Phone aur tablet mein ek jaisa data, aur robot khud holdings parhega</div></div></a>` : '';
  const tiles = [['#/night', '🌙', 'Night Desk', 'Report, plan'], ['#/dividends', '💰', 'Dividends', 'Ex-dates'], ['#/flow', '🏦', 'Smart Money', 'Institutions'],
    ['#/recovery', '🩺', 'Recovery', 'Loss ka hal'], ['#/journal', '📒', 'Journal', 'Trades record'], ['#/report', '📋', 'Signal report', 'Sahi/ghalat']];
  return `<div class="col">
  <div class="sb"><div class="row">${flame}<div><div class="h" style="font-size:20px;letter-spacing:.5px">PHOENIX</div><div>${liveBadge()}</div></div></div>
  <div class="row"><a class="iconbtn" href="#/chat" aria-label="Phoenix AI">${svg('chat', 19)}</a><a class="iconbtn" href="#/settings" aria-label="Settings">${svg('gear', 19)}</a></div></div>
  ${login}
  <div class="card"><div class="sb"><div><div class="tiny mut" style="letter-spacing:1px">KSE-100</div><div class="h" style="font-size:28px"><span data-px="KSE100">${k.value ? n2(k.value) : '–'}</span></div><div class="small b ${cls(k.pct)}">${k.pct !== undefined ? (k.pct >= 0 ? '▲ ' : '▼ ') + sgn(k.pct) + '%' : ''}</div></div>${spark}</div><div class="idx">${idx}</div></div>
  <div class="grid3">
   <div class="card stat" style="padding:10px"><div class="l">Breadth</div><div class="v"><span class="up">${br.up ?? '–'}</span> / <span class="dn">${br.down ?? '–'}</span></div><div class="tiny mut">up / down</div></div>
   <div class="card stat" style="padding:10px"><div class="l">Trend (50 din)</div><div class="v">${sig.regime ? (sig.regime.ok ? '<span class="up">Positive</span>' : '<span class="dn">Kamzor</span>') : '–'}</div><div class="tiny mut">${sig.regime ? sig.regime.breadth + '% upar' : ''}</div></div>
   <div class="card stat" style="padding:10px"><div class="l">Top sector</div><div class="v">${esc(m.sectors?.[0]?.name || '–')}</div><div class="tiny ${cls(m.sectors?.[0]?.pct)}">${m.sectors?.[0] ? sgn(m.sectors[0].pct) + '%' : ''}</div></div></div>
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI SUMMARY</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseMarket">Analyse ›</button></div>
   <div class="txt" id="mktAI">${esc(sum?.text || 'Robot ki report ka intezar.')}</div></div>
  <div class="tiles">${tiles.map(([h, i, t, s]) => `<a class="tile" href="${h}"><span class="ti">${i}</span><span class="tt">${t}</span><span class="ts">${s}</span></a>`).join('')}</div>
  ${myAlerts.length ? `<div class="sb"><div class="h" style="font-size:16px">Aap ki holdings</div><a class="small mut" href="#/holdings">Sab dekho</a></div>${myAlerts.map(alertRow).join('')}` : ''}
  <div class="sb"><div class="h" style="font-size:16px">Live alerts</div><a class="small mut" href="#/opps">Opportunities</a></div>
  ${feed.length ? feed.map(alertRow).join('') : '<div class="card empty">Abhi koi alert nahi.</div>'}
  </div>`;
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

function vOpps() {
  const o = S.d.opportunities || {}, sh = S.set.shariah_only;
  const secs = (o.sectors || []).map(s => ({ ...s, items: s.items.filter(i => !sh || i.shariah) })).filter(s => s.items.length);
  const live = (S.d.signals?.momentum || []).filter(t => t.date === today());
  return `${header('🔥 Opportunities', `<span class="tiny mut">${ago(o.t)}</span>`)}<div class="col">
  <div class="small mut" style="margin-top:-6px;line-height:1.5">Sectors sab se mazboot pehle (momentum + institutions + news + score). Share par tap karein: entry, exit, timeline aur wajah.</div>
  ${live.length ? `<div class="card" style="border-color:#5A2222"><div class="b small" style="color:#FFB3B3">⚡ Aaj ke Momentum Burst (HIGH RISK)</div>${live.map(t => `<a class="li" href="#/stock/${t.sym}"><div><div class="b">${t.sym} <span class="tiny dn">+${t.pct}%</span></div><div class="tiny mut">Vol ${t.pace}x · ${t.news ? 'news ke saath' : 'bila wajah'} · SL ${n2(t.sl)}</div></div><span class="tiny">T1 ${n2(t.tp1)}</span></a>`).join('')}</div>` : ''}
  ${secs.map((s, i) => `<details class="sec" ${i < 3 ? 'open' : ''}><summary><div><div class="b">${esc(s.name)} <span class="tiny mut">· ${s.items.length} mauqe</span></div>
   <div class="tiny mut">Institutions 5-din ${sgn(s.flow_cr, 1)} cr · news ${s.news > 0 ? '⬆' : s.news < 0 ? '⬇' : '•'}</div></div><span class="h ${s.score >= 0 ? 'up' : 'dn'}" style="font-size:16px">${sgn(s.score, 1)}</span></summary>
   <div class="body list">${s.items.map(it => `<a class="li" href="#/stock/${it.sym}"><div style="min-width:0"><div class="b">${it.sym} ${it.shariah ? '<span class="tiny up">Shariah ✓</span>' : ''}</div>
   <div style="margin-top:3px">${it.tags.map(tagHtml).join('')}</div><div class="tiny mut" style="margin-top:3px">${esc(it.plan?.eta || '')}${it.thin ? ' · ⚠️ kam liquidity' : ''}${it.rr > 0 && it.rr <= 10 ? ' · R:R 1:' + it.rr : ''}</div></div>
   <div style="text-align:right"><div class="b small">${px(it.sym, price(it.sym) || it.price)}</div><div class="tiny mut">Score ${it.score ?? '–'}</div></div></a>`).join('')}</div></details>`).join('') || '<div class="card empty">Robot ki agli closing run ke baad opportunities aayengi.</div>'}
  </div>`;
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
function vSignals() {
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
  return `${header('Signals', `<span class="tiny mut">${ago(sig.t)}</span>`)}<div class="col"><div class="tabs">${tabs}</div>${body}</div>`;
}

function holdRow(x, i) {
  return `<div class="li" data-act="editHolding" data-i="${i}"><div style="min-width:0"><div class="row" style="gap:6px"><span class="b" style="font-size:15px">${x.h.symbol}</span>${x.h.type !== 'long' ? `<span class="tag t-info">${TYPE_LBL[x.h.type]}</span>` : ''}${x.u.shariah ? '<span class="tiny up">Shariah ✓</span>' : ''}</div>
   <div class="tiny mut">${n0(x.h.qty)} · avg ${n2(x.h.avg)} · abhi ${px(x.h.symbol, x.p)}${x.h.tp1 ? ` · T1 ${n2(x.h.tp1)}` : ''} · SL ${n2(x.sl)}</div></div>
   <div style="text-align:right"><div class="b small ${cls(x.plPct)}">${sgn(x.plPct, 1)}%</div><span class="tag ${HEALTH[x.health][1]}" style="margin-top:3px">${HEALTH[x.health][0]}</span></div></div>`;
}
function vHoldings() {
  const hv = S.holdings.map(holdingView);
  const tot = hv.reduce((a, x) => a + (x.val || 0), 0), cost = hv.reduce((a, x) => a + x.cost, 0), net = hv.reduce((a, x) => a + (x.net || 0), 0);
  const todayPL = hv.reduce((a, x) => a + (x.val && dayPct(x.h.symbol) !== null ? x.val * dayPct(x.h.symbol) / (100 + dayPct(x.h.symbol)) : 0), 0);
  const bySec = {}; hv.forEach(x => { const s = x.u.sector || 'Others'; bySec[s] = (bySec[s] || 0) + (x.val || 0); });
  const cols = ['#FF7A1A', '#F5C542', '#5B8CFF', '#3DDC97', '#C77DFF', '#FF6B6B', '#8A8F9C'];
  const secs = Object.entries(bySec).sort((a, b) => b[1] - a[1]);
  const idx = hv.map((x, i) => [x, i]);
  const trades = idx.filter(([x]) => x.h.type !== 'long'), longs = idx.filter(([x]) => x.h.type === 'long');
  const alerts = hv.flatMap(x => x.alerts), losers = hv.filter(x => (x.plPct || 0) < -3).length;
  return `${header('My Holdings', '<button class="btn" data-act="addHolding">+ Add</button>')}<div class="col">
  <div class="card ai"><div class="tiny" style="color:#C9A88C;letter-spacing:1px">PORTFOLIO VALUE</div><div class="h" style="font-size:30px">Rs ${n0(tot)}</div>
   <div class="row small" style="gap:14px;flex-wrap:wrap;margin-top:4px"><div>Aaj <b class="${cls(todayPL)}">${sgn(todayPL, 0)}</b></div><div>Net P/L <b class="${cls(net)}">${sgn(net, 0)} (${cost ? sgn(net / cost * 100, 1) : 0}%)</b></div><div style="color:#C9A88C">CGT ${S.set.cgt}% + fees kaat kar</div></div>
   ${tot ? `<div class="alloc">${secs.map(([s, v], i) => `<div style="width:${v / tot * 100}%;background:${cols[i % cols.length]}"></div>`).join('')}</div><div class="chips" style="margin-top:8px;gap:10px">${secs.map(([s, v], i) => `<span class="tiny" style="color:#C9A88C"><span style="color:${cols[i % cols.length]}">■</span> ${esc(s)} ${n0(v / tot * 100)}%</span>`).join('')}</div>` : ''}</div>
  <div class="grid3"><a class="tile" href="#/recovery"><span class="ti">🩺</span><span class="tt">Recovery</span><span class="ts">${losers} loss mein</span></a><a class="tile" href="#/plan"><span class="ti">🧭</span><span class="tt">Plan</span><span class="ts">Rebalance</span></a><a class="tile" href="#/journal"><span class="ti">📒</span><span class="tt">Journal</span><span class="ts">${S.journal.length} trades</span></a></div>
  ${alerts.slice(0, 6).map(alertRow).join('')}
  ${trades.length ? `<div class="h" style="font-size:16px">Active trades (monitoring)</div><div class="card list" style="padding:4px 14px">${trades.map(([x, i]) => holdRow(x, i)).join('')}</div>` : ''}
  <div class="h" style="font-size:16px">Holdings</div>
  <div class="card list" style="padding:4px 14px">${longs.map(([x, i]) => holdRow(x, i)).join('') || '<div class="empty">Koi holding nahi. "+ Add" dabayen.</div>'}</div>
  <div class="tiny mut" style="line-height:1.5">${S.user ? '☁️ Cloud sync on (' + esc(S.user.email) + '). Robot holdings khud parhta hai.' : 'Holdings sirf is phone mein. Settings mein login karein taake tablet aur robot ke saath sync ho.'}</div></div>`;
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
  <button class="btn ghost" data-act="aiRecovery">✦ AI se poora recovery plan</button><div class="card ai" id="recAI" style="display:none"><div class="txt"></div></div></div>`;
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
  if (!u) return `<div class="col">${head}<div class="card small sub" style="line-height:1.5">Is share ka score/chart abhi nahi (robot sirf bade + aap ke shares ka poora analysis karta hai). Holdings mein daalen to agli run se shuru.</div>${desc}${nums}${divs}${timeline(sym, c)}<button class="btn ghost" data-act="addFromStock" data-s="${sym}">+ Holdings mein daalo</button></div>`;
  const sn = u.snap || {}, fv = u.fv || {}, sc = u.score || {};
  const bars = [['Fundamentals', sc.fund], ['Valuation', sc.val], ['Technical', sc.tech], ['Smart money flow', sc.flow]];
  const col = v => v >= 65 ? 'var(--up)' : v >= 45 ? 'var(--yl)' : 'var(--dn)';
  hist(sym).then(h => { if (h && location.hash === `#/stock/${sym}`) drawChart(h, sn); });
  const pl = { low: ['Low', 'up'], medium: ['Medium', 'yl'], high: ['High', 'dn'] }[u.pump?.level || 'low'];
  const peers = Object.entries(S.d.universe || {}).filter(([s, v]) => v.sector === u.sector && s !== sym).sort((a, b) => (b[1].score?.total || 0) - (a[1].score?.total || 0)).slice(0, 5);
  return `<div class="col">${head}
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
  ${nums}${divs}${timeline(sym, c)}
  ${peers.length ? `<div class="card"><div class="b small">Sector ke doosre shares</div><div class="tscroll"><table class="t" style="margin-top:6px"><tr><th>Share</th><th>Price</th><th>P/E</th><th>Div%</th><th>Score</th></tr>${peers.map(([s, v]) => `<tr><td><a href="#/stock/${s}" class="b">${s}</a></td><td>${n2(price(s) || v.price)}</td><td>${n2(v.pe, 1)}</td><td>${n2(v.dy, 1)}</td><td>${v.score?.total ?? '–'}</td></tr>`).join('')}</table></div></div>` : ''}
  ${fv.methods ? `<div class="card small sub">Fair value ke tareeqe: ${fv.methods.map(m => `${esc(m.name)} ${n2(m.value)}`).join(' · ')}</div>` : ''}
  <div class="card ai"><div class="sb"><div class="lbl">✦ AI analysis</div><button class="btn sm ghost" style="background:transparent;border-color:var(--aib);color:var(--or2)" data-act="analyseStock" data-s="${sym}">Analyse</button></div><div class="txt" id="stockAI">${esc(ruleText(sym))}</div></div>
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
  const f = S.d.flows || {}, clients = ['Foreign', 'Funds', 'Banks', 'Individuals'], grid = f.grid || {};
  const secs = Object.keys(grid).filter(s => s !== 'Others').sort((a, b) => clients.reduce((x, c) => x + Math.abs(grid[b][c] || 0), 0) - clients.reduce((x, c) => x + Math.abs(grid[a][c] || 0), 0)).slice(0, 10);
  const cell = v => { v = v || 0; const a = Math.abs(v); const c = v > 0 ? (a > 5 ? ['#1C6B4A', '#E8FFF3'] : ['#123D2C', '#8FF0C4']) : v < 0 ? (a > 5 ? ['#7A2426', '#FFE5E5'] : ['#43191A', '#FFB3B3']) : ['#1B1E27', '#8A8F9C']; return `<div class="cell" style="background:${c[0]};color:${c[1]}">${v ? sgn(v, a >= 10 ? 0 : 1) : '0'}</div>`; };
  const tdy = f.today_by_client || {};
  const livep = liveFresh() ? S.live.prices : (S.d.market?.live || {});
  const unusual = Object.entries(livep).map(([s, [p, pct, v]]) => ({ s, p, pct, v, r: (U(s)?.snap?.vavg20 ? v / U(s).snap.vavg20 : 0) })).filter(x => x.r >= 3).sort((a, b) => b.r - a.r).slice(0, 8);
  return `${backHeader('🏦 Smart Money', 'NCCPL FIPI/LIPI · ' + (f.date ? 'aakhri din ' + f.date : 'intezar') + ' · 5-din net, Rs crore')}<div class="col">
  <div class="card" style="padding:12px">${secs.length ? `<div class="heat"><div></div>${clients.map(c => `<div class="tiny mut" style="text-align:center">${c === 'Funds' ? 'M. Funds' : c === 'Individuals' ? 'Indiv.' : c}</div>`).join('')}${secs.map(s => `<div class="small b">${esc(s)}</div>${clients.map(c => cell(grid[s][c])).join('')}`).join('')}</div>
  <div class="row tiny" style="margin-top:10px;gap:12px"><span class="up">■ Net buying</span><span class="dn">■ Net selling</span></div>` : '<div class="empty">Flows ka data shaam 6–7 baje ke baad aata hai.</div>'}</div>
  <div class="card"><div class="b small">Aakhri din (Rs crore)</div><div class="grid4" style="margin-top:8px">${clients.map(c => `<div class="stat"><div class="l">${c}</div><div class="v ${cls(tdy[c])}">${sgn(tdy[c] || 0, 1)}</div></div>`).join('')}</div>
  <div class="tiny mut" style="margin-top:8px;line-height:1.5">Data sector level par hota hai. Kis company mein institution aaya, yeh andaza sector flow + volume se lagaya jata hai.</div></div>
  <div class="h" style="font-size:16px">Live unusual activity</div>
  ${unusual.map(x => `<a class="card" href="#/stock/${x.s}" style="padding:12px"><div class="sb"><div class="b">${x.s}</div><div class="tiny b ${x.pct >= 0 ? 'up' : 'dn'}">${x.pct >= 0 ? 'Institutional buying ka imkaan' : 'Bari selling'}</div></div><div class="small sub" style="margin-top:4px">Volume ${n2(x.r, 1)}x · ${px(x.s, x.p)} (${sgn(x.pct)}%) · ${esc(U(x.s)?.sector || '')}</div></a>`).join('') || '<div class="card empty">Abhi koi ghair-mamooli volume nahi.</div>'}</div>`;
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
  <div class="card ai"><div class="sb"><div class="lbl">KAL KA PLAN ${p.for ? '· ' + p.for : ''}</div><span class="tiny mut">${ago(p.t)}</span></div>${scBar}<div class="txt" style="margin-top:8px">${esc(p.text || 'Plan raat ~8:30 ke baad banta hai.')}</div>${chk}${acc?.n ? `<div class="tiny mut" style="margin-top:6px">Plan accuracy: ${acc.win}% (${acc.n} din)</div>` : ''}</div>
  ${p.hot ? `<div class="grid2"><div class="card"><div class="tiny mut">Dauray ga (imkaan)</div><div class="b small up" style="margin-top:4px">${p.hot.map(esc).join(', ')}</div></div><div class="card"><div class="tiny mut">Kamzor</div><div class="b small dn" style="margin-top:4px">${(p.cold || []).map(esc).join(', ')}</div></div></div>` : ''}
  ${(p.watch || []).length ? `<div class="card"><div class="b small">Watchlist</div><div class="list" style="margin-top:4px">${p.watch.map(w => `<a class="li" href="#/stock/${w.sym}"><div><div class="b">${w.sym}</div><div class="tiny mut">${esc(w.why)}</div></div><div class="tiny" style="text-align:right">Entry ${esc(w.entry)}<br><span class="dn">SL ${n2(w.sl)}</span></div></a>`).join('')}</div></div>` : ''}
  ${r.premarket ? `<div class="card ai"><div class="lbl">☀️ PRE-MARKET · ${ago(r.premarket.t)}</div><div class="txt">${esc(r.premarket.text)}</div></div>` : ''}
  ${r.closing ? `<div class="card ai"><div class="lbl">📊 CLOSING REPORT · ${r.closing.date}</div><div class="txt">${esc(r.closing.text)}</div></div>` : ''}
  ${(r.night || []).slice(0, 2).map(x => `<div class="card ai"><div class="lbl">📰 NEWS KA ASAR · ${ago(x.t)}</div><div class="txt">${esc(x.text)}</div></div>`).join('')}
  <div class="h" style="font-size:16px">Taaza news</div>
  <div class="card list" style="padding:4px 14px">${news.map(x => `<a class="li" href="${esc(x.link)}" target="_blank" rel="noopener"><div style="min-width:0"><div class="small" style="line-height:1.4">${esc(x.title)}</div><div class="tiny mut" style="margin-top:3px">${esc(x.src)} · ${ago(x.t)}${x.sectors?.length ? ' · ' + x.sectors.map(esc).join(', ') : ''}${x.symbols?.length ? ' · ' + x.symbols.join(', ') : ''}</div></div><span class="b ${x.dir === 'up' ? 'up' : x.dir === 'down' ? 'dn' : 'mut'}">${x.dir === 'up' ? '⬆' : x.dir === 'down' ? '⬇' : '•'}</span></a>`).join('') || '<div class="empty">News ka intezar.</div>'}</div>
  ${r.weekly ? `<div class="card ai"><div class="lbl">🗓️ HAFTE KA REVIEW</div><div class="txt">${esc(r.weekly.text)}</div></div>` : ''}</div>`;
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
  <label class="switch"><span>Dividend par Zakat katti hai (CZ-50 jama nahi)</span><input type="checkbox" id="s_zak" ${s.zakat ? 'checked' : ''}></label></div>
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
const ROUTES = { home: vHome, opps: vOpps, signals: vSignals, holdings: vHoldings, plan: vPlan, recovery: vRecovery, journal: vJournal, flow: vFlow, screener: vScreener, dividends: vDividends, night: vNight, report: vReport, chat: vChat, settings: vSettings };
const NAV = [['home', 'Home', 'home'], ['opps', 'Mauqe', 'fire'], ['signals', 'Signals', 'sig'], ['holdings', 'Holdings', 'hold'], ['screener', 'Screener', 'scr']];
function render() {
  const [, r = 'home', arg] = location.hash.split('/');
  const view = r === 'stock' ? vStock(decodeURIComponent(arg || '').toUpperCase()) : (ROUTES[r] || vHome)();
  const active = r === 'stock' ? 'screener' : ['plan', 'recovery', 'journal'].includes(r) ? 'holdings' : ['flow', 'dividends', 'night', 'report', 'chat', 'settings'].includes(r) ? 'home' : r;
  const y = window.scrollY;
  $('#app').innerHTML = view + `<nav class="bn" aria-label="Main">${NAV.map(([k, l, i]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${svg(i)}${l}</a>`).join('')}</nav>`;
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
  const q = $('#q'); if (q) q.oninput = e => { S.ui.scr.q = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
  const cf = $('#cf'); if (cf) cf.onsubmit = async e => {
    e.preventDefault(); const v = $('#ask').value.trim(); if (!v) return; S.ui.chat.push({ r: 'me', t: v }); render();
    const ctx = { question: v, portfolio: portfolioContext(), market: { kse100: indexVal('KSE100'), sectors: S.d.market?.sectors?.slice(0, 8) }, plan: S.d.reports?.plan, flows: S.d.flows?.smart_5d_by_sector,
      opportunities: (S.d.opportunities?.sectors || []).slice(0, 4).map(s => ({ sector: s.name, items: s.items.slice(0, 4).map(i => ({ sym: i.sym, tags: i.tags, plan: i.plan })) })), top_long: S.d.signals?.long?.slice(0, 8),
      mentioned: Object.fromEntries(Object.keys(S.d.universe || {}).filter(s => v.toUpperCase().includes(s)).slice(0, 4).map(s => [s, U(s)])), history: S.ui.chat.slice(-6) };
    const ans = await ai('User ka sawal neeche hai. Data se jawab do: wajah, risk, aur trade ho to entry/stop-loss/timeline. Faisla user ka hai.', ctx) || 'AI ke liye Settings mein Gemini API key daalein.';
    S.ui.chat.push({ r: 'bot', t: ans }); LS.set('phx_chat', S.ui.chat.slice(-30)); render();
  };
  const lf = $('#lf'); if (lf) lf.onsubmit = async e => { e.preventDefault(); const f = new FormData(lf); try { await fbInit(); await FB.A.signInWithEmailAndPassword(FB.auth, f.get('e'), f.get('p')); toast('Login', 'Ho gaya. Data sync ho raha hai.'); } catch (er) { toast('Login nahi hua', er.code === 'auth/invalid-credential' ? 'Email/password ghalat, ya account abhi bana hi nahi (to "Naya account" dabayen).' : er.message); } };
  const ma = $('#mAmt'), mr = $('#mRisk'); if (ma) { ma.onchange = () => { S.set.monthly = +ma.value; saveAll(); render(); }; mr.onchange = () => { S.set.risk = mr.value; saveAll(); render(); }; }
  const rs = $('#restore'); if (rs) rs.onchange = async () => { try { const j = JSON.parse(await rs.files[0].text()); ['holdings', 'journal', 'watch', 'filters'].forEach(k => { if (Array.isArray(j[k])) S[k] = j[k]; }); if (j.settings) S.set = Object.assign({}, DEF_SET, j.settings, { gemini_key: S.set.gemini_key }); saveAll(); toast('Backup', 'Data wapas aa gaya.'); render(); } catch (e) { toast('Backup', 'File sahi nahi: ' + e.message); } };
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (['scrReset'].includes(a)) e.preventDefault();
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
    box.textContent = t || 'AI ke liye Settings mein Gemini key daalein. Robot ki report: ' + (S.d.reports?.closing?.text || S.d.reports?.pulse?.[0]?.text || ''); }
  else if (a === 'analyseStock') { const s = el.dataset.s, box = $('#stockAI'); box.textContent = 'AI soch raha hai…'; const h = await hist(s); const c = await comp(s);
    const t = await ai(`${s} ka analysis: kya yeh abhi khareedne, rakhne ya bechne layak hai aur kyun? Company ka kaam, numbers (sales/profit/EPS growth), valuation, dividend, catalysts aur timeline, pump risk, sector flow. Entry, stop-loss aur andazan waqt bhi.`, { stock: U(s), company: c && { desc: c.desc, fin_annual: c.fin_annual, fin_quarterly: c.fin_quarterly, ratios: c.ratios, payouts: c.payouts, announcements: c.announcements?.slice(0, 6) }, last_30_closes: h ? h.c.slice(-30) : null, sector_flow: S.d.flows?.smart_5d_by_sector?.[U(s)?.sector], mine: S.holdings.find(x => x.symbol === s) || null });
    box.textContent = t || ruleText(s); }
  else if (a === 'aiRecovery') { const box = $('#recAI'); box.style.display = ''; box.querySelector('.txt').textContent = 'AI soch raha hai…';
    const losers = S.holdings.map(holdingView).filter(x => (x.plPct || 0) < -3).map(x => { const r = recoveryOf(x); return { sym: x.h.symbol, qty: x.h.qty, avg: x.h.avg, price: x.p, pl: x.plPct, sector: x.u.sector, verdict: r?.vtxt, conditions: r?.conds, score: x.u.score, fv: x.u.fv, snap: x.u.snap }; });
    const t = await ai(`Mere loss wale shares ka recovery plan banao. Budget Rs ${S.set.avg_budget} (zaroorat ho to zyada ka bhi batao, risk ke saath). Har share: hold/average/switch/cut, kitne share kab, naya avg, breakeven, aur bechne ki jagahein. Aakhir mein poore portfolio ke liye 3 qadam.`, { losers, portfolio: portfolioContext() });
    box.querySelector('.txt').textContent = t || 'AI ke liye Settings mein Gemini key daalein.'; }
  else if (a === 'saveSettings') {
    Object.assign(S.set, { alert_level: $('#s_alert').value, quiet_start: $('#s_qs').value, quiet_end: $('#s_qe').value, intraday_push: $('#s_intra').checked, shariah_only: $('#s_sh').checked,
      fee: +$('#s_fee').value, cgt: +$('#s_cgt').value, wht: +$('#s_wht').value, avg_budget: +$('#s_bud').value, zakat: $('#s_zak').checked, max_stock: +$('#s_ms').value, max_sector: +$('#s_mx').value, gemini_key: $('#s_key').value.trim(), gemini_model: $('#s_model').value.trim() });
    saveAll(); toast('Settings', 'Save ho gayin.'); }
  else if (a === 'exportCSV') exportCSV(el.dataset.w);
  else if (a === 'backup') { const { gemini_key, ...set } = S.set; download(`phoenix-backup-${today()}.json`, JSON.stringify({ holdings: S.holdings, journal: S.journal, watch: S.watch, filters: S.filters, settings: set, at: new Date().toISOString() }, null, 1), 'application/json'); }
  else if (a === 'copyRobot') { const { gemini_key, ...set } = S.set; const txt = JSON.stringify({ holdings: S.holdings, settings: set }); try { await navigator.clipboard.writeText(txt); toast('Copy', 'JSON copy ho gaya.'); } catch { modal(`<div class="b">Yeh copy karein</div><textarea style="width:100%;height:200px;margin-top:10px;background:#0F1116;color:var(--tx);border-radius:12px;border:1px solid var(--line)">${esc(txt)}</textarea>`); } }
  else if (a === 'logout') { await FB.A.signOut(FB.auth); }
  else if (a === 'signup') { const f = $('#lf'); try { await fbInit(); await FB.A.createUserWithEmailAndPassword(FB.auth, f.e.value, f.p.value); toast('Account', 'Ban gaya aur login ho gaya. Aap ka data cloud mein save ho raha hai.'); } catch (er) { toast('Account nahi bana', er.code === 'auth/email-already-in-use' ? 'Is email ka account pehle se hai: "Login" dabayen.' : er.message); } }
  else if (a === 'clearChat') { S.ui.chat = []; LS.set('phx_chat', []); render(); }
});

// ------------------------------------------------------------ live loop
function newAlerts() {
  const feed = S.d.alerts || []; if (!feed.length) return;
  const last = S.seenAlerts, fresh = last ? feed.filter(a => a.t > last) : [];
  S.seenAlerts = feed[0].t; LS.set('phx_seen', S.seenAlerts);
  fresh.slice(0, 2).reverse().forEach(a => toast(a.title, a.msg, 9000));
}
const busy = () => document.querySelector('.modal') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
async function refresh() {
  await Promise.all([loadAll(), loadLive()]);
  if (S.holdings.length) await Promise.all([...new Set(S.holdings.map(h => h.symbol))].map(hist));
  if (S.hist.KSE100 === undefined) await hist('KSE100');
  newAlerts(); LS.set('phx_lastpx', S.lastPx);
  if (!busy()) render();
}
async function liveTick() { if (document.hidden) return; await loadLive(); if (!busy()) render(); }
window.addEventListener('hashchange', () => { if (document.querySelector('.modal')) { document.querySelector('.modal').remove(); } render(); window.scrollTo(0, 0); });
(async () => {
  render(); await refresh(); fbInit();
  setInterval(refresh, 120000); setInterval(liveTick, 30000);
  setInterval(() => { S.hist = {}; S.comp = {}; }, 15 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) liveTick(); });
})();
})();
