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

export function barHTML(eq, unit = '') {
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
    out += `<g class="bar-var" data-action="bar-var" tabindex="0" role="button" aria-label="One ${eq.v} box. ${solved ? '' : 'Split the bar into equal parts.'}">`;
    out += `<rect x="${px}" y="62" width="${w}" height="46" rx="6"/>`;
    out += `<text x="${px + w / 2}" y="92" text-anchor="middle" class="var">${eq.v}</text></g>`;
    px += w;
  }
  if (b > 0) {
    const w = b * scale;
    out += `<g class="bar-const" data-action="bar-const" tabindex="0" role="button" aria-label="The ${lab(vs.b)} piece. Take it away.">`;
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

/**
 * The build / undo strip. Each column is one stage of building the variable
 * side: the top row shows the expression at that stage, the bottom row shows
 * what that expression is worth. Top arrows read left to right (what was done
 * to the variable); bottom arrows read right to left (how it was undone).
 * knownFrom: index of the first stage whose value the student has found.
 */
export function chainHTML(ops, eq0, knownFrom) {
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
      bottom += `<span class="strip-arrow undo ${known ? 'on' : ''}">${known ? inverseLabel(ops[i]) : ''}<b aria-hidden="true">←</b></span>`;
    }
  });
  let say;
  if (knownFrom === 0) say = `${expr(0)} is ${qHTML(vals[0])}. Every stage is filled in.`;
  else say = `${expr(knownFrom)} is ${qHTML(vals[knownFrom])}. Work backwards: what is ${expr(knownFrom - 1)}?`;
  return `<div class="strip" style="grid-template-columns: auto repeat(${n}, auto auto) auto">${top}${bottom}</div>
    <p class="strip-say">${say}</p>
    <p class="note">Top row, left to right: what was done to <i>${eq0.v}</i>. Bottom row, right to left: what each stage is worth.</p>`;
}
