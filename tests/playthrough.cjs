// Plays the whole level in a real browser. Needs Playwright, and the site served locally:
//   python3 -m http.server 8765   (from the repo root)
//   node tests/playthrough.cjs /some/folder/for/screenshots
const { chromium } = require('playwright');
const shots = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: +process.env.DSF || 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:8765/index.html');
  await page.screenshot({ path: `${shots}/00-home.png` });
  await page.goto('http://localhost:8765/levels/5-2.html?debug');
  let n = 0;
  const shot = async (name) => page.screenshot({ path: `${shots}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage: true });
  const plan = () => page.evaluate(async () => {
    const E = await import('/js/equation.js');
    const { st, cfg } = window.__solver;
    const eq = st.hist[st.hist.length - 1].eq;
    const key = (q) => `${q.n}/${q.d}`;
    if (st.pending) return { typed: E.parts(st.pending.next).cs.b.n + '/' + E.parts(st.pending.next).cs.b.d };
    if (!E.isTrue(eq)) return { undo: true };
    if (cfg.oneSideFirst && !st.triedOneSide) return { op: 'sub', k: key(E.parts(eq).vs.b), sides: 'left' };
    if (cfg.firstMove && st.hist.length === 1) return { op: cfg.firstMove.op, k: key(cfg.firstMove.k) };
    if (eq.group) return { op: 'mul', k: key(eq.group.div) };
    const { vs } = E.parts(eq);
    if (!vs.b.isZero()) return vs.b.sign() > 0 ? { op: 'sub', k: key(vs.b) } : { op: 'add', k: key(vs.b.abs()) };
    if (vs.a.abs().n === 1 && !vs.a.abs().isOne()) return { op: 'mul', k: key(vs.a.inv()) };
    return { op: 'div', k: key(vs.a) };
  });
  const next = page.locator('.next');
  let solveCount = 0;
  for (let guard = 0; guard < 60; guard++) {
    if (await page.locator('.complete').count()) break;
    const cls = await page.locator('.step').getAttribute('class');
    const type = cls.split('step-')[1];
    const where = await page.locator('.where').textContent();
    if (type === 'solve') {
      solveCount++;
      await shot(`solve${solveCount}-start`);
      if (solveCount === 1) { // bar taps
        await page.locator('.bar-var').first().click(); await shot('bar-var-too-early');
      } else if (solveCount === 2) { // strip: a choice that doesn't help, then undo
        await page.locator('[data-action="strip-link"]').last().click(); await shot('strip-pick');
        await page.click('[data-action="strip-op"][data-op="add"]'); await shot('strip-unhelpful');
        await page.click('[data-action="undo"]');
      } else if (solveCount === 3) { // an unhelpful move first, then undo
        const p = await plan();
        await page.click('[data-op="add"]'); await page.click(`[data-k="${p.k}"]`); await page.click('[data-action="apply"]');
        await shot('unhelpful-move');
        await page.click('[data-action="undo"]');
      }
      let shotPending = false, shotBroken = false;
      for (let g = 0; g < 12 && !(await next.isVisible()) && !(await page.locator('.retry').count()); g++) {
        const p = await plan();
        if (p.undo) { if (!shotBroken) { await shot('one-side-broken'); shotBroken = true; } await page.click('[data-action="undo"]'); continue; }
        if (p.typed) {
          if (!shotPending) { await shot('typed-pending'); shotPending = true; }
          const [a, d] = p.typed.split('/'); await page.fill('[data-role="typed"]', d === '1' ? a : `${a}/${d}`);
          await page.click('form.pending button'); continue;
        }
        const drive = await page.evaluate(() => window.__solver.drive());
        if (!drive.includes('eq')) {
          if (drive.includes('bar')) await page.locator(p.op === 'sub' ? '.bar-const' : '.bar-var').first().click();
          else { await page.locator('[data-action="strip-link"]').last().click(); await page.click(`[data-action="strip-op"][data-op="${p.op}"]`); }
          await shot(`driven-by-${drive[0]}`);
          continue;
        }
        if (p.sides) await page.click(`[data-s="${p.sides}"]`);
        await page.click(`[data-op="${p.op}"]`);
        const chip = page.locator(`[data-k="${p.k}"]`);
        if (await chip.count()) await chip.click();
        else { const [a, d] = p.k.split('/'); await page.fill('[data-role="other"]', d === '1' ? a : `${a}/${d}`); }
        await page.click('[data-action="apply"]');
      }
      if (await page.locator('.retry').count()) { await shot('retry'); throw new Error('mastery retry hit unexpectedly'); }
      await shot(`solve${solveCount}-done`);
    } else if (type === 'mcq') {
      await shot('mcq');
      const opts = page.locator('.option');
      for (let i = 0; i < await opts.count() && !(await next.isVisible()); i++) await opts.nth(i).click();
      await shot('mcq-done');
    } else if (type === 'build') {
      const t = (await page.locator('.prompt').textContent()).match(/x = (−?\d+)/)[1].replace('−', '-');
      await page.fill('[name=p]', '2'); await page.fill('[name=q]', '5'); await page.fill('[name=r]', '0');
      await page.click('form button'); await shot('build-wrong');
      await page.fill('[name=r]', String(2 * +t + 5)); await page.click('form button'); await shot('build-right');
    } else if (type === 'check') {
      const m = (await page.locator('form.build').textContent()).match(/(\d+)\((−?\d+)\) \+ (\d+)/);
      await page.fill('[name=v]', String(+m[1] * +m[2].replace('−', '-') + +m[3])); await page.click('form button'); await shot('check');
    } else if (type === 'locate') {
      const lines = page.locator('.pickable button:not([disabled])');
      for (let i = 0; i < 3 && !(await next.isVisible()); i++) await lines.first().click();
      await shot('locate');
    } else if (type === 'info') { await shot('info'); }
    console.log(where, type, (await page.locator('.feedback').first().textContent().catch(() => '')).slice(0, 90));
    await next.click();
  }
  await shot('complete');
  console.log('complete:', await page.locator('.complete').innerText());
  await page.goto('http://localhost:8765/index.html');
  console.log('home:', await page.locator('.level .status').nth(1).textContent());
  console.log('errors:', errors);
  await b.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
