import { PLAN, PREP, seance } from './plan.js';
import * as E from './engine.js';

const KEY = 'sport-planning';
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const root = document.getElementById('app');

// db est sauvegardé sur le téléphone ; cur = séance en cours, pour reprendre si Android ferme l'app.
let db = { start: null, done: {}, km: {}, cur: null };
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* première ouverture */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* stockage indisponible */ } };

const today = () => (db.start === null ? -1 : E.dayIndex(db.start, Date.now()));
let sel = Math.min(27, Math.max(-PREP.length, today()));
let inSession = false;
let lastBeep = null;

// ---- Son, vibration, écran allumé
let audio;
function unlockAudio() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* pas de son */ }
}
function beep(freq, dur) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + dur);
}
const signal = () => { beep(990, 0.6); navigator.vibrate?.([250, 100, 250]); };

let lock = null, locking = false;
async function syncWakeLock() {
  const want = inSession && document.visibilityState === 'visible';
  if (want && !lock && !locking && navigator.wakeLock) {
    locking = true;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch { /* refusé, par exemple batterie faible */ }
    locking = false;
    if (!inSession) lock?.release();
  } else if (!want) lock?.release();
}

// ---- Affichage
const svg = (d) => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const CHECK = svg('M4 13l5 5L20 7');
const when = (d) => `${JOURS[(d + 7) % 7]}, ${d < 0 ? 'préparation' : `semaine ${Math.floor(d / 7) + 1}`}`;
const kmTxt = (n) => String(n).replace('.', ',') + ' km';

/** Anneau : `parts` segments. part = remplissage 0..1 si un seul, sinon nombre de segments pleins. */
function ring(parts, part, top, mid, bot) {
  const R = 112, C = 2 * Math.PI * R, gap = parts > 1 ? 34 : 0, len = C / parts - gap;
  const arcs = parts === 1
    ? `<circle class="track" cx="130" cy="130" r="${R}"/><circle id="arc" class="fill" cx="130" cy="130" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - part)}"/>`
    : Array.from({ length: parts }, (_, k) => `<circle class="${k < part ? 'fill' : 'track'}" cx="130" cy="130" r="${R}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-(k * C / parts + gap / 2)}"/>`).join('');
  return `<div class="ring"><svg aria-hidden="true" viewBox="0 0 260 260">${arcs}</svg>
    <div class="ring-txt"><span>${top}</span><strong id="mid">${mid}</strong><span>${bot}</span></div></div>`;
}

function welcome() {
  const m = E.monday(Date.now()), n = new Date(m);
  n.setDate(n.getDate() + 7);
  const f = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  return `<main class="welcome"><h1>Ton programme, 4&nbsp;semaines</h1><p>Quand commence la semaine 1 ?</p>
    <button class="btn" data-a="start" data-v="${n.getTime()}">Lundi prochain, ${f(n)}</button>
    <button class="btn ghost" data-a="start" data-v="${m.getTime()}">Cette semaine, ${f(m)}</button></main>`;
}

