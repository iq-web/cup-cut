// A computer with a visible scroll bar (Windows): no white strip, nothing shifts when the page unlocks. node checks/desktop.cjs <width> <height> <language>
const { chromium } = require('playwright'), { serve, GL, TMP, quick } = require('./serve.cjs');
const want = (n, ok, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(more).slice(0, 300)));
const [w = 1280, h = 720, lang = 'ar'] = process.argv.slice(2), name = `${TMP}/desktop-${w}-${lang}`;
(async () => {
  const port = 8400 + Math.floor(Math.random() * 400);
  const s = await serve(require('path').join(__dirname, '../site'), port, (q, a) => { if (!q.url.startsWith('/js/config.js')) return false; a.writeHead(200, { 'content-type': 'text/javascript' }); a.end("export const CONFIG = { url: '', key: '', demo: true };"); return true; });
  const b = await chromium.launch({ args: GL, ignoreDefaultArgs: ['--hide-scrollbars'] }), c = await b.newContext({ viewport: { width: +w, height: +h } }), p = await c.newPage(), log = [];
  await c.addInitScript(quick, 70);
  await c.addInitScript(l => { try { localStorage.setItem('cc.lang', l); } catch (e) { /* private mode */ } }, lang);
  p.on('pageerror', e => log.push(e.message));
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => document.documentElement.classList.contains('live'));
  await p.waitForTimeout(500); await p.screenshot({ path: name + '-1-opening.png' });
  const during = await p.evaluate(() => ({ bar: innerWidth - document.documentElement.clientWidth, w: document.documentElement.clientWidth, playing: !document.documentElement.classList.contains('go') }));
  await p.mouse.move(+w / 2, +h / 2);
  await p.waitForFunction(() => !document.documentElement.classList.contains('opening'), null, { timeout: 45000 }); await p.waitForTimeout(700); await p.screenshot({ path: name + '-2-page.png' });
  const after = await p.evaluate(() => ({ bar: innerWidth - document.documentElement.clientWidth, w: document.documentElement.clientWidth }));
  want('the opening was playing', during.playing, during); want('there is a scroll bar', after.bar > 0, after); want('the page keeps its width', during.w === after.w, [during, after]);
  // one edge for the bar, the first screen and every part below it; a press in the menu marks the part it leads to
  const edge = await p.evaluate(() => { const k = document.dir === 'rtl' ? 'right' : 'left'; return ['.mark img', 'h1', '#services h2', '.svc', '#cards li', '#course h2'].map(s => Math.round(document.querySelector(s).getBoundingClientRect()[k])); });
  want('everything starts at the same edge', Math.max(...edge) - Math.min(...edge) <= 2, edge);
  for (const id of ['#services', '#team', '#course', '#visit']) { await p.click(`#bar nav a[href="${id}"]`); await p.waitForTimeout(1100); const r = await p.evaluate(id => { const s = document.querySelector(id), t = (s.querySelector('h2') || s).getBoundingClientRect().top; return [(document.querySelector('#bar nav [aria-current]') || { hash: '' }).hash, Math.round(t), document.querySelector('#bar').getBoundingClientRect().bottom]; }, id); want('the menu goes to ' + id + ' and marks it', r[0] === id && r[1] >= r[2] - 1 && r[1] < h * .75, r); }
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(600);
  const box = () => p.evaluate(() => { let e = document.querySelector('#say'), x = 0; const w = e.offsetWidth; while (e) { x += e.offsetLeft; e = e.offsetParent; } return [x, x + w]; }), one = await box();
  await p.click('#say [data-book]'); await p.waitForTimeout(900); await p.screenshot({ path: name + '-3-booking.png' }); const two = await box();
  want('the page behind the window does not move', one.join() === two.join(), [one, two]);
  await p.click('#book [data-act=close]'); await p.waitForTimeout(500); want('nor after it closes', one.join() === (await box()).join());
  await p.goto(`http://localhost:${port}/admin.html`); await p.waitForSelector('#panel:not([hidden])'); await p.waitForTimeout(600); await p.screenshot({ path: name + '-4-panel.png' });
  await p.click('[data-tab=table]'); await p.waitForTimeout(300); await p.screenshot({ path: name + '-6-table.png' }); await p.click('[data-tab=site]'); await p.waitForTimeout(300); await p.click('[data-edit="barber:sajjad"]'); await p.waitForTimeout(600); await p.screenshot({ path: name + '-5-editor.png' });
  want('no errors', !log.length, log); await b.close(); s.close(); process.exit();
})();
