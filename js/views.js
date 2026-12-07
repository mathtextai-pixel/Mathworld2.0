// The two pictures that sit beside the equation: the bar diagram and the
// build / undo strip. Both are drawn from the current equation, so they always
// agree with it.

import { qText, qHTML } from './rational.js';
import { parts, valueOf, isTrue, isSolved, chainValues, chainForms, sideHTML, opLabel, inverseLabel } from './equation.js';

const W = 520;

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

export function barHTML(eq, unit = '', interactive = true) {
  const act = (name, label) => (interactive ? `data-action="${name}" tabindex="0" role="button" aria-label="${label}"` : '');
  if (!barable(eq)) {
    return `<p class="note">A bar can't show this equation simply, because an amount is being taken away or is negative. The moves work exactly the same without the picture.</p>`;
  }
  const { vs, cs } = parts(eq);
  const x = eq.x.toNumber();
  const n = vs.a.n;
  const b = vs.b.toNumber();
  const top = cs.b.toNumber();
  const bottom = n * x + b;
  const scale = W / Math.max(top, bottom);
  const lab = (q) => `${unit}${qText(q)}`;
  const solved = isSolved(eq);
  let out = `<svg class="bar" viewBox="0 0 ${W + 4} 132" role="group" aria-label="Bar diagram">`;
  out += `<rect class="bar-total" x="2" y="6" width="${top * scale}" height="46" rx="6"/>`;
  out += `<text x="${2 + (top * scale) / 2}" y="36" text-anchor="middle">${lab(cs.b)}</text>`;
  let px = 2;
  for (let i = 0; i < n; i += 1) {
    const w = x * scale;
    out += `<g class="bar-var ${interactive ? 'tap' : ''}" ${act('bar-var', `One ${eq.v} box. ${solved ? '' : 'Split the bar into equal parts.'}`)}>`;
    out += `<rect x="${px}" y="62" width="${w}" height="46" rx="6"/>`;
    out += `<text x="${px + w / 2}" y="92" text-anchor="middle" class="var">${eq.v}</text></g>`;
    px += w;
  }
  if (b > 0) {
    const w = b * scale;
    out += `<g class="bar-const ${interactive ? 'tap' : ''}" ${act('bar-const', `The ${lab(vs.b)} piece. Take it away.`)}>`;
    out += `<rect x="${px}" y="62" width="${w}" height="46" rx="6"/>`;
    out += `<text x="${px + w / 2}" y="92" text-anchor="middle">${lab(vs.b)}</text></g>`;
  }
  out += '</svg>';
  if (!isTrue(eq)) {
    out += `<p class="note bad">The two bars are different lengths now. The top is ${lab(cs.b)} but the bottom adds up to ${lab(valueOf(vs, eq.x))}.</p>`;
  } else if (solved) {
    out += `<p class="note good">One ${eq.v} box is the whole bar: ${eq.v} = ${lab(cs.b)}.</p>`;
  } else {
    out += `<p class="note">Top bar: the total. Bottom bar: how the total is built.</p>`;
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
    bottom += `<span class="strip-val ${known ? 'known' : ''}">${known ? qHTML(vals[i]) : '?'}</span>`;
    if (i < n) {
      top += `<span class="strip-arrow do">${opLabel(ops[i])}<b aria-hidden="true">→</b></span>`;
      if (known) bottom += `<span class="strip-arrow undo on">${inverseLabel(ops[i])}<b aria-hidden="true">←</b></span>`;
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
    <p class="strip-say">${say}</p>
    <p class="note">Top row, left to right: what was done to <i>${eq0.v}</i>. Bottom row, right to left: what each stage is worth.${opts.interactive && knownFrom > 0 ? ' Tap a backwards arrow to undo that step.' : ''}</p>`;
}
