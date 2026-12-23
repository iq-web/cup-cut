// signing in and working with bookings, against the real API server
const { boot, want } = require('./server.cjs');
(async () => { const R = await boot('admin1', 8710); const { S, json, sql } = R, one = q => json(q)[0];
  const text = (p, s) => p.$eval(s, e => e.textContent.trim()).catch(() => '(' + s + ' missing)'), toasts = p => p.$$eval('#toasts > div', a => a.map(e => e.textContent.trim()).join(' / ')), cls = p => p.evaluate(() => document.body.className);
  const book = (id, name, phone, barber, day, at, extra = {}) => sql(`select public.cc_book('${JSON.stringify({ id, type: 'booking', name, phone, lang: 'ar', service: barber === 'muntadhar' ? 'skin' : 'cut', barber, day, at, ...extra }).replace(/'/g, "''")}'::jsonb)`);
  const today = sql("select cc_private.today()"), next = sql("select cc_private.today() + 1");
  try {
    let p = await R.page({ file: 'admin.html' }); await p.waitForSelector('#gate:not([hidden])');
    want('asks for sign in first and shows nothing else', await cls(p) === 'out' && !(await p.isVisible('#panel')));
    await p.click('#gGo'); want('empty form is explained', (await text(p, '#gErr')).includes('اكتب الإيميل'));
    await p.fill('#gMail', 'boss@test.local'); await p.fill('#gPass', 'wrong'); await p.click('#gGo'); await p.waitForTimeout(400); want('wrong password is refused', (await text(p, '#gErr')).includes('غلط'), await text(p, '#gErr'));
    S.down = true; await p.click('#gGo'); await p.waitForTimeout(400); want('no connection is not called a wrong password', (await text(p, '#gErr')).includes('الإنترنت'), await text(p, '#gErr')); S.down = false;
    await p.fill('#gMail', 'other@test.local'); await p.fill('#gPass', 'other-pass-1'); await p.click('#gGo'); await p.waitForTimeout(500); want('an account without permission stays outside', (await text(p, '#gErr')).includes('ما عنده صلاحية') && await cls(p) === 'out' && !(await p.evaluate(() => localStorage.getItem('cc.session'))));
    await p.fill('#gMail', 'boss@test.local'); await p.fill('#gPass', 'right-pass-1'); await p.press('#gPass', 'Enter'); await p.waitForSelector('#panel:not([hidden])'); want('the right account enters', await cls(p) === 'in' && !(await p.isVisible('#demo')));
    want('an empty day says so', (await text(p, '#list')).includes('ما اكو حجوزات'), await text(p, '#list'));
    // two customers book from the site
    book('CC-AAAA1', 'مصطفى <img src=x onerror=alert(1)>', '07701112233', 'sajjad', today, 1260, { note: 'تدريج <b>خفيف</b>' }); book('CC-AAAA2', 'Dilan', '07501112233', 'muntadhar', today, 1380, { lang: 'ckb' });
    await p.click('#again'); await p.waitForTimeout(500); want('new bookings are announced', (await toasts(p)).includes('حجوزات جديدة: 2'), await toasts(p));
    want('names are shown as plain text', (await p.$$('#list .bk')).length === 2 && (await text(p, '#list .bk')).includes('<img src=x') && !(await p.$('#list .bk .n img')));
    want('numbers of the day', (await text(p, '#sum')).replace(/\s+/g, ' ').includes('2') && (await p.$$eval('#sum dd', a => a.map(e => e.textContent).join())) === `2,2,40 ألف,${5 * (24 - Math.max(12, new Date(Date.now() + 3 * 36e5).getUTCHours())) - 2}`, await p.$$eval('#sum dd', a => a.map(e => e.textContent).join()));
    await p.click('[data-id="CC-AAAA2"]'); want('the window says whether WhatsApp was opened', (await text(p, '.slip')).includes('الواتساب') && (await text(p, '.slip')).includes('بعده ما فتحه'), await text(p, '.slip')); await p.click('#sheet [data-yes]'); await p.waitForTimeout(500); want('confirm: one button at the top, and the window closes', !(await p.$('#sheet[open]'))); want('confirmed on the server', one("select status from cc_bookings where id='CC-AAAA2'").status === 'confirmed');
    const say = decodeURIComponent(await p.$eval('#toasts a', a => a.href)); want('and a ready text in the customer\'s language', say.startsWith('https://wa.me/9647501112233?text=') && say.includes('پشتڕاست کرایەوە') && say.includes('25'), say);
    // details, note, status
    await p.click('[data-id="CC-AAAA1"]'); await p.waitForSelector('#sheet[open]'); want('details show everything', /0770 111 2233/.test(await text(p, '.slip')) && (await text(p, '.slip')).includes('سجاد'));
    want('and the customer\'s own note stands there', (await p.$eval('#eNote', e => e.value)) === 'تدريج <b>خفيف</b>'); await p.fill('#eNote', "يتأخر 'عشر' دقايق"); await p.click('#sheet [data-save]'); await p.waitForTimeout(400); want('note is saved', one("select note from cc_bookings where id='CC-AAAA1'").note === "يتأخر 'عشر' دقايق");
    await p.click('[data-st=cancelled]'); await p.waitForTimeout(400); want('cancel is saved', one("select status from cc_bookings where id='CC-AAAA1'").status === 'cancelled' && (await p.$eval('#sheet footer a', a => decodeURIComponent(a.href))).includes('نعتذر'));
    book('CC-AAAA3', 'كرار', '07703334444', 'sajjad', today, 1260); await p.click('[data-st=confirmed]'); await p.waitForTimeout(400);
    want('cannot bring back a booking whose hour was taken', one("select status from cc_bookings where id='CC-AAAA1'").status === 'cancelled' && (await toasts(p)).includes('محجوز لغيره') && (await p.getAttribute('[data-st=cancelled]', 'aria-pressed')) === 'true', await toasts(p));
    await p.goBack(); await p.waitForTimeout(250); want('the back button closes the window, not the panel', !(await p.$('#sheet[open]')) && await cls(p) === 'in');
    // a booking taken by phone
    await p.click('.tools [data-add]'); await p.waitForTimeout(350); await p.click('#sheet footer .b'); want('asks for the hour first', (await text(p, '#sheet .err')).includes('اختار الساعة')); want('the taken hour cannot be chosen', await p.$eval('[data-h="1260"]', b => b.disabled));
    await p.click('[data-w=ali-hussein]'); await p.click(`[data-d="${next}"]`); await p.click('[data-h="840"]'); await p.click('#sheet footer .b'); want('asks for the name', (await text(p, '#sheet .err')).includes('اسم الزبون'));
    await p.fill('#aName', '  ابو   علي '); await p.fill('#aPhone', '٠٧٧٠'); await p.click('#sheet footer .b'); want('a short number is refused', (await text(p, '#sheet .err')).includes('الرقم مو صحيح'));
    await p.fill('#aPhone', ''); await p.click('#sheet footer .b'); await p.waitForTimeout(700); let r = one(`select * from cc_bookings where barber='ali-hussein'`);
    want('phone booking is saved as confirmed, without a number', r && r.name === 'ابو علي' && r.phone === null && r.status === 'confirmed' && r.at === 840 && r.day === next && r.total === 10000, JSON.stringify(r)); want('and the panel moves to that day', (await p.getAttribute(`[data-day="${next}"]`, 'aria-pressed')) === 'true' && (await text(p, '#list')).includes('ابو علي') && !(await p.$('#sheet[open]')));
    // move it
    await p.click(`[data-id="${r.id}"]`); await p.click('#sheet [data-move]'); await p.click('[data-w=sajjad]'); await p.click(`[data-d="${today}"]`); await p.click('[data-h="1200"]'); await p.click('#sheet footer .b'); await p.waitForTimeout(800);
    const m = json("select * from cc_bookings where name='ابو علي' order by created_at"); want('move: new hour booked, old one freed', m.length === 2 && m[0].status === 'cancelled' && m[1].status === 'confirmed' && m[1].barber === 'sajjad' && m[1].at === 1200 && m[1].total === 15000, JSON.stringify(m.map(x => [x.status, x.barber, x.at])));
    // table
    await p.click('[data-tab=table]'); want('table shows the names in their hour', (await p.$$eval('#list td .open', a => a.map(e => e.querySelector('b').textContent))).sort().join() === ['Dilan', 'ابو علي', 'كرار'].sort().join());
    await p.click('[data-add][data-who="ahmed-khalid"][data-at="1320"]'); want('an empty square opens the form on that barber and hour', (await p.getAttribute('[data-w=ahmed-khalid]', 'aria-pressed')) === 'true' && (await p.getAttribute('[data-h="1320"]', 'aria-pressed')) === 'true');
    await p.fill('#aName', 'سيف'); await p.click('#sheet [data-close]'); await p.waitForSelector('#ask[open]'); await p.click('#ask [data-n]'); want('typed text is not lost by a wrong tap', (await p.$eval('#aName', e => e.value)) === 'سيف'); await p.click('#sheet [data-close]'); await p.click('#ask [data-y]'); await p.waitForTimeout(150); want('and can be thrown away on purpose', !(await p.$('#sheet[open]')));
    // search
    await p.click('[data-tab=list]');
    for (const [q, n] of [['كرار', 1], ['0750 111', 1], ['٠٧٧٠٣٣٣', 1], ['aaaa', 3], ['لا أحد', 0], ['+964770111', 1], ['*', -1]]) { await p.fill('#find', q); await p.waitForTimeout(650); const k = (await p.$$('#list .bk')).length; if (n >= 0) want('search ' + q, k === n, k + ' ' + await text(p, '#list')); }
    await p.fill('#find', ''); await p.waitForTimeout(100);
    // delete
    await p.click('[data-id="CC-AAAA3"]'); await p.click('#sheet [data-del]'); await p.click('#ask [data-n]'); want('delete asks first', !!one("select 1 a from cc_bookings where id='CC-AAAA3'")); await p.click('#sheet [data-del]'); await p.click('#ask [data-y]'); await p.waitForTimeout(500); want('delete removes it', !one("select 1 a from cc_bookings where id='CC-AAAA3'") && !(await p.$('[data-id="CC-AAAA3"]')));
    // course request
    sql(`select public.cc_book('{"id":"CC-KKKK1","type":"course","name":"Karim","phone":"07705556666","lang":"en"}'::jsonb)`); await p.click('#again'); await p.waitForTimeout(500); want('course request is announced', (await toasts(p)).includes('طلب دورة جديد: Karim')); await p.click('#toasts button'); await p.waitForTimeout(200); want('and opens from the message', (await text(p, '#sheet .slip')).includes('300') && (await p.$eval('#sheet footer a', a => decodeURIComponent(a.href))).includes('we got your request')); await p.click('[data-st=confirmed]'); await p.waitForTimeout(400); want('course state is saved', one("select status from cc_bookings where id='CC-KKKK1'").status === 'confirmed');
    want('no errors in the page', !R.log.length, R.log.join(' | ')); want('nothing asks an outside server', !S.calls.some(c => c.startsWith('LEAVES')));
  } catch (e) { console.log('FAIL stopped: ' + e.message.slice(0, 600)); }
  await R.end(); process.exit(); })();
