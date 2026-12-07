// The kinds of screen a level can be made of. Each one draws itself into `el`
// and calls ctx.done() when the student has finished it.
// ctx.stat(ok) records one first-try result for the accuracy score.

import { Q, parseQ, qText, qHTML } from './rational.js';
import { sideHTML, eqHTML, makeEq, side, chainOps, inverseLabel, valueOf } from './equation.js';
import { mountSolver } from './solver.js';
import { chainHTML } from './views.js';

const text = (t, p) => (typeof t === 'function' ? t(p) : t || '');

function promptHTML(step, problem) {
  const story = problem?.story && step.showStory !== false ? `<p class="story">${problem.story}</p>` : '';
  return `<div class="prompt">${story}<p>${text(step.prompt, problem)}</p></div>`;
}

export const stepTypes = {
  info(el, step, ctx) {
    el.innerHTML = `<div class="prompt info">${step.html}</div>`;
    ctx.done();
  },

  solve(el, step, ctx) {
    const start = (problem, note) => {
      el.innerHTML = `${promptHTML(step, problem)}${note ? `<p class="feedback warn">${note}</p>` : ''}<div class="work"></div>`;
      const firstMove = step.firstMove ? step.firstMove(problem) : null;
      mountSolver(el.querySelector('.work'), {
        problem,
        typed: !!step.typed,
        sideToggle: !!step.sideToggle,
        oneSideFirst: !!step.oneSideFirst,
        firstMove,
        showBar: step.showBar,
        showStrip: step.showStrip,
        drive: step.drive,
        pace: step.pace || (step.beat === 0 ? 'slow' : 'quick'),
        driveSeq: step.driveSeq,
        par: step.par === false ? null : chainOps(problem.eq).length,
        reference: step.referenceFrom ? ctx.shared[step.referenceFrom] : null,
      }, (res) => {
        for (let i = 0; i < res.typedTotal; i += 1) ctx.stat(i < res.typedFirst);
        if (step.storeAs) ctx.shared[step.storeAs] = res.linesHTML;
        if (step.mastery) {
          ctx.count('bossTries');
          const clean = res.efficient && res.typedFirst === res.typedTotal;
          if (!clean) {
            const again = document.createElement('div');
            again.className = 'retry';
            again.innerHTML = `<p>Solved. To pass the Boss, solve one in the fewest moves with every result right the first time.</p><button class="btn">Try a fresh one</button>`;
            el.append(again);
            again.querySelector('button').addEventListener('click', () => start(ctx.gen(step.gen, problem.form)));
            again.querySelector('button').focus();
            return;
          }
        }
        ctx.done();
      });
    };
    start(ctx.problem(step));
  },

  mcq(el, step, ctx) {
    const problem = step.key ? ctx.problem(step) : null;
    const options = step.options || problem.options;
    let first = true;
    el.innerHTML = `${promptHTML(step, problem)}
      <div class="options">${options.map((o, i) => `<button class="option" data-i="${i}">${o.html || o.text}</button>`).join('')}</div>
      <div class="feedback" role="status" aria-live="polite"></div>`;
    const fb = el.querySelector('.feedback');
    el.querySelector('.options').addEventListener('click', (e) => {
      const b = e.target.closest('.option');
      if (!b || b.disabled) return;
      const o = options[+b.dataset.i];
      if (o.ok) {
        ctx.stat(first);
        b.classList.add('right');
        el.querySelectorAll('.option').forEach((x) => { x.disabled = true; });
        fb.className = 'feedback good';
        fb.innerHTML = `Yes. ${o.why || ''}`;
        ctx.done();
      } else {
        first = false;
        b.classList.add('wrong');
        b.disabled = true;
        fb.className = 'feedback warn';
        fb.innerHTML = o.why || 'Not that one. Try another.';
      }
    });
  },

  /** Work backwards: make an equation that has a given solution. */
  build(el, step, ctx) {
    const target = step.target();
    let first = true;
    el.innerHTML = `<div class="prompt"><p>${text(step.prompt, { target: qText(Q.of(target)) })}</p></div>
      <form class="build panel">
        <input class="answer" name="p" aria-label="Number multiplying x" size="4" autocomplete="off"><i>x</i> +
        <input class="answer" name="q" aria-label="Number added" size="4" autocomplete="off"> =
        <input class="answer" name="r" aria-label="Right side" size="4" autocomplete="off">
        <button class="btn" type="submit">Test my equation</button>
      </form>
      <div class="feedback" role="status" aria-live="polite"></div><div class="after"></div>`;
    const fb = el.querySelector('.feedback');
    const form = el.querySelector('form');
    form.p.focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const [p, q, r] = ['p', 'q', 'r'].map((n) => parseQ(form[n].value));
      const warn = (m) => { fb.className = 'feedback warn'; fb.innerHTML = m; };
      if (!p || !q || !r) return warn('Fill in all three boxes with numbers. Use a negative number in the middle box to subtract.');
      if (p.isZero()) return warn('If <i>x</i> is multiplied by 0, the variable disappears. Pick another number.');
      if (p.isOne() || q.isZero()) return warn('That equation takes only one move to solve. Make one that needs two.');
      const X = Q.of(target);
      const left = p.mul(X).add(q);
      if (!left.eq(r)) {
        first = false;
        return warn(`Test it: when <i>x</i> = ${qHTML(X)}, your left side is ${qHTML(left)}, but your right side says ${qHTML(r)}. Change a number so the two sides match.`);
      }
      ctx.stat(first);
      const eq = makeEq(side(p, q), side(0, r), X);
      const ops = chainOps(eq);
      form.querySelectorAll('input,button').forEach((x) => { x.disabled = true; });
      fb.className = 'feedback good';
      fb.innerHTML = `It works: ${eqHTML(eq)} is true when <i>x</i> = ${qHTML(X)}. Someone solving it would use ${inverseLabel(ops[1])}, then ${inverseLabel(ops[0])}.`;
      el.querySelector('.after').innerHTML = `<section class="panel chain-panel"><h3>How your equation is built and undone</h3>${chainHTML(ops, eq, 0)}</section>`;
      ctx.done();
      return null;
    });
  },

  /** Check a claimed answer by substituting it into the starting equation. */
  check(el, step, ctx) {
    const m = ctx.problem(step);
    let first = true;
    const l0 = m.lines[0];
    const e0 = { v: 'x', order: 'vc', group: null };
    el.innerHTML = `<div class="prompt"><p>${m.who} solved an equation and got <i>x</i> = ${m.claimed}. Before reading the work, check the answer: put ${m.claimed} in place of <i>x</i>.</p></div>
      <section class="panel"><div class="eq-lines">${m.lines.map((l) => `<div class="eq-line"><span class="lhs">${sideHTML(l.left, e0)}</span><span class="eqs">=</span><span class="rhs">${sideHTML(l.right, e0)}</span></div>`).join('')}</div></section>
      <form class="panel build">${m.p}(${m.claimed}) + ${m.q} = <input class="answer" name="v" size="5" autocomplete="off" aria-label="Value of the left side"><button class="btn" type="submit">Check</button></form>
      <div class="feedback" role="status" aria-live="polite"></div>`;
    const fb = el.querySelector('.feedback');
    const form = el.querySelector('form');
    form.v.focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const got = parseQ(form.v.value);
      if (!got || !got.eq(m.checkValue)) {
        first = false;
        fb.className = 'feedback warn';
        fb.innerHTML = `Multiply first: ${m.p} × ${m.claimed} = ${m.p * m.claimed}. Then add ${m.q}.`;
        return;
      }
      ctx.stat(first);
      form.querySelectorAll('input,button').forEach((x) => { x.disabled = true; });
      fb.className = 'feedback good';
      fb.innerHTML = `The left side comes out to ${m.checkValue}, but the right side of the equation is ${qHTML(valueOf(l0.right, 0))}. So <i>x</i> = ${m.claimed} is not the solution. Something in the work is wrong.`;
      ctx.done();
    });
  },

  /** Tap the first line of someone's work that does not follow from the line above. */
  locate(el, step, ctx) {
    const m = ctx.problem(step);
    let first = true;
    const e0 = { v: 'x', order: 'vc', group: null };
    el.innerHTML = `<div class="prompt"><p>Here is ${m.who}'s work. Tap the first line that does not follow correctly from the line above it.</p></div>
      <section class="panel"><div class="eq-lines pickable">${m.lines.map((l, i) => `<button class="eq-line" data-i="${i}" ${i === 0 ? 'disabled' : ''}><span class="lhs">${sideHTML(l.left, e0)}</span><span class="eqs">=</span><span class="rhs">${sideHTML(l.right, e0)}</span>${i === 0 ? '<span class="move-tag start">start</span>' : ''}</button>`).join('')}</div></section>
      <div class="feedback" role="status" aria-live="polite"></div>`;
    const fb = el.querySelector('.feedback');
    el.querySelector('.pickable').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (+b.dataset.i === m.wrong) {
        ctx.stat(first);
        b.classList.add('flag');
        el.querySelectorAll('.pickable button').forEach((x) => { x.disabled = true; });
        fb.className = 'feedback good';
        fb.innerHTML = 'That is the line where it goes wrong.';
        ctx.done();
      } else {
        first = false;
        b.disabled = true;
        fb.className = 'feedback warn';
        fb.innerHTML = m.wrong > +b.dataset.i
          ? 'That line follows correctly: the same thing was done to both sides. Look further down.'
          : 'That line is wrong, but only because the line above it was already wrong. Find the first one.';
      }
    });
  },
};
