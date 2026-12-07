// The two pictures that sit beside the equation: the bar diagram and the
// build / undo strip. Both are drawn from the current equation, so they always
// agree with it.

import { Q, qText, qHTML } from './rational.js';
import { parts, valueOf, isTrue, isSolved, chainValues, chainForms, sideHTML, opLabel, inverseLabel } from './equation.js';

export const W = 520;

/** Can this equation be drawn as "some equal boxes plus a chunk makes a total"? */
export function barable(eq) {
  const { vs, cs } = parts(eq);
  return (
    cs.a.isZero() &&
    vs.a.isInt() && vs.a.n >= 1 && vs.a.n <= 10 &&
    vs.b.sign() >= 0 &&
    eq.x.sign() > 0 &&
    cs.b.sign() > 0
  );
}

/** The longest bar this equation needs, in the equation's own units. */
export function barSpan(eq) {
  if (!barable(eq)) return 0;
  const { vs, cs } = parts(eq);
  return Math.max(cs.b.toNumber(), vs.a.n * eq.x.toNumber() + vs.b.toNumber());
}

/**
 * opts.interactive: pieces can be dragged or tapped.
 * opts.span: units the full width stands for (kept fixed across a problem, so
 *   bars really get shorter when something is taken away).
 * opts.ghost: pieces that have just left, drawn so they can be seen leaving:
 *   { type: 'sub', amount } or { type: 'div', parts }.
 * opts.caption: a sentence about the last move, replacing the default note.
 */
export function barHTML(eq, unit = '', opts = {}) {
  const interactive = opts.interactive !== false;
  const act = (name, label) => (interactive ? `data-action="${name}" tabindex="0" role="button" aria-label="${label}"` : '');
  if (!barable(eq)) {
    return `<p class="note">A bar can't show this equation simply, because an amount is being taken away or is negative. The moves work exactly the same without the picture.</p>`;
  }
  const { vs, cs } = parts(eq);
  const x = eq.x.toNumber();
  const n = vs.a.n;
  const b = vs.b.toNumber();
  const top = cs.b.toNumber();
  const scale = W / Math.max(opts.span || 0, barSpan(eq));
  const lab = (q) => `${unit}${qText(q)}`;
  const num = (v) => `${unit}${qText(Q.of(String(v)))}`;
  const solved = isSolved(eq);
  const box = (cls, px, y, w, label, textCls = '') => `<rect x="${px}" y="${y}" width="${w}" height="46" rx="6"/>` +
    (w >= 14 ? `<text x="${px + w / 2}" y="${y + 30}" text-anchor="middle" class="${textCls}">${label}</text>` : '');
  let out = `<svg class="bar" viewBox="0 0 ${W + 4} 132" role="group" aria-label="Bar diagram">`;
  out += `<rect class="bar-total" x="2" y="6" width="${top * scale}" height="46" rx="6"/>`;
  out += `<text x="${2 + (top * scale) / 2}" y="36" text-anchor="middle">${lab(cs.b)}</text>`;
  // The slice of the total that matches the added piece; shown while that piece is held.
  if (b > 0 && b < top) {
    out += `<g class="top-slice" aria-hidden="true"><rect x="${2 + (top - b) * scale}" y="6" width="${b * scale}" height="46" rx="6"/></g>`;
  }
  let px = 2;
  for (let i = 0; i < n; i += 1) {
    const w = x * scale;
    out += `<g class="bar-var ${interactive ? 'tap' : ''}" ${act('bar-var', `One ${eq.v} box. ${solved ? '' : 'Split the bar into equal parts.'}`)}>`;
    out += `${box('', px, 62, w, eq.v, 'var')}</g>`;
    px += w;
  }
  if (b > 0) {
    out += `<g class="bar-const ${interactive ? 'tap' : ''}" ${act('bar-const', `The ${lab(vs.b)} piece. Take it off the bar.`)}>`;
    out += `${box('', px, 62, b * scale, lab(vs.b))}</g>`;
  }
  const g = opts.ghost;
  if (g && g.type === 'sub') {
    const w = g.amount * scale;
    out += `<g class="leaving g-const" aria-hidden="true">${box('', 2 + top * scale, 6, w, num(g.amount))}</g>`;
    out += `<g class="leaving g-const" aria-hidden="true">${box('', px + b * scale, 62, w, num(g.amount))}</g>`;
  } else if (g && g.type === 'div') {
    for (let i = 1; i < g.parts; i += 1) {
      out += `<g class="leaving g-total" aria-hidden="true">${box('', 2 + i * top * scale, 6, top * scale, lab(cs.b))}</g>`;
      out += `<g class="leaving g-var" aria-hidden="true">${box('', 2 + i * x * scale, 62, x * scale, eq.v, 'var')}</g>`;
    }
  }
  out += '</svg>';
  if (!isTrue(eq)) {
    out += `<p class="note bad">The two bars are different lengths now. The top is ${lab(cs.b)} but the bottom adds up to ${lab(valueOf(vs, eq.x))}.</p>`;
  } else if (opts.caption) {
    out += `<p class="note cap ${g ? 'new' : ''}">${opts.caption}</p>`;
  } else if (solved) {
    out += `<p class="note good">One ${eq.v} box is the whole bar: ${eq.v} = ${lab(cs.b)}.</p>`;
  } else {
    out += `<p class="note">Top bar: the total. Bottom bar: how the total is built.${interactive && b > 0 ? ' Drag a piece off, or tap it.' : ''}</p>`;
  }
  return out;
}

