// A phone that refuses 3D while motion is allowed: the page must open by itself, flat, and everything must still work. node checks/no-3d.cjs
const { open } = require('./open.cjs'), { TMP } = require('./serve.cjs');
const want = (n, ok, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(more).slice(0, 300)));
const refuse = () => {
  window.seen = []; new MutationObserver(() => window.seen.push([Math.round(performance.now()), document.documentElement.className])).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : get.call(this, kind, ...more); };
};
(async () => {
  const { p, end, log } = await open({ seen: false, gl: false, init: refuse });
  await p.waitForFunction(() => !document.documentElement.classList.contains('opening'), null, { timeout: 12000 }).catch(() => {});
  const steps = await p.evaluate(() => window.seen), flat = steps.find(([, c]) => /flat/.test(c)), start = steps.find(([, c]) => /opening/.test(c));
  want('the opening was about to play', !!start, steps); want('the page opens flat within a second', flat && flat[0] < 1000, steps);
  await p.waitForTimeout(600); await p.screenshot({ path: TMP + '/no-3d.png' });
  want('it scrolls', await p.evaluate(async () => { scrollTo({ top: 900, behavior: 'instant' }); await new Promise(ok => setTimeout(ok, 200)); return scrollY > 500; }));
  want('the plates and the cards are painted all the same', await p.evaluate(() => ['.svc', '.plate', '#course', '#visit .pane'].every(s => getComputedStyle(document.querySelector(s)).backgroundImage.includes('gradient'))));
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.click('#dock [data-book]'); await p.waitForTimeout(700); want('booking opens', await p.evaluate(() => document.querySelector('#book').open));
  want('no other errors', !log.filter(l => !/webgl/i.test(l)).length, log); log.length = 0; await end();
  // the still picture of the mirror on short laptop screens and small phones: round, under the bar, inside the screen, and nothing on the logo
  await Promise.all([[1366, 657], [1185, 609], [844, 390], [390, 664], [390, 844], [320, 568]].map(async ([w, h]) => {
    const { p, end, log } = await open({ w, h, phone: w < 900, calm: true, gl: false }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(), s = box('#slot'), bar = box('#bar'), say = box('#say'), R = s.width / 2.12, x = s.left + s.width / 2, y = s.top + s.height / 2; let free = 0, all = 0;
      for (let i = 0; i < 40; i++) for (const k of [.3, .7, 1]) { all++; const e = document.elementFromPoint(x + Math.cos(i / 40 * 6.283) * R * k, y + Math.sin(i / 40 * 6.283) * R * k); if (e && e.id === 'slot') free++; }
      return { round: Math.abs(s.width - s.height) < 1, under: Math.round(y - R - bar.bottom), left: Math.round(x - R), right: Math.round(innerWidth - x - R), foot: Math.round(innerHeight - y - R), r: Math.round(R), free: free / all, picture: getComputedStyle(document.querySelector('#slot'), '::before').backgroundImage.includes('mirror.webp'), say: [Math.round(say.top), Math.round(say.bottom)] }; });
    want(`the still mirror is in its place at ${w}x${h}`, r.round && r.picture && r.under >= 0 && r.left >= 0 && r.right >= 0 && r.foot >= 0 && r.r > 60 && r.free === 1, r); log.length = 0; await end();
  }));
  process.exit();
})();
