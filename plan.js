// Le programme : 4 semaines de 7 jours. Pour changer une séance, c'est ici.
// Blocs possibles :
//   timer  : étapes chronométrées qui s'enchaînent
//   rounds : n tours d'exercices, avec récup entre les tours
//   total  : un nombre de répétitions à répartir librement
const effort = (label, s) => ({ label, s });
const recup = (label, s) => ({ label, s, rest: true });
const MIN = 60;

const cycleGainage = [
  effort('Planche', 30), recup('Récup', 30),
  effort('Côté droit', 30), recup('Récup', 30),
  effort('Côté gauche', 30), recup('Récup', 30),
];
const gainage = { type: 'timer', name: 'Gainage', steps: [recup('En place', 5), ...cycleGainage, ...cycleGainage] };

const jambes = {
  kind: 'renfo', name: 'Jambes',
  detail: 'Gainage 6 min, puis 4 tours : 30 squats, 1 min de chaise, 40 fentes.',
  blocks: [gainage, {
    type: 'rounds', name: 'Jambes', n: 4, rest: 60,
    ex: [{ name: 'Air squats', reps: 30 }, { name: 'Chaise', s: 60 }, { name: 'Fentes', reps: 40 }],
  }],
};

const fullBody = (crunchs, detail) => ({
  kind: 'renfo', name: 'Full body',
  detail: detail ?? `4 tours : 50 squats, ${crunchs} crunchs, 30 shoulder taps, 20 dips, 10 pompes.`,
  blocks: [{
    type: 'rounds', name: 'Full body', n: 4, rest: 60,
    ex: [
      { name: 'Air squats', reps: 50 }, { name: 'Crunchs', reps: crunchs }, { name: 'Shoulder taps', reps: 30 },
      { name: 'Dips sur chaise', reps: 20 }, { name: 'Pompes', reps: 10 },
    ],
  }],
});

const total = (name, exercice, goal, detail) => ({
  kind: 'renfo', name, detail, blocks: [{ type: 'total', name: exercice, goal }],
});

const footing = (objectif) => ({
  kind: 'course', name: 'Footing tranquille', detail: `45 min à allure très tranquille. ${objectif}`, km: true,
  blocks: [{ type: 'timer', name: 'Footing', steps: [effort('Allure tranquille', 45 * MIN)] }],
});

const fractionne = (n) => ({
  kind: 'course', name: 'Fractionné',
  detail: `15 min d'échauffement, ${n} × 2 min intenses avec 3 min tranquilles entre chaque, 10 min de retour au calme.`,
  blocks: [{
    type: 'timer', name: 'Fractionné',
    steps: [
      recup('Échauffement', 15 * MIN),
      ...Array.from({ length: n }, (_, i) => [
        effort(`Intense ${i + 1} sur ${n}`, 2 * MIN),
        ...(i < n - 1 ? [recup('Tranquille', 3 * MIN)] : []),
      ]).flat(),
      recup('Retour au calme', 10 * MIN),
    ],
  }],
});

const longue = (bpm) => ({
  kind: 'course', name: 'Sortie longue',
  detail: `1 h minimum, tranquille. ${bpm} bpm maximum : ralentis si tu dépasses.`,
  blocks: [{ type: 'timer', name: `Max ${bpm} bpm`, steps: [effort('Allure tranquille', 60 * MIN)] }],
});

const repos = { kind: 'repos', name: 'Récupération', detail: 'Rien à faire, repose-toi.', blocks: [] };

// Les 3 jours avant le premier lundi : on découvre les mouvements, sans forcer.
export const PREP = [
  {
    kind: 'renfo', name: 'Découverte',
    detail: '2 tours tranquilles : 10 squats, 10 crunchs, 10 shoulder taps, 5 dips, 5 pompes (sur les genoux si besoin).',
    blocks: [{
      type: 'rounds', name: 'Découverte', n: 2, rest: 90,
      ex: [
        { name: 'Air squats', reps: 10 }, { name: 'Crunchs', reps: 10 }, { name: 'Shoulder taps', reps: 10 },
        { name: 'Dips sur chaise', reps: 5 }, { name: 'Pompes', reps: 5 },
      ],
    }],
  },
  {
    kind: 'course', name: 'Marche et course',
    detail: '28 min : 5 × 2 min de course très lente, avec 2 min de marche entre chaque. Tu dois pouvoir parler.',
    blocks: [{
      type: 'timer', name: 'Marche et course',
      steps: [
        recup('Marche', 5 * MIN),
        ...Array.from({ length: 5 }, (_, i) => [
          effort(`Course ${i + 1} sur 5`, 2 * MIN),
          ...(i < 4 ? [recup('Marche', 2 * MIN)] : []),
        ]).flat(),
        recup('Marche', 5 * MIN),
      ],
    }],
  },
  { kind: 'repos', name: 'Récupération', detail: 'Repos, pour attaquer lundi en forme.', blocks: [] },
];

export const PLAN = [
  // Semaine 1
  jambes, footing('Objectif : 5 km si possible.'), repos, fractionne(3), fullBody(40), repos, longue(160),
  // Semaine 2
  // À CONFIRMER : « 100 crunchs au total » lu comme 4 × 25, le reste de la séance inchangé.
  jambes, footing('Objectif : la même distance qu\'en semaine 1.'), repos, fractionne(4),
  fullBody(25, '4 tours : 50 squats, 25 crunchs (100 au total), 30 shoulder taps, 20 dips, 10 pompes.'), repos, longue(160),
  // Semaine 3
  total('Jambes', 'Air squats', 200, '200 air squats au total, en autant de séries que tu veux.'),
  footing('Objectif : plus de kilomètres qu\'avant.'), repos, fractionne(4), fullBody(40), repos, longue(155),
  // Semaine 4
  repos, footing('Objectif : la même distance qu\'en semaine 3.'), repos, fractionne(3),
  total('Renforcement', 'Pompes', 70, '70 pompes au total, à répartir. Sur les genoux si besoin.'), repos, longue(155),
];

/** Séance du jour d : 0 à 27 pour le programme, -3 à -1 pour la préparation. */
export const seance = (d) => (d < 0 ? PREP[d + PREP.length] : PLAN[d]);
