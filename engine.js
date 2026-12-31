// Logique pure (sans écran), testée dans engine.test.js.

export const startTimer = (steps, now) => ({ steps, i: 0, run: true, end: now + steps[0].s * 1000, left: steps[0].s * 1000 });

export const msLeft = (t, now) => Math.max(0, t.run ? t.end - now : t.left);

export const toggleTimer = (t, now) =>
  t.run ? { ...t, run: false, left: msLeft(t, now) } : { ...t, run: true, end: now + t.left };

/** Avance le minuteur ; rattrape plusieurs étapes si l'app était en veille. null = terminé. */
export function tick(t, now) {
  while (t.run && now >= t.end) {
    const next = t.steps[t.i + 1];
    if (!next) return null;
    t = { ...t, i: t.i + 1, end: t.end + next.s * 1000 };
  }
  return t;
}

/** Va à l'étape i (en gardant pause/lecture). null = après la dernière. */
export function goTo(t, i, now) {
  const step = t.steps[Math.max(0, i)];
  if (!step) return null;
  return { ...t, i: Math.max(0, i), left: step.s * 1000, end: now + step.s * 1000 };
}

export const clock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Boutons « +N » proposés pour un total à répartir. À personnaliser. */
export function seriesProposees(reste) {
  const choix = [5, 10, 20].filter((n) => n <= reste);
  return choix.length ? choix : [reste];
}

/** Lundi de la semaine de `date`, à minuit. */
export function monday(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Numéro du jour dans le programme (0 = premier lundi ; négatif = pas commencé). */
export const dayIndex = (start, now) => {
  const a = new Date(start), b = new Date(now);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
};
