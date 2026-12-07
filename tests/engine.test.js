import test from 'node:test';
import assert from 'node:assert/strict';
import { Q, parseQ, qText, isFriendly } from '../js/rational.js';
import { side, makeEq, applyMove, isTrue, isSolved, parts, chainOps, chainMatch, chainValues, attached } from '../js/equation.js';
import { makeGenerators } from '../js/generator.js';
import { lesson } from '../data/lessons/5-2.js';

const INV = { add: 'sub', sub: 'add', mul: 'div', div: 'mul' };

test('fractions are exact and print cleanly', () => {
  assert.equal(qText(Q.of(0.1).add(0.2)), '0.3');
  assert.equal(qText(new Q(-9, 6)), '−1.5');
  assert.equal(qText(new Q(8, 3)), '8/3');
  assert.equal(qText(Q.of(21.61).sub(Q.of(1.29).mul(9))), '10');
});

test('student input is read in every common form', () => {
  for (const [text, n, d] of [['-9', -9, 1], ['−9', -9, 1], ['7.5', 15, 2], ['.5', 1, 2], ['15/2', 15, 2], ['1 1/2', 3, 2], ['-1 1/2', -3, 2], ['$40', 40, 1], ['x = 5', 5, 1], ['5.', 5, 1]]) {
    assert.ok(parseQ(text)?.eq(new Q(n, d)), text);
  }
  for (const bad of ['', 'abc', '3/0', '-', '1.2.3', '2x']) assert.equal(parseQ(bad), null, bad);
});

test('moves on both sides keep an equation true; one-side moves break it', () => {
  const eq = makeEq(side(3, 6), side(0, 21), 5);
  for (const op of ['add', 'sub', 'mul', 'div']) {
    assert.ok(isTrue(applyMove(eq, { op, k: 4, sides: 'both' })), op);
    assert.ok(!isTrue(applyMove(eq, { op, k: 4, sides: 'left' })), op);
  }
  const divideFirst = applyMove(eq, { op: 'div', k: 3 });
  assert.equal(attached(divideFirst), 1);
  assert.ok(isSolved(applyMove(divideFirst, { op: 'sub', k: 2 })));
});

/** Undo the chain in reverse order and report every number a student would have to type. */
function solveByChain(eq) {
  const ops = chainOps(eq);
  const typed = [];
  let cur = eq;
  for (let i = ops.length - 1; i >= 0; i -= 1) {
    assert.equal(chainMatch(ops, cur), i + 1);
    cur = applyMove(cur, { op: INV[ops[i].op], k: ops[i].k, sides: 'both' });
    assert.ok(isTrue(cur));
    typed.push(parts(cur).cs.b);
  }
  return { cur, typed, ops };
}

test('every generated problem solves in two moves with calculator-free numbers', () => {
  const g = makeGenerators(lesson.stories);
  for (const name of ['barStory', 'oneSide', 'usedUp', 'intPlain', 'intNegative', 'divForm', 'twoRoutes', 'rateStory', 'transfer', 'mistake']) {
    for (let i = 0; i < 400; i += 1) {
      const p = g[name]();
      assert.ok(isTrue(p.eq), `${name} starts true`);
      const { cur, typed, ops } = solveByChain(p.eq);
      assert.equal(ops.length, 2, `${name} is two-step`);
      assert.ok(isSolved(cur), `${name} solves`);
      assert.ok(parts(cur).cs.b.eq(p.eq.x), `${name} gives the hidden x`);
      for (const t of typed) assert.ok(isFriendly(t), `${name} asks for ${qText(t)}`);
      assert.ok(chainValues(ops, p.eq.x).every(isFriendly), `${name} chain values`);
      if (p.story) assert.ok(!/[{}]|undefined|NaN/.test(p.story), p.story);
    }
  }
});

test('the two-routes problem stays in whole numbers either way', () => {
  const g = makeGenerators(lesson.stories);
  for (let i = 0; i < 300; i += 1) {
    const { eq } = g.twoRoutes();
    const { vs } = parts(eq);
    const d = applyMove(eq, { op: 'div', k: vs.a });
    assert.ok(parts(d).vs.b.isInt() && parts(d).cs.b.isInt());
  }
});

test('planted mistakes are really wrong, and exactly one option explains them', () => {
  const g = makeGenerators(lesson.stories);
  for (let i = 0; i < 600; i += 1) {
    const m = g.mistake();
    assert.ok(!Q.of(m.claimed).eq(m.eq.x), 'claimed answer differs from the real one');
    assert.ok(Number.isInteger(m.claimed) && Number.isInteger(m.checkValue));
    assert.notEqual(m.checkValue, m.r);
    assert.equal(m.options.filter((o) => o.ok).length, 1);
    const truth = m.lines.map((l) => isTrue(makeEq(l.left, l.right, m.eq.x)));
    assert.equal(truth.indexOf(false), m.wrong, `${m.kind}: first false line`);
  }
});

test('the rate story offers one correct equation', () => {
  const g = makeGenerators(lesson.stories);
  for (let i = 0; i < 200; i += 1) {
    const p = g.rateStory();
    assert.equal(p.options.filter((o) => o.ok).length, 1);
    for (const o of p.options) assert.ok(!/[{}]|undefined/.test(o.why + o.html));
  }
});
