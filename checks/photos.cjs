// The photo tool of the panel: what is seen in the card is what is kept, whatever the finger did. node checks/photos.cjs
const { open } = require('./open.cjs'), { TMP } = require('./serve.cjs'), { execFileSync } = require('child_process');
const want = (n, ok, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + String(more).slice(0, 300)));
// every dot of these pictures tells where it is: red = from left to right, green = from top to bottom
execFileSync('python3', ['-c', `from PIL import Image
import numpy as np
def make(w, h, name, turn=0):
    a = np.zeros((h, w, 3), np.uint8); a[..., 0] = np.linspace(0, 255, w)[None]; a[..., 1] = np.linspace(0, 255, h)[:, None]; a[..., 2] = 90
    im = Image.fromarray(a)
    if turn: im = im.rotate(90, expand=True); e = Image.Exif(); e[0x0112] = 6; im.save('${TMP}/' + name, quality=95, exif=e) # stored lying, with the note phones write
    else: im.save('${TMP}/' + name, quality=95)
make(3000, 4000, 'map-tall.jpg'); make(4000, 2200, 'map-wide.jpg'); make(1500, 2000, 'map-turned.jpg', 1); make(420, 560, 'map-small.jpg'); make(6048, 8064, 'map-huge.jpg')
open('${TMP}/bad.jpg', 'wb').write(b'nothing')`]);
(async () => {
  const { p, end, log } = await open({ w: 390, h: 780, page: 'admin.html', gl: false }), cdp = await p.context().newCDPSession(p);
  const up = () => p.waitForSelector('#fit.placing').then(() => p.waitForTimeout(850)), card = id => p.click(`[data-face="${id}"]`), closed = () => p.waitForFunction(() => !document.querySelector('#fit').open);
  const choose = async (id, file) => { const [f] = await Promise.all([p.waitForEvent('filechooser'), card(id)]); await f.setFiles(`${TMP}/${file}`); };
  /** Which part of the photo is behind the card now: 0..1 of its width and height. The kept part is a little wider than the card. */
  const seen = () => p.evaluate(() => { const f = document.querySelector('#fit .plate').getBoundingClientRect(), i = document.querySelector('#fit .pic img').getBoundingClientRect(), w = f.width, y = -.22 * (1.4 * w - f.height); return [(f.left - .06 * w - i.left) / i.width, (f.top + y - i.top) / i.height, (f.left + 1.06 * w - i.left) / i.width, (f.top + y + 1.4 * w - i.top) / i.height]; });
  /** Which part the kept picture really shows, read from its colours. */
  const kept = id => p.evaluate(async id => { const i = new Image(); i.src = document.querySelector(`[data-face="${id}"] .photo`).src; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = i.naturalWidth; c.height = i.naturalHeight; g.drawImage(i, 0, 0); const at = (x, y) => g.getImageData(Math.round((c.width - 1) * x), Math.round((c.height - 1) * y), 1, 1).data, a = at(.02, .02), b = at(.98, .98), k = .02 / .96; const l = [a[0] / 255, a[1] / 255], r = [b[0] / 255, b[1] / 255]; return { box: [l[0] - (r[0] - l[0]) * k, l[1] - (r[1] - l[1]) * k, r[0] + (r[0] - l[0]) * k, r[1] + (r[1] - l[1]) * k], w: c.width, h: c.height, size: Math.round(i.src.length * .75 / 1024), type: i.src.slice(5, 15) }; }, id);
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < .013), show = a => a.map(v => v.toFixed(3)).join(' ');
  const same = async (name, id) => { const s = await seen(); await p.click('#fit [data-keep]'); await closed(); await p.waitForTimeout(250); const k = await kept(id); want(`${name}: what is kept is what was seen`, near(s, k.box), show(s) + ' / ' + show(k.box)); want(`${name}: nothing outside the photo`, s.every(v => v > -.004 && v < 1.004), show(s)); return k; };
  const finger = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (from, to) => { await finger('touchStart', [from]); for (let i = 1; i <= 8; i++) await finger('touchMove', [[from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8]]); await finger('touchEnd', []); await p.waitForTimeout(500); };
  await p.waitForSelector('#panel:not([hidden])'); await p.click('[data-tab=pics]');
  try {
    await choose('sajjad', 'map-tall.jpg'); await up(); let k = await same('as it comes', 'sajjad'); want('sharp enough for a phone, and small enough to load', k.w === 960 && k.h === 1200 && k.size < 260, JSON.stringify(k));
    // a photo of 48 million dots, as a new iPhone takes it: no canvas over the 16.7 million it can draw on
    await p.evaluate(() => { window.most = 0; const was = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (...a) { window.most = Math.max(window.most, this.canvas.width * this.canvas.height); return was.apply(this, a); }; });
    await choose('muntadhar', 'map-huge.jpg'); await up(); k = await same('48 million dots', 'muntadhar'); const most = await p.evaluate(() => window.most); want('it is drawn in steps an iPhone can do', most > 0 && most <= 16e6 && k.w === 960, most); await card('muntadhar'); await p.waitForTimeout(300); await p.click('#fit [data-gone]'); await p.click('#ask [data-y]'); await closed(); await p.waitForTimeout(200);
    // two fingers, then one
    await choose('ali-hussein', 'map-tall.jpg'); await up(); const s0 = await seen();
    await finger('touchStart', [[180, 330], [210, 330]]); for (let i = 1; i <= 8; i++) await finger('touchMove', [[180 - 6 * i, 330 - 3 * i], [210 + 6 * i, 330 + 3 * i]]); await finger('touchEnd', []); await p.waitForTimeout(500);
    const s1 = await seen(); want('two fingers make it larger', s1[2] - s1[0] < (s0[2] - s0[0]) * .45, show(s0) + ' / ' + show(s1)); want('and what is between the fingers stays there', Math.abs((s1[0] + s1[2]) / 2 - .5) < .06, show(s1));
    await drag([195, 350], [255, 300]); const s2 = await seen(); want('one finger moves it', s2[0] < s1[0] - .03 && s2[1] > s1[1] + .02, show(s1) + ' / ' + show(s2));
    want('the slider follows', +(await p.$eval('#fit input[type=range]', e => e.value)) > 40); await same('after fingers', 'ali-hussein');
    // pulled far over the edge: it springs back, the card stays full
    await choose('ali-mohammed', 'map-wide.jpg'); await up(); await drag([195, 350], [380, 760]); await same('pulled over the edge', 'ali-mohammed');
    await choose('ahmed-khalid', 'map-turned.jpg'); await up(); await p.$eval('#fit input[type=range]', e => { e.value = 35; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(200); await drag([195, 350], [120, 420]); k = await same('a photo stored lying down', 'ahmed-khalid');
    await choose('muntadhar', 'map-small.jpg'); await up(); want('a small photo is called unclear', (await p.textContent('#fit .tip')).includes('صغيرة')); await p.click('#fit [data-x]'); await closed();
    want('closing without saving changes nothing', !!(await p.$('[data-face=muntadhar].bare')));
    // two quick taps
    await choose('muntadhar', 'map-tall.jpg'); await up(); const t0 = await seen(); await p.touchscreen.tap(195, 330); await p.waitForTimeout(90); await p.touchscreen.tap(195, 330); await p.waitForTimeout(550); const t1 = await seen(); want('two quick taps come closer', t1[2] - t1[0] < (t0[2] - t0[0]) * .6, show(t1)); await p.click('#fit [data-z="1"]'); for (let i = 0; i < 8; i++) await p.click('#fit [data-z="1"]'); await p.waitForTimeout(450); want('too close is said', (await p.textContent('#fit .tip')).includes('صغّرها') || (await seen())[2] - (await seen())[0] > .2, await p.textContent('#fit .tip')); await p.goBack(); await closed(); want('the back button closes the card, not the panel', await p.isVisible('#pics'));
    // the present photo: another one, or none
    await card('sajjad'); await p.waitForTimeout(300); want('a card with a photo opens with it', await p.$eval('#fit .pic .photo', e => e.src.startsWith('data:image/')) && await p.isVisible('#fit [data-gone]') && !(await p.isVisible('#fit .size'))); await p.setInputFiles('#fit input[type=file]', TMP + '/bad.jpg'); await p.waitForTimeout(300); want('a file that is no photo is explained', (await p.textContent('#fit .err')).includes('مو صورة')); await p.click('#fit [data-gone]'); await p.click('#ask [data-n]'); want('taking it away asks first', !!(await p.$('#fit[open]'))); await p.click('#fit [data-gone]'); await p.click('#ask [data-y]'); await closed(); await p.waitForTimeout(250); want('and then it is gone', !!(await p.$('[data-face=sajjad].bare')));
    want('the count is right', (await p.textContent('.head .tag')).includes('3 من 5'), await p.textContent('.head .tag'));
    // back out of the card inside a barber's form: the form and what was typed stay
    await p.click('[data-tab=site]'); await p.click('[data-edit="barber:sajjad"]'); await p.fill('#fName-ar', 'سجاد كاظم'); await p.click('#sheet [data-photo]'); await p.waitForSelector('#fit[open]'); want('the name typed so far is on the card', (await p.textContent('#fit .n b')) === 'سجاد كاظم'); await p.goBack(); await closed(); await p.waitForTimeout(200); want('back leaves the form open', !!(await p.$('#sheet[open]')) && (await p.$eval('#fName-ar', e => e.value)) === 'سجاد كاظم'); await p.goBack(); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-y]'); await p.waitForTimeout(250); want('then the form asks before it closes', !(await p.$('#sheet[open]')));
    // the same window, opened many times by now: a picture dropped on it is read once and shown
    await p.click('[data-tab=pics]'); await card('ali-hussein'); await p.waitForTimeout(300); const reads = await p.evaluate(async () => { let n = 0, f; const was = URL.createObjectURL, c = document.createElement('canvas'), t = new DataTransfer(); c.width = 900; c.height = 1200; c.getContext('2d').fillRect(0, 0, 900, 1200); f = new File([await new Promise(ok => c.toBlob(ok, 'image/jpeg'))], 'a.jpg', { type: 'image/jpeg' }); t.items.add(f); URL.createObjectURL = x => { if (x instanceof File) n++; return was.call(URL, x); }; document.querySelector('#fit').dispatchEvent(new DragEvent('drop', { dataTransfer: t, bubbles: true, cancelable: true })); await new Promise(ok => setTimeout(ok, 1500)); URL.createObjectURL = was; return n; }); want('a picture dropped on the window is read once', reads === 1 && !!(await p.$('#fit.placing')), reads); await p.click('#fit [data-x]'); await closed();
    want('no errors', !log.length, log.join(' | '));
  } catch (e) { console.log('FAIL stopped: ' + e.message.slice(0, 500)); await p.screenshot({ path: TMP + '/photos-stopped.png' }); }
  await end(); process.exit();
})();
