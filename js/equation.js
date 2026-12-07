// A linear equation in one unknown. Each side is a·x + b, held exactly.
// The equation also carries the hidden value of x, so the page can show
// whether a student's move kept the two sides equal.

import { Q, qText, qHTML, frac, isFriendly } from './rational.js';

export function side(a, b) {
  return { a: Q.of(a), b: Q.of(b) };
}

/**
 * opts.order: 'vc' writes 3x + 6, 'cv' writes 6 + 3x (or 20 − 1.5x).
 * opts.group: { add, div } writes the variable side as (x + add) / div.
 */
export function makeEq(left, right, x, opts = {}) {
  return {
    left,
    right,
    x: Q.of(x),
    v: opts.v || 'x',
    order: opts.order || 'vc',
    group: opts.group ? { add: Q.of(opts.group.add), div: Q.of(opts.group.div) } : null,
  };
}

export const OPS = {
  add: { sym: '+', fn: (s, k) => side(s.a, s.b.add(k)) },
  sub: { sym: '−', fn: (s, k) => side(s.a, s.b.sub(k)) },
  mul: { sym: '×', fn: (s, k) => side(s.a.mul(k), s.b.mul(k)) },
  div: { sym: '÷', fn: (s, k) => side(s.a.div(k), s.b.div(k)) },
};

/** move = { op, k, sides: 'both' | 'left' | 'right' } */
export function applyMove(eq, move) {
  const k = Q.of(move.k);
  const f = (s) => OPS[move.op].fn(s, k);
  const sides = move.sides || 'both';
  return {
    ...eq,
    group: null,
    left: sides === 'right' ? eq.left : f(eq.left),
    right: sides === 'left' ? eq.right : f(eq.right),
  };
}

export function moveAllowed(move) {
  const k = Q.of(move.k);
  if (k.isZero()) return false;
  return true;
}

export function valueOf(s, x) {
  return s.a.mul(x).add(s.b);
}

export function isTrue(eq) {
  return valueOf(eq.left, eq.x).eq(valueOf(eq.right, eq.x));
}

export function varSideName(eq) {
  if (!eq.left.a.isZero()) return 'left';
  if (!eq.right.a.isZero()) return 'right';
  return null;
}

/** The side holding x, and the side that is just a number. */
export function parts(eq) {
  const name = varSideName(eq) || 'left';
  const other = name === 'left' ? 'right' : 'left';
  return { vs: eq[name], cs: eq[other], vsName: name, csName: other };
}

export function isSolved(eq) {
  const { vs, cs } = parts(eq);
  return vs.a.isOne() && vs.b.isZero() && cs.a.isZero() && isTrue(eq);
}

/** How many operations are still attached to x. */
export function attached(eq) {
  const { vs } = parts(eq);
  return (vs.a.isOne() ? 0 : 1) + (vs.b.isZero() ? 0 : 1);
}

/** How many numbers in the equation are awkward fractions. */
export function messiness(eq) {
  return [eq.left.a, eq.left.b, eq.right.a, eq.right.b].filter((q) => !isFriendly(q)).length;
}

// ---------- Writing equations ----------

// The multiplier and the added number are marked so that they can share a
// colour with the matching bar pieces and build arrows.
const coef = (t) => `<span class="t-coef">${t}</span>`;
const konst = (t) => `<span class="t-const">${t}</span>`;

function varTerm(a, v) {
  const sg = a.sign() < 0 ? '−' : '';
  const m = a.abs();
  const vh = `<i>${v}</i>`;
  if (m.isOne()) return sg + vh;
  if (m.n === 1) return sg + frac(vh, coef(m.d));
  const t = qText(m);
  if (t.includes('/')) return sg + coef(frac(m.n, m.d)) + vh;
  return sg + coef(t) + vh;
}

function paren(q) {
  return q.sign() < 0 ? `(${qHTML(q)})` : qHTML(q);
}

export function sideHTML(s, eq) {
  if (s.a.isZero()) return qHTML(s.b);
  if (eq.group && !s.a.isZero()) {
    const g = eq.group;
    const inner = `<i>${eq.v}</i> ${g.add.sign() < 0 ? '−' : '+'} ${konst(qHTML(g.add.abs()))}`;
    return frac(inner, coef(qHTML(g.div)));
  }
  if (s.b.isZero()) return varTerm(s.a, eq.v);
  if (eq.order === 'cv') {
    return `${konst(qHTML(s.b))} ${s.a.sign() < 0 ? '−' : '+'} ${varTerm(s.a.abs(), eq.v)}`;
  }
  return `${varTerm(s.a, eq.v)} ${s.b.sign() < 0 ? '−' : '+'} ${konst(qHTML(s.b.abs()))}`;
}

