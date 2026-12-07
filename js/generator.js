// Problem generators. Every problem is made fresh from random numbers, so a
// level can be replayed, and every number is chosen to be workable without a
// calculator. Story wording comes from the lesson's data file.

import { Q, qText } from './rational.js';
import { side, makeEq, eqHTML } from './equation.js';

export const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
export const pick = (arr) => arr[rnd(0, arr.length - 1)];
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = rnd(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const nonzero = (lo, hi) => {
  let n = 0;
  while (n === 0) n = rnd(lo, hi);
  return n;
};
const fill = (text, vals) => text.replace(/\{(\w+)\}/g, (_, k) => (k in vals ? vals[k] : `{${k}}`));

/** p·x + q = r, written var-first. */
function standard(p, q, x, opts) {
  const P = Q.of(p);
  const Qq = Q.of(q);
  const X = Q.of(x);
  return makeEq(side(P, Qq), side(0, P.mul(X).add(Qq)), X, opts);
}

export function makeGenerators(stories) {
  const g = {};

  /** A purchase that fits a bar diagram: p items at x dollars plus a fixed extra. */
  g.barStory = () => {
    const s = pick(stories.buy);
    const p = rnd(2, 5);
    const x = rnd(3, 9);
    let q = rnd(3, 12);
    if (q === p) q += 1;
    const r = p * x + q;
    return {
      eq: standard(p, q, x),
      unit: '$',
      story: fill(s.text, { who: pick(stories.names), p, q, r, item: s.item, items: s.items, extra: s.extra }),
    };
  };

  /** A plain equation for the one-side-only experiment. */
  g.oneSide = () => {
    const p = rnd(2, 4);
    const x = rnd(4, 8);
    let q = rnd(4, 10);
    if (q === p) q += 1;
    return { eq: standard(p, q, x), who: pick(stories.names) };
  };

  /** q − p·x = r: an amount being used up, which a simple bar cannot show. */
  g.usedUp = () => {
    const s = pick(stories.usedUp);
    const p = pick([1.5, 2.5, 2, 3]);
    const x = Number.isInteger(p) ? rnd(3, 8) : pick([2, 4, 6, 8]);
    const r = rnd(3, 12);
    const P = Q.of(p);
    const X = Q.of(x);
    const start = P.mul(X).add(r);
    return {
      eq: makeEq(side(P.neg(), start), side(0, r), X, { order: 'cv' }),
      story: fill(s.text, { q: qText(start), p: qText(P), r }),
    };
  };

  g.intPlain = () => {
    const p = rnd(2, 9);
    const x = rnd(2, 12);
    return { eq: standard(p, nonzero(-15, 15), x) };
  };

  g.intNegative = () => {
    const p = Math.random() < 0.35 ? -rnd(2, 6) : rnd(2, 8);
    const x = -rnd(2, 9);
    return { eq: standard(p, nonzero(-12, 12), x) };
  };

  /** x/n + q = r */
  g.divForm = () => {
    const n = rnd(2, 6);
    const m = nonzero(-6, 9);
    const q = nonzero(-9, 9);
    return { eq: standard(new Q(1, n), q, n * m) };
  };

  /** Both "subtract first" and "divide first" stay in whole numbers. */
  g.twoRoutes = () => {
    const p = rnd(2, 5);
    const x = rnd(2, 9);
    const q = p * rnd(1, 5);
    return { eq: standard(p, q, x) };
  };

  /** A fee plus a decimal rate, with the equation to be chosen first. */
  g.rateStory = () => {
    const s = pick(stories.rate);
    const rate = pick([1.5, 2.5, 3.5, 0.5]);
    const x = pick([4, 6, 8, 10, 12]);
    const fee = rnd(5, 20);
    const R = Q.of(rate);
    const total = R.mul(x).add(fee);
    const eq = standard(R, fee, x);
    const swapped = makeEq(side(fee, R), side(0, total), x);
    const grouped = `${qText(R)}(<i>x</i> + ${fee}) = ${qText(total)}`;
    return {
      eq,
      story: fill(s.text, { who: pick(stories.names), fee, rate: qText(R).includes('.') ? R.toNumber().toFixed(2) : qText(R), total: qText(total) }),
      options: shuffle([
        { html: eqHTML(eq), ok: true, why: s.right },
        { html: eqHTML(swapped), ok: false, why: fill(s.swapped, { fee, rate: qText(R) }) },
        { html: grouped, ok: false, why: fill(s.grouped, { fee, rate: qText(R) }) },
      ]),
    };
  };

  /** Forms the level has not shown before, to test whether the idea transfers. */
  g.transfer = (avoid) => {
    const forms = ['group', 'varRight', 'minusX'].filter((f) => f !== avoid);
    const form = pick(forms);
    if (form === 'group') {
      const n = rnd(2, 5);
      const c = nonzero(-6, 9);
      const k = nonzero(-9, 9);
      const x = n * c - k;
      // (x + k) / n = c
      return { form, eq: makeEq(side(new Q(1, n), new Q(k, n)), side(0, c), x, { group: { add: k, div: n } }) };
    }
    if (form === 'varRight') {
      const p = rnd(2, 8);
      const x = nonzero(-6, 9);
      const q = rnd(2, 12);
      return { form, eq: makeEq(side(0, p * x + q), side(p, q), x, { order: 'cv' }) };
    }
    const q = rnd(3, 15);
    const x = nonzero(-9, 12);
    return { form, eq: makeEq(side(-1, q), side(0, q - x), x, { order: 'cv' }) };
  };

  /** Worked steps with one planted mistake. */
  g.mistake = () => {
    const kind = pick(['oneSide', 'partialDivide', 'wrongInverse']);
    const who = pick(stories.names);
    let p; let q; let x; let lines; let wrong; let claimed; let options;
    const L = (la, lb, rb) => ({ left: side(la, lb), right: side(0, rb) });
    if (kind === 'oneSide') {
      do { p = rnd(2, 6); q = rnd(2, 12); } while ((2 * q) % p !== 0 || q === p);
      x = rnd(2, 9);
      const r = p * x + q;
      claimed = (r + q) / p;
      lines = [L(p, q, r), L(p, 0, r + q), L(1, 0, claimed)];
      wrong = 1;
      options = [
        { text: `${who} subtracted ${q} on the left side but added ${q} on the right side.`, ok: true },
        { text: `${who} should have divided by ${p} before doing anything else.`, ok: false, why: `Dividing first is allowed, but so is removing the ${q} first. The order is not the problem here.` },
        { text: `${who} divided by the wrong number in the last line.`, ok: false, why: `The last line divides both sides by ${p}, which correctly follows from the line above it.` },
      ];
    } else if (kind === 'partialDivide') {
      let j;
      do { p = rnd(2, 5); j = rnd(2, 3); q = p * j; x = rnd(2, 9); claimed = x + j - q; } while (claimed < 1);
      const r = p * x + q;
      lines = [L(p, q, r), L(1, q, r / p), L(1, 0, claimed)];
      wrong = 1;
      options = [
        { text: `${who} divided the ${p}x and the ${r} by ${p}, but did not divide the ${q}.`, ok: true },
        { text: `You are never allowed to divide before you subtract.`, ok: false, why: `Dividing first is allowed, as long as every term on both sides is divided.` },
        { text: `${who} subtracted the wrong number in the last line.`, ok: false, why: `The last line subtracts ${q} from both sides, which correctly follows from the line above it.` },
      ];
    } else {
      p = rnd(3, 6);
      do { q = rnd(2, 10); } while (q === p);
      x = rnd(2, 9);
      const r = p * x + q;
      claimed = p * x - p;
      lines = [L(p, q, r), L(p, 0, r - q), L(1, 0, claimed)];
      wrong = 2;
      options = [
        { text: `x is multiplied by ${p}, so it must be undone by dividing by ${p}. ${who} subtracted ${p} instead.`, ok: true },
        { text: `${who} should have added ${q} to both sides in the second line.`, ok: false, why: `The ${q} was added to ${p}x, so subtracting ${q} from both sides is correct.` },
        { text: `${who} only changed one side in the second line.`, ok: false, why: `Both sides had ${q} subtracted in the second line. Look at the last line instead.` },
      ];
    }
    const eq = standard(p, q, x);
    const checkValue = p * claimed + q;
    return { kind, who, eq, lines, wrong, claimed, checkValue, p, q, r: p * x + q, options: shuffle(options) };
  };

  return g;
}
