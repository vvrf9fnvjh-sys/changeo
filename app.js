'use strict';
const $ = s => document.querySelector(s);
const STORE = 'changeo';
const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
const state = Object.assign({ pair: ['EUR', 'KHR'], favs: ['USD', 'KHR', 'EUR', 'THB'], input: '5', side: 0, rates: null, date: 0, checked: 0 }, saved);
const save = () => localStorage.setItem(STORE, JSON.stringify(state));

const names = new Intl.DisplayNames(['fr'], { type: 'currency' });
const regions = new Intl.DisplayNames(['fr'], { type: 'region' });
// Monnaies remplacées par l'euro : [nom, unités pour 1 € (taux officiel fixe), drapeau, année du passage, pays]
const OLD = {
  FRF: ['franc français', 6.55957, '🇫🇷', 1999, 'france'],
  FRA: ['ancien franc (avant 1960)', 655.957, '🇫🇷', 1960, 'france'],
  BEF: ['franc belge', 40.3399, '🇧🇪', 1999, 'belgique'],
  LUF: ['franc luxembourgeois', 40.3399, '🇱🇺', 1999, 'luxembourg'],
  DEM: ['mark allemand', 1.95583, '🇩🇪', 1999, 'allemagne'],
  ITL: ['lire italienne', 1936.27, '🇮🇹', 1999, 'italie'],
  ESP: ['peseta espagnole', 166.386, '🇪🇸', 1999, 'espagne'],
  PTE: ['escudo portugais', 200.482, '🇵🇹', 1999, 'portugal'],
  NLG: ['florin néerlandais', 2.20371, '🇳🇱', 1999, 'pays-bas hollande'],
  ATS: ['schilling autrichien', 13.7603, '🇦🇹', 1999, 'autriche'],
  FIM: ['mark finlandais', 5.94573, '🇫🇮', 1999, 'finlande'],
  IEP: ['livre irlandaise', 0.787564, '🇮🇪', 1999, 'irlande'],
  GRD: ['drachme grecque', 340.75, '🇬🇷', 2001, 'grece'],
  SIT: ['tolar slovène', 239.64, '🇸🇮', 2007, 'slovenie'],
  CYP: ['livre chypriote', 0.585274, '🇨🇾', 2008, 'chypre'],
  MTL: ['lire maltaise', 0.4293, '🇲🇹', 2008, 'malte'],
  SKK: ['couronne slovaque', 30.126, '🇸🇰', 2009, 'slovaquie'],
  EEK: ['couronne estonienne', 15.6466, '🇪🇪', 2011, 'estonie'],
  LVL: ['lats letton', 0.702804, '🇱🇻', 2014, 'lettonie'],
  LTL: ['litas lituanien', 3.4528, '🇱🇹', 2015, 'lituanie'],
  HRK: ['kuna croate', 7.5345, '🇭🇷', 2023, 'croatie'],
  BGN: ['lev bulgare', 1.95583, '🇧🇬', 2026, 'bulgarie']
};
// Métaux précieux, comptés en grammes : [nom court, détail, source, pureté, icône]
const METALS = {
  AU24: ['Or 24k', 'or pur (999)', 'xau', 1, '🥇'],
  AU22: ['Or 22k', '916 millièmes', 'xau', 22 / 24, '🥇'],
  AU18: ['Or 18k', '750 millièmes', 'xau', 18 / 24, '🥇'],
  AU14: ['Or 14k', '585 millièmes', 'xau', 14 / 24, '🥇'],
  AU9: ['Or 9k', '375 millièmes', 'xau', 9 / 24, '🥇'],
  AG999: ['Argent pur', '999 millièmes', 'xag', 1, '🥈'],
  AG925: ['Argent 925', '925 millièmes', 'xag', .925, '🥈']
};
const OUNCE = 31.1034768; // grammes dans une once troy
// Combien d'unités (ou de grammes) pour 1 USD
function rate(c) {
  if (OLD[c]) return state.rates?.EUR * OLD[c][1];
  if (METALS[c]) { const [, , src, purity] = METALS[c]; return state.metals?.[src] * OUNCE / purity; }
  return state.rates?.[c];
}
const label = c => METALS[c] ? METALS[c][0] : c;
const name = c => { if (OLD[c]) return OLD[c][0]; if (METALS[c]) return 'en grammes'; try { return names.of(c); } catch { return c; } };
const flag = c => OLD[c]?.[2] || METALS[c]?.[4] || (/^X/.test(c) ? '🌐' : String.fromCodePoint(...[...c.slice(0, 2)].map(l => 127397 + l.charCodeAt())));
const unit = c => METALS[c] ? ' g' : '';
// Recherche par pays : devises partagées, puis code pays = 2 premières lettres
const SHARED = { EUR: 'france allemagne espagne italie belgique portugal europe', USD: 'etats-unis amerique cambodge equateur', XOF: 'senegal cote d\'ivoire mali benin togo burkina niger', XAF: 'cameroun gabon congo tchad', CHF: 'suisse', XPF: 'tahiti nouvelle-caledonie' };
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const country = c => { try { return /^X/.test(c) ? '' : regions.of(c.slice(0, 2)); } catch { return ''; } };
const haystack = c => plain(`${c} ${name(c)} ${OLD[c] ? OLD[c][4] : country(c)} ${SHARED[c] || ''}`);

