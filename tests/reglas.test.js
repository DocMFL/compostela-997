import test from 'node:test';
import assert from 'node:assert/strict';
import { score, best, judge } from '../src/game/minigames.js';
import { ITEMS, RECIPES } from '../src/game/data.js';

test('dados: combinaciones básicas', () => {
  assert.equal(score([1]), 100); assert.equal(score([5, 5]), 100); assert.equal(score([1, 1, 1]), 1000);
  assert.equal(score([4, 4, 4]), 400); assert.equal(score([4, 4, 4, 4]), 800); assert.equal(score([1, 2, 3, 4, 5, 6]), 1500);
});
test('dados: sobra un dado que no puntúa', () => { assert.equal(score([1, 2]), 0); assert.equal(score([]), 0); assert.equal(score([3, 3]), 0); });
test('dados: la mejor selección nunca vale menos que un as suelto', () => {
  assert.equal(best([2, 3, 4, 6])[0], 0); assert.equal(best([1, 2, 3, 4, 6, 6])[0], 100); assert.equal(best([5, 5, 5, 1, 2, 2])[0], 600);
});
test('alquimia: seguir la receta da calidad perfecta', () => {
  for (const [id, r] of Object.entries(RECIPES)) {
    const w = { base: r.base, herbs: { ...r.herbs }, mor: Object.fromEntries(r.grind.map((h) => [h, r.herbs[h]])), boil: r.boil };
    assert.equal(judge(id, w), 1, id); assert.ok(judge(id, { ...w, boil: r.boil + 2 }) < 0.7, id); assert.equal(judge(id, { ...w, base: 'otra' }), 0, id);
    assert.ok(ITEMS[id], `${id} existe como objeto`); for (const h in r.herbs) assert.ok(ITEMS[h], h);
  }
});
