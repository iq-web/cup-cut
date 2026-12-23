// Arabic (default), Kurdish Sorani, English. Texts that the salon edits live in data.js / the admin panel; everything else is here.
// Messages sent to the barbers on WhatsApp always stay in Arabic.
import { dowOf, dayMonth } from './lib.js';

export const LANGS = {
  ar: { dir: 'rtl', name: 'عربي' },
  ckb: { dir: 'rtl', name: 'کوردی' },
  en: { dir: 'ltr', name: 'English' }
};

const T = {
  ar: {
    'doc.title': 'CUP CUT | صالون حلاقة',
    'doc.desc': 'صالون CUP CUT: حلاقة وتنظيف بشرة ودورة حلاقة. شوف الأسعار واحجز موعدك ويا حلاقك من الموقع والواتساب.',
    'nav.label': 'الأقسام', 'nav.team': 'الحلاقين', 'nav.course': 'الدورة', 'nav.visit': 'الدوام والأرقام',
    'book': 'احجز موعدك', 'book.short': 'احجز', 'book.with': 'احجز عند {n}', 'skip': 'تخطّي', 'to.main': 'روح للمحتوى',
    'hero.title': 'قصّتك تبدي من هنا', 'hero.sub': 'اختار حلاقك وساعتك، وثبّت الحجز بالواتساب.', 'hero.course': 'دورة الحلاقة', 'hero.logo': 'لوكو CUP CUT',
    'hero.until': 'لحد {t}', 'hero.from': 'نفتح {d} {t}', 'tab.price': 'الأسعار', 'tab.team': 'الحلاقين', 'tab.call': 'التواصل',
    'team.title': 'الحلاقين', 'team.sub': 'اضغط على الحلاق اللي تريده.', 'team.off': 'ما متوفر حاليًا',
    'course.btn': 'سجّل بالدورة', 'course.len': ['مدتها شهر واحد', 'مدتها شهران', 'مدتها {n} أشهر'],
    'cert.word': 'شهادة', 'cert.name': 'اسمك هنا', 'cert.end': 'أكمل دورة الحلاقة',
    'gallery.title': 'من شغلنا',
    'visit.open': 'مفتوح هسه', 'visit.shut': 'مغلق هسه', 'visit.until': 'نسد الساعة {t}', 'visit.from': 'نفتح {d} الساعة {t}', 'visit.hours': 'الدوام من {a} إلى {b}', 'visit.off': 'عطلة: {d}',
    'visit.call': 'اتصال', 'visit.wa': 'واتساب', 'visit.map': 'الخريطة', 'visit.clock': 'الساعة هسه {t} بتوقيت بغداد',
    'foot.team': 'أرقام الحلاقين', 'foot.follow': 'تابعنا',
    'bk.close': 'إغلاق', 'bk.back': 'رجوع', 'bk.next': 'التالي', 'bk.step': 'خطوة {n} من {m}', 'bk.change': 'تغيير',
    'bk.who': 'اختار حلاقك', 'bk.when': 'اختار اليوم والوقت', 'bk.info': 'معلوماتك', 'bk.any': 'أول حلاق فارغ',
    'bk.day': 'اليوم', 'bk.hour': 'الوقت', 'bk.today': 'اليوم', 'bk.tomorrow': 'باجر', 'bk.taken': 'محجوز',
    'bk.none': 'ما بقى وقت بهذا اليوم. اختار يوم ثاني.', 'bk.own': 'دوام {n} من {a} لحد {b}.',
    'bk.name': 'الاسم', 'bk.phone': 'رقم الموبايل', 'bk.note': 'ملاحظة (إذا تحب)',
    'bk.send': 'ثبّت الحجز بالواتساب', 'bk.sending': 'نفتح الواتساب…',
    'bk.done': 'اضغط إرسال بالواتساب', 'bk.done.sub': 'الرسالة مكتوبة وجاهزة. من ترسلها ينحجز لك الموعد.',
    'bk.off.sub': 'الموقع ما كدر يحفظ الحجز هسه. ارسل الرسالة الجاهزة والصالون يأكّدلك الموعد.',
    'bk.open.wa': 'افتح الواتساب', 'bk.code': 'رقم الحجز',
    'row.service': 'الخدمة', 'row.barber': 'الحلاق', 'row.with': 'عند', 'row.time': 'الوقت', 'row.price': 'السعر',
    'crs.info': 'اكتب اسمك ورقمك ونتفق وياك على موعد البداية.', 'crs.send': 'سجّلني بالواتساب', 'crs.done.sub': 'الرسالة مكتوبة وجاهزة. من ترسلها يوصلنا طلبك.',
    'crs.off.sub': 'الموقع ما كدر يحفظ الطلب هسه. ارسل الرسالة الجاهزة ونتفق على موعد البداية.', 'crs.code': 'رقم الطلب',
    'err.name': 'اكتب اسمك حتى نأكّد الحجز.', 'err.phone': 'اكتب رقم عراقي صحيح، مثل 07701234567.',
    'err.slot_taken': 'هذا الوقت انحجز قبل شوية. اختار وقت ثاني.', 'err.barber_off': 'هذا الوقت ما متوفر. اختار وقت ثاني.', 'err.barber_away': 'صار ما متوفر حاليًا. اختار غيره.', 'err.closed_day': 'الصالون مغلق بهذا اليوم. اختار يوم ثاني.', 'err.past': 'هذا الوقت فات. اختار وقت ثاني.',
    'err.too_many': 'عندك 5 حجوزات مفتوحة بهذا الرقم. اتصل بالصالون إذا تحتاج موعد بعد.', 'err.course': 'انرسل طلبك قبل. إذا ما رد عليك أحد، اتصل بينا.', 'err.course_off': 'التسجيل بالدورة مغلق هسه.', 'err.other': 'صار خطأ. راجع معلوماتك وجرّب مرة ثانية.',
    'lang.open': 'غيّر اللغة', 'svc.title': 'شنو تريد اليوم؟', 'svc.with': 'ويا {n}', 'svc.many': 'اختار من {n} حلاقين',
    'from': 'من {p}', 'bk.svc': 'اختار الخدمة', 'bk.rev': 'ثبّت الحجز بالواتساب', 'bk.any.sub': 'نختارلك أقرب واحد فارغ',
    'bk.fix': 'حجزك ويا {n}', 'bk.total': 'السعر', 'bk.each.h': 'كل موعد ساعة كاملة، بتوقيت بغداد.', 'bk.each': 'كل موعد {m} دقيقة، بتوقيت بغداد.',
    'bk.away': '{n} ما موجود بهذا اليوم. اختار يوم ثاني.', 'bk.wait': 'نشوف المواعيد المحجوزة…', 'bk.wait2': 'لحظة، نشوف المواعيد المحجوزة…', 'bk.note.cut': 'مثلًا: شكل القصّة اللي تريدها', 'bk.note.skin': 'مثلًا: بشرتي حساسة', 'bk.note.any': 'أي شي تحب نعرفه قبل موعدك',
    'bk.wa.t': 'حجزك ما يتثبت إلا بالواتساب', 'bk.wa.1': 'اضغط الزر', 'bk.wa.2': 'ينفتح الواتساب', 'bk.wa.3': 'اضغط إرسال',
    'bk.wa.4': 'إذا ما ترسل الرسالة بالواتساب، ما ينحجز لك.', 'bk.ok': 'تمام', 'row.day': 'اليوم', 'row.name': 'الاسم',
    'row.phone': 'الموبايل', 'row.note': 'ملاحظة', 'err.svc': 'اختار خدمة حتى نكمل.', 'err.who': 'اختار حلاق، أو أول حلاق فارغ.',
    'err.when': 'اختار اليوم والوقت.',
    'bk.last': 'آخر خطوة: تثبّت الحجز بالواتساب', 'bk.press': 'اضغط هذا الزر حتى ينحجز لك', 'bk.left': 'باقي ضغطة وحدة', 'bk.mine': 'موعدك: {d}، {t}', 'bk.state': 'الحالة', 'bk.not': 'بعده ما تثبّت', 'bk.yes': 'تثبّت بالواتساب',
    'bk.ask': 'أرسلت الرسالة؟', 'bk.ask.sub': 'إذا ما أرسلتها بالواتساب، ما ينحجز لك.', 'bk.ask.y': 'إي، أرسلتها', 'bk.ask.n': 'لا، افتح الواتساب',
    'bk.fin': 'تم، انحجز لك', 'bk.fin.sub': 'ننتظرك {d}، الساعة {t}.', 'bk.fin.off': 'تم، أرسلت طلبك', 'bk.fin.osub': 'الصالون يأكّدلك الموعد بالواتساب.',
    'bk.leave': 'تطلع بدون ما تثبّت الحجز؟', 'bk.leave.sub': 'موعدك ما ينحجز إلا تثبّته بالواتساب.', 'bk.leave.y': 'اطلع بدون حجز',
    'crs.must': 'تسجيلك ما يوصلنا إلا بالواتساب', 'crs.ask.sub': 'إذا ما أرسلتها بالواتساب، ما يوصلنا طلبك.', 'crs.fin': 'تم، وصلنا طلبك', 'crs.fin.sub': 'نتواصل وياك ونتفق على موعد البداية.', 'crs.leave': 'اطلع بدون تسجيل',
    'demo.wa': 'هاي نسخة معاينة. بالموقع الحقيقي الواتساب ينفتح وحده.',
    'demo': 'نسخة معاينة: الحجز هنا تجربة وما ينحفظ.',
    'unit': 'ألف', 'iqd': 'د.ع',
    'days': ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
  },
  ckb: {
    'doc.title': 'CUP CUT | سالۆنی سەرتاشی',
    'doc.desc': 'سالۆنی CUP CUT: سەرتاشین، پاککردنەوەی پێست و خولی سەرتاشی. نرخەکان ببینە و نۆرەکەت لە ماڵپەڕ و واتساپ بگرە.',
    'nav.label': 'بەشەکان', 'nav.team': 'سەرتاشەکان', 'nav.course': 'خول', 'nav.visit': 'کاتی کار و ژمارەکان',
    'book': 'نۆرەکەت بگرە', 'book.short': 'نۆرە بگرە', 'book.with': 'نۆرە لای {n}', 'skip': 'تێپەڕاندن', 'to.main': 'بڕۆ بۆ ناوەڕۆک',
    'hero.title': 'قژبڕینەکەت لێرەوە دەست پێ دەکات', 'hero.sub': 'سەرتاش و کاتەکەت هەڵبژێرە، پاشان بە واتساپ جێگیری بکە.', 'hero.course': 'خولی سەرتاشی', 'hero.logo': 'لۆگۆی CUP CUT',
    'hero.until': 'تا {t}', 'hero.from': '{d} {t} دەکرێتەوە', 'tab.price': 'نرخەکان', 'tab.team': 'سەرتاش', 'tab.call': 'پەیوەندی',
    'team.title': 'سەرتاشەکان', 'team.sub': 'پەنجە بەو سەرتاشە بنێ کە دەتەوێت.', 'team.off': 'ئێستا بەردەست نییە',
    'course.btn': 'خۆت تۆمار بکە', 'course.len': ['ماوەکەی یەک مانگە', 'ماوەکەی دوو مانگە', 'ماوەکەی {n} مانگە'],
    'cert.word': 'بڕوانامە', 'cert.name': 'ناوت لێرە', 'cert.end': 'خولی سەرتاشی تەواو کردووە',
    'gallery.title': 'لە کارەکانمان',
    'visit.open': 'ئێستا کراوەیە', 'visit.shut': 'ئێستا داخراوە', 'visit.until': 'کاتژمێر {t} دادەخرێت', 'visit.from': '{d} کاتژمێر {t} دەکرێتەوە', 'visit.hours': 'کاتی کار لە {a} تا {b}', 'visit.off': 'پشوو: {d}',
    'visit.call': 'پەیوەندی', 'visit.wa': 'واتساپ', 'visit.map': 'نەخشە', 'visit.clock': 'ئێستا کاتژمێر {t} بە کاتی بەغدا',
    'foot.team': 'ژمارەی سەرتاشەکان', 'foot.follow': 'بەدوامان بکەوە',
    'bk.close': 'داخستن', 'bk.back': 'گەڕانەوە', 'bk.next': 'دواتر', 'bk.step': 'هەنگاوی {n} لە {m}', 'bk.change': 'گۆڕین',
    'bk.who': 'سەرتاشەکەت هەڵبژێرە', 'bk.when': 'ڕۆژ و کاتەکە هەڵبژێرە', 'bk.info': 'زانیارییەکانت', 'bk.any': 'یەکەم سەرتاشی بەردەست',
    'bk.day': 'ڕۆژ', 'bk.hour': 'کات', 'bk.today': 'ئەمڕۆ', 'bk.tomorrow': 'سبەینێ', 'bk.taken': 'گیراوە',
    'bk.none': 'لەم ڕۆژەدا کات نەماوە. ڕۆژێکی تر هەڵبژێرە.', 'bk.own': 'کاتی کاری {n} لە {a} تا {b}.',
    'bk.name': 'ناو', 'bk.phone': 'ژمارەی مۆبایل', 'bk.note': 'تێبینی (ئەگەر حەزت لێیە)',
    'bk.send': 'نۆرەکە بە واتساپ جێگیر بکە', 'bk.sending': 'واتساپ دەکەینەوە…',
    'bk.done': 'لە واتساپ پەنجە بە ناردن بنێ', 'bk.done.sub': 'نامەکە نووسراوە و ئامادەیە. کە ناردت، نۆرەکەت بۆ دەگیرێت.',
    'bk.off.sub': 'ماڵپەڕەکە ئێستا نەیتوانی نۆرەکە پاشەکەوت بکات. نامە ئامادەکە بنێرە و سالۆن کاتەکەت بۆ پشتڕاست دەکاتەوە.',
    'bk.open.wa': 'واتساپ بکەرەوە', 'bk.code': 'ژمارەی نۆرە',
    'row.service': 'خزمەتگوزاری', 'row.barber': 'سەرتاش', 'row.with': 'لای', 'row.time': 'کات', 'row.price': 'نرخ',
    'crs.info': 'ناو و ژمارەکەت بنووسە و لەسەر کاتی دەستپێکردن ڕێک دەکەوین.', 'crs.send': 'بە واتساپ ناوم تۆمار بکە', 'crs.done.sub': 'نامەکە نووسراوە و ئامادەیە. کە ناردت، داواکارییەکەت دەگات.',
    'crs.off.sub': 'ماڵپەڕەکە ئێستا نەیتوانی داواکارییەکە پاشەکەوت بکات. نامە ئامادەکە بنێرە تا لەسەر کاتی دەستپێکردن ڕێک بکەوین.', 'crs.code': 'ژمارەی داواکاری',
    'err.name': 'ناوت بنووسە تا نۆرەکە پشتڕاست بکەینەوە.', 'err.phone': 'ژمارەیەکی عێراقی دروست بنووسە، وەک 07701234567.',
    'err.slot_taken': 'ئەم کاتە ئێستا گیرا. کاتێکی تر هەڵبژێرە.', 'err.barber_off': 'ئەم کاتە بەردەست نییە. کاتێکی تر هەڵبژێرە.', 'err.barber_away': 'ئێستا بەردەست نییە. یەکێکی تر هەڵبژێرە.', 'err.closed_day': 'سالۆن لەم ڕۆژەدا داخراوە. ڕۆژێکی تر هەڵبژێرە.', 'err.past': 'ئەم کاتە تێپەڕی. کاتێکی تر هەڵبژێرە.',
    'err.too_many': 'پێنج نۆرەی کراوەت بەم ژمارەیە هەیە. ئەگەر نۆرەی زیاترت دەوێت، پەیوەندی بە سالۆنەوە بکە.', 'err.course': 'داواکارییەکەت پێشتر نێردراوە. ئەگەر کەس وەڵامی نەدایتەوە، پەیوەندیمان پێوە بکە.', 'err.course_off': 'تۆمارکردن لە خولەکە ئێستا داخراوە.', 'err.other': 'هەڵەیەک ڕوویدا. زانیارییەکانت بپشکنە و دووبارە هەوڵ بدەرەوە.',
    'lang.open': 'زمان بگۆڕە', 'svc.title': 'ئەمڕۆ چیت دەوێت؟', 'svc.with': 'لەگەڵ {n}', 'svc.many': 'لە نێوان {n} سەرتاش هەڵبژێرە',
    'from': 'لە {p}ەوە', 'bk.svc': 'خزمەتگوزارییەکە هەڵبژێرە', 'bk.rev': 'نۆرەکە بە واتساپ جێگیر بکە', 'bk.any.sub': 'ئێمە نزیکترینت بۆ هەڵدەبژێرین',
    'bk.fix': 'نۆرەکەت لای {n}', 'bk.total': 'نرخ', 'bk.each.h': 'هەر نۆرەیەک یەک کاتژمێرە، بە کاتی بەغدا.', 'bk.each': 'هەر نۆرەیەک {m} خولەکە، بە کاتی بەغدا.',
    'bk.away': '{n} لەم ڕۆژەدا لێرە نییە. ڕۆژێکی تر هەڵبژێرە.', 'bk.wait': 'نۆرە گیراوەکان دەبینین…', 'bk.wait2': 'چاوەڕێ بکە، نۆرە گیراوەکان دەبینین…', 'bk.note.cut': 'بۆ نموونە: شێوەی ئەو قژبڕینەی دەتەوێت', 'bk.note.skin': 'بۆ نموونە: پێستم هەستیارە', 'bk.note.any': 'هەر شتێک کە دەتەوێت پێش نۆرەکەت بیزانین',
    'bk.wa.t': 'نۆرەکەت تەنها بە واتساپ جێگیر دەبێت', 'bk.wa.1': 'پەنجە بە دوگمەکە بنێ', 'bk.wa.2': 'واتساپ دەکرێتەوە', 'bk.wa.3': 'پەنجە بە ناردن بنێ',
    'bk.wa.4': 'ئەگەر نامەکە بە واتساپ نەنێریت، نۆرەکەت بۆ ناگیرێت.', 'bk.ok': 'باشە', 'row.day': 'ڕۆژ', 'row.name': 'ناو',
    'row.phone': 'مۆبایل', 'row.note': 'تێبینی', 'err.svc': 'خزمەتگوزارییەک هەڵبژێرە.', 'err.who': 'سەرتاشێک هەڵبژێرە، یان یەکەم سەرتاشی بەردەست.',
    'err.when': 'ڕۆژ و کاتەکە هەڵبژێرە.',
    'bk.last': 'دوا هەنگاو: نۆرەکە بە واتساپ جێگیر دەکەیت', 'bk.press': 'پەنجە بەم دوگمەیە بنێ تا نۆرەکەت بۆ بگیرێت', 'bk.left': 'تەنها یەک پەنجەنان ماوە', 'bk.mine': 'نۆرەکەت: {d}، {t}', 'bk.state': 'دۆخ', 'bk.not': 'هێشتا جێگیر نەبووە', 'bk.yes': 'بە واتساپ جێگیر بوو',
    'bk.ask': 'نامەکەت نارد؟', 'bk.ask.sub': 'ئەگەر بە واتساپ نەتناردووە، نۆرەکەت بۆ ناگیرێت.', 'bk.ask.y': 'بەڵێ، ناردم', 'bk.ask.n': 'نەخێر، واتساپ بکەرەوە',
    'bk.fin': 'تەواو، نۆرەکەت گیرا', 'bk.fin.sub': 'چاوەڕێت دەکەین {d}، کاتژمێر {t}.', 'bk.fin.off': 'تەواو، داواکارییەکەت نێردرا', 'bk.fin.osub': 'سالۆن بە واتساپ نۆرەکەت بۆ پشتڕاست دەکاتەوە.',
    'bk.leave': 'دەردەچیت بێ ئەوەی نۆرەکە جێگیر بکەیت؟', 'bk.leave.sub': 'نۆرەکەت تەنها بە واتساپ دەگیرێت.', 'bk.leave.y': 'بێ نۆرە دەربچۆ',
    'crs.must': 'تۆمارکردنەکەت تەنها بە واتساپ دەگات', 'crs.ask.sub': 'ئەگەر بە واتساپ نەتناردووە، داواکارییەکەت ناگات.', 'crs.fin': 'تەواو، داواکارییەکەت گەیشت', 'crs.fin.sub': 'پەیوەندیت پێوە دەکەین و لەسەر کاتی دەستپێکردن ڕێک دەکەوین.', 'crs.leave': 'بێ تۆمارکردن دەربچۆ',
    'demo.wa': 'ئەمە وەشانی پێشبینینە. لە ماڵپەڕە ڕاستەقینەکەدا واتساپ خۆی دەکرێتەوە.',
    'demo': 'وەشانی پێشبینین: نۆرەکان لێرە تاقیکردنەوەن و پاشەکەوت ناکرێن.',
    'unit': 'هەزار', 'iqd': 'دینار',
    'days': ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە']
  },
  en: {
    'doc.title': 'CUP CUT | Barbershop',
    'doc.desc': 'CUP CUT barbershop: haircuts, skin cleansing and a barber course. See the prices and book your barber on the site and WhatsApp.',
    'nav.label': 'Sections', 'nav.team': 'Barbers', 'nav.course': 'Course', 'nav.visit': 'Hours and numbers',
    'book': 'Book now', 'book.short': 'Book', 'book.with': 'Book with {n}', 'skip': 'Skip', 'to.main': 'Skip to content',
    'hero.title': 'Your cut starts here', 'hero.sub': 'Pick your barber and hour, then confirm it on WhatsApp.', 'hero.course': 'Barber course', 'hero.logo': 'CUP CUT logo',
    'hero.until': 'until {t}', 'hero.from': 'opens {d} at {t}', 'tab.price': 'Prices', 'tab.team': 'Barbers', 'tab.call': 'Contact',
    'team.title': 'Barbers', 'team.sub': 'Tap the barber you want.', 'team.off': 'Not available right now',
    'course.btn': 'Join the course', 'course.len': ['One month long', 'Two months long', '{n} months long'],
    'cert.word': 'Certificate', 'cert.name': 'Your name', 'cert.end': 'completed the barber course',
    'gallery.title': 'Our work',
    'visit.open': 'Open now', 'visit.shut': 'Closed now', 'visit.until': 'We close at {t}', 'visit.from': 'We open {d} at {t}', 'visit.hours': 'Hours: {a} to {b}', 'visit.off': 'Closed: {d}',
    'visit.call': 'Call', 'visit.wa': 'WhatsApp', 'visit.map': 'Map', 'visit.clock': 'It is {t} in Baghdad',
    'foot.team': 'Barbers’ numbers', 'foot.follow': 'Follow us',
    'bk.close': 'Close', 'bk.back': 'Back', 'bk.next': 'Next', 'bk.step': 'Step {n} of {m}', 'bk.change': 'Change',
    'bk.who': 'Pick your barber', 'bk.when': 'Pick the day and time', 'bk.info': 'Your details', 'bk.any': 'First free barber',
    'bk.day': 'Day', 'bk.hour': 'Time', 'bk.today': 'Today', 'bk.tomorrow': 'Tomorrow', 'bk.taken': 'Booked',
    'bk.none': 'No time left that day. Pick another day.', 'bk.own': '{n} works from {a} to {b}.',
    'bk.name': 'Name', 'bk.phone': 'Mobile number', 'bk.note': 'Note (if you like)',
    'bk.send': 'Confirm on WhatsApp', 'bk.sending': 'Opening WhatsApp…',
    'bk.done': 'Tap send in WhatsApp', 'bk.done.sub': 'The message is written and ready. Once you send it, the time is yours.',
    'bk.off.sub': 'The site could not save the booking right now. Send the ready message and the salon will confirm your time.',
    'bk.open.wa': 'Open WhatsApp', 'bk.code': 'Booking code',
    'row.service': 'Service', 'row.barber': 'Barber', 'row.with': 'With', 'row.time': 'Time', 'row.price': 'Price',
    'crs.info': 'Leave your name and number and we will agree on a start date.', 'crs.send': 'Join on WhatsApp', 'crs.done.sub': 'The message is written and ready. Once you send it, we have your request.',
    'crs.off.sub': 'The site could not save the request right now. Send the ready message so we can agree on a start date.', 'crs.code': 'Request code',
    'err.name': 'Enter your name so we can confirm the booking.', 'err.phone': 'Enter a valid Iraqi number, such as 07701234567.',
    'err.slot_taken': 'Someone just booked that time. Pick another one.', 'err.barber_off': 'That time is not available. Pick another one.', 'err.barber_away': 'No longer available. Please pick another.', 'err.closed_day': 'The salon is closed that day. Pick another day.', 'err.past': 'That time has passed. Pick another one.',
    'err.too_many': 'This number already has 5 open bookings. Call the salon if you need another.', 'err.course': 'Your request was already sent. If nobody has replied, call us.', 'err.course_off': 'Course registration is closed right now.', 'err.other': 'Something went wrong. Check your details and try again.',
    'lang.open': 'Change language', 'svc.title': 'What would you like today?', 'svc.with': 'With {n}', 'svc.many': 'Choose from {n} barbers',
    'from': 'from {p}', 'bk.svc': 'Pick the service', 'bk.rev': 'Confirm on WhatsApp', 'bk.any.sub': 'We pick the nearest one who is free',
    'bk.fix': 'Your booking with {n}', 'bk.total': 'Price', 'bk.each.h': 'Every visit is a full hour, Baghdad time.', 'bk.each': 'Every visit is {m} minutes, Baghdad time.',
    'bk.away': '{n} is away that day. Pick another day.', 'bk.wait': 'Checking which times are booked…', 'bk.wait2': 'One moment, checking which times are booked…', 'bk.note.cut': 'For example: the haircut you want', 'bk.note.skin': 'For example: my skin is sensitive', 'bk.note.any': 'Anything we should know before your visit',
    'bk.wa.t': 'Your booking is only confirmed on WhatsApp', 'bk.wa.1': 'Tap the button', 'bk.wa.2': 'WhatsApp opens', 'bk.wa.3': 'Tap send',
    'bk.wa.4': 'If you do not send the message on WhatsApp, you have no booking.', 'bk.ok': 'Done', 'row.day': 'Day', 'row.name': 'Name',
    'row.phone': 'Mobile', 'row.note': 'Note', 'err.svc': 'Pick a service to go on.', 'err.who': 'Pick a barber, or the first free one.',
    'err.when': 'Pick the day and time.',
    'bk.last': 'Last step: you confirm it on WhatsApp', 'bk.press': 'Tap this button to get your booking', 'bk.left': 'One tap left', 'bk.mine': 'Your time: {d}, {t}', 'bk.state': 'Status', 'bk.not': 'Not confirmed yet', 'bk.yes': 'Confirmed on WhatsApp',
    'bk.ask': 'Did you send the message?', 'bk.ask.sub': 'If you did not send it on WhatsApp, you have no booking.', 'bk.ask.y': 'Yes, I sent it', 'bk.ask.n': 'No, open WhatsApp',
    'bk.fin': 'Done, you are booked', 'bk.fin.sub': '{d} at {t}. See you then.', 'bk.fin.off': 'Done, your request is sent', 'bk.fin.osub': 'The salon will confirm your time on WhatsApp.',
    'bk.leave': 'Leave without confirming?', 'bk.leave.sub': 'Your time is only booked once you confirm it on WhatsApp.', 'bk.leave.y': 'Leave without a booking',
    'crs.must': 'Your sign-up only reaches us on WhatsApp', 'crs.ask.sub': 'If you did not send it on WhatsApp, we have no request from you.', 'crs.fin': 'Done, we have your request', 'crs.fin.sub': 'We will contact you and agree on a start date.', 'crs.leave': 'Leave without signing up',
    'demo.wa': 'This is a preview. On the real site WhatsApp opens by itself.',
    'demo': 'Preview: bookings here are a trial and are not saved.',
    'unit': 'thousand', 'iqd': 'IQD',
    'days': ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  }
};