const convert = (v, from, to) => v / rate(from) * rate(to);
function fmt(v) {
  const a = Math.abs(v);
  const opts = a >= 10000 ? { maximumFractionDigits: 0 }
    : a >= 1 || a === 0 ? { maximumFractionDigits: 2 }
    : { maximumSignificantDigits: 4 };
  return v.toLocaleString('fr-FR', opts);
}
const typed = () => {
  const [i, d] = state.input.split(',');
  return Number(i).toLocaleString('fr-FR') + (d === undefined ? '' : ',' + d);
};
const amount = () => Number(state.input.replace(',', '.'));

function fit(el) {
  el.style.fontSize = '';
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth && size > 16) el.style.fontSize = (size -= 2) + 'px';
}

function render() {
  const { pair, side, rates } = state;
  const ok = c => rates && rate(c) > 0;
  document.querySelectorAll('.card').forEach((card, i) => {
    const c = pair[i];
    card.classList.toggle('active', i === side);
    card.querySelector('.cur').innerHTML = `<span>${flag(c)}</span>${label(c)}<small>${name(c)}</small>▾`;
    const out = card.querySelector('.val');
    out.textContent = i === side ? typed() + unit(c) : ok(c) && ok(pair[side]) ? fmt(convert(amount(), pair[side], c)) + unit(c) : '—';
    fit(out);
  });
  const [a, b] = pair;
  $('#rate').textContent = ok(a) && ok(b) ? `1 ${METALS[a] ? 'g ' : ''}${label(a)} = ${fmt(convert(1, a, b))}${unit(b)} ${label(b)}` : '';
  $('#favlist').innerHTML = state.favs.filter(c => !pair.includes(c)).map(c =>
    `<li><button class="use" data-c="${c}"><span>${flag(c)} ${label(c)}</span><strong>${ok(c) && ok(pair[side]) ? fmt(convert(amount(), pair[side], c)) + unit(c) : '—'}</strong></button><button class="rm" data-c="${c}" aria-label="Retirer ${label(c)}">✕</button></li>`).join('');
}

function status(offline) {
  const el = $('#status');
  el.classList.toggle('warn', !!offline);
  if (!state.rates) { el.textContent = offline ? 'Pas de connexion : impossible de charger les taux.' : 'Chargement des taux…'; return; }
  const d = new Date(state.date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  el.textContent = (offline ? 'Hors ligne · taux du ' : 'Taux du marché du ') + d;
}

const SOURCES = [
  ['https://open.er-api.com/v6/latest/USD', j => {
    if (j.result !== 'success') throw new Error('réponse invalide');
    return { rates: j.rates, date: j.time_last_update_unix * 1000 };
  }],
  ...['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
    'https://latest.currency-api.pages.dev/v1/currencies/usd.json'].map(url => [url, j => {
    const iso = new Set(Intl.supportedValuesOf('currency'));
    const rates = {};
    for (const [k, v] of Object.entries(j.usd)) if (iso.has(k.toUpperCase()) && v > 0) rates[k.toUpperCase()] = v;
    return { rates, date: Date.parse(j.date) };
  }])
];

// Cours de l'or et de l'argent (onces par USD)
async function updateMetals() {
  for (const [url] of SOURCES.slice(1)) {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      if (!(j.usd.xau > 0 && j.usd.xag > 0)) throw new Error('métaux absents');
      state.metals = { xau: j.usd.xau, xag: j.usd.xag, date: Date.parse(j.date) };
      save(); render();
      if ($('#picker').open) fill();
      return;
    } catch (e) { console.warn(url, e); }
  }
}

let busy = false;
async function update() {
  if (busy) return;
  busy = true;
  const metals = updateMetals();
  $('#refresh').classList.add('spin');
  let done = false;
  for (const [url, parse] of SOURCES) {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error(r.status);
      const data = parse(await r.json());
      if (!data.rates.EUR || !data.rates.KHR) throw new Error('données incomplètes');
      Object.assign(state, data, { checked: Date.now() });
      save(); done = true; break;
    } catch (e) { console.warn(url, e); }
  }
  await metals;
  busy = false;
  $('#refresh').classList.remove('spin');
  status(!done); render();
}

function press(k) {
  let s = state.input;
  if (k === 'del') s = s.slice(0, -1) || '0';
  else if (k === 'clear') s = '0';
  else if (k === ',') { if (!s.includes(',')) s += ','; }
  else if (s.replace(',', '').length < 12 && !/,\d{2}$/.test(s)) s = s === '0' ? k : s + k;
  state.input = s; save(); render();
}

