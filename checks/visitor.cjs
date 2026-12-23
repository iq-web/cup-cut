// behaves like a visitor and checks what happens: node checks/visitor.cjs opening|whole|language|thumb|booking|ways|changed|back|pull|leave|whatsapp|course|marking|hurry|twice|keyboard ...
const { open } = require('./open.cjs');
const want = (n, ok, more = '') => { if (!ok) process.exitCode = 1; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  ' + String(typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 500))); };
const opened = p => p.evaluate(() => document.querySelector('#book').open), view = p => p.evaluate(() => { const s = document.querySelector('#book .step:not(.gone)'); return s ? s.className.replace(/.*s-/, '') : ''; });
const FREE = '#book [data-at]:not([disabled])', calmly = o => open({ w: 390, h: 780, calm: true, gl: false, ...o }), quiet = log => log.filter(l => !/webgl/i.test(l)), NEXT = '#bkGo', BACK = '#book [data-act=back]';
/** A card at the side comes to the middle first; only then a press opens the booking. */
const card = (p, who) => p.evaluate(w => document.querySelector(`.barber[data-book=${w}]`).scrollIntoView({ inline: 'center', block: 'center', behavior: 'instant' }), who).then(() => p.waitForTimeout(150));
const go = async (p, s, v) => { await p.click(s); await p.waitForFunction(v => document.querySelector(`#book .step.s-${v}:not(.gone)`), v, { timeout: 5000 }); };
const flash = p => p.evaluate(() => { const f = document.querySelector('#bkFlash'); return f && !f.hidden ? f.textContent : ''; }), msg = async p => decodeURIComponent(await p.$eval('#bkWa', e => e.href));
/** From the page to the name: the barber's card, the first service, the n-th free hour. */
const toName = async (p, who, n = 0) => { await card(p, who); await go(p, `.barber[data-book=${who}]`, 'svc'); await go(p, '#book [data-svc]', 'time'); await p.waitForTimeout(150); await p.locator(FREE).nth(n).click(); await go(p, NEXT, 'info'); };
const fill = async (p, name = 'سيف', phone = '07701234567') => { await p.fill('#bkName', name); await p.fill('#bkPhone', phone); };
/** WhatsApp itself is not reached from here: its address answers with nothing, so the page stays where it is. asked: what was opened. */
const noWa = async p => { const asked = []; await p.context().route('https://wa.me/**', r => { asked.push(decodeURIComponent(r.request().url())); return r.fulfill({ status: 204, body: '' }); }); return asked; };
/** From "press send in WhatsApp" to "booked": its button is pressed, the question comes, and is answered with yes. */
const toAsk = p => go(p, '#bkWa', 'ask'), toDone = async p => { await toAsk(p); await go(p, '#bkYes', 'done'); };
const kept = (p, phone) => p.evaluate(async n => (await (await import('/js/demo.js')).answer('/rest/v1/cc_bookings?phone=eq.' + n, { method: 'GET' })).map(r => r.status + (r.wa ? ' wa' : '')).join(), phone);
const T = {
  async opening() {
    const { p, end, log } = await open({ w: 390, h: 780, seen: false, pace: 50 });
    await p.waitForFunction(() => document.documentElement.classList.contains('live'), null, { timeout: 25000 });
    want('page is locked while the opening plays', await p.evaluate(() => { scrollTo({ top: 300, behavior: 'instant' }); return scrollY === 0 && document.documentElement.scrollHeight <= innerHeight; }));
    want('skip button is there', await p.isVisible('#skip'));
    await p.click('#skip');
    await p.waitForFunction(() => document.documentElement.classList.contains('go'), null, { timeout: 25000 });
    await p.waitForFunction(() => !document.documentElement.classList.contains('opening'), null, { timeout: 25000 });
    want('page scrolls after the opening', await p.evaluate(() => { scrollTo({ top: 400, behavior: 'instant' }); return scrollY > 300; }));
    want('opening is remembered for this visit', await p.evaluate(() => sessionStorage.getItem('cc.seen') === '1'));
    await p.reload(); await p.waitForFunction(() => document.documentElement.classList.contains('live'), null, { timeout: 25000 });
    want('second load has no opening', await p.evaluate(() => !document.documentElement.classList.contains('opening')));
    want('no errors in the console', !log.length, log.join(' | ')); await end();
  },
  // the whole opening without touching anything
  async whole() {
    const { p, end, log } = await open({ w: 390, h: 780, seen: false, pace: 50, init: () => { window.seen = []; new MutationObserver(() => { const c = document.documentElement.className; if (window.seen.at(-1) !== c) window.seen.push(c); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] }); } });
    await p.waitForFunction(() => window.seen.length > 1 && !document.documentElement.classList.contains('opening'), null, { timeout: 45000 });
    const seen = await p.evaluate(() => window.seen); want('the mirror, then the words, then the page, all in 3D', /opening live > js opening live go/.test(seen.join(' > ')) && seen.at(-1) === 'js live', seen.join(' > '));
    await p.waitForTimeout(300); want('the words and the buttons are there', await p.evaluate(() => ['#bar', 'h1', '#dock', '#services'].every(s => { const c = getComputedStyle(document.querySelector(s)); return +c.opacity > .95 && c.translate === 'none'; })));
    want('nothing covers the logo', await p.evaluate(() => { const b = document.querySelector('#slot').getBoundingClientRect(), r = b.width / 2.12; for (let i = 0; i < 40; i++) for (const k of [.2, .5, .8, 1]) { const x = b.left + b.width / 2 + Math.cos(i / 40 * 6.283) * r * k, y = b.top + b.height / 2 + Math.sin(i / 40 * 6.283) * r * k; if (document.elementFromPoint(x, y).id !== 'slot') return false; } return true; }));
    want('no errors in the console', !log.length, log.join(' | ')); await end();
  },
  async language() {
    const { p, end, log } = await open({ w: 1280, h: 720 });
    await p.waitForFunction(() => document.documentElement.classList.contains('live') || document.documentElement.classList.contains('flat'), null, { timeout: 25000 });
    const to = async l => { await p.click(`#tongue [data-lang=${l}]`); await p.waitForTimeout(450); };
    want('all three languages stand in the bar, each in its own writing', (await p.$$eval('#tongue [data-lang]', a => a.filter(e => e.getBoundingClientRect().width > 40).map(e => e.textContent.trim()).join())) === 'عربي,کوردی,English');
    for (const [l, dir, title, h1] of [['en', 'ltr', 'CUP CUT | Barbershop', 'Your cut starts here'], ['ckb', 'rtl', 'CUP CUT | سالۆنی سەرتاشی', 'قژبڕینەکەت لێرەوە دەست پێ دەکات'], ['ar', 'rtl', 'CUP CUT | صالون حلاقة', 'قصّتك تبدي من هنا']]) {
      await to(l); const r = await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir, document.title, document.querySelector('h1').textContent, localStorage.getItem('cc.lang')]);
      want('switch to ' + l, r.join() === [l, dir, title, h1, l].join(), r.join());
      want('and the bright pill lies under it', await p.evaluate(async l => { await Promise.all(document.querySelector('#pill').getAnimations().map(x => x.finished)); const a = document.querySelector('#pill').getBoundingClientRect(), b = document.querySelector(`#tongue [data-lang=${l}]`), c = b.getBoundingClientRect(); return b.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#tongue [aria-pressed=true]').length === 1 && Math.abs(a.left - c.left) < 2 && Math.abs(a.width - c.width) < 2; }, l));
    }
    await p.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await p.waitForTimeout(300); await to('en');
    want('another language keeps the place', await p.evaluate(() => Math.abs(scrollY - 900) < 60 && document.documentElement.lang === 'en'), await p.evaluate(() => scrollY));
    await p.goto(p.url().split('#')[0] + '?lang=ckb'); want('?lang=ckb opens in Kurdish', await p.evaluate(() => document.documentElement.lang === 'ckb'));
    want('no errors in the console', !log.filter(l => !/no 3D/.test(l)).length, log.join(' | ')); await end();
  },
  // a phone in one hand: the bar at the bottom is always there, leads to every part, and hides nothing
  async thumb() {
    for (const [w, h] of [[390, 780], [320, 568], [844, 390]]) {
      const { p, end, log } = await calmly({ w, h }); await p.waitForTimeout(500); const at = `${w}x${h}: `;
      const bar = () => p.evaluate(() => { const d = document.querySelector('#dock').getBoundingClientRect(), b = document.querySelector('#dock [data-book]').getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { low: Math.round(innerHeight - d.bottom), wide: Math.round(d.width) === innerWidth, tall: Math.round(d.height), size: [Math.round(b.width), Math.round(b.height)], free: !!top && !!top.closest('[data-book]'), parts: document.querySelectorAll('#dock > *').length }; });
      // while the page moves nothing lies on the big logo, and the languages are never read on its bright plate
      const lies = []; for (let y = 0; y < h; y += 40) { await p.evaluate(v => scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(60); lies.push(await p.evaluate(() => { const s = document.querySelector('#slot').getBoundingClientRect(), t = document.querySelector('#tongue').getBoundingClientRect(), r = s.width / 2.12, cx = s.left + s.width / 2, cy = s.top + s.height / 2, dx = Math.max(t.left - cx, 0, cx - t.right), dy = Math.max(t.top - cy, 0, cy - t.bottom); return t.bottom > 0 && Math.hypot(dx, dy) < r && !document.documentElement.classList.contains('past'); })); }
      want(at + 'nothing lies on the logo, wherever the page stands', !lies.includes(true), lies); await p.waitForTimeout(450);
      const long = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), seen = [];
      for (const k of [0, .25, .5, .75, 1]) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), long * k); await p.waitForTimeout(120); seen.push(await bar()); }
      want(at + 'the booking button is under the thumb wherever the page stands', seen.every(b => b.low === 0 && b.wide && b.free && b.size[0] >= 90 && b.size[1] >= 42 && b.tall <= 66), seen);
      want(at + 'the end of the page stands above the bar', await p.evaluate(() => { const d = document.querySelector('#dock').getBoundingClientRect().top, f = [...document.querySelectorAll('footer *')].filter(e => !e.children.length && e.textContent.trim() && e.getClientRects().length); return Math.max(...f.map(e => e.getBoundingClientRect().bottom)) < d; }));
      for (const id of await p.$$eval('#dock a[href^="#"]', a => a.map(e => e.getAttribute('href')))) {
        await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.click(`#dock a[href="${id}"]`); await p.waitForTimeout(500);
        const r = await p.evaluate(id => { const s = document.querySelector(id), h = (s.querySelector('h2') || s).getBoundingClientRect(), b = document.querySelector('#bar').getBoundingClientRect(); return { head: Math.round(h.top), under: Math.round(b.bottom), foot: innerHeight, now: (document.querySelector('#dock [aria-current]') || { getAttribute: () => '' }).getAttribute('href') }; }, id);
        want(at + `${id}: its heading is in sight, and the bar says where we are`, r.head >= r.under - 1 && r.head < r.foot * .6 && r.now === id, r);
      }
      await p.click('#dock [data-book]'); await p.waitForTimeout(400); want(at + 'the window covers the bar, so there is one button at the bottom, not two', await p.evaluate(() => { const g = document.querySelector('#bkGo').getBoundingClientRect(), t = document.elementFromPoint(g.x + g.width / 2, g.y + g.height / 2); return document.querySelector('#book').open && !!t.closest('#bkGo') && innerHeight - g.bottom < 50; }));
      want(at + 'no errors in the console', !quiet(log).length, log.join(' | ')); log.length = 0; await end();
    }
  },
  // the way through: service, barber, day and time, name and number, review, WhatsApp
  async booking() {
    const { p, end, log } = await calmly(); await noWa(p); await p.waitForTimeout(400); const dark = () => p.$eval(NEXT, e => e.classList.contains('dark') && !e.classList.contains('silver'));
    await go(p, '#dock [data-book]', 'svc'); want('it starts with the service, step 1 of 5', (await p.textContent('#bkStep')) === 'خطوة 1 من 5' && (await p.textContent('#bkHead')) === 'اختار الخدمة' && (await p.$$('.bars i')).length === 5);
    want('from the first step on it says that the last step is WhatsApp', (await p.textContent('#bkGoal')) === 'آخر خطوة: تثبّت الحجز بالواتساب' && await p.isVisible('.bars b') && !(await p.$('.bars b.on'))); want('the button is dark until something is chosen', await dark());
    want('page behind is locked', await p.evaluate(() => document.documentElement.classList.contains('locked')));
    want('no price before a choice, no way back on the first step', (await p.textContent('#bkSum')) === '—' && !(await p.isVisible(BACK)));
    await p.click(NEXT); want('next without a service: it says what is missing', await view(p) === 'svc' && !!(await flash(p)));
    await go(p, '#book [data-svc=cut]', 'bar'); want('choosing moves on by itself, and the price says "from", because the barbers do not all cost the same', (await p.textContent('#bkSum')) === 'من 10 ألف' && await p.isVisible(BACK), await p.textContent('#bkSum'));
    want('one margin for everything in the window', await p.evaluate(() => { const side = (s, k) => Math.round(document.querySelector('#book ' + s).getBoundingClientRect()[k]), same = a => Math.max(...a) - Math.min(...a) <= 1; return same(['#bkHead', '.bars i', '.step .pick', '[data-act=back]'].map(s => side(s, 'right'))) && same(['header [data-act=close]', '.bars b', '.step .pick', '#bkGo'].map(s => side(s, 'left'))); }));
    want('first row: the first free barber, then the four who cut', (await p.$$eval('#book [data-who]', a => a.map(e => e.dataset.who).join())) === 'any,sajjad,ali-hussein,ali-mohammed,ahmed-khalid');
    await p.click(NEXT); want('next without a barber: it says what is missing', await view(p) === 'bar' && !!(await flash(p)));
    await go(p, '[data-who=sajjad]', 'time'); want('the price follows the barber', (await p.textContent('#bkSum')).startsWith('15 ألف')); await p.waitForTimeout(150);
    want('the day and the hour are two parts, each with its name', (await p.$$eval('#book .part h3', a => a.map(e => e.textContent.trim()).join())) === 'اليوم,الوقت' && await p.evaluate(() => { const d = document.querySelector('.days').getBoundingClientRect(), h = document.querySelector('.hours').getBoundingClientRect(); return d.bottom < h.top; }) && await dark());
    want('seven days, twelve hours, some of them free', (await p.$$eval('#book [data-day]', a => a.filter(e => !e.hidden).length)) >= 6 && (await p.$$('#book [data-at]')).length === 12 && (await p.$$(FREE)).length > 0);
    await p.click(NEXT); want('next without a time: it says what is missing', await view(p) === 'time' && !!(await flash(p)));
    await p.click(BACK); await p.waitForTimeout(80); want('back: the barber is still chosen', await view(p) === 'bar' && await p.$eval('[data-who=sajjad]', e => e.getAttribute('aria-pressed') === 'true')); await go(p, NEXT, 'time');
    // a refresh of the booked hours must not take a button away from under the finger
    const b1 = await p.locator(FREE).nth(1).boundingBox(); await p.mouse.move(b1.x + 20, b1.y + 20); await p.mouse.down();
    await p.evaluate(() => T.book.week(true)); await p.evaluate(() => T.book.redraw()); await p.mouse.up(); await p.waitForTimeout(150);
    want('a press during a refresh is not lost', (await p.$$('#book [data-at][aria-pressed=true]')).length === 1);
    want('what was chosen is written out above the button, and the button is bright', /^موعدك: .+، .+/.test(await p.textContent('#bkHint')) && !(await dark()), await p.textContent('#bkHint'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); want('Escape closes it', !(await opened(p)));
    want('page is free again', await p.evaluate(() => !document.documentElement.classList.contains('locked') && !document.documentElement.style.paddingLeft && !document.documentElement.style.paddingRight));
    want('the button that opened it is focused again', await p.evaluate(() => document.activeElement.matches('#dock [data-book]')));
    await go(p, '#dock [data-book]', 'svc'); want('opened again it starts at the first step and remembers the choices', await p.$eval('#book [data-svc=cut]', e => e.getAttribute('aria-pressed') === 'true')); await go(p, NEXT, 'bar'); await go(p, NEXT, 'time'); await p.waitForTimeout(150);
    want('the hour as well', (await p.$$('#book [data-at][aria-pressed=true]')).length === 1);
    // the hour is taken by somebody else while the visitor types
    const at = await p.$$eval(FREE, a => a[2].dataset.at), day = await p.$eval('[data-day][aria-pressed=true]', e => e.dataset.day);
    await p.click(`#book [data-at="${at}"]`); await go(p, NEXT, 'info'); await p.fill('#bkName', 'ع'); await p.fill('#bkPhone', '0770123'); await p.click(NEXT);
    want('a name of one letter and a short number are refused, right under the fields', !!(await p.textContent('#bkNameE')) && (await p.textContent('#bkPhoneE')).includes('07701234567') && await p.evaluate(() => document.activeElement.id === 'bkName'));
    await fill(p, 'علي', '+964 770 123 4567'); want('the messages go away while typing', (await p.textContent('#bkPhoneE')) === '' && (await p.textContent('#bkNameE')) === '');
    await p.fill('#bkNote', 'ملاحظة <b>تجربة</b>'); await p.focus('#bkPhone'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
    const all = await p.textContent('.s-rev dl'); want('Enter moves on; the review shows everything', await view(p) === 'rev' && ['حلاقة', 'سجاد', 'علي', '0770 123 4567', 'ملاحظة <b>تجربة</b>', '15 ألف'].every(x => all.includes(x)), all);
    await p.evaluate(async ([day, at]) => { const s = await import('/js/store.js'); await s.book({ id: 'CC-OTHER2', type: 'booking', name: 'غيره', phone: '07709999999', service: 'cut', barber: 'sajjad', day, at: +at, lang: 'ar' }); }, [day, at]);
    await go(p, NEXT, 'time'); want('taken hour: back to the hours with a message', (await flash(p)).includes('انحجز'), await flash(p));
    want('that hour is now crossed out', await p.$eval(`#book [data-at="${at}"]`, e => e.disabled && e.classList.contains('taken')));
    await p.click(FREE); await go(p, NEXT, 'info'); want('what was typed is still there', await p.$eval('#bkNote', e => e.value) === 'ملاحظة <b>تجربة</b>' && await p.$eval('#bkName', e => e.value) === 'علي'); await go(p, NEXT, 'rev');
    const rev = await p.textContent('#book .s-rev'); want('the last step says it as plainly as it can: only by WhatsApp, how, and that nothing is booked yet', ['حجزك ما يتثبت إلا بالواتساب', 'اضغط الزر', 'ينفتح الواتساب', 'اضغط إرسال', 'إذا ما ترسل الرسالة بالواتساب، ما ينحجز لك.', 'بعده ما تثبّت'].every(x => rev.includes(x)) && (await p.textContent(NEXT)).trim() === 'ثبّت الحجز بالواتساب' && (await p.textContent('#bkHint')).trim() === 'اضغط هذا الزر حتى ينحجز لك' && !!(await p.$('.bars b.on')), rev);
    await p.evaluate(() => { const b = document.querySelector('#bkGo'); b.click(); b.click(); b.click(); }); await p.waitForSelector('#book .s-wa');
    want('pressing three times books once', (await kept(p, '07701234567')) === 'new', await kept(p, '07701234567'));
    want('it does not say "booked" yet, it says what is left to do', !(await p.$('.ticket')) && (await p.textContent('#bkTitle')) === 'اضغط إرسال بالواتساب' && !(await p.textContent('#book')).includes('انحجز لك'));
    const url = await msg(p); want('message goes to the barber, line by line', url.startsWith('https://wa.me/9647839259013?text=') && ['أريد أثبّت حجزي رقم CC-', '• الخدمة: حلاقة', '• الحلاق: سجاد', '• اليوم: ', '• الوقت: ', '• الاسم: علي', '• الموبايل: 07701234567', '• ملاحظة: ملاحظة <b>تجربة</b>', 'السعر: 15 ألف د.ع'].every(x => url.includes(x)), url);
    await toAsk(p); want('after WhatsApp it asks whether the message was sent', (await p.textContent('#bkTitle')) === 'أرسلت الرسالة؟' && (await p.textContent('#book .s-ask')).includes('ما ينحجز لك') && !(await p.$('.ticket')) && (await msg(p)) === url); want('and from now on the hour is kept', (await kept(p, '07701234567')) === 'new wa', await kept(p, '07701234567'));
    await go(p, '#bkYes', 'done'); const tk = await p.textContent('.ticket'); want('only after "yes" it says booked, with the ticket', (await p.textContent('#bkTitle')) === 'تم، انحجز لك' && /CC-[A-Z0-9]{5,}/.test(tk) && ['حلاقة', 'سجاد', '15 ألف', 'تثبّت بالواتساب'].every(x => tk.includes(x)), tk);
    await p.click('#bkOk'); await p.waitForTimeout(400); want('"done" closes it', !(await opened(p)));
    await go(p, '#dock [data-book]', 'svc'); want('and the next booking starts empty', !(await p.$$('#book [data-svc][aria-pressed=true]')).length && (await p.textContent('#bkSum')) === '—');
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // from a barber's card, from a service, any free barber
  async ways() {
    const { p, end, log } = await calmly(); await noWa(p); await p.waitForTimeout(400);
    await p.locator('.barber[data-book=ali-hussein]').evaluate(e => e.closest('section').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(150); const side = await p.locator('.barber[data-book=ali-hussein]').boundingBox(); await p.mouse.click(Math.max(12, side.x + side.width - 12), side.y + side.height / 2); await p.waitForTimeout(300);
    want('a card at the side comes to the middle first', !(await opened(p)) && await p.$eval('.barber[data-book=ali-hussein]', e => Math.abs(e.parentElement.getBoundingClientRect().left + e.parentElement.offsetWidth / 2 - innerWidth / 2) < 3));
    await go(p, '.barber[data-book=ali-hussein]', 'svc'); want('from a card: the barber is set, 4 steps, only what he does', (await p.textContent('.fix')).includes('علي حسين') && (await p.textContent('#bkStep')) === 'خطوة 1 من 4' && (await p.$$('#book [data-svc]')).length === 1);
    await go(p, '#book [data-svc=cut]', 'time'); want('after the service come the hours', true); await p.click(BACK); await p.waitForTimeout(80);
    await p.click('[data-act=free]'); await p.waitForTimeout(80); want('"change" lets the barber go: 5 steps, both services', !(await p.$('.fix')) && (await p.textContent('#bkStep')) === 'خطوة 1 من 5' && (await p.$$('#book [data-svc]')).length === 2); await p.click('#book [data-act=close]'); await p.waitForTimeout(300);
    await go(p, '.svc[data-svc=skin]', 'time'); want('from the service that one barber does: straight to the hours, 4 steps', (await p.textContent('#bkStep')) === 'خطوة 2 من 4' && (await p.textContent('#bkSum')).startsWith('25 ألف')); await p.waitForTimeout(150);
    await p.click(FREE); await go(p, NEXT, 'info'); await fill(p); await go(p, NEXT, 'rev'); want('the review names him', (await p.textContent('.s-rev dl')).includes('منتضر احمد')); await go(p, NEXT, 'wa'); want('and the message goes to his number', (await msg(p)).includes('wa.me/9647839259013') && (await msg(p)).includes('منتضر احمد')); await toDone(p); await p.click('#bkOk'); await p.waitForTimeout(300);
    await go(p, '.svc[data-svc=cut]', 'bar'); want('from the haircut: the barbers, step 2 of 5', (await p.textContent('#bkStep')) === 'خطوة 2 من 5');
    await go(p, '[data-who=any]', 'time'); await p.waitForTimeout(150); await p.click(FREE); await go(p, NEXT, 'info'); await fill(p, 'زيد', '07701112233'); await go(p, NEXT, 'rev'); want('review: first free barber, 10 thousand', (await p.textContent('.s-rev dl')).includes('أول حلاق فارغ') && (await p.textContent('.s-rev dl')).includes('10 ألف'));
    await go(p, NEXT, 'wa'); const u = await msg(p); await toDone(p); const tk = await p.textContent('.ticket dl'); want('a real barber is written at the end, never the dearer one', /علي حسين|علي محمد|احمد خالد/.test(tk) && tk.includes('10 ألف') && !/سجاد/.test(tk), tk);
    want('and the message goes to that barber', { 'علي حسين': '9647814333858', 'علي محمد': '9647801218795', 'احمد خالد': '9647735124032' }[tk.match(/علي حسين|علي محمد|احمد خالد/)[0]] === u.match(/wa\.me\/(\d+)/)[1], u);
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // the owner changes something in the panel while a visitor is choosing or typing: always a clear message and a step that works
  async changed() {
    const { p, end, log } = await calmly(); await noWa(p); await p.waitForTimeout(400);
    const panel = async f => { const c = await p.evaluate(async () => (await (await import('/js/store.js')).call('/rest/v1/cc_content?id=eq.1'))[0].data); new Function('c', f)(c); await p.evaluate(async c => { await (await import('/js/store.js')).call('/rest/v1/cc_content?id=eq.1', { method: 'PATCH', body: { data: c } }); }, c); };
    await go(p, '.svc[data-svc=cut]', 'bar'); await go(p, '[data-who=sajjad]', 'time'); await p.waitForTimeout(150); await p.click(FREE); await go(p, NEXT, 'info'); await fill(p); await go(p, NEXT, 'rev');
    await panel("c.barbers[0].pause = { t: 'manual' }"); await go(p, NEXT, 'bar'); want('barber paused while typing: the list of barbers, with the reason', (await flash(p)).includes('ما متوفر') && await p.$eval('[data-who=sajjad]', e => e.disabled), await flash(p));
    await go(p, '[data-who=ali-hussein]', 'time'); await p.waitForTimeout(150); await p.click(FREE); await go(p, NEXT, 'info'); want('name and number were kept', await p.$eval('#bkName', e => e.value) === 'سيف' && await p.$eval('#bkPhone', e => e.value) === '07701234567'); await go(p, NEXT, 'rev');
    await panel('c.hours.closed = [0, 1, 2, 3, 4, 5, 6].filter(d => d !== (new Date(Date.now() + 3 * 36e5).getUTCDay() + 3) % 7)'); await go(p, NEXT, 'time');
    want('salon closed that day while typing: the days that are left, with the reason', (await flash(p)).includes('مغلق') && (await p.$$eval('#book [data-day]', a => a.filter(e => !e.hidden).length)) === 1 && (await p.$$(FREE)).length > 0, await flash(p));
    await panel('c.hours.closed = []; c.barbers[1].offers = [{ s: "skin", p: 20000 }]'); await p.evaluate(() => T.app.refresh()); await p.waitForTimeout(500);
    want('barber no longer does it: back to a step that works, with him no longer chosen', ['bar', 'svc'].includes(await view(p)) && !(await p.$('[data-who=ali-hussein]')), await view(p));
    if (await view(p) === 'svc') await go(p, '#book [data-svc=cut]', 'bar'); await go(p, '[data-who=ali-mohammed]', 'time'); await p.waitForTimeout(150); await p.click(FREE); await go(p, NEXT, 'info'); await go(p, NEXT, 'rev'); await go(p, NEXT, 'wa'); await toDone(p); want('and the booking still ends well', (await p.textContent('.ticket dl')).includes('علي محمد'));
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // a real phone page (no preview): the back button of the phone walks through the steps
  async back() {
    const { p, end, log } = await calmly(dead); await p.waitForTimeout(400); const n = () => p.evaluate(() => [scrollY, history.state && history.state.cc]), w = () => p.waitForTimeout(200);
    await go(p, '#dock [data-book]', 'svc'); await go(p, '#book [data-svc=cut]', 'bar'); await go(p, '[data-who=sajjad]', 'time'); await w(); await p.click(FREE); await go(p, NEXT, 'info');
    await p.goBack(); await w(); want('phone back: from the name to the hours, the hour is kept', await view(p) === 'time' && (await p.$$('#book [data-at][aria-pressed=true]')).length === 1, await view(p));
    await p.goBack(); await w(); want('phone back: to the barbers', await opened(p) && await view(p) === 'bar'); await p.goBack(); await w(); want('phone back: to the service', await opened(p) && await view(p) === 'svc');
    await p.goBack(); await p.waitForTimeout(400); want('phone back: closes the window and stays on the page', !(await opened(p)) && await p.isVisible('#say'));
    await go(p, '.barber', 'svc'); await p.click('#book [data-act=close]'); await p.waitForTimeout(400); want('closing with the cross leaves nothing behind in the history', !(await opened(p)) && !(await n())[1], await n());
    // Android: the back button reaches an open window as "cancel", and a second press in a row shuts it without asking
    const back = () => p.evaluate(() => { const e = new Event('cancel', { cancelable: true }); if (document.querySelector('#book').dispatchEvent(e)) return 'not held'; }), shut = () => p.evaluate(() => document.querySelector('#book').close());
    await toName(p, 'sajjad'); await p.fill('#bkName', 'سيف'); await back(); await w(); want('Android back: from the name to the hours', await opened(p) && await view(p) === 'time');
    await go(p, NEXT, 'info'); want('and the name is still there', await p.$eval('#bkName', e => e.value) === 'سيف');
    await shut(); await w(); want('Android back twice: one step earlier, the window is still there', await opened(p) && await view(p) === 'time' && await p.isVisible('#book [data-at]'));
    await shut(); await w(); await shut(); await p.waitForTimeout(400); want('and again: everything is put away', !(await opened(p)) && await p.evaluate(() => !document.documentElement.classList.contains('locked') && !document.querySelector('#book').innerHTML) && !(await n())[1]);
    await go(p, '.barber', 'svc'); want('booking opens again afterwards', await opened(p)); await p.click('#book [data-act=close]'); await p.waitForTimeout(400);
    want('no other errors', !log.filter(l => !/webgl|127\.0\.0\.1:9|Failed to load resource/i.test(l)).length, log.join(' | ')); log.length = 0; await end();
  },
  // the window is pulled down with a finger
  async pull() {
    const { p, end, log } = await open({ w: 390, h: 780, gl: false }); await p.waitForTimeout(700); const c = await p.context().newCDPSession(p);
    const drag = async (x, y0, y1, steps = 8) => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] }); for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / steps }] }); await p.waitForTimeout(16); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(700); };
    await go(p, '#dock [data-book]', 'svc'); await p.waitForTimeout(700); await drag(195, 90, 120); want('a small pull: it stays', await opened(p) && await p.$eval('.sheet', e => getComputedStyle(e).transform === 'none')); await drag(195, 90, 390); want('pulled down by its head: it closes', !(await opened(p)));
    await go(p, '#dock [data-book]', 'svc'); await p.waitForTimeout(700); await drag(195, 420, 720); want('pulled down in the middle: it closes', !(await opened(p)));
    await go(p, '.svc[data-svc=skin]', 'time'); await p.waitForTimeout(700); await drag(195, 420, 200); want('pushed up: it stays', await opened(p)); await p.click(FREE); await go(p, NEXT, 'info'); await fill(p); await go(p, NEXT, 'rev'); await p.waitForTimeout(700); await drag(195, 90, 390); want('at the last step a pull asks first, and the window stands where it was', await opened(p) && await p.isVisible('.leave') && await p.$eval('.sheet', e => getComputedStyle(e).transform === 'none')); await p.click('.leave [data-act=out]'); await p.waitForTimeout(700); want('the page is free afterwards', !(await opened(p)) && await p.evaluate(() => !document.documentElement.classList.contains('locked') && !document.querySelector('#book').innerHTML));
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // a real page whose server cannot be reached: the booking still reaches the barber, and WhatsApp opens by itself
  async whatsapp() {
    const { p, end, log } = await calmly({ ...dead, port: 8950 + Math.floor(Math.random() * 40) }), asked = await noWa(p), back = () => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(400); await toName(p, 'ali-mohammed'); await fill(p, 'حيدر', '07705554433'); await go(p, NEXT, 'rev'); await go(p, NEXT, 'wa'); await p.waitForTimeout(700);
    want('WhatsApp opens by itself, with the message to his number', asked.length === 1 && asked[0].startsWith('https://wa.me/9647801218795?text=') && asked[0].includes('حيدر'), asked); want('without a number, because nothing was saved', !!asked[0] && !asked[0].includes('CC-'), asked);
    want('the window stays with its button', await opened(p) && await p.isVisible('#bkWa')); await back(); await p.waitForTimeout(150); want('back from WhatsApp: it asks whether the message was sent', await view(p) === 'ask');
    await p.reload(); await p.waitForFunction(() => document.querySelector('#book').open); want('a phone that threw the page away meanwhile: the same question, with the same message', await view(p) === 'ask' && (await msg(p)) === asked[0], await view(p));
    await go(p, '#bkYes', 'done'); want('nothing was saved, so it does not promise the hour', (await p.textContent('#bkTitle')) === 'تم، أرسلت طلبك' && !(await p.$('.ticket bdi')) && !(await p.textContent('.ticket')).includes('تثبّت بالواتساب')); await p.reload(); await p.waitForTimeout(500); want('answered: it does not ask again', !(await opened(p)));
    await toName(p, 'ali-mohammed'); want('name and number are remembered on this phone', await p.$eval('#bkName', e => e.value) === 'حيدر' && (await p.$eval('#bkPhone', e => e.value)).replace(/\s/g, '') === '07705554433'); log.length = 0; await end();
  },
  // whoever wants to leave without WhatsApp is told that nothing is booked, and an hour that was not confirmed goes back
  async leave() {
    const { p, end, log } = await calmly(); await noWa(p); await p.waitForTimeout(400); const X = '#book [data-act=close]', asks = () => p.isVisible('.leave'), out = '.leave [data-act=out]';
    await toName(p, 'sajjad', 2); await fill(p); await go(p, NEXT, 'rev'); await p.click(X); const said = await p.textContent('.leave'); want('leaving at the last step: it asks, and says that nothing is booked', await opened(p) && await asks() && ['تطلع بدون ما تثبّت الحجز؟', 'ما ينحجز إلا تثبّته بالواتساب', 'ثبّت الحجز بالواتساب', 'اطلع بدون حجز'].every(x => said.includes(x)), said);
    want('what lies behind cannot be pressed meanwhile', await p.evaluate(() => ['.sheet header', '.stage', '.sheet footer'].every(s => document.querySelector(s).inert)));
    await p.keyboard.press('Escape'); await p.waitForTimeout(80); want('Escape goes back to the booking, not out of it', await opened(p) && !(await asks()) && await view(p) === 'rev' && await p.evaluate(() => !document.querySelector('.stage').inert));
    await p.mouse.click(195, 20); await p.waitForTimeout(80); want('a press beside the window asks too', await asks()); await p.mouse.click(195, 100); await p.waitForTimeout(80); want('and a press beside the question goes back', await opened(p) && !(await asks()));
    await p.click(X); await p.click(out); await p.waitForTimeout(300); want('leaving anyway: the window closes and nothing was booked', !(await opened(p)) && (await kept(p, '07701234567')) === '');
    // again, this time as far as WhatsApp
    await go(p, '#dock [data-book]', 'svc'); await go(p, NEXT, 'bar'); await go(p, NEXT, 'time'); await p.waitForTimeout(150); const at = await p.$eval('#book [data-at][aria-pressed=true]', e => e.dataset.at); want('the choices are still there', !!at); await go(p, NEXT, 'info'); await go(p, NEXT, 'rev');
    await p.click(X); await go(p, '.leave [data-act=send]', 'wa'); want('the button in the question books as well', !(await asks()) && (await kept(p, '07701234567')) === 'new', await kept(p, '07701234567'));
    await p.click(X); want('leaving before WhatsApp was opened: it asks again, with the way to WhatsApp', await asks() && (await p.$eval('.leave a', e => e.href)).startsWith('https://wa.me/9647839259013'));
    await p.click(out); await p.waitForTimeout(300); want('out: the booking is let go', !(await opened(p)) && (await kept(p, '07701234567')) === 'cancelled', await kept(p, '07701234567'));
    await go(p, '#dock [data-book]', 'svc'); await go(p, NEXT, 'bar'); await go(p, NEXT, 'time'); await p.waitForTimeout(150); want('and the hour is free for the next one', await p.$eval(`#book [data-at="${at}"]`, e => !e.disabled)); await go(p, NEXT, 'info'); await go(p, NEXT, 'rev'); await go(p, NEXT, 'wa');
    // WhatsApp from inside the question
    await p.click(X); await go(p, '.leave a', 'ask'); want('WhatsApp opened from the question: on to "did you send it?"', !(await asks())); await go(p, '#book .s-ask #bkWa', 'ask'); await p.click(X); await p.waitForTimeout(300); want('closed without an answer: the salon still sees it, because WhatsApp was opened', !(await opened(p)) && (await kept(p, '07701234567')).split(',').includes('new wa'), await kept(p, '07701234567'));
    // the course is as clear
    await go(p, '[data-join]', 'join'); await p.click(X); await p.waitForTimeout(300); want('the course form closes without a question, nothing was sent', !(await opened(p))); await go(p, '[data-join]', 'join'); await fill(p, 'كرار', '07701119999'); await go(p, NEXT, 'wa'); await p.click(X); want('after it the course asks too', (await p.textContent('.leave')).includes('ما يوصلنا إلا بالواتساب')); await p.click(out); await p.waitForTimeout(300); want('and lets go of the request', (await kept(p, '07701119999')) === 'cancelled', await kept(p, '07701119999'));
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  async course() {
    const { p, end, log } = await calmly(); await noWa(p); await p.waitForTimeout(400); await go(p, '[data-join]', 'join');
    want('course opens its own window, without booking steps', await opened(p) && (await p.textContent('#bkStep')) === '' && !(await p.isVisible('.bars')) && (await p.textContent('#bkHead')) === 'دورة الحلاقة' && (await p.textContent('#bkSum')).startsWith('300 ألف')); want('and says at once that it goes by WhatsApp', (await p.textContent('#bkGoal')).trim() === 'تسجيلك ما يوصلنا إلا بالواتساب' && (await p.textContent(NEXT)).trim() === 'سجّلني بالواتساب');
    await p.fill('#bkPhone', '٠٧٧٠١٢٣٤٥٦٧'); want('Arabic digits become 0-9 while typing', await p.$eval('#bkPhone', e => e.value) === '07701234567');
    await p.click(NEXT); want('empty name is refused', !!(await p.textContent('#bkNameE')) && await view(p) === 'join');
    await p.fill('#bkName', 'محمد كريم'); want('name shows on the certificate', (await p.textContent('#certName')) === 'محمد كريم');
    await go(p, NEXT, 'wa'); const url = await msg(p); want('course message is right', url.includes('أسجّل بدورة الحلاقة') && url.includes('300 ألف د.ع') && url.includes('• الاسم: محمد كريم') && !url.includes('صباحي'), url);
    await toAsk(p); want('it asks whether it was sent', (await p.textContent('#book .s-ask')).includes('ما يوصلنا طلبك')); await go(p, '#bkYes', 'done'); want('then says that the request arrived', (await p.textContent('#bkTitle')) === 'تم، وصلنا طلبك' && (await p.textContent('.ticket')).includes('محمد كريم'));
    want('word "صباحية" is nowhere', !(await p.evaluate(() => document.documentElement.outerHTML)).includes('صباحي'));
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // pressing, holding, dragging and double-clicking never mark anything blue; what is typed can still be marked
  async marking() {
    const { p, end, log } = await calmly(); await p.waitForTimeout(400); const got = () => p.evaluate(() => String(getSelection()));
    const clear = () => p.evaluate(() => [...document.querySelectorAll('*')].filter(e => getComputedStyle(e).webkitTapHighlightColor !== 'rgba(0, 0, 0, 0)').map(e => e.tagName).join());
    const soft = () => p.evaluate(() => [...document.querySelectorAll('body, body *:not(input):not(textarea)')].filter(e => getComputedStyle(e).userSelect !== 'none').map(e => e.tagName + '#' + e.id).join());
    want('no colour on a tap, anywhere on the page', (await clear()) === '', await clear()); want('nothing on the page can be marked', (await soft()) === '', await soft());
    await p.keyboard.press('Control+A'); want('select all marks nothing', (await got()) === '', await got());
    const h = await p.locator('h1').boundingBox(); await p.mouse.dblclick(h.x + h.width / 2, h.y + h.height / 2); want('a double press marks nothing', (await got()) === '');
    await p.mouse.move(h.x + h.width - 4, h.y + 4); await p.mouse.down(); await p.mouse.move(h.x + 4, h.y + h.height + 60, { steps: 6 }); await p.mouse.up(); want('dragging over the words marks nothing', (await got()) === '');
    const held = s => p.evaluate(s => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.querySelector(s).dispatchEvent(e); return e.defaultPrevented; }, s);
    want('holding a button, a link or a picture opens no menu', await held('.barber') && await held('#fTeam a') && await held('.barber img') && await held('#slot'));
    await toName(p, 'sajjad'); want('the same inside the window', (await clear()) === '' && (await soft()) === '', await clear() + ' ' + await soft());
    await p.fill('#bkName', 'محمد'); await p.dblclick('#bkName'); want('typed words can be marked', await p.$eval('#bkName', e => e.selectionEnd - e.selectionStart > 1) && !(await held('#bkName')));
    want('and in grey, not blue', await p.evaluate(() => getComputedStyle(document.querySelector('#bkName'), '::selection').backgroundColor === 'rgb(107, 107, 107)'));
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // the phone's keyboard comes up: the window ends above it, the field and the button stay in sight
  // somebody faster than the window turns: every press and every field lands while things are still on their way in
  async hurry() {
    const { p, end, log } = await calmly({ calm: false }); await p.waitForTimeout(400);
    const moved = () => p.evaluate(() => [...document.querySelectorAll('html, body, #page, #book, #book *')].filter(e => e.scrollLeft || (e.scrollTop && !e.matches('.step, textarea'))).map(e => (e.id || e.className || e.tagName) + ' ' + Math.round(e.scrollLeft) + ',' + Math.round(e.scrollTop)).join(' | '));
    const place = () => p.evaluate(() => { const b = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }; return b('.sheet') + ' ' + b('.stage') + ' ' + b('#book .step:not(.gone)'); });
    const seen = (s, v) => p.evaluate(([s, v]) => new Promise(ok => { const go = () => { const e = document.querySelector(`#book .step.s-${v}:not(.gone) ${s}`); if (!e) return requestAnimationFrame(go); e.scrollIntoView(); if (e.matches('input')) e.focus(); else e.click(); ok(); }; go(); }), [s, v]);
    await p.click('#dock [data-book]'); await seen('[data-svc=cut]', 'svc'); await seen('[data-who=any]', 'bar'); await p.waitForFunction(() => document.querySelector('#book .step.s-time:not(.gone) [data-day]')); await p.locator('#book [data-day]').nth(1).click(); await p.locator(FREE).nth(5).click(); await p.waitForTimeout(900);
    want('the window stays in line for someone who presses fast', !(await moved()) && (await place()).startsWith('0,62,390,718 0,'), (await moved()) + ' / ' + await place());
    await p.evaluate(() => document.querySelector('#bkGo').click()); await seen('#bkPhone', 'info'); await p.waitForTimeout(900); want('and for a field that gets the cursor while its step turns in', !(await moved()) && (await place()).startsWith('0,62,390,718 0,'), (await moved()) + ' / ' + await place());
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  // the second tap of a double tap lands on what comes next: it must choose nothing there
  async twice() {
    const { p, end, log } = await calmly({ calm: false }); await p.waitForTimeout(400); await go(p, '#dock [data-book]', 'svc'); await p.waitForTimeout(700);
    const second = (first, next) => p.evaluate(([first, next]) => new Promise(ok => { const st = document.querySelector('#book .stage'); new MutationObserver((m, o) => { const b = document.querySelector(next); if (!b) return; o.disconnect(); b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 })); ok(b.getAttribute('aria-pressed')); }).observe(st, { childList: true }); document.querySelector(first).click(); }), [first, next]);
    want('a double tap on a service chooses no barber', (await second('#book [data-svc=cut]', '#book .s-bar [data-who=any]')) === 'false'); await p.waitForTimeout(700); want('and the window waits there', await view(p) === 'bar');
    await p.click('#book [data-who=sajjad]'); await p.waitForFunction(() => document.querySelector('#book .step.s-time')); want('a moment later presses count again', await view(p) === 'time');
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  },
  async keyboard() {
    const { p, end, log } = await calmly({ init: () => { const v = Object.assign(new EventTarget(), { width: 390, height: 780, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: v }); window.board = (h, top = 0) => { v.height = h; v.offsetTop = top; v.dispatchEvent(new Event('resize')); }; } });
    await p.waitForTimeout(400); await toName(p, 'sajjad'); await p.focus('#bkPhone'); await p.evaluate(() => board(430, 20)); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const b = s => { const x = document.querySelector(s).getBoundingClientRect(); return [Math.round(x.top), Math.round(x.bottom)]; }; return { sheet: b('.sheet'), field: b('#bkPhone'), send: b('#bkGo') }; });
    want('window fits above the keyboard', r.sheet[0] === 20 && r.sheet[1] === 450, r); want('the field is in sight', r.field[0] > 20 && r.field[1] <= r.send[0], r); want('the button is in sight', r.send[1] <= 450, r);
    await p.evaluate(() => { document.activeElement.blur(); board(780); }); await p.waitForTimeout(200); want('and comes back afterwards', await p.evaluate(() => { const b = document.querySelector('#book'); return !b.classList.contains('keys') && Math.round(b.querySelector('.sheet').getBoundingClientRect().bottom) === 780; }));
    want('no errors in the console', !quiet(log).length, log.join(' | ')); await end();
  }
};
// a page that is not the preview and whose server does not answer
const dead = { demo: false, hook: (q, a) => { if (!q.url.startsWith('/js/config.js')) return false; a.writeHead(200, { 'content-type': 'text/javascript' }); a.end("export const CONFIG = { url: 'http://127.0.0.1:9', key: 'x', demo: false };"); return true; } };
(async () => { const names = process.argv.slice(2); await Promise.all((names.length ? names : Object.keys(T)).map(async n => { try { await T[n](); } catch (e) { console.log('FAIL ' + n + ' stopped: ' + e.message.split('\n').slice(0, 3).join(' ')); process.exitCode = 1; } })); process.exit(); })();
