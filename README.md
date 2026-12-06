# آية | AYAH

قارئ قرآن كريم على الويب، يعمل بدون سيرفر وبدون حساب، ويثبَّت على الشاشة الرئيسية ويعمل بدون إنترنت بعد أول فتح.

**الموقع:** https://abdallah-t-s.github.io/ayah/

## المحتوى والمصادر

| المحتوى | المصدر |
| --- | --- |
| النص القرآني (عثماني) | [Tanzil Quran Text](https://tanzil.net) — Uthmani، الإصدار 1.1، منقول حرفيًا |
| تخطيط صفحات المصحف | تخطيط مصحف المدينة (KFGQPC) كما هو منشور على quran.com |
| التفاسير والترجمات | [spa5k/tafsir_api](https://github.com/spa5k/tafsir_api) عبر jsDelivr، مع مسار احتياطي على raw.githubusercontent.com |
| مقاصد السور | نص «من مقاصد السورة» في تفسير الميسر، بدون أي إضافة |
| التلاوات | [everyayah.com](https://everyayah.com) — ملف mp3 لكل آية |
| الخط | Noto Naskh Arabic (رخصة OFL)، مضمّن base64 في `font.js` |

النص القرآني غير مولّد وغير معدّل: كل آية تُقارن بالملف الأصلي عند البناء (١١٤ سورة، ٦٢٣٦ آية، صفر اختلاف).

## الملفات

- `index.html` — الهيكل ووسم الصفحة وسياسة المحتوى (CSP).
- `app.js` — كل الواجهة: القارئ، صفحة المصحف، البحث، التفسير، المشغل، الحفظ، خريطة الموضوعات، الإعدادات.
- `app.css` — التنسيقات، بما فيها وضع المصحف على الصفحة الكاملة.
- `quran.js`, `quran-a…g.js` — النص العثماني مقسّمًا على السور.
- `quran-layout.js` — عدد السطور وكلمات كل سطر لكل صفحة من ٦٠٤.
- `quran-themes.js` — أسماء السور ومقاصدها (نص الميسر حرفيًا).
- `font.js` — الخط مضمّنًا حتى يعمل بدون إنترنت.
- `sw.js` — service worker: تخزين مسبق للأصول، واعتماد الشبكة أولًا لملفات html/css/js.
- `manifest.webmanifest`, `icon.svg` — بيانات التثبيت.

## الخصوصية

لا سيرفر ولا حسابات ولا تحليلات. العلامات وآخر موضع والملاحظات والإعدادات وخطة الحفظ تُخزَّن في المتصفح (localStorage)، والتفسير والتلاوات المنزّلة في IndexedDB. يمكن تصدير كل ذلك كملف JSON واستيراده على جهاز آخر من صفحة الإعدادات.

## التشغيل محليًا

```bash
cd ayah
python3 -m http.server 8123
# افتح http://127.0.0.1:8123/index.html
```

لازم سيرفر محلي (مش فتح الملف مباشرة) لأن الـ service worker والوحدات تحتاج origin.

## الاختبارات

الاختبارات بتشتغل على نسخة منشورة أو محلية عبر Chrome بوضع headless على المنفذ 9222:

```bash
google-chrome --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/ayah-test about:blank &

AYAH_BASE=http://127.0.0.1:8123/index.html node test/smoke.mjs    # ١٩ فحص وظيفي
AYAH_BASE=http://127.0.0.1:8123/index.html node test/a11y.mjs     # ١١ صفحة إتاحة
AYAH_BASE=http://127.0.0.1:8123/index.html node test/devices.mjs  # ٧ أحجام شاشة من ٣٢٠ لـ١٤٤٠
AYAH_BASE=http://127.0.0.1:8123/index.html node test/offline.mjs warm
AYAH_BASE=http://127.0.0.1:8123/index.html node test/offline.mjs check
```

`offline` بمرحلتين: `warm` بتحمّل الموقع مرة، و`check` بتقطع الشبكة وتتأكد إن القارئ والمصحف والبحث والتفسير المخزّن شغالين. استبدل `AYAH_BASE` برابط الموقع المنشور لاختبار النسخة الحقيقية.

## الترخيص

- النص القرآني: وفق شروط استخدام [tanzil.net](https://tanzil.net/docs/download) (لا تعديل في النص).
- الخط: SIL Open Font License 1.1.
- باقي الكود: مفتوح للاستخدام الشخصي وغير التجاري.