let held, cleared = false;
$('#pad').addEventListener('pointerdown', e => {
  cleared = false;
  if (e.target.dataset.k === 'del') held = setTimeout(() => { cleared = true; press('clear'); }, 500);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => $('#pad').addEventListener(t, () => clearTimeout(held)));
$('#pad').addEventListener('contextmenu', e => e.preventDefault());
$('#pad').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (cleared) { cleared = false; return; }
  press(b.dataset.k || b.textContent);
});

// Rendre une carte active en gardant le montant qu'elle affichait
function activate(i) {
  if (i === state.side) return;
  if (state.rates) {
    const v = convert(amount(), state.pair[state.side], state.pair[i]);
    if (Number.isFinite(v)) state.input = String(Math.round(v * 100) / 100).replace('.', ',');
  }
  state.side = i; save(); render();
}

let target, tab = 'cur';
const tabOf = c => METALS[c] ? 'metal' : OLD[c] ? 'old' : 'cur';
function openPicker(t) {
  target = t;
  $('#search').value = '';
  const current = t === 'fav' ? '' : state.pair[t];
  if (METALS[current] && t === state.side) $('#grams').value = state.input;
  setTab(current ? tabOf(current) : 'cur');
  $('#picker').showModal();
}
function setTab(t) {
  tab = t;
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  $('#search').hidden = t === 'metal';
  $('#weight').hidden = t !== 'metal' || target === 'fav';
  $('#note').textContent = t === 'old' ? "Taux officiel fixé au passage à l'euro, sans tenir compte de l'inflation."
    : t === 'metal' ? "Valeur du métal au cours du marché. Un bijoutier rachète en général moins cher." : '';
  fill();
}
function fill() {
  const q = plain($('#search').value.trim());
  const item = (c, title, detail) => `<li><button data-c="${c}"><span>${flag(c)}</span><b>${title}</b><span>${detail}</span></button></li>`;
  let html;
  if (tab === 'metal') {
    const eur = c => state.metals && state.rates ? `${fmt(convert(1, c, 'EUR'))} € / g` : '';
    html = Object.keys(METALS).map(c => item(c, label(c), `${METALS[c][1]}<em>${eur(c)}</em>`)).join('');
  } else if (tab === 'old') {
    html = Object.keys(OLD).filter(c => haystack(c).includes(q))
      .map(c => item(c, c === 'FRA' ? 'AF' : c, `${name(c)}<em>jusqu'en ${OLD[c][3]}</em>`)).join('');
  } else {
    const codes = (state.rates ? Object.keys(state.rates) : [...new Set([...state.pair, ...state.favs])]).filter(c => !OLD[c] && !METALS[c]);
    const top = ['EUR', 'USD', 'KHR', 'THB', 'VND', 'GBP'];
    const rank = c => (top.indexOf(c) + 1) || 99;
    html = codes.filter(c => haystack(c).includes(q))
      .sort((a, b) => rank(a) - rank(b) || name(a).localeCompare(name(b), 'fr'))
      .map(c => item(c, c, name(c))).join('');
  }
  $('#list').innerHTML = html;
}
$('#tabs').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.tab; if (t) { $('#search').value = ''; setTab(t); } });

document.querySelectorAll('.card').forEach((card, i) => card.addEventListener('click', e => {
  e.target.closest('.cur') ? openPicker(i) : activate(i);
}));
$('#swap').addEventListener('click', () => { state.pair.reverse(); save(); render(); });
$('#addfav').addEventListener('click', () => openPicker('fav'));
$('#close').addEventListener('click', () => $('#picker').close());
$('#search').addEventListener('input', fill);
$('#list').addEventListener('click', e => {
  const c = e.target.closest('button')?.dataset.c;
  if (!c) return;
  if (target === 'fav') { if (!state.favs.includes(c)) state.favs.push(c); }
  else {
    if (state.pair[1 - target] === c) state.pair.reverse();
    else state.pair[target] = c;
    // Métal : le poids saisi devient le montant à convertir
    const grams = Number($('#grams').value.replace(',', '.'));
    if (METALS[c] && grams > 0) {
      state.input = String(Math.round(Math.min(grams, 1e9) * 100) / 100).replace('.', ',');
      state.side = target;
    }
  }
  $('#grams').value = '';
  save(); render(); $('#picker').close();
});
$('#favlist').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('rm')) state.favs = state.favs.filter(c => c !== b.dataset.c);
  else state.pair[1 - state.side] = b.dataset.c;
  save(); render();
});
$('#refresh').addEventListener('click', update);
addEventListener('keydown', e => {
  if ($('#picker').open) return;
  if (/^\d$/.test(e.key)) press(e.key);
  else if (e.key === ',' || e.key === '.') press(',');
  else if (e.key === 'Backspace') press('del');
});
addEventListener('online', update);
addEventListener('offline', () => status(true));
addEventListener('resize', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - state.checked > 15 * 60e3) update(); });

status(false); render(); update();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
