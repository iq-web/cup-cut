// node db/lib.test.mjs : checks the shared time and slot rules (the server has the same rules, see test.sql)
import assert from 'node:assert/strict';
import { DEFAULTS } from '../site/js/data.js';
import * as L from '../site/js/lib.js';
const c = structuredClone(DEFAULTS), at = { key: '2026-12-23', dow: 3, mins: 17 * 60 + 5, sec: 0 };
assert.equal(L.phone('+964 783 925 9013'), '07839259013'); assert.equal(L.phone('٠٧٨٣٩٢٥٩٠١٣'), '07839259013'); assert.equal(L.phone('7839259013'), '07839259013'); assert.equal(L.phone('0783925901'), ''); assert.equal(L.phone(''), ''); assert.equal(L.phone('009647839259013'), '07839259013');
assert.equal(L.showPhone('07839259013'), '0783 925 9013'); assert.match(L.code(), /^CC-[A-Z0-9]{6}$/);
assert.deepEqual(L.slots(c.hours).length, 12); assert.equal(L.slots(c.hours).at(-1), 1380);
assert.equal(L.days(c.hours, at).length, 7); assert.equal(L.days({ ...c.hours, closed: [5] }, at).length, 6);
assert.equal(L.openState(c.hours, at).open, true); assert.deepEqual(L.openState(c.hours, { ...at, mins: 300 }), { open: false, next: '2026-12-23', inDays: 0 });
assert.deepEqual(L.openState({ ...c.hours, closed: [3] }, at), { open: false, next: '2026-12-24', inDays: 1 });
assert.equal(L.openState({ ...c.hours, close: 1560 }, { ...at, mins: 60 }).open, true); assert.equal(L.days({ ...c.hours, close: 1560 }, { ...at, mins: 60 })[0].key, '2026-12-22');
const S = (who, m, taken = [], day = at.key, cc = c, s = 'cut') => L.slotState(cc, who, s, day, m, taken, at);
assert.equal(S('sajjad', 17 * 60), 'past'); assert.equal(S('sajjad', 18 * 60), 'free'); assert.equal(S('sajjad', 18 * 60, [{ day: at.key, at: 1080, mins: 60, barber: 'sajjad' }]), 'taken');
const three = ['ali-hussein', 'ali-mohammed', 'ahmed-khalid'].map(barber => ({ day: at.key, at: 1080, mins: 60, barber }));
assert.equal(S('any', 1080, three.slice(1)), 'free'); assert.equal(S('any', 1080, three), 'taken', 'Sajjad costs more, so he is not "any"'); assert.equal(L.anyPool(c, 'cut').length, 3);
const p = structuredClone(c); p.barbers[0].pause = { t: 'weekly', days: [3] }; assert.equal(S('sajjad', 1080, [], at.key, p), 'off'); assert.equal(S('sajjad', 1080, [], '2026-12-24', p), 'free');
p.barbers[0].pause = { t: 'dates', from: '2026-12-24', to: '2026-12-25' }; assert.equal(S('sajjad', 1080, [], '2026-12-25', p), 'off'); assert.equal(S('sajjad', 1080, [], '2026-12-26', p), 'free'); p.barbers[0].pause = null; p.barbers[0].from = 1200; assert.equal(S('sajjad', 1080, [], at.key, p), 'off'); assert.equal(S('sajjad', 1200, [], at.key, p), 'free');
assert.equal(L.esc('<b a="1">'), '&lt;b a=&quot;1&quot;&gt;'); assert.equal(L.safeUrl('javascript:alert(1)'), ''); assert.equal(L.safeUrl('https://maps.app.goo.gl/x'), 'https://maps.app.goo.gl/x');
console.log('lib: all checks passed');
import { speak, holes } from '../site/js/i18n.js';
assert.deepEqual(holes(), []);
const ar = speak('ar'), ku = speak('ckb'), en = speak('en');
assert.equal(ar.hour(720).full, '12 الظهر'); assert.equal(ar.hour(1440).full, '12 بالليل'); assert.equal(ar.hour(1020).full, '5 العصر'); assert.equal(ku.hour(720).full, '12ی نیوەڕۆ'); assert.equal(en.hour(1440).full, '12 midnight'); assert.equal(en.hour(1380).full, '11 PM'); assert.equal(ar.hour(1050).full, '5:30 العصر');
assert.equal(ar.money(15000).full, '15 ألف د.ع'); assert.equal(ar.money(12500).full, '12,500 د.ع'); assert.equal(en.money(300000).full, '300,000 IQD');
assert.equal(ku.tx({ ar: 'س' }), 'س');
// every text the page and the window ask for exists, and no text is left over
import { readFileSync } from 'node:fs';
const file = f => readFileSync(new URL('../site/' + f, import.meta.url), 'utf8'), src = file('js/app.js') + file('js/lib.js') + file('js/booking.js') + file('js/i18n.js').split('/** Everything language')[1] + file('index.html');
const keys = [...file('js/i18n.js').split('ckb: {')[1].matchAll(/'([a-z][\w.]+)': /g)].map(m => m[1]), used = new Set([...src.matchAll(/['"]([a-z]+(?:\.[\w]+)+)['"]/g)].map(m => m[1]).concat(['book', 'skip', 'demo', 'days', 'unit', 'iqd']));
assert.deepEqual([...used].filter(k => /^(doc|nav|book|hero|team|course|cert|gallery|visit|foot|bk|crs|err|row|lang|to)\./.test(k) && !keys.includes(k)), []);
const made = [...src.matchAll(/'((?:[a-z]+\.)+)' \+/g)].map(m => m[1]); // like 'bk.wa.' + i
assert.deepEqual(keys.filter(k => !used.has(k) && !made.some(x => k.startsWith(x)) && !src.includes(`'${k.replace('err.', '')}'`)), []);
console.log('i18n: all checks passed');
