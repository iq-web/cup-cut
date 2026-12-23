// A barber with two services and a salon with an address, in three languages (the data file itself is changed on the way out)
const { open } = require('./open.cjs'), fs = require('fs');
const want = (n, ok, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + JSON.stringify(more).slice(0, 300)));
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found ' + a); return s.replace(a, b); };
let data = fs.readFileSync(require('path').join(__dirname, '../site/js/data.js'), 'utf8');
data = swap(data, "offers: [{ s: 'cut', p: 15000 }]", "offers: [{ s: 'cut', p: 15000 }, { s: 'skin', p: 20000 }]");
data = swap(data, "map: '', address: { ar: '' }, instagram: '', tiktok: ''", "map: 'https://maps.app.goo.gl/test', address: { ar: 'شارع التجربة، قرب الساحة', ckb: 'شەقامی تاقیکردنەوە، نزیک گۆڕەپان', en: 'Test Street, near the square' }, instagram: 'cupcut.test', tiktok: 'cupcut.test'");
const hook = (q, a) => { if (!q.url.startsWith('/js/data.js')) return false; a.writeHead(200, { 'content-type': 'text/javascript' }); a.end(data); return true; };
(async () => {
  await Promise.all(['ar', 'ckb', 'en'].map(async (lang, i) => {
    const { p, end, log } = await open({ w: 390, h: 780, phone: true, lang, calm: true, gl: false, port: 8621 + i, scale: 2, hook });
    await p.waitForSelector('.barber'); await p.waitForTimeout(500);
    await p.evaluate(() => { const e = document.querySelector('#vWhere'); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 420, behavior: 'instant' }); }); await p.waitForTimeout(500);
    await p.screenshot({ path: `${require('./serve.cjs').TMP}/s-${lang}-visit.png` });
    want(lang + ' address is shown', await p.evaluate(() => { const e = document.querySelector('#vWhere'); return !e.hidden && e.textContent.trim().length > 8; }));
    await p.evaluate(() => document.querySelector('.barber[data-book=sajjad]').click()); await p.waitForTimeout(700);
    want(lang + ' both services are offered', await p.evaluate(() => document.querySelectorAll('#book [data-svc]').length === 2)); await p.screenshot({ path: `${require('./serve.cjs').TMP}/s-${lang}-svcs.png` });
    await p.click('#book [data-svc=skin]'); await p.waitForTimeout(300); await p.click('#book [data-at]:not([disabled])'); await p.waitForTimeout(300);
    want(lang + ' the price is the one of the second', /20/.test(await p.textContent('#bkSum')), await p.textContent('#bkSum'));
    await p.click('#bkGo'); await p.fill('#bkName', 'علي'); await p.fill('#bkPhone', '07701234567'); await p.click('#bkGo'); await p.waitForTimeout(250); want(lang + ' and it is the price at the end', /20/.test(await p.textContent('.s-rev dl div:nth-last-child(2)')), await p.textContent('.s-rev dl'));
    want(lang + ' nothing sticks out', await p.evaluate(() => [...document.querySelectorAll('#book[open] *')].every(e => { const b = e.getBoundingClientRect(); if (!b.width) return true; let q = e.parentElement; while (q && q.id !== 'book') { if (/auto|scroll|hidden/.test(getComputedStyle(q).overflowX)) return true; q = q.parentElement; } return b.right <= innerWidth + 1 && b.left >= -1; })));
    want(lang + ' no errors', !log.length, log); await end();
  }));
  process.exit();
})();
