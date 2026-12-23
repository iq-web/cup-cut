// from a message on the screen to its booking, the ready text for every state, a booking deleted on another device, against the real API server
const { boot, want } = require('./server.cjs');
(async () => { const R = await boot('admin4', 8810); const { sql } = R;
  const toasts = p => p.$$eval('#toasts > div', a => a.map(e => e.textContent.trim()).join(' / '));
  let calls = 1000; // everybody has a number of their own: the server takes only a few bookings from one
  const book = (id, name, day, at, extra = {}) => sql(`select public.cc_book('${JSON.stringify({ id, type: 'booking', name, phone: '0770111' + ++calls, lang: 'ar', service: 'cut', barber: 'sajjad', day, at, ...extra }).replace(/'/g, "''")}'::jsonb)`);
  const next = sql('select cc_private.today() + 1');
  try {
    const p = await R.page({ file: 'admin.html' }); await p.fill('#gMail', 'boss@test.local'); await p.fill('#gPass', 'right-pass-1'); await p.click('#gGo'); await p.waitForSelector('#panel:not([hidden])'); await p.waitForTimeout(300);
    const look = async () => { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(500); }, see = () => p.click('#toasts button:has-text("شوفه")');
    const day = async k => { await p.click('[data-tab=list]'); await p.click(`[data-day="${k}"]`); await p.waitForTimeout(150); };
    // every state has its own text, in the language of the customer
    const SAID = { ar: { new: 'وصلنا حجزك', confirmed: 'تأكّد', done: 'شكرًا', noshow: 'انتظرناك', cancelled: 'نعتذر' }, ckb: { new: 'پێمان گەیشت', confirmed: 'پشتڕاست', done: 'سوپاس', noshow: 'چاوەڕێت', cancelled: 'لێبوردن' }, en: { new: 'got your booking', confirmed: 'is confirmed', done: 'thank you', noshow: 'waited for you', cancelled: 'we are sorry' } };
    const COURSE = { ar: { new: 'وصلنا طلبك', confirmed: 'انسجّل اسمك', done: 'مبروك', cancelled: 'بخصوص' }, ckb: { new: 'گەیشت', confirmed: 'تۆمار', done: 'پیرۆزە', cancelled: 'لەبارەی' }, en: { new: 'got your request', confirmed: 'signed up', done: 'Congratulations', cancelled: 'about the barber course' } };
    let n = 0; const wrong = [];
    for (const l of ['ar', 'ckb', 'en']) { book('CC-TEXT' + ++n, 'علي', next, 720 + n * 60, { lang: l }); book('CC-KURS' + n, 'حسن', null, null, { type: 'course', lang: l, service: null, barber: null }); }
    const texts = async (id, set, table) => { for (const [st, word] of Object.entries(table)) { sql(`update cc_bookings set status='${st}' where id='${id}'`); await look(); await set(); await p.click(`[data-id="${id}"]`); await p.waitForSelector('#sheet[open]'); const t = decodeURIComponent(await p.$eval('#sheet footer a', a => a.href)); if (!/^https:\/\/wa\.me\/9647701111\d{3}\?text=/.test(t) || !t.includes(word) || /undefined|null|[{}]/.test(t)) wrong.push([id, st, t]); await p.click('#sheet [data-close]'); await p.waitForTimeout(80); } };
    for (const [i, l] of ['ar', 'ckb', 'en'].entries()) { await texts('CC-TEXT' + (i + 1), () => day(next), SAID[l]); await texts('CC-KURS' + (i + 1), () => p.click('[data-tab=course]'), COURSE[l]); }
    want('every state has its own words for the customer, in three languages', !wrong.length, wrong.slice(0, 2));
    // a message "new booking" while hours are being changed
    await p.click('[data-tab=site]'); await p.click('[data-sub=hours]'); await p.click('[data-off="5"]'); book('CC-NEWA1', 'سيف', next, 1020); await look(); await see(); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-n]'); await p.waitForTimeout(150);
    want('a change that is not saved is asked about first, and "back" keeps it', (await p.getAttribute('[data-off="5"]', 'aria-pressed')) === 'true' && !(await p.$('#sheet[open]')));
    book('CC-NEWA2', 'كرار', next, 1080); await look(); await see(); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-y]'); await p.waitForSelector('#sheet[open]');
    want('without it the booking opens, on its own day', (await p.textContent('#shTitle')) === 'كرار' && (await p.getAttribute(`[data-day="${next}"]`, 'aria-pressed')) === 'true'); await p.click('#sheet [data-close]'); await p.waitForTimeout(150);
    // the same while a booking is being written down
    await p.click('.tools [data-add]'); await p.waitForTimeout(400); await p.fill('#aName', 'حيدر'); book('CC-NEWA3', 'يوسف', next, 1140); await look(); await see(); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-n]'); await p.waitForTimeout(150);
    want('what is being written down is not lost by a message', (await p.$eval('#aName', e => e.value)) === 'حيدر'); book('CC-NEWA4', 'زين', next, 1200); await look(); await see(); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-y]'); await p.waitForTimeout(250);
    want('left on purpose, the booking stands in its place', (await p.textContent('#shTitle')) === 'زين'); await p.goBack(); await p.waitForTimeout(300); want('and the back button closes one window, not the panel', !(await p.$('#sheet[open]')) && await p.isVisible('#panel'));
    book('CC-KURS9', 'رضا', null, null, { type: 'course', service: null, barber: null }); await look(); await see(); await p.waitForSelector('#sheet[open]'); want('a request for the course opens in its own place', (await p.textContent('#shTitle')) === 'رضا' && (await p.getAttribute('[data-tab=course]', 'aria-current')) === 'page'); await p.click('#sheet [data-close]'); await p.waitForTimeout(150);
    // deleted on another device while its window is open here
    await day(next); await p.click('[data-id="CC-NEWA1"]'); await p.waitForSelector('#sheet[open]'); sql("delete from cc_bookings where id='CC-NEWA1'"); await look(); await p.click('#sheet [data-note]'); await p.fill('#eNote', 'يتأخر'); await p.click('#sheet [data-save]'); await p.waitForTimeout(500);
    want('a booking that is gone says so, and nothing breaks', (await toasts(p)).includes('انحذف من جهاز ثاني'), await toasts(p));
    want('no errors in the page', !R.log.length, R.log.join(' | '));
  } catch (e) { console.log('FAIL stopped: ' + e.message.slice(0, 700)); }
  await R.end(); process.exit(); })();