function home() {
  const t = today(), s = seance(sel), nb = PLAN.filter((d, i) => d.kind !== 'repos' && db.done[i]).length;
  const titre = t < 0 ? `Début dans ${-t} jour${t < -1 ? 's' : ''}` : t > 27 ? 'Programme terminé' : `Semaine ${Math.floor(t / 7) + 1} sur 4`;
  const cell = (d, i) => {
    const done = d.kind !== 'repos' && db.done[i];
    return `<button class="cell ${i === sel ? 'sel' : ''} ${i === t ? 'today' : ''}" data-a="pick" data-v="${i}" aria-pressed="${i === sel}"
      aria-label="${when(i)} : ${d.name}${done ? ', fait' : ''}${i === t ? ', aujourd\'hui' : ''}"><span class="dot ${d.kind} ${done ? 'done' : ''}">${done ? CHECK : ''}</span></button>`;
  };
  // La ligne de préparation disparaît une fois le programme commencé.
  const prep = t < 0 ? `<span class="prep">Préparation</span>${PREP.map((d, k) => cell(d, k - PREP.length)).join('')}` : '';
  const cells = prep + PLAN.map(cell).join('');
  // Dernière distance notée avant ce footing, pour l'objectif « même distance » ou « plus loin ».
  const prev = s.km ? Object.keys(db.km).map(Number).filter((d) => d < sel).sort((a, b) => b - a)[0] : undefined;
  const infos = [
    s.km && db.km[sel] ? `Couru : ${kmTxt(db.km[sel])}` : '',
    prev !== undefined ? `Semaine ${Math.floor(prev / 7) + 1} : ${kmTxt(db.km[prev])}` : '',
  ].filter(Boolean).join(' · ');
  const go = db.cur?.d === sel ? 'Reprendre' : db.done[sel] ? 'Refaire' : 'Commencer';
  return `<main><header><h1>${titre}</h1><p>${nb} séance${nb > 1 ? 's' : ''} faite${nb > 1 ? 's' : ''} sur 19</p></header>
    <div class="grid">${JOURS.map((j) => `<span class="letter">${j[0]}</span>`).join('')}${cells}</div>
    <div class="legend"><span><i class="k renfo"></i>Renfo</span><span><i class="k course"></i>Course</span><span><i class="k repos"></i>Récup</span>
      <button class="link" data-a="reset">Recommencer</button></div>
    <section class="card"><p class="when">${sel === t ? 'Aujourd\'hui' : when(sel)}</p><h2>${s.name}</h2><p>${s.detail}</p>
      ${infos ? `<p class="infos">${infos}</p>` : ''}
      ${s.kind === 'repos' ? '' : `<div class="row"><button class="btn light" data-a="open">${go}</button>
      <button class="btn mark" data-a="mark" aria-pressed="${!!db.done[sel]}" aria-label="Séance faite">${CHECK}</button></div>`}
    </section></main>`;
}

