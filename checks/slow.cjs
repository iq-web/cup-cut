// A device that is too slow for 3D: the opening keeps real time or gives way to the still page. node checks/slow.cjs <width> <height> [CPU slowdown]
const { open } = require('./open.cjs'), { TMP } = require('./serve.cjs');
const want = (n, ok, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(more).slice(0, 400)));
const [w = 2560, h = 1440, cpu = 1] = process.argv.slice(2).map(Number);
const watch = () => { window.seen = []; new MutationObserver(() => { const c = document.documentElement.className; if (c !== (window.seen.at(-1) || [])[1]) window.seen.push([Math.round(performance.now()), c]); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] }); let n = 0; const count = () => { n++; requestAnimationFrame(count); }; requestAnimationFrame(count); setInterval(() => { (window.fps = window.fps || []).push(n); n = 0; }, 1000); };
(async () => {
  const { p, end, log } = await open({ w, h, phone: w < 800, seen: false, init: watch });
  if (cpu > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const over = await p.waitForFunction(() => !document.documentElement.classList.contains('opening'), null, { timeout: 30000 }).then(() => true, () => false);
  await p.waitForTimeout(1200); const { seen, fps } = await p.evaluate(() => ({ seen: window.seen, fps: window.fps }));
  console.log(w + 'x' + h, 'cpu/' + cpu, JSON.stringify(seen), 'pictures a second', fps.join(' '));
  const start = (seen.find(([, c]) => /live/.test(c)) || seen[0])[0], page = (seen.find(([, c]) => /\bgo\b|flat|settle/.test(c)) || [1e9])[0];
  want('the page is there within 7 seconds of the start of the opening', over && page - start < 7000, page - start);
  await p.screenshot({ path: `${TMP}/slow-${w}.png` });
  const at = Date.now(); await p.locator('#say [data-book]:visible, #dock [data-book]:visible').first().click(); await p.waitForSelector('#book[open]'); console.log('     booking opened after', Date.now() - at, 'ms');
  want('no errors', !log.filter(l => !/context lost|CONTEXT_LOST/i.test(l)).length, log); log.length = 0; await end(); process.exit();
})();