/** Everything language-dependent for one language. */
export function speak(lang) {
  const D = T[lang] || T.ar;
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
  const t = (key, v) => { const x = D[key] ?? T.ar[key] ?? key; return typeof x === 'string' ? fill(x, v) : x; };
  /** A text the salon wrote: { ar, ckb, en } */
  const tx = v => (v && typeof v === 'object' ? v[lang] || v.ar || '' : v || '');
  const part = h => lang === 'en' ? '' : lang === 'ckb'
    ? (h < 4 ? 'شەو' : h < 12 ? 'بەیانی' : h < 14 ? 'نیوەڕۆ' : h < 18 ? 'دوای نیوەڕۆ' : h < 20 ? 'ئێوارە' : 'شەو')
    : (h < 4 ? 'بالليل' : h < 12 ? 'الصبح' : h < 15 ? 'الظهر' : h < 18 ? 'العصر' : h < 20 ? 'المغرب' : 'بالليل');
  /** 1020 -> { n: '5', p: 'العصر', full: '5 العصر' } */
  const hour = m => {
    const h = Math.floor(m / 60) % 24, mm = m % 60, n = (h % 12 || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '');
    if (lang === 'en') { const p = !mm && h === 0 ? 'midnight' : !mm && h === 12 ? 'noon' : h < 12 ? 'AM' : 'PM'; return { n, p, full: n + ' ' + p }; }
    return { n, p: part(h), full: lang === 'ckb' ? n + 'ی ' + part(h) : n + ' ' + part(h) };
  };
  /** An hour as the booking shows it, always in one line: 1020 -> { n: '5:00', p: 'م' } */
  const slot = m => ({ n: clock(m), p: { ar: ['ص', 'م'], ckb: ['پ.ن', 'د.ن'], en: ['AM', 'PM'] }[lang][Math.floor(m / 60) % 24 < 12 ? 0 : 1] });
  const clock = m => { const h = Math.floor(m / 60) % 24; return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0'); };
  /** 15000 -> { n: '15', u: 'ألف', full: '15 ألف د.ع', long: { n: '15', u: 'ألف د.ع' } } */
  const money = p => {
    const k = p % 1000 === 0 && p > 0;
    const all = Number(p).toLocaleString('en-US'), th = (p / 1000).toLocaleString('en-US');
    if (!k) return { n: all, u: D.iqd, full: all + ' ' + D.iqd, long: { n: all, u: D.iqd } };
    if (lang === 'en') return { n: th + 'K', u: D.iqd, full: all + ' IQD', long: { n: th, u: D.unit + ' ' + D.iqd } };
    return { n: th, u: D.unit, full: th + ' ' + D.unit + ' ' + D.iqd, long: { n: th, u: D.unit + ' ' + D.iqd } };
  };
  const dayName = key => D.days[dowOf(key)];
  const day = (key, i) => (i === 0 ? t('bk.today') : i === 1 ? t('bk.tomorrow') : dayName(key));
  const months = n => { const f = D['course.len']; return n <= 2 ? f[n - 1] : fill(f[2], { n }); };
  return { lang, dir: LANGS[lang].dir, t, tx, hour, slot, clock, money, dayName, day, date: dayMonth, months };
}

/** Every key exists in every language (used by the checks). */
export const holes = () => Object.keys(LANGS).flatMap(l => Object.keys(T.ar).filter(k => T[l][k] == null).map(k => l + ':' + k).concat(Object.keys(T[l]).filter(k => T.ar[k] == null).map(k => l + '+' + k)));