function session() {
  const c = db.cur, s = seance(c.d), b = s.blocks[c.b], t = c.t;
  const wrap = (body, rest) => `<main class="session ${s.kind} ${rest ? 'rest' : ''}">
    <button class="back" data-a="back">Retour</button><h1>${b ? b.name : s.name}</h1>${body}</main>`;

  if (!b) return wrap(`${ring(1, 1, 'Séance', 'Finie', 'Bravo')}
    ${s.km ? `<label class="km">Distance parcourue (km)<input id="km" inputmode="decimal" autocomplete="off" placeholder="5,0" value="${db.km[c.d] ? String(db.km[c.d]).replace('.', ',') : ''}"></label>` : ''}
    <button class="btn big" data-a="finish">Enregistrer</button>`);

  if (t) {
    const st = t.steps[t.i], nx = t.steps[t.i + 1], ms = E.msLeft(t, Date.now());
    const apres = nx ? `Ensuite : ${nx.label}` : b.type === 'rounds' && st.rest ? `Ensuite : tour ${c.n + 1}` : '';
    return wrap(`${ring(1, ms / (st.s * 1000), st.label, E.clock(ms), t.run ? '' : 'En pause')}
      <p class="next" aria-live="polite">${apres}</p>
      <div class="row bottom"><button class="btn big" data-a="toggle">${t.run ? 'Pause' : 'Reprendre'}</button>
      <button class="btn big side" data-a="skip">Passer</button></div>`, st.rest);
  }

  if (b.type === 'timer') {
    const sec = b.steps.reduce((a, x) => a + x.s, 0);
    const liste = b.steps.filter((x) => x.label !== 'En place').slice(0, 9);
    return wrap(`${ring(1, 1, 'Durée', Math.floor(sec / 60), 'minutes')}
      <p class="next">${liste.length > 1 ? `${liste[0].label}, puis ${liste[1].label.toLowerCase()}…` : liste[0].label}</p>
      <button class="btn big" data-a="run">Démarrer</button>`);
  }

  if (b.type === 'rounds') return wrap(`${ring(b.n, c.n, 'Tour', c.n + 1, `sur ${b.n}`)}
    <ul class="list">${b.ex.map((x, i) => `<li><span>${x.name}</span>${x.s
      ? `<button class="chip" data-a="hold" data-v="${i}" aria-label="Lancer le minuteur ${x.name}">Lancer ${E.clock(x.s * 1000)}</button>`
      : `<b>${x.reps}</b>`}</li>`).join('')}</ul>
    <button class="btn big" data-a="round">Tour fini</button>`);

  const reste = b.goal - c.n;
  return wrap(`${ring(1, c.n / b.goal, 'Fait', c.n, `sur ${b.goal}`)}
    <p class="next">Encore ${reste}</p>
    <div class="row bottom">${E.seriesProposees(reste).map((n) => `<button class="btn big" data-a="add" data-v="${n}">+${n}</button>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-a="add" data-v="-5" ${c.n ? '' : 'disabled'}>Corriger −5</button>
    <button class="btn ghost" data-a="pause">Récup 1:00</button></div>`);
}

function render() {
  root.innerHTML = db.start === null ? welcome() : inSession ? session() : home();
  syncWakeLock();
}

// ---- Actions
const nextBlock = () => { db.cur = { ...db.cur, b: db.cur.b + 1, n: 0, t: null }; };
/** Fin d'un minuteur : un bloc « timer » passe au suivant, sinon on revient aux exercices. */
function setTimer(t) {
  db.cur.t = t;
  if (!t && seance(db.cur.d).blocks[db.cur.b].type === 'timer') nextBlock();
}
const startSteps = (steps) => { lastBeep = null; db.cur.t = E.startTimer(steps, Date.now()); };

const actions = {
  start: (v) => { db.start = v; sel = Math.min(27, Math.max(-PREP.length, today())); },
  pick: (v) => { sel = v; },
  mark: () => { if (db.done[sel]) delete db.done[sel]; else db.done[sel] = true; },
  reset: () => {
    if (!confirm('Recommencer le programme ? Les séances cochées et les distances seront effacées.')) return;
    db = { start: null, done: {}, km: {}, cur: null }; sel = 0;
  },
  open: () => {
    if (db.cur && db.cur.d !== sel && !confirm(`Une séance est en cours (${when(db.cur.d)}). L'abandonner ?`)) return;
    if (db.cur?.d !== sel) db.cur = { d: sel, b: 0, n: 0, t: null };
    inSession = true;
    history.pushState({ session: true }, '');
  },
  back: () => history.back(),
  run: () => startSteps(seance(db.cur.d).blocks[db.cur.b].steps),
  hold: (v) => {
    const x = seance(db.cur.d).blocks[db.cur.b].ex[v];
    startSteps([{ label: 'En place', s: 5, rest: true }, { label: x.name, s: x.s }]);
  },
  pause: () => startSteps([{ label: 'Récup', s: 60, rest: true }]),
  toggle: () => { db.cur.t = E.toggleTimer(db.cur.t, Date.now()); },
  skip: () => { lastBeep = null; setTimer(E.goTo(db.cur.t, db.cur.t.i + 1, Date.now())); },
  round: () => {
    const b = seance(db.cur.d).blocks[db.cur.b];
    db.cur.n += 1;
    if (db.cur.n >= b.n) nextBlock();
    else startSteps([{ label: 'Récup', s: b.rest, rest: true }]);
  },
  add: (v) => {
    const b = seance(db.cur.d).blocks[db.cur.b];
    db.cur.n = Math.max(0, db.cur.n + v);
    if (db.cur.n >= b.goal) nextBlock();
  },
  finish: () => {
    const { d } = db.cur, champ = document.getElementById('km');
    if (champ) {
      const km = parseFloat(champ.value.replace(',', '.'));
      if (km > 0 && km < 200) db.km[d] = km; else if (!champ.value.trim()) delete db.km[d];
      else { champ.focus(); champ.select(); return; }
    }
    db.done[d] = true; db.cur = null;
    history.back();
  },
};

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  unlockAudio();
  const { a, v } = el.dataset;
  actions[a](Number(v));
  save();
  if (a !== 'back' && a !== 'finish') render(); // ces deux-là passent par popstate
});

// Le bouton retour d'Android ramène à la grille ; la séance reste en mémoire.
addEventListener('popstate', () => { inSession = false; render(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { step(); render(); } });

function step() {
  const t = db.cur?.t;
  if (!t?.run) return;
  const now = Date.now(), u = E.tick(t, now);
  if (u !== t) { setTimer(u); save(); lastBeep = null; signal(); if (inSession) render(); return; }
  if (!inSession) return;
  const ms = E.msLeft(t, now), s = Math.ceil(ms / 1000);
  const mid = document.getElementById('mid'), arc = document.getElementById('arc');
  if (mid && mid.textContent !== E.clock(ms)) mid.textContent = E.clock(ms);
  arc?.setAttribute('stroke-dashoffset', 2 * Math.PI * 112 * (1 - ms / (t.steps[t.i].s * 1000)));
  if (s <= 3 && s > 0 && s !== lastBeep) { lastBeep = s; beep(660, 0.12); }
}

history.replaceState(null, '');
step();
render();
setInterval(step, 200);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