/** The number a student sees on a build arrow: 9 for "+ 9" or "− 9", 4 for "÷ 4". */
export function linkNumber(o) {
  if (o.op === 'add') return o.k.abs();
  if (o.op === 'mul' && o.k.abs().n === 1 && !o.k.abs().isOne()) return o.k.inv();
  return o.k;
}

/**
 * The build / undo strip. Each column is one stage of building the variable
 * side: the top row shows the expression at that stage, the bottom row shows
 * what that expression is worth. Top arrows read left to right (what was done
 * to the variable); bottom arrows read right to left (how it was undone).
 * knownFrom: index of the first stage whose value the student has found.
 * opts.interactive: backwards arrows can be tapped. opts.pick: the tapped arrow.
 */
export function chainHTML(ops, eq0, knownFrom, opts = {}) {
  const forms = chainForms(ops);
  const vals = chainValues(ops, eq0.x);
  const n = ops.length;
  const expr = (i) => sideHTML(forms[i], { v: eq0.v, order: eq0.order, group: i === n ? eq0.group : null });
  let top = '<span class="strip-label">Build</span>';
  let bottom = '<span class="strip-label">Undo</span>';
  forms.forEach((f, i) => {
    const known = i >= knownFrom;
    top += `<span class="strip-expr">${expr(i)}</span>`;
    const isNew = known && opts.prevKnown !== undefined && i < opts.prevKnown;
    const slide = isNew && opts.prevKnown - knownFrom === 1;
    bottom += `<span class="strip-val ${known ? 'known' : ''} ${isNew ? (slide ? 'slide' : 'pop') : ''}">${slide ? `<span class="was">${qHTML(vals[i + 1])}</span><span class="now">${qHTML(vals[i])}</span>` : known ? qHTML(vals[i]) : '?'}</span>`;
    if (i < n) {
      top += `<span class="strip-arrow do"><span class="${ops[i].op === 'add' ? 't-const' : 't-coef'}">${opLabel(ops[i])}</span><b aria-hidden="true">→</b></span>`;
      if (known) bottom += `<span class="strip-arrow undo on ${isNew ? 'pop' : ''}">${inverseLabel(ops[i])}<b aria-hidden="true">←</b></span>`;
      else if (opts.interactive) bottom += `<button class="strip-arrow undo ask" data-action="strip-link" data-i="${i}" aria-pressed="${opts.pick === i}"><span>undo<span class="sr"> ${opLabel(ops[i])}</span>?</span><b aria-hidden="true">←</b></button>`;
      else bottom += '<span class="strip-arrow undo"><b aria-hidden="true">←</b></span>';
    }
  });
  let pick = '';
  if (opts.interactive && opts.pick !== null && opts.pick !== undefined && opts.pick < knownFrom) {
    const o = ops[opts.pick];
    const k = linkNumber(o);
    const kh = k.sign() < 0 ? `(${qHTML(k)})` : qHTML(k);
    pick = `<div class="strip-pick"><span>To undo <strong>${opLabel(o)}</strong>, do this to both sides:</span>
      ${[['add', '+'], ['sub', '−'], ['mul', '×'], ['div', '÷']].map(([op, sym]) => `<button class="chip" data-action="strip-op" data-op="${op}" data-k="${k.n}/${k.d}">${sym} ${kh}</button>`).join('')}</div>`;
  }
  let say;
  if (knownFrom === 0) say = `${expr(0)} is ${qHTML(vals[0])}. Every stage is filled in.`;
  else say = `${expr(knownFrom)} is ${qHTML(vals[knownFrom])}. Work backwards: what is ${expr(knownFrom - 1)}?`;
  return `<div class="strip" style="grid-template-columns: auto repeat(${n}, auto auto) auto">${top}${bottom}</div>
    ${pick}
    <p class="strip-say ${opts.prevKnown !== undefined && knownFrom < opts.prevKnown ? 'new' : ''}">${say}</p>
    <p class="note">Top row, left to right: what was done to <i>${eq0.v}</i>. Bottom row, right to left: what each stage is worth.${opts.interactive && knownFrom > 0 ? ' Tap a backwards arrow to undo that step.' : ''}</p>`;
}
