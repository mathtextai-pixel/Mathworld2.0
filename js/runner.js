// Runs a level: walks through its steps, keeps score, and saves progress on
// this device so a student can stop and come back.

import { stepTypes } from './steps.js';
import { makeGenerators } from './generator.js';
import { getLevel, saveLevel } from './store.js';

const BEATS = ['Explore', 'Name it', 'Use it', 'Boss'];

export function runLevel(lesson, root) {
  const gens = makeGenerators(lesson.stories);
  const params = new URLSearchParams(location.search);
  const unlocked = params.has('unlock');
  const saved = getLevel(lesson.id);
  const steps = lesson.steps;
  const st = {
    i: Math.min(saved.step || 0, steps.length),
    max: saved.max || 0,
    right: saved.right || 0,
    total: saved.total || 0,
    counts: saved.counts || {},
    shared: {},
  };
  if (params.get('beat')) {
    const b = BEATS.findIndex((n) => n.toLowerCase().replace(/\s/g, '') === params.get('beat').toLowerCase());
    const first = steps.findIndex((s) => s.beat === b);
    if (first >= 0 && (unlocked || first <= st.max)) st.i = first;
  }

  root.innerHTML = `
    <header class="top">
      <a class="home" href="../index.html">← Topic 5</a>
      <h1><span class="num">${lesson.id}</span> ${lesson.title}</h1>
      <nav class="beats" aria-label="Level sections"></nav>
    </header>
    <main class="stage" tabindex="-1"></main>
    <footer class="bottom"><span class="where"></span><button class="btn next" hidden>Next</button></footer>`;
  const stage = root.querySelector('.stage');
  const nextBtn = root.querySelector('.next');
  const where = root.querySelector('.where');
  const beatsNav = root.querySelector('.beats');

  function save() {
    saveLevel(lesson.id, { step: st.i, max: st.max, right: st.right, total: st.total, counts: st.counts });
  }

  function drawBeats(current) {
    beatsNav.innerHTML = BEATS.map((name, b) => {
      const first = steps.findIndex((s) => s.beat === b);
      const reachable = unlocked || first <= st.max;
      return `<button class="beat ${b === current ? 'on' : ''}" data-first="${first}" ${reachable ? '' : 'disabled'} ${b === current ? 'aria-current="step"' : ''}>${b + 1}. ${name}</button>`;
    }).join('');
  }

  beatsNav.addEventListener('click', (e) => {
    const b = e.target.closest('.beat');
    if (!b || b.disabled) return;
    show(+b.dataset.first);
  });

  function complete() {
    const accuracy = st.total ? Math.round((100 * st.right) / st.total) : 100;
    const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    const prior = getLevel(lesson.id);
    saveLevel(lesson.id, { done: true, accuracy, date, step: steps.length, max: steps.length, bestAccuracy: Math.max(accuracy, prior.bestAccuracy || 0) });
    drawBeats(-1);
    where.textContent = '';
    nextBtn.hidden = true;
    stage.innerHTML = `
      <section class="complete panel">
        <p class="badge">Level complete</p>
        <h2>${lesson.id} ${lesson.title}</h2>
        <dl>
          <div><dt>First-try accuracy</dt><dd>${accuracy}%</dd></div>
          <div><dt>Boss attempts</dt><dd>${st.counts.bossTries || 1}</dd></div>
          <div><dt>Date</dt><dd>${date}</dd></div>
        </dl>
        <p class="note">Show this screen to your teacher, or take a screenshot.</p>
      </section>
      <section class="panel discuss">
        <h3>Talk about it in class</h3>
        <p>${lesson.discussion}</p>
        <h3>Back to the book</h3>
        <p>${lesson.book}</p>
      </section>
      <p class="actions"><button class="btn ghost" data-act="again">Play again with new numbers</button> <a class="btn" href="../index.html">Back to Topic 5</a></p>`;
    stage.querySelector('[data-act="again"]').addEventListener('click', () => {
      st.right = 0; st.total = 0; st.counts = {};
      show(0);
    });
    stage.focus();
  }

  function show(i) {
    st.i = i;
    st.max = Math.max(st.max, i);
    save();
    if (i >= steps.length) return complete();
    const step = steps[i];
    drawBeats(step.beat);
    const inBeat = steps.filter((s) => s.beat === step.beat);
    where.textContent = `${BEATS[step.beat]} · ${inBeat.indexOf(step) + 1} of ${inBeat.length}`;
    nextBtn.hidden = true;
    nextBtn.textContent = i === steps.length - 1 ? 'Finish' : 'Next';
    stage.innerHTML = '';
    const el = document.createElement('div');
    el.className = `step step-${step.type}`;
    stage.append(el);
    const ctx = {
      shared: st.shared,
      gen: (name, arg) => gens[name](arg),
      // Steps that share a `key` work on the same generated problem.
      problem: (s) => {
        if (!s.key) return gens[s.gen]();
        if (!st.shared[s.key] || s.fresh) st.shared[s.key] = gens[s.gen]();
        return st.shared[s.key];
      },
      stat: (ok) => { st.total += 1; if (ok) st.right += 1; save(); },
      count: (name) => { st.counts[name] = (st.counts[name] || 0) + 1; save(); },
      done: () => {
        nextBtn.hidden = false;
        if (step.type !== 'info') nextBtn.focus({ preventScroll: true });
      },
    };
    stepTypes[step.type](el, step, ctx);
    window.scrollTo(0, 0);
    return null;
  }

  nextBtn.addEventListener('click', () => show(st.i + 1));
  show(st.i);
}