/**
 * The line a student would write to show a move before simplifying,
 * e.g. 5x + 4 − 4 = 19 − 4. Returns the two sides separately.
 */
export function workingHTML(eq, move) {
  const sides = move.sides || 'both';
  const did = `<span class="did">${OPS[move.op].sym} ${paren(Q.of(move.k))}</span>`;
  const one = (s, name) => {
    const base = sideHTML(s, eq);
    if (sides !== 'both' && sides !== name) return base;
    const twoTerms = !s.a.isZero() && !s.b.isZero() && !eq.group;
    const wrap = (move.op === 'mul' || move.op === 'div') && twoTerms ? `(${base})` : base;
    return `${wrap} ${did}`;
  };
  return { left: one(eq.left, 'left'), right: one(eq.right, 'right') };
}

export function eqHTML(eq) {
  return `${sideHTML(eq.left, eq)} = ${sideHTML(eq.right, eq)}`;
}

export function moveShort(move) {
  return `${OPS[move.op].sym} ${paren(Q.of(move.k))}`;
}

export function moveText(move) {
  const k = paren(Q.of(move.k));
  const where = move.sides === 'left' ? 'the left side only' : move.sides === 'right' ? 'the right side only' : 'both sides';
  switch (move.op) {
    case 'add': return `Add ${k} to ${where}`;
    case 'sub': return `Subtract ${k} from ${where}`;
    case 'mul': return `Multiply ${where} by ${k}`;
    default: return `Divide ${where} by ${k}`;
  }
}

/** The arithmetic a student does on the number side, e.g. "21 − 6". */
export function arithmeticText(value, move) {
  const k = Q.of(move.k);
  const kt = k.sign() < 0 ? `(${qText(k)})` : qText(k);
  return `${qText(value)} ${OPS[move.op].sym} ${kt}`;
}

/** Numbers worth offering as move buttons for this equation. */
export function chipValues(eq) {
  const { vs, cs } = parts(eq);
  const out = [];
  const push = (q) => {
    if (!q.isZero() && !out.some((o) => o.eq(q))) out.push(q);
  };
  if (eq.group) {
    push(eq.group.add.abs());
    push(eq.group.div);
  } else {
    if (!vs.b.isZero()) push(vs.b.abs());
    if (!vs.a.isOne()) {
      const m = vs.a.abs();
      const shown = m.n === 1 ? new Q(m.d) : m;
      if (!shown.isOne()) push(shown);
      if (vs.a.sign() < 0) push(shown.neg());
    }
  }
  if (!cs.b.isZero()) push(cs.b.abs());
  return out.slice(0, 5);
}

// ---------- The do / undo chain ----------

/** The operations done to x, in order, to build the variable side. */
export function chainOps(eq) {
  const { vs } = parts(eq);
  if (eq.group) {
    return [
      { op: 'add', k: eq.group.add },
      { op: 'div', k: eq.group.div },
    ];
  }
  const ops = [];
  if (!vs.a.isOne()) ops.push({ op: 'mul', k: vs.a });
  if (!vs.b.isZero()) ops.push({ op: 'add', k: vs.b });
  return ops;
}

export function opLabel(o) {
  const k = o.k;
  if (o.op === 'add') return `${k.sign() < 0 ? '−' : '+'} ${qHTML(k.abs())}`;
  if (o.op === 'div') return `÷ ${paren(k)}`;
  if (k.abs().n === 1 && !k.abs().isOne()) return `÷ ${paren(k.inv())}`;
  return `× ${paren(k)}`;
}

export function inverseLabel(o) {
  const k = o.k;
  if (o.op === 'add') return `${k.sign() < 0 ? '+' : '−'} ${qHTML(k.abs())}`;
  if (o.op === 'div') return `× ${paren(k)}`;
  if (k.abs().n === 1 && !k.abs().isOne()) return `× ${paren(k.inv())}`;
  return `÷ ${paren(k)}`;
}

/** Linear forms of x after 0, 1, 2… chain operations. */
export function chainForms(ops) {
  const forms = [side(1, 0)];
  for (const o of ops) forms.push(OPS[o.op].fn(forms[forms.length - 1], o.k));
  return forms;
}

/** Values in each chain box, given the hidden x. */
export function chainValues(ops, x) {
  return chainForms(ops).map((f) => valueOf(f, x));
}

/**
 * Which chain box does this equation reveal? Returns the index of the box whose
 * value is now a known number, or null if the equation matches no box.
 */
export function chainMatch(ops, eq) {
  if (!isTrue(eq)) return null;
  const { vs, cs } = parts(eq);
  if (!cs.a.isZero()) return null;
  const forms = chainForms(ops);
  for (let i = 0; i < forms.length; i += 1) {
    if (forms[i].a.eq(vs.a) && forms[i].b.eq(vs.b)) return i;
  }
  return null;
}
