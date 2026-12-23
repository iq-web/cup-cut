// Scrolling with a finger must not draw a single 3D picture, and a wave runs only after a tap on a page that rests. node checks/scroll.cjs
const { chromium } = require('playwright'), path = require('path'), { serve, GL } = require('./serve.cjs');
const want = (n, ok, more = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + more)); };
(async () => {
  const s = await serve(path.join(__dirname, '..'), 8961), b = await chromium.launch({ args: GL }), c = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }), p = await c.newPage(), bad = []; p.on('pageerror', e => bad.push(e.message));
  await c.addInitScript(() => { window.n = 0; const o = WebGL2RenderingContext.prototype.drawArrays; WebGL2RenderingContext.prototype.drawArrays = function (...a) { if (!this.getParameter(this.FRAMEBUFFER_BINDING)) window.n++; return o.apply(this, a); }; });
  await p.goto('http://localhost:8961/site/'); await p.waitForFunction(() => !document.documentElement.classList.contains('opening'), null, { timeout: 30000 }); await p.waitForTimeout(1500);
  want('3D is on', await p.evaluate(() => document.documentElement.classList.contains('live')));
  const t = await c.newCDPSession(p), n = () => p.evaluate(() => window.n), front = () => p.evaluate(() => document.querySelector('#room').classList.contains('front'));
  const swipe = async (from, to) => { const send = (type, y) => t.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: 200, y }] }); await send('touchStart', from); for (let i = 1; i <= 12; i++) { await send('touchMove', from + (to - from) * i / 12); await p.waitForTimeout(25); } await send('touchEnd'); };
  for (const what of ['first screen', 'services', 'further down']) { const a = await n(); await swipe(620, 200); const d = await n() - a; want(`nothing is drawn while scrolling: ${what}`, d <= 1, d + ' pictures'); want('and no wave', !await front()); await p.waitForTimeout(500); }
  let a = await n(); await p.waitForTimeout(700); want('nothing is drawn at rest further down', await n() === a);
  await p.touchscreen.tap(200, 600); await p.waitForTimeout(500); want('a tap at rest sends a wave', await n() > a && await front());
  await swipe(300, 420); want('scrolling ends it at once', !await front());
  want('no errors', !bad.length, bad.join()); await b.close(); s.close(); process.exit();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
