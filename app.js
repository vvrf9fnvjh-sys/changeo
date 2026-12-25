'use strict';
const $ = s => document.querySelector(s);
const STORE = 'changeo';
const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
const state = Object.assign({ pair: ['EUR', 'KHR'], favs: ['USD', 'KHR', 'EUR', 'THB'], input: '5', side: 0, rates: null, date: 0, checked: 0 }, saved);
const save = () => localStorage.setItem(STORE, JSON.stringify(state));

const names = new Intl.DisplayNames(['fr'], { type: 'currency' });
const regions = new Intl.DisplayNames(['fr'], { type: 'region' });
const name = c => { try { return names.of(c); } catch { return c; } };
const flag = c => /^X/.test(c) ? '🌐' : String.fromCodePoint(...[...c.slice(0, 2)].map(l => 127397 + l.charCodeAt()));
// Recherche par pays : devises partagées, puis code pays = 2 premières lettres
const SHARED = { EUR: 'france allemagne espagne italie belgique portugal europe', USD: 'etats-unis amerique cambodge equateur', XOF: 'senegal cote d\'ivoire mali benin togo burkina niger', XAF: 'cameroun gabon congo tchad', CHF: 'suisse', XPF: 'tahiti nouvelle-caledonie' };
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const country = c => { try { return /^X/.test(c) ? '' : regions.of(c.slice(0, 2)); } catch { return ''; } };
const haystack = c => plain(`${c} ${name(c)} ${country(c)} ${SHARED[c] || ''}`);

const convert = (v, from, to) => v / state.rates[from] * state.rates[to];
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
  const ok = c => rates && rates[c];
  document.querySelectorAll('.card').forEach((card, i) => {
    const c = pair[i];
    card.classList.toggle('active', i === side);
    card.querySelector('.cur').innerHTML = `<span>${flag(c)}</span>${c}<small>${name(c)}</small>▾`;
    const out = card.querySelector('.val');
    out.textContent = i === side ? typed() : ok(c) && ok(pair[side]) ? fmt(convert(amount(), pair[side], c)) : '—';
    fit(out);
  });
  const [a, b] = pair;
  $('#rate').textContent = ok(a) && ok(b) ? `1 ${a} = ${fmt(convert(1, a, b))} ${b}` : '';
  $('#favlist').innerHTML = state.favs.filter(c => !pair.includes(c)).map(c =>
    `<li><button class="use" data-c="${c}"><span>${flag(c)} ${c}</span><strong>${ok(c) && ok(pair[side]) ? fmt(convert(amount(), pair[side], c)) : '—'}</strong></button><button class="rm" data-c="${c}" aria-label="Retirer ${c}">✕</button></li>`).join('');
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

let busy = false;
async function update() {
  if (busy) return;
  busy = true;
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

let target;
function openPicker(t) {
  target = t;
  $('#search').value = '';
  fill('');
  $('#picker').showModal();
}
function fill(q) {
  const codes = state.rates ? Object.keys(state.rates) : [...new Set([...state.pair, ...state.favs])];
  const top = ['EUR', 'USD', 'KHR', 'THB', 'VND', 'GBP'];
  const rank = c => (top.indexOf(c) + 1) || 99;
  $('#list').innerHTML = codes.filter(c => haystack(c).includes(plain(q.trim())))
    .sort((a, b) => rank(a) - rank(b) || name(a).localeCompare(name(b), 'fr'))
    .map(c => `<li><button data-c="${c}"><span>${flag(c)}</span><b>${c}</b><span>${name(c)}</span></button></li>`).join('');
}

document.querySelectorAll('.card').forEach((card, i) => card.addEventListener('click', e => {
  e.target.closest('.cur') ? openPicker(i) : activate(i);
}));
$('#swap').addEventListener('click', () => { state.pair.reverse(); save(); render(); });
$('#addfav').addEventListener('click', () => openPicker('fav'));
$('#close').addEventListener('click', () => $('#picker').close());
$('#search').addEventListener('input', e => fill(e.target.value));
$('#list').addEventListener('click', e => {
  const c = e.target.closest('button')?.dataset.c;
  if (!c) return;
  if (target === 'fav') { if (!state.favs.includes(c)) state.favs.push(c); }
  else if (state.pair[1 - target] === c) state.pair.reverse();
  else state.pair[target] = c;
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
