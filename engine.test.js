import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, PREP, seance } from './plan.js';
import * as E from './engine.js';

const total = (d) => PLAN[d].blocks[0].steps.reduce((a, s) => a + s.s, 0);

test('programme : 28 jours, 19 séances', () => {
  assert.equal(PLAN.length, 28);
  assert.equal(PLAN.filter((d) => d.kind !== 'repos').length, 19);
});
test('durées', () => {
  assert.equal(total(0), 6 * 60 + 5); // gainage + mise en place
  assert.equal(total(3), 37 * 60);
  assert.equal(total(10), 42 * 60);
});
test('le minuteur rattrape les étapes après une veille', () => {
  const t = E.startTimer([{ s: 10 }, { s: 20 }, { s: 30 }], 0);
  const u = E.tick(t, 35000);
  assert.equal(u.i, 2);
  assert.equal(E.msLeft(u, 35000), 25000);
  assert.equal(E.tick(t, 60000), null);
});
test('pause et reprise conservent le temps restant', () => {
  const p = E.toggleTimer(E.startTimer([{ s: 10 }], 0), 4000);
  assert.equal(E.tick(p, 99000), p);
  assert.equal(E.msLeft(E.toggleTimer(p, 50000), 51000), 5000);
});
test('passer la dernière étape termine', () => {
  assert.equal(E.goTo(E.startTimer([{ s: 10 }], 0), 1, 0), null);
});
test('séries : jamais plus que le reste', () => {
  assert.deepEqual(E.seriesProposees(200), [5, 10, 20]);
  for (let r = 1; r < 200; r++) for (const n of E.seriesProposees(r)) assert.ok(n > 0 && n <= r);
});
test('jours : lundi, dimanche et changement d’heure', () => {
  const m = E.monday(new Date(2027, 0, 3, 12));
  assert.deepEqual([m.getDate(), m.getMonth(), m.getDay()], [28, 11, 1]);
  assert.equal(E.dayIndex(new Date(2027, 2, 22), new Date(2027, 2, 29, 0, 5)), 7);
});
test('horloge', () => { assert.equal(E.clock(60000), '1:00'); assert.equal(E.clock(100), '0:01'); });
test('préparation : 3 jours avant le lundi, 28 min de marche et course', () => {
  assert.equal(PREP.length, 3);
  assert.equal(seance(-3).name, 'Découverte');
  assert.equal(seance(-1).kind, 'repos');
  assert.equal(seance(-2).blocks[0].steps.reduce((a, s) => a + s.s, 0), 28 * 60);
  assert.equal(seance(0), PLAN[0]);
});
