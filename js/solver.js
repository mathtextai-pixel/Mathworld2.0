// The solving workspace: one equation shown three ways (equation lines, bar
// diagram, build / undo strip). The student chooses moves; every move plays out,
// helpful or not, and all three views follow it.

import { Q, parseQ, qText, qHTML } from './rational.js';
import {
  applyMove, moveAllowed, isTrue, isSolved, parts, valueOf, attached, messiness,
  sideHTML, workingHTML, moveShort, moveText, arithmeticText, chipValues, chainOps, chainMatch, OPS,
} from './equation.js';
import { barHTML, barable, barSpan, chainHTML } from './views.js';

const OP_NAMES = { add: 'Add', sub: 'Subtract', mul: 'Multiply', div: 'Divide' };

/**
 * cfg: {
 *   problem: { eq, unit },
 *   typed: student types the result of each move,
 *   sideToggle: offer "one side only" moves,
 *   oneSideFirst: require a one-side move before anything else (the experiment),
 *   firstMove: { op, k } the first move must be this one,
 *   drive: which forms the student may act on: any of 'bar', 'strip', 'eq' (default: all),
 *   driveSeq: a different `drive` list for each move in turn,
 *   showBar / showStrip: false hides that picture altogether,
 *   pace: 'slow' plays each move through the three forms one after another,
 *   reference: HTML of an earlier solution to show alongside,
 * }
 * onDone(result) fires once, when the equation is solved.
 */
