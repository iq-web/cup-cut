// CUP CUT default content. The live copy sits on the server (table cc_content) and is edited from admin.html;
// this file is what the page shows before the server answers, or when it cannot be reached.
// Prices are in IQD. Times are minutes since midnight in Baghdad (720 = 12 noon, 1440 = 12 midnight).
// Texts are { ar, ckb, en }; a missing translation falls back to Arabic.
export const DEFAULTS = {
  v: 2,
  salon: { phone: '07839259013', map: '', address: { ar: '' }, instagram: '', tiktok: '', facebook: '', snapchat: '' },
  hours: { open: 720, close: 1440, step: 60, closed: [] }, // closed: 0 = Sunday ... 6 = Saturday
  services: [
    { id: 'cut', name: { ar: 'حلاقة', ckb: 'سەرتاشین', en: 'Haircut' }, on: true },
    { id: 'skin', name: { ar: 'تنظيف بشرة', ckb: 'پاککردنەوەی پێست', en: 'Skin cleansing' }, on: true }
  ],
  // pause: null | {t:'manual'} | {t:'dates', from, to} | {t:'weekly', days:[0..6]}. Own hours: from, to (minutes).
  barbers: [
    { id: 'sajjad', name: { ar: 'سجاد', ckb: 'سەجاد', en: 'Sajjad' }, phone: '07839259013', on: true, photo: '', offers: [{ s: 'cut', p: 15000 }], pause: null },
    { id: 'ali-hussein', name: { ar: 'علي حسين', ckb: 'عەلی حوسێن', en: 'Ali Hussein' }, phone: '07814333858', on: true, photo: '', offers: [{ s: 'cut', p: 10000 }], pause: null },
    { id: 'ali-mohammed', name: { ar: 'علي محمد', ckb: 'عەلی محەممەد', en: 'Ali Mohammed' }, phone: '07801218795', on: true, photo: '', offers: [{ s: 'cut', p: 10000 }], pause: null },
    { id: 'ahmed-khalid', name: { ar: 'احمد خالد', ckb: 'ئەحمەد خالید', en: 'Ahmed Khalid' }, phone: '07735124032', on: true, photo: '', offers: [{ s: 'cut', p: 10000 }], pause: null },
    { id: 'muntadhar', name: { ar: 'منتضر احمد', ckb: 'مونتەزەر ئەحمەد', en: 'Muntadhar Ahmed' }, phone: '07839259013', on: true, photo: '', offers: [{ s: 'skin', p: 25000 }], pause: null }
  ],
  course: {
    on: true, price: 300000, months: 2, phone: '',
    title: { ar: 'دورة الحلاقة', ckb: 'خولی سەرتاشی', en: 'Barber course' },
    text: {
      ar: 'تدخل الدورة وتطلع بمهنة بيدك، وبشهادة معترف بها.',
      ckb: 'دێیتە ناو خولەکە و بە پیشەیەکی دەستی و بڕوانامەیەکی دانپێدانراو دەردەچیت.',
      en: 'Join the course and leave with a trade in your hands and a recognized certificate.'
    },
    hours: { ar: 'ساعتان يوميًا', ckb: 'ڕۆژانە دوو کاتژمێر', en: 'Two hours a day' },
    cert: { ar: 'شهادة معترف بها عند التخرج', ckb: 'بڕوانامەی دانپێدانراو لە کۆتاییدا', en: 'Recognized certificate on graduation' },
    bonus: {
      ar: 'إذا لم تتقن المهنة، نمنحك شهرًا إضافيًا مجانًا',
      ckb: 'ئەگەر پیشەکەت باش فێر نەبوویت، مانگێکی زیادە بە خۆڕایی دەتدەینێ',
      en: "If you haven't mastered the craft, we give you an extra month for free"
    }
  },
  gallery: [] // photo links, uploaded from admin.html
};