export function mountSolver(el, cfg, onDone) {
  const eq0 = cfg.problem.eq;
  const ops = chainOps(eq0);
  const st = {
    hist: [{ eq: eq0, move: null }],
    pending: null,
    applied: 0,
    undos: 0,
    typedTotal: 0,
    typedFirst: 0,
    triedOneSide: false,
    sel: { op: null, k: null, sides: cfg.oneSideFirst ? 'left' : 'both' },
    msg: cfg.hint || '',
    tone: '',
    knownFrom: ops.length,
    pick: null,
    fresh: null,
    barCaption: null,
    done: false,
  };

  const cur = () => st.hist[st.hist.length - 1].eq;
  // Used by the automated play-through test only.
  /** Which forms the student may act on right now. */
  function drive() {
    if (cfg.driveSeq) return cfg.driveSeq[Math.min(st.hist.length - 1, cfg.driveSeq.length - 1)];
    return cfg.drive || ['bar', 'strip', 'eq'];
  }
  if (new URLSearchParams(location.search).has('debug')) window.__solver = { st, cfg, drive };

  function say(msg, tone = '') {
    st.msg = msg;
    st.tone = tone;
  }

  function workHTML(eq, move, cls = '') {
    const w = workingHTML(eq, move);
    return `<div class="eq-line work ${cls}"><span class="lhs">${w.left}</span><span class="eqs">=</span><span class="rhs">${w.right}</span></div>`;
  }

  function lineHTML(entry, i, fresh) {
    const eq = entry.eq;
    const bad = !isTrue(eq);
    const isNew = fresh && i === st.hist.length - 1 ? 'new' : '';
    const tag = entry.move ? `<span class="move-tag">${moveShort(entry.move)}${entry.move.sides && entry.move.sides !== 'both' ? ` (${entry.move.sides} only)` : ''}</span>` : '<span class="move-tag start">start</span>';
    const work = entry.move ? workHTML(st.hist[i - 1].eq, entry.move, isNew) : '';
    return `${work}<div class="eq-line ${bad ? 'bad' : ''} ${isNew} ${i === st.hist.length - 1 && !st.pending ? 'current' : ''}">
      <span class="lhs">${sideHTML(eq.left, eq)}</span><span class="eqs">${bad ? '≠' : '='}</span><span class="rhs">${sideHTML(eq.right, eq)}</span>${tag}</div>`;
  }

  function pendingHTML() {
    const { next, move } = st.pending;
    const { csName } = parts(next);
    const input = `<input class="answer" data-role="typed" inputmode="text" autocomplete="off" aria-label="Result on the ${csName} side" size="5">`;
    const l = csName === 'left' ? input : sideHTML(next.left, next);
    const r = csName === 'right' ? input : sideHTML(next.right, next);
    return `${workHTML(cur(), move)}<form class="eq-line pending" data-action="typed">
      <span class="lhs">${l}</span><span class="eqs">=</span><span class="rhs">${r}</span>
      <span class="move-tag">${moveShort(move)}</span>
      <button class="btn small" type="submit">Check</button></form>`;
  }

  function meterHTML() {
    const eq = cur();
    const l = valueOf(eq.left, eq.x);
    const r = valueOf(eq.right, eq.x);
    const ok = l.eq(r);
    return `<p class="meter ${ok ? 'ok' : 'bad'}">Using the hidden value of <i>${eq.v}</i>: left side is ${qHTML(l)}, right side is ${qHTML(r)}.
      <strong>${ok ? 'Equal ✓' : 'Not equal ✗'}</strong></p>`;
  }

  function trayHTML() {
    if (st.done) return '';
    if (st.pending) {
      return `<p class="tray-note">Type the missing number, then press Check. <button class="btn link" data-action="cancel">Choose a different move</button></p>`;
    }
    const eq = cur();
    if (!isTrue(eq)) {
      return `<div class="tray"><button class="btn" data-action="undo">Undo that move</button></div>`;
    }
    if (!drive().includes('eq')) {
      const names = { bar: 'the bar diagram', strip: 'the build and undo rows' };
      const where = drive().filter((d) => d !== 'bar' || barable(eq)).map((d) => names[d]).join(' or ');
      return `<div class="tray"><div class="tray-row"><span class="preview">For this move, work on ${where}. The equation follows along.</span>
        ${st.hist.length > 1 ? '<button class="btn ghost" data-action="undo">Undo</button>' : ''}</div></div>`;
    }
    const chips = chipValues(eq);
    const opBtns = Object.keys(OPS).map((op) =>
      `<button class="chip op" data-action="op" data-op="${op}" aria-pressed="${st.sel.op === op}" title="${OP_NAMES[op]}"><span aria-hidden="true">${OPS[op].sym}</span><span class="sr">${OP_NAMES[op]}</span></button>`).join('');
    const numBtns = chips.map((q) =>
      `<button class="chip" data-action="num" data-k="${q.n}/${q.d}" aria-pressed="${!!st.sel.k && st.sel.k.eq(q)}">${qHTML(q)}</button>`).join('');
    const sides = cfg.sideToggle ? `<div class="tray-row"><span class="tray-label">Apply to</span>
        ${['both', 'left', 'right'].map((s) => `<button class="chip" data-action="sides" data-s="${s}" aria-pressed="${st.sel.sides === s}">${s === 'both' ? 'both sides' : `${s} side only`}</button>`).join('')}</div>` : '';
    const ready = st.sel.op && st.sel.k;
    const preview = ready ? moveText({ ...st.sel }) : 'Pick an operation and a number.';
    return `<div class="tray">
      <div class="tray-row"><span class="tray-label">Operation</span>${opBtns}</div>
      <div class="tray-row"><span class="tray-label">Number</span>${numBtns}
        <input class="other" data-role="other" inputmode="text" autocomplete="off" placeholder="other" aria-label="Another number" size="4" value="${st.otherText || ''}"></div>
      ${sides}
      <div class="tray-row"><button class="btn" data-action="apply" ${ready ? '' : 'disabled'}>Apply</button>
        <span class="preview">${preview}</span>
        ${st.hist.length > 1 ? '<button class="btn ghost" data-action="undo">Undo</button>' : ''}</div>
    </div>`;
  }

  function render(focus) {
    const eq = cur();
    const showBar = cfg.showBar !== false;
    const showStrip = cfg.showStrip !== false;
    const solo = !(showBar || showStrip || cfg.reference);
    const d = st.done || st.pending || solo ? [] : drive();
    const live = (name, usable = true) => (d.length < 3 && d.includes(name) && usable ? 'live' : '');
    const tag = (name, usable = true) => (d.length === 3 || d.length === 0 ? '' : d.includes(name) && usable ? '<span class="tag work">work here</span>' : '<span class="tag">follows along</span>');
    const barLive = d.includes('bar');
    // A move that has just happened is played through the three forms in turn,
    // starting with the one the student acted on.
    const fresh = st.fresh;
    st.fresh = null;
    const order = { bar: ['bar', 'eq', 'strip'], strip: ['strip', 'eq', 'bar'], eq: ['eq', 'bar', 'strip'] }[fresh?.source || 'eq'];
    const gap = cfg.pace === 'slow' ? 1 : 0.2;
    const delays = order.map((name, i) => `--d-${name}: ${(i * gap).toFixed(1)}s`).join('; ');
    const span = Math.max(...st.hist.map((h) => barSpan(h.eq)));
    el.innerHTML = `
      <div class="solver ${solo ? 'solo' : ''}" style="${delays}">
        <section class="panel eq-panel ${live('eq')}" aria-label="Equation">
          <h3>Equation ${tag('eq')}</h3>
          <div class="eq-lines">${st.hist.map((h, i) => lineHTML(h, i, fresh)).join('')}${st.pending ? pendingHTML() : ''}</div>
          ${st.pending ? '' : meterHTML()}
          ${trayHTML()}
          <p class="moves">Moves used: ${st.applied}${cfg.par ? ` · Fewest possible: ${cfg.par}` : ''}</p>
        </section>
        <div class="side-col">
          ${cfg.reference ? `<section class="panel" aria-label="First route"><h3>Your first route</h3>${cfg.reference}</section>` : ''}
          ${showBar ? `<section class="panel bar-panel ${live('bar', barable(eq))}" aria-label="Bar diagram"><h3>Bar diagram ${tag('bar', barable(eq))}</h3>${barHTML(eq, cfg.problem.unit, { interactive: barLive, span, ghost: fresh?.ghost, caption: st.barCaption })}</section>` : ''}
          ${showStrip ? `<section class="panel chain-panel ${live('strip')}" aria-label="Build and undo"><h3>Build it, then undo it ${tag('strip')}</h3>${chainHTML(ops, eq0, st.knownFrom, { interactive: d.includes('strip') && isTrue(eq), pick: st.pick, prevKnown: fresh?.prevKnown })}</section>` : ''}
        </div>
      </div>
      <div class="feedback ${st.tone}" role="status" aria-live="polite">${st.msg}</div>`;
    // A newly found value slides back from the stage it was worked out from.
    el.querySelectorAll('.strip-val.slide').forEach((b) => {
      const from = b.nextElementSibling?.nextElementSibling;
      if (from) b.style.setProperty('--dx', `${from.offsetLeft - b.offsetLeft}px`);
    });
    const typed = el.querySelector('[data-role="typed"]');
    if (typed) typed.focus();
    else if (focus) el.querySelector(focus)?.focus();
  }

  function finish() {
    st.done = true;
    onDone({
      moves: st.applied,
      undos: st.undos,
      typedTotal: st.typedTotal,
      typedFirst: st.typedFirst,
      efficient: st.applied === (cfg.par || ops.length),
      linesHTML: `<div class="eq-lines">${st.hist.map((h, i) => lineHTML(h, i, null)).join('')}</div>`,
    });
  }

  function commit(move, next, source = 'eq') {
    const before = cur();
    const unit = cfg.problem.unit || '';
    let ghost = null;
    st.barCaption = null;
    if (move.sides === 'both' && barable(before) && barable(next)) {
      const { vs } = parts(before);
      const k = Q.of(move.k);
      if (move.op === 'sub' && vs.b.sign() > 0 && k.eq(vs.b)) {
        ghost = { type: 'sub', amount: k.toNumber() };
        st.barCaption = `The ${unit}${qText(k)} piece came off <strong>both</strong> bars. On the equation that is ${moveShort(move)} on both sides.`;
      } else if (move.op === 'div' && vs.b.isZero() && k.eq(vs.a) && !k.isOne()) {
        ghost = { type: 'div', parts: k.n };
        st.barCaption = `<strong>Both</strong> bars were cut into ${qText(k)} equal parts, and one part of each was kept. On the equation that is ${moveShort(move)} on both sides.`;
      }
    }
    st.fresh = { source, ghost, prevKnown: st.knownFrom };
    st.hist.push({ eq: next, move });
    st.applied += 1;
    st.sel = { op: null, k: null, sides: 'both' };
    st.otherText = '';
    const v = `<i>${next.v}</i>`;
    if (!isTrue(next)) {
      st.triedOneSide = true;
      const l = valueOf(next.left, next.x);
      const r = valueOf(next.right, next.x);
      say(`Only one side changed. With the hidden value of ${v}, the left side is now ${qHTML(l)} and the right side is ${qHTML(r)}. They are no longer equal, so this line is not true for the same ${v}. Undo it.`, 'bad');
      return;
    }
    const m = chainMatch(ops, next);
    if (m !== null) st.knownFrom = Math.min(st.knownFrom, m);
    if (isSolved(next)) {
      st.knownFrom = 0;
      const { cs } = parts(next);
      say(`${v} = ${qHTML(cs.b)}. Put that back into the starting equation and both sides come out equal. ✓`, 'good');
      finish();
      return;
    }
    const closer = attached(next) < attached(before);
    const messier = messiness(next) > messiness(before);
    if (closer && messier) say(`Still true, and ${v} has less attached to it, but now there are fractions to work with. You can keep going or undo and try another first move.`, 'warn');
    else if (closer) say(`Both sides changed the same way, so the equation is still true, and ${v} has less attached to it.`, 'good');
    else say(`Both sides changed the same way, so the equation is still true. But ${v} is no closer to being alone. Undo, or keep going.`, 'warn');
  }

  function choose(move, source = 'eq') {
    if (st.done || st.pending) return;
    if (!isTrue(cur())) return say('Undo the last move first. The two sides no longer match.', 'bad');
    if (!moveAllowed(move)) {
      return say(move.op === 'mul' || move.op === 'div'
        ? 'Zero won\'t work here: multiplying by 0 wipes out the variable, and dividing by 0 is not defined.'
        : 'Adding or subtracting 0 changes nothing. Pick another number.', 'warn');
    }
    if (cfg.oneSideFirst && !st.triedOneSide && move.sides === 'both') {
      return say(`First try it ${cfg.problem.who}'s way: choose "left side only" and see what happens.`, 'warn');
    }
    if (cfg.firstMove && st.hist.length === 1) {
      const f = cfg.firstMove;
      if (move.op !== f.op || !Q.of(move.k).eq(f.k)) {
        return say(`For this route, start with ${moveShort(f)}.`, 'warn');
      }
    }
    const next = applyMove(cur(), move);
    if (cfg.typed && move.sides === 'both') {
      st.pending = { move, next, tries: 0, source };
      say(`${moveText(move)}. What is the number side now?`);
    } else {
      commit(move, next, source);
    }
  }

  function submitTyped(text) {
    const p = st.pending;
    const before = cur();
    const target = parts(p.next).cs.b;
    const got = parseQ(text);
    const sum = arithmeticText(parts(before).cs.b, p.move);
    if (!got) return say('Type a number, like 15, −4, 2.5 or 3/4.', 'warn');
    if (got.eq(target)) {
      st.typedTotal += 1;
      if (p.tries === 0) st.typedFirst += 1;
      st.pending = null;
      commit(p.move, p.next, p.source);
      return;
    }
    p.tries += 1;
    if (p.tries === 1) say(`Not quite. The number side was ${qHTML(parts(before).cs.b)}, and the same move happens to it.`, 'warn');
    else if (p.tries === 2) say(`Work out ${sum}.`, 'warn');
    else {
      st.typedTotal += 1;
      st.pending = null;
      commit(p.move, p.next, p.source);
      say(`${sum} = ${qText(target)}. ${st.msg}`, st.tone);
    }
  }

  function undo() {
    if (st.done) return;
    if (st.pending) {
      st.pending = null;
      say('');
    } else if (st.hist.length > 1) {
      st.hist.pop();
      st.undos += 1;
      st.barCaption = null;
      if (cfg.oneSideFirst && st.triedOneSide) st.sel.sides = 'both';
      say('Undone. Choose another move.');
    }
  }

  // Dragging the added piece off the bar. While it is held, the matching slice
  // of the total lights up, because that amount has to come off too.
  let drag = null;
  let skipClick = false;
  el.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.bar-const.tap');
    if (!g) return;
    const svg = g.closest('svg');
    drag = { g, svg, x: e.clientX, y: e.clientY, k: svg.viewBox.baseVal.width / svg.clientWidth, far: false };
    svg.classList.add('holding');
    try { g.setPointerCapture(e.pointerId); } catch { /* not all browsers allow capture on SVG groups */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.far = Math.hypot(dx, dy) > 28;
    drag.g.setAttribute('transform', `translate(${dx * drag.k} ${dy * drag.k})`);
    drag.svg.classList.toggle('cutting', drag.far);
  });
  const endDrag = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.svg.classList.remove('holding', 'cutting');
    d.g.removeAttribute('transform');
    if (d.far) {
      skipClick = true;
      setTimeout(() => { skipClick = false; }, 0);
      const { vs } = parts(cur());
      choose({ op: 'sub', k: vs.b, sides: 'both' }, 'bar');
      render();
    }
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);

  el.addEventListener('click', (e) => {
    if (skipClick) return;
    const t = e.target.closest('[data-action]');
    if (!t || !el.contains(t) || t.tagName === 'FORM') return;
    const a = t.dataset.action;
    let focus = null;
    if (a === 'op') { st.sel.op = t.dataset.op; focus = `[data-op="${t.dataset.op}"]`; }
    else if (a === 'num') { const [n, d] = t.dataset.k.split('/'); st.sel.k = new Q(+n, +d); st.otherText = ''; focus = `[data-k="${t.dataset.k}"]`; }
    else if (a === 'sides') { st.sel.sides = t.dataset.s; focus = `[data-s="${t.dataset.s}"]`; }
    else if (a === 'apply') { if (st.sel.op && st.sel.k) choose({ ...st.sel }); focus = '[data-action="op"]'; }
    else if (a === 'undo' || a === 'cancel') { undo(); st.pick = null; focus = '[data-action="op"]'; }
    else if (a === 'strip-link') { st.pick = st.pick === +t.dataset.i ? null : +t.dataset.i; focus = '[data-action="strip-op"]'; }
    else if (a === 'strip-op') { const [n, d] = t.dataset.k.split('/'); st.pick = null; choose({ op: t.dataset.op, k: new Q(+n, +d), sides: 'both' }, 'strip'); focus = '[data-action="strip-link"]'; }
    else if (a === 'bar-const') { const { vs } = parts(cur()); choose({ op: 'sub', k: vs.b, sides: 'both' }, 'bar'); }
    else if (a === 'bar-var') {
      const { vs } = parts(cur());
      if (!vs.b.isZero()) say(`Splitting now would also split the ${cfg.problem.unit || ''}${qText(vs.b)} piece into parts. That can work, but clear that piece away first and see how much simpler it is.`, 'warn');
      else if (!vs.a.isOne()) choose({ op: 'div', k: vs.a, sides: 'both' }, 'bar');
    }
    render(focus);
  });

  el.addEventListener('keydown', (e) => {
    const t = e.target.closest('[data-action^="bar-"]');
    if (t && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      t.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    if (e.target.dataset?.role === 'other' && e.key === 'Enter') {
      e.preventDefault();
      if (st.sel.op && st.sel.k) { choose({ ...st.sel }); render('[data-action="op"]'); }
    }
  });

  el.addEventListener('input', (e) => {
    if (e.target.dataset?.role !== 'other') return;
    st.otherText = e.target.value;
    st.sel.k = parseQ(e.target.value);
    // Update only the parts that depend on the typed number, so the input keeps focus.
    el.querySelectorAll('[data-action="num"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    const ready = st.sel.op && st.sel.k;
    el.querySelector('[data-action="apply"]').disabled = !ready;
    el.querySelector('.preview').innerHTML = ready ? moveText({ ...st.sel }) : 'Pick an operation and a number.';
  });

  el.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!st.pending) return;
    submitTyped(el.querySelector('[data-role="typed"]').value);
    render(st.done ? null : '[data-action="op"]');
  });

  render();
  return { barable: barable(eq0) };
}
