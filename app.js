/* المصحف — قارئ القرآن الكريم
   النص من مشروع تنزيل (tanzil.net)، عثماني، الإصدار 1.1، منقول حرفيًا.
   هذا الملف يحتوي الواجهة فقط، ولا يحتوي أي حرف من نص القرآن مكتوبًا يدويًا. */
(function () {
  'use strict';

  var D = window.QURAN;
  var SURAHS = D.surahs;

  // ---------- فهارس ----------
  var OFFSET = [0];                 // OFFSET[s-1] = عدد الآيات قبل السورة s
  for (var i = 0; i < 114; i++) OFFSET.push(OFFSET[i] + SURAHS[i].count);
  var TOTAL = OFFSET[114];

  function gi(s, a) { return OFFSET[s - 1] + (a - 1); }          // 0-based global index
  function fromGi(x) {
    var lo = 1, hi = 114;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (OFFSET[mid - 1] <= x) lo = mid; else hi = mid - 1;
    }
    return { s: lo, a: x - OFFSET[lo - 1] + 1 };
  }
  function ayah(s, a) { return SURAHS[s - 1].ayahs[a - 1]; }

  // البسملة في نص تنزيل مُدمجة في أول آية من كل سورة (عدا الفاتحة والتوبة).
  // نفصلها للعرض فقط، ونترك ملف النص كما هو حرفيًا.
  var BASM = SURAHS[0].ayahs[0];
  var SPLIT = 0, SPLIT_FAIL = 0;
  var MSKIP = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0653-\u0655]/g;
  function bnorm(t) {
    return t.replace(MSKIP, '').replace(/[\u0671\u0623\u0625\u0622\u0672\u0673]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\s+/g, '').trim();
  }
  var BASM_N = bnorm(BASM);
  function disp(s, a) {
    var t = ayah(s, a);
    if (a !== 1 || s === 1 || s === 9) return t;
    if (t.indexOf(BASM) === 0) return t.slice(BASM.length).replace(/^\s+/, '');
    var tk = t.split(/\s+/);
    if (tk.length > 4 && bnorm(tk.slice(0, 4).join(' ')) === BASM_N) return tk.slice(4).join(' ');
    return t;
  }
  // كلمات الآية للعرض: بنتجاهل علامات الوقف اللي بتيجي كلمة لوحدها
  function splitWords(t) {
    var toks = t.split(/\s+/), out = [];
    for (var i = 0; i < toks.length; i++) {
      if (!toks[i]) continue;
      if (/^[\u06D6-\u06ED\u06DE\u06E9]+$/.test(toks[i])) continue;
      out.push(toks[i]);
    }
    return out;
  }
  (function checkSplit() {
    for (var k = 2; k <= 114; k++) {
      if (k === 9) continue;
      if (ayah(k, 1).indexOf(BASM) === 0) SPLIT++; else SPLIT_FAIL++;
    }
    if (SPLIT_FAIL) console.warn('بسملة غير مطابقة في ' + SPLIT_FAIL + ' سورة');
  })();

  var SAJDA = {};
  D.sajda.forEach(function (x) { SAJDA[x[0] + ':' + x[1]] = x[2]; });
  var RUB = {};
  D.hizb.forEach(function (x, i) { if (i % 4 === 0) RUB[x[0] + ':' + x[1]] = (i / 4) + 1; });

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function esc(t) {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function juzOf(s, a) {
    var x = gi(s, a), j = 1;
    for (var k = 1; k <= 30; k++) {
      if (gi(D.juz[k - 1][0], D.juz[k - 1][1]) <= x) j = k;
    }
    return j;
  }
  function pageOf(s, a) {
    var x = gi(s, a), p = 1;
    for (var k = 1; k <= 604; k++) {
      if (gi(D.pages[k - 1][0], D.pages[k - 1][1]) <= x) p = k;
    }
    return p;
  }

  // ---------- تخزين ----------
  var K = 'mushaf.';
  function get(k, d) { try { var v = localStorage.getItem(K + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) {} }

  var st = {
    theme: get('theme', 'paper'),
    size: get('size', 1),
    line: get('line', 1),
    mode: get('mode', 'surah'),
    pmode: get('pmode', 'auto'),
    last: get('last', null),
    marks: get('marks', []),
    days: get('days', {}),
    focus: get('focus', false),
    reciter: get('reciter', 'Alafasy_128kbps'),
    repeat: get('repeat', false),
    tafsir: get('tafsir', 'ar-tafsir-muyassar'),
    hifz: get('hifz', null),
    srs: get('srs', {}),
    notes: get('notes', {}),
    quiz: get('quiz', false)
  };
  var SIZES = [1.55, 1.8, 2.05, 2.35, 2.7];
  var LINES = [1.85, 2.15, 2.5];
  var RECITERS = (window.RECITERS_OFFLINE && window.RECITERS_OFFLINE.length) ? window.RECITERS_OFFLINE : [
    ['Alafasy_128kbps', 'مشاري العفاسي'],
    ['Abdul_Basit_Murattal_192kbps', 'عبد الباسط مرتل'],
    ['Husary_128kbps', 'محمود خليل الحصري'],
    ['Minshawy_Murattal_128kbps', 'محمد صديق المنشاوي']
  ];
  var SOURCES = [
    { id: 'ar-tafsir-muyassar', label: 'الميسر', bk: 'التفسير الميسر', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-al-mukhtasar', label: 'المختصر', bk: 'المختصر في التفسير', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-as-saadi', label: 'السعدي', bk: 'تيسير الكريم الرحمن', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-al-jalalayn', label: 'الجلالين', bk: 'تفسير الجلالين', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-ibn-kathir', label: 'ابن كثير', bk: 'تفسير القرآن العظيم', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-al-tabari', label: 'الطبري', bk: 'جامع البيان', api: 'spa', grp: 'tf' },
    { id: 'ar-tafseer-al-qurtubi', label: 'القرطبي', bk: 'الجامع لأحكام القرآن', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-al-baghawi', label: 'البغوي', bk: 'معالم التنزيل', api: 'spa', grp: 'tf' },
    { id: 'tafsir-al-baydawi', label: 'البيضاوي', bk: 'أنوار التنزيل وأسرار التأويل', api: 'spa', grp: 'tf', raw: true },
    { id: 'tafsir-al-nasafi', label: 'النسفي', bk: 'مدارك التنزيل', api: 'spa', grp: 'tf' },
    { id: 'ar-tafsir-al-tha-alibi', label: 'الثعالبي', bk: 'الجواهر الحسان', api: 'spa', grp: 'tf' },
    { id: 'al-bahr-al-muhit', label: 'أبو حيان', bk: 'البحر المحيط', api: 'spa', grp: 'tf', raw: true },
    { id: 'al-muharrar-al-wajiz-ibn-atiyyah', label: 'ابن عطية', bk: 'المحرر الوجيز', api: 'spa', grp: 'tf' },
    { id: 'fath-al-qadir-al-shawkani', label: 'الشوكاني', bk: 'فتح القدير', api: 'spa', grp: 'tf' },
    { id: 'al-durr-al-manthur', label: 'السيوطي', bk: 'الدر المنثور', api: 'spa', grp: 'tf' },
    { id: 'tafsir-al-alusi', label: 'الآلوسي', bk: 'روح المعاني', api: 'spa', grp: 'tf' },
    { id: 'al-kashshaf-al-zamakhshari', label: 'الزمخشري', bk: 'الكشاف', api: 'spa', grp: 'tf', raw: true },
    { id: 'tafsir-ibn-al-jawzi', label: 'ابن الجوزي', bk: 'زاد المسير', api: 'spa', grp: 'tf' },
    { id: 'tafsir-ibn-uthaymeen', label: 'ابن عثيمين', bk: 'تفسير ابن عثيمين', api: 'spa', grp: 'tf' },
    { id: 'tafsir-al-mawardi', label: 'الماوردي', bk: 'النكت والعيون', api: 'spa', grp: 'tf' },
    { id: 'al-lubab-fi-ulum-al-kitab', label: 'ابن عادل', bk: 'اللباب في علوم الكتاب', api: 'spa', grp: 'tf' },
    { id: 'ar-tafseer-tahrir-al-tanwir', label: 'ابن عاشور', bk: 'التحرير والتنوير', api: 'spa', grp: 'tf' },
    { id: 'tafsir-ibn-al-qayyim', label: 'ابن القيم', bk: 'تفسير ابن القيم', api: 'spa', grp: 'tf' },
    { id: 'tafsir-al-samarqandi', label: 'السمرقندي', bk: 'بحر العلوم', api: 'spa', grp: 'tf' },
    { id: 'abu-bakr-jabir-al-jazairi', label: 'الجزائري', bk: 'أيسر التفاسير', api: 'spa', grp: 'tf' },
    { id: 'al-muyassar-fi-al-gharib', label: 'غريب الكلمات', bk: 'الميسر في غريب القرآن', api: 'spa', grp: 'wf' },
    { id: 'eng-abdelhaleem', label: 'عبد الحليم', bk: 'The Qur\'an: A New Translation', api: 'faw', grp: 'tr' },
    { id: 'eng-abdullahyusufal', label: 'يوسف علي', bk: 'The Holy Qur\'an: Translation', api: 'faw', grp: 'tr' },
    { id: 'eng-mustafakhattaba', label: 'مصطفى خاطر', bk: 'The Clear Quran', api: 'faw', grp: 'tr' },
    { id: 'eng-mohammedmarmadu', label: 'بكتل', bk: 'The Meaning of the Glorious Koran', api: 'faw', grp: 'tr' },
    { id: 'eng-muhammadasad', label: 'محمد أسد', bk: 'The Message of the Qur\'an', api: 'faw', grp: 'tr' }
  ];
  function srcOf(id) {
    for (var i = 0; i < SOURCES.length; i++) if (SOURCES[i].id === id) return SOURCES[i];
    return SOURCES[0];
  }
  function tafsirUrl(ed, s, a) {
    return 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/' + ed + '/' + s + '/' + a + '.json';
  }
  function tafsirSurahUrl(ed, s) {
    return 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/' + ed + '/' + s + '.json';
  }
  function trUrl(ed, s, a) {
    return 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/' + ed + '/' + s + '/' + a + '.json';
  }
  function trSurahUrl(ed, s) {
    return 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/' + ed + '/' + s + '.json';
  }
  function tfBase(cur) {
    return cur.raw ? 'https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/'
      : 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/';
  }
  function tfAltBase(cur) {
    return cur.raw ? 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/'
      : 'https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/';
  }
  function tfAyahUrl(cur, s, a) { return tfBase(cur) + cur.id + '/' + s + '/' + a + '.json'; }
  function tfAyahAlt(cur, s, a) { return tfAltBase(cur) + cur.id + '/' + s + '/' + a + '.json'; }
  function tfSurahUrl2(cur, s) { return tfBase(cur) + cur.id + '/' + s + '.json'; }
  function tfSurahAlt(cur, s) { return tfAltBase(cur) + cur.id + '/' + s + '.json'; }
  function pad3(n) { return ('00' + n).slice(-3); }
  function audioUrl(s, a) {
    return 'https://everyayah.com/data/' + st.reciter + '/' + pad3(s) + pad3(a) + '.mp3';
  }
  function REC_EXTRA() { return window.RECITERS_EXTRA || []; }
  function surahMode() { return st.recMode === 'surah' && REC_EXTRA()[st.mq]; }
  function surahUrl(s) { var e = REC_EXTRA()[st.mq]; return e ? e.s + pad3(s) + '.mp3' : ''; }
  function recName() {
    if (surahMode()) return REC_EXTRA()[st.mq].n;
    for (var i = 0; i < RECITERS.length; i++) if (RECITERS[i][0] === st.reciter) return RECITERS[i][1];
    return RECITERS.length ? RECITERS[0][1] : 'قارئ';
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', st.theme);
    document.documentElement.style.setProperty('--qsize', SIZES[st.size] + 'rem');
    document.documentElement.style.setProperty('--qlh', LINES[st.line] + '');
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', st.theme === 'night' ? '#0b1210' : '#0f3d2a');
  }

  // ---------- أدوات ----------
  var app = document.getElementById('app');
  var tabs = document.getElementById('tabs');
  var sheet = document.getElementById('sheet');
  var toastEl = document.getElementById('toast');
  var toastT = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 1900);
  }
  function go(hash) {
    if (location.hash === hash) route(); else location.hash = hash;
  }
  function isMarked(s, a) {
    return st.marks.some(function (m) { return m.s === s && m.a === a; });
  }
  function toggleMark(s, a) {
    var idx = -1;
    st.marks.forEach(function (m, i) { if (m.s === s && m.a === a) idx = i; });
    if (idx >= 0) { st.marks.splice(idx, 1); }
    else { st.marks.unshift({ s: s, a: a, t: Date.now() }); }
    set('marks', st.marks);
    return idx < 0;
  }
  function surahHead(s) {
    var S = SURAHS[s - 1];
    return '<div class="shead"><div class="sname">سورة ' + esc(S.name) + '</div>' +
      '<div class="smeta">' + (S.type === 'Meccan' ? 'مكية' : 'مدنية') + ' · ' + num(S.count) + ' آية</div></div>';
  }
  function bismillah() {
    return '<div class="bism">' + esc(BASM) + '</div>';
  }

  // ---------- عرض الآيات ----------
  function ayahHTML(s, a) {
    var t = esc(disp(s, a));
    var key = s + ':' + a;
    var saj = SAJDA[key] ? '<span class="saj" title="موضع سجدة">۩</span>' : '';
    var cut = t.lastIndexOf(' ');
    var head = cut > 0 ? t.slice(0, cut + 1) : '';
    var tail = cut > 0 ? t.slice(cut + 1) : t;
    return '<span class="aya' + (isMarked(s, a) ? ' marked' : '') + '" data-s="' + s + '" data-a="' + a + '" id="a' + s + '_' + a + '">' +
      head + '<span class="nw">' + tail + saj + '<span class="num">' + num(a) + '</span></span></span> ';
  }

  function renderRefs(refs, opts) {
    var html = [];
    var prevS = 0;
    for (var i = 0; i < refs.length; i++) {
      var r = refs[i];
      if (r.s !== prevS) {
        if (opts.showSurahHeads && r.a === 1) {
          html.push(surahHead(r.s));
          if (r.s !== 1 && r.s !== 9) html.push(bismillah());
        }
        prevS = r.s;
      }
      var rk = r.s + ':' + r.a;
      if (RUB[rk]) html.push('<span class="rub" title="الحزب ' + num(RUB[rk]) + '">۞</span>');
      html.push(ayahHTML(r.s, r.a));
    }
    return html.join('');
  }

  function refsSurah(s) {
    var out = [];
    for (var a = 1; a <= SURAHS[s - 1].count; a++) out.push({ s: s, a: a });
    return out;
  }
  function refsPage(p) {
    var start = gi(D.pages[p - 1][0], D.pages[p - 1][1]);
    var end = p < 604 ? gi(D.pages[p][0], D.pages[p][1]) : TOTAL;
    var out = [];
    for (var x = start; x < end; x++) { var r = fromGi(x); out.push(r); }
    return out;
  }
  function refsHizb(h) {
    var start = gi(D.hizb[(h - 1) * 4][0], D.hizb[(h - 1) * 4][1]);
    var end = h < 60 ? gi(D.hizb[h * 4][0], D.hizb[h * 4][1]) : TOTAL;
    var out = [];
    for (var x = start; x < end; x++) { out.push(fromGi(x)); }
    return out;
  }
  function refsJuz(j) {
    var start = gi(D.juz[j - 1][0], D.juz[j - 1][1]);
    var end = j < 30 ? gi(D.juz[j][0], D.juz[j][1]) : TOTAL;
    var out = [];
    for (var x = start; x < end; x++) { var r = fromGi(x); out.push(r); }
    return out;
  }

  // ---------- صفحات ----------
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';

  function homeView() {
    var idxTab = st._homeTab || 'surahs';
    var html = '';
    html += '<header class="hero"><div class="hero-in">' +
      '<div class="h-kicker">AYAH · المصحف العثماني</div>' +
      '<h1>آية</h1>' +
      '<div class="h-sub">' + num(114) + ' سورة · ' + num(TOTAL) + ' آية · ' + num(604) + ' صفحة</div>' +
      '</div></header>';

    var _dg = Math.floor(Date.now() / 86400000) % TOTAL;
    var _dr = fromGi(_dg);
    html += '<a class="daily" href="#/s/' + _dr.s + '/' + _dr.a + '">' +
      '<div class="d-k">آية اليوم</div>' +
      '<div class="d-t">' + esc(disp(_dr.s, _dr.a)) + '</div>' +
      '<div class="d-m">سورة ' + esc(SURAHS[_dr.s - 1].name) + ' · آية ' + num(_dr.a) + '</div></a>';

    if (st.last) {
      var L = st.last;
      var pct = Math.round((gi(L.s, L.a) + 1) / TOTAL * 100);
      html += '<a class="cont" href="#/s/' + L.s + '/' + L.a + '">' +
        '<div class="cont-l"><div class="cont-k">متابعة القراءة</div>' +
        '<div class="cont-t">سورة ' + esc(SURAHS[L.s - 1].name) + ' · آية ' + num(L.a) + '</div>' +
        '<div class="cont-m">الجزء ' + num(juzOf(L.s, L.a)) + ' · صفحة ' + num(pageOf(L.s, L.a)) + '</div></div>' +
        '<div class="cont-r">' + num(pct) + '<small>٪</small></div></a>';
    }

    if (st.hifz) {
      var _ps = planStats();
      var _pct = _ps.total ? Math.round(_ps.learned / _ps.total * 100) : 0;
      html += '<a class="hifzcard" href="#/hifz">' +
        '<div class="hz-c-l"><div class="d-k">ورد الحفظ</div>' +
        '<div class="hz-c-t">سورة ' + esc(SURAHS[st.hifz.s - 1].name) + ' · ' + num(_ps.learned) + ' / ' + num(_ps.total) + '</div>' +
        '<div class="d-m">مستحق للمراجعة: ' + num(_ps.due) + ' آية</div></div>' +
        '<div class="cont-r">' + num(_pct) + '<small>٪</small></div></a>';
    }

    html += '<div class="quick">' +
      '<a class="sbox" href="#/search"><span class="sicon">' + ICON_SEARCH + '</span><span>ابحث في القرآن</span></a>' +
      '<a class="sbox" href="#/themes"><span class="sicon">◈</span><span>مقاصد السور</span></a>' +
      '<button class="jbtn" id="jumpBtn">انتقل</button></div>';

    html += '<div class="seg" id="homeSeg">' +
      [['surahs', 'السور'], ['juz', 'الأجزاء'], ['hizb', 'الأحزاب'], ['pages', 'الصفحات']].map(function (p) {
        return '<button data-tab="' + p[0] + '" class="' + (idxTab === p[0] ? 'on' : '') + '">' + p[1] + '</button>';
      }).join('') + '</div>';

    if (idxTab === 'surahs') {
      html += '<div class="grid">';
      SURAHS.forEach(function (S) {
        html += '<a class="card" href="#/s/' + S.n + '">' +
          '<span class="badge">' + num(S.n) + '</span>' +
          '<span class="c-t">' + esc(S.name) + '</span>' +
          '<span class="c-m">' + (S.type === 'Meccan' ? 'مكية' : 'مدنية') + ' · ' + num(S.count) + '</span></a>';
      });
      html += '</div>';
    } else if (idxTab === 'juz') {
      html += '<div class="grid">';
      for (var j = 1; j <= 30; j++) {
        var j0 = D.juz[j - 1];
        html += '<a class="card" href="#/j/' + j + '">' +
          '<span class="badge">' + num(j) + '</span>' +
          '<span class="c-t">الجزء ' + num(j) + '</span>' +
          '<span class="c-m">' + esc(SURAHS[j0[0] - 1].name) + ' · ' + num(j0[1]) + '</span></a>';
      }
      html += '</div>';
    } else if (idxTab === 'hizb') {
      html += '<div class="grid">';
      for (var h = 1; h <= 60; h++) {
        var h0 = D.hizb[(h - 1) * 4];
        html += '<a class="card" href="#/h/' + h + '">' +
          '<span class="badge">' + num(h) + '</span>' +
          '<span class="c-t">الحزب ' + num(h) + '</span>' +
          '<span class="c-m">' + esc(SURAHS[h0[0] - 1].name) + ' · ' + num(h0[1]) + '</span></a>';
      }
      html += '</div>';
    } else {
      html += '<div class="pgrid">';
      for (var p = 1; p <= 604; p++) {
        html += '<a class="pcell" href="#/p/' + p + '">' + num(p) + '</a>';
      }
      html += '</div>';
    }
    return html;
  }

  // ---------- عرض الصفحة المصحفية بسطورها ----------
  var JUZ_ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
    'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];
  var RUB_ORD = ['ربع', 'نصف', 'ثلاثة أرباع', 'آخر أرباع'];
  function rubName(r) {
    var q = ((r - 1) % 4) + 1;
    return RUB_ORD[q - 1] + ' الحزب ' + num(Math.ceil(r / 4));
  }
  // ---------- أحكام التجويد (تلوين من نص موسوم منشور) ----------
  var TJ_AR = { ghunnah: 'غنة', ham_wasl: 'همزة وصل', idgham_ghunnah: 'إدغام بغنة', idgham_mutajanisayn: 'إدغام متجانسين',
    idgham_mutaqaribayn: 'إدغام متقاربين', idgham_shafawi: 'إدغام شفتوي', idgham_wo_ghunnah: 'إدغام بغير غنة',
    ikhafa: 'إخفاء', ikhafa_shafawi: 'إخفاء شفتوي', iqlab: 'إقلاب', laam_shamsiyah: 'لام شمسية',
    madda_necessary: 'مد لازم', madda_normal: 'مد طبيعي', madda_obligatory: 'مد واجب', madda_permissible: 'مد جائز',
    qalaqah: 'قلقلة', slnt: 'سكت' };
  var TJ_ORDER = ['ghunnah','ham_wasl','idgham_ghunnah','idgham_mutajanisayn','idgham_mutaqaribayn','idgham_shafawi','idgham_wo_ghunnah','ikhafa','ikhafa_shafawi','iqlab','laam_shamsiyah','madda_necessary','madda_normal','madda_obligatory','madda_permissible','qalaqah','slnt'];
  var TJ_PARTS = [[0, 10], [11, 30], [31, 114]];
  var TJ_CACHE = {};
  function tjOn() { return !!(st.taj && window.TJ_TEXT); }
  function tjParse(str) {
    var map = {}, parts = str.split('~');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].split('|');
      if (p.length < 2) continue;
      var segs = [], ss = p[1].split(';');
      for (var k = 0; k < ss.length; k++) {
        var a = ss[k].split(',');
        if (a.length < 3) continue;
        segs.push([parseInt(a[0], 36), parseInt(a[1], 36), parseInt(a[2], 36)]);
      }
      map[parseInt(p[0], 36)] = segs;
    }
    return map;
  }
  function tjEntry(s, a) {
    var key = s + ':' + a, raw = (window.TJ_TEXT || {})[key];
    if (!raw) return null;
    if (!TJ_CACHE[key]) TJ_CACHE[key] = tjParse(raw);
    return TJ_CACHE[key];
  }
  var TJ_LOADED = {};
  function tjPart(s) {
    for (var i = 0; i < TJ_PARTS.length; i++) if (s >= TJ_PARTS[i][0] && s <= TJ_PARTS[i][1]) return i;
    return 0;
  }
  function tjLoadTJ(s, cb) {
    var L = ['a', 'b', 'c'][tjPart(s)], key = 'TJ_TEXT_' + L.toUpperCase();
    if (TJ_LOADED[L]) { cb(false); return; }
    if (window[key]) {
      window.TJ_TEXT = Object.assign(window.TJ_TEXT || {}, window[key]);
      TJ_LOADED[L] = 1; cb(true); return;
    }
    var sc = document.createElement('script');
    sc.src = './tj-text-' + L + '.js';
    sc.onload = function () {
      window.TJ_TEXT = Object.assign(window.TJ_TEXT || {}, window[key] || {});
      TJ_LOADED[L] = 1; cb(true);
    };
    sc.onerror = function () { TJ_LOADED[L] = 1; toast('تعذّر تحميل بيانات الأحكام'); cb(false); };
    document.head.appendChild(sc);
  }
  var TK_LOADED = {};
  function tkEntry(s, a) {
    var key = s + ':' + a, raw = (window.TK_TEXT || {})[key];
    if (!raw) return null;
    if (!TJ_CACHE['k' + key]) TJ_CACHE['k' + key] = tjParse(raw);
    return TJ_CACHE['k' + key];
  }
  function tkLoad(s, cb) {
    var L = ['a', 'b', 'c'][tjPart(s)], key = 'TK_TEXT_' + L.toUpperCase();
    if (TK_LOADED[L]) { cb(false); return; }
    if (window[key]) {
      window.TK_TEXT = Object.assign(window.TK_TEXT || {}, window[key]);
      TK_LOADED[L] = 1; cb(true); return;
    }
    var sc = document.createElement('script');
    sc.src = './tk-text-' + L + '.js';
    sc.onload = function () {
      window.TK_TEXT = Object.assign(window.TK_TEXT || {}, window[key] || {});
      TK_LOADED[L] = 1; cb(true);
    };
    sc.onerror = function () { TK_LOADED[L] = 1; cb(false); };
    document.head.appendChild(sc);
  }
  function tjLoad(s, cb) { tjLoadTJ(s, function (f1) { tkLoad(s, function (f2) { cb(!!(f1 || f2)); }); }); }
  function tjEnsure(p) {
    var refs = refsPage(p), s0 = refs.length ? refs[0].s : 1;
    tjLoad(s0, function (fresh) { if (fresh && st.taj) route(); });
  }
  function tjWord(s, a, w, idx) {
    var e1 = tjEntry(s, a), e2 = tkEntry(s, a);
    var s1 = e1 && e1[idx], s2 = e2 && e2[idx];
    if (!s1 && !s2) return esc(w);
    var n = w.length, c1 = new Array(n), c2 = new Array(n), i, k;
    if (s1) for (i = 0; i < s1.length; i++) for (k = s1[i][1]; k < s1[i][2] && k < n; k++) c1[k] = s1[i][0];
    if (s2) for (i = 0; i < s2.length; i++) for (k = s2[i][1]; k < s2[i][2] && k < n; k++) c2[k] = s2[i][0];
    var out = '', pos = 0;
    while (pos < n) {
      var a1 = c1[pos], a2 = c2[pos], q = pos + 1;
      while (q < n && c1[q] === a1 && c2[q] === a2) q++;
      var txt = esc(w.slice(pos, q));
      if (a1 !== undefined || a2 !== undefined) {
        txt = '<span class="tj' + (a1 !== undefined ? ' t' + a1 : '') + (a2 !== undefined ? ' tk' + a2 : '') + '">' + txt + '</span>';
      }
      out += txt; pos = q;
    }
    return out;
  }
  var TJ_NOTE = 'الأحكام (غير التفخيم والترقيق) من quran.com — وسم uthmani_tajweed، متاح في ٦٠٣٨ آية من ٦٢٣٦؛ الآيات اللي النص المنشور مش متطابق فيها مع نص تنزيل كلمة بكلمة بتفضل من غير تلوين. ' +
    'التفخيم والترقيق (حروف الاستعلاء خص ضغط قظ، والراء) من مجموعة quran-ws/quran-tajweed برخصة CC BY 4.0، وأصل مجموعتهم من tajweed.quranpedia.net، بعد مطابقة نصهم على نص تنزيل حرفًا بحرف: ٦١٠٩ آية متطابقة من ٦٢٣٦، والتلوين ظاهر في ٥٦٨٧ آية. ' +
    'لفظ الجلالة والألف وغنة الإخفاء مش مغطيّين في المصدر، فمش ملوّنين.';
  function tjLegend() {
    var C = TJ_ORDER;
    return '<div class="ms-lg"><b>مفتاح الأحكام</b><div class="ms-lg-w">' + C.map(function (c, i) {
      return '<span class="ms-lg-i"><i class="tj t' + i + '">◉</i>' + (TJ_AR[c] || c) + '</span>';
    }).join('') + '<span class="ms-lg-i"><i class="tj tk0">◉</i>تفخيم</span><span class="ms-lg-i"><i class="tj tk1">◉</i>ترقيق</span></div><div class="ms-lg-n">' + TJ_NOTE + '</div></div>';
  }

  function mushafPage(p) {
    var meta = (window.QURAN_LAYOUT || {})[p];
    if (!meta || !meta[2] || !meta[2].length) return null;
    var juz = meta[0], rub = meta[1], lay = meta[2];
    var refs = refsPage(p);
    var words = [], starts = [];
    for (var i = 0; i < refs.length; i++) {
      var r = refs[i], ws = splitWords(disp(r.s, r.a));
      if (r.a === 1) starts.push(r.s);
      for (var j = 0; j < ws.length; j++) words.push({ s: r.s, a: r.a, w: ws[j], i: j, last: j === ws.length - 1 });
    }
    var sum = 0, maxLine = 0, byLine = {};
    for (var k = 0; k < lay.length; k++) { sum += lay[k][1]; if (lay[k][0] > maxLine) maxLine = lay[k][0]; byLine[lay[k][0]] = lay[k][1]; }
    if (sum !== words.length) return null;
    var f = refs[0], onPage = [];
    for (var q = 0; q < refs.length; q++) if (onPage.indexOf(refs[q].s) < 0) onPage.push(refs[q].s);
    var html = '<div class="ms"><div class="ms-f">' +
      '<div class="ms-h"><span class="ms-hs">' + onPage.map(function (x) { return 'سورة ' + esc(SURAHS[x - 1].name); }).join(' · ') + '</span>' +
      '<span class="ms-hj">الجزء ' + JUZ_ORD[juz - 1] + ' · ' + rubName(rub) + '</span></div>' +
      '<div class="ms-b">';
    var wi = 0, si = 0, inGap = false;
    if (f.a === 1 && byLine[1] != null) html += headLine(starts[si++]);
    for (var ln = 1; ln <= maxLine; ln++) {
      if (byLine[ln] != null) {
        inGap = false;
        var n = byLine[ln], parts = [];
        for (var t = 0; t < n; t++) {
          var wd = words[wi++];
          parts.push('<span class="mw">' + (tjOn() ? tjWord(wd.s, wd.a, wd.w, wd.i) : esc(wd.w)) + (wd.last
            ? '<span class="num ms-n" id="a' + wd.s + '_' + wd.a + '" data-s="' + wd.s + '" data-a="' + wd.a + '"><i>' + num(wd.a) + '</i></span>'
            : '') + '</span>');
        }
        html += '<div class="ms-l' + (ln === maxLine ? ' last' : '') + '"><span class="ms-i">' + parts.join(' ') + '</span></div>';
      } else if (!inGap) {
        inGap = true;
        if (starts.length > si) html += headLine(starts[si++]);
      }
    }
    return html + '</div><div class="ms-ft"><span class="ms-pn">' + num(p) + '</span></div>' + (tjOn() ? tjLegend() : '') + '</div></div>';
  }
  function headLine(s) {
    return '<div class="ms-l hdr"><span class="shname">سورة ' + esc(SURAHS[s - 1].name) + '</span></div>' +
      (s !== 1 && s !== 9 ? '<div class="ms-l hdr bism"><span class="sbism">' + esc(BASM) + '</span></div>' : '');
  }
  // مقاس خط واحد لكل صفحات المصحف: بنقيس أطول سطر في المصحف مرة واحدة على عرض الإطار،
  // وبنحسب الطول على أساس إن الصفحة ١٥ سطر. الحسابين مستقلين عن الصفحة الحالية،
  // فكل الصفحات بتطلع بنفس الحجم زي المصحف المطبوع، ومفيش سطر بيطلع برة الإطار.
  function fitMushaf() {
    var b = document.querySelector('.ms-b');
    if (!b) return;
    var avail = b.clientWidth;
    if (!avail) return;
    var vh = window.innerHeight || 0;
    var probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0;white-space:nowrap;font-size:20px;display:flex';
    b.appendChild(probe);
    var worst = 0, cands = window.QURAN_WORST_LINE || [];
    for (var c = 0; c < cands.length; c++) {
      probe.innerHTML = cands[c].map(function (w) { return '<span class="mw">' + esc(w) + '</span>'; }).join('');
      var sum = 0, ch = probe.children;
      for (var j = 0; j < ch.length; j++) sum += ch[j].getBoundingClientRect().width;
      if (sum > worst) worst = sum;
    }
    b.removeChild(probe);
    var size = worst ? Math.max(9, Math.min(30, 20 * (avail * 0.94) / worst)) : 20;
    // قياس صفحة كاملة (١٥ سطر) بحجم تجريبي، عشان الطول يتظبط بنفس الحجم لكل الصفحات
    var fr0 = document.querySelector('.ms-f');
    if (fr0) {
      var top0 = fr0.getBoundingClientRect().top;
      var availH = vh - top0 - 78;
      var syn = document.createElement('div');
      syn.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0;width:' + fr0.getBoundingClientRect().width + 'px';
      var rows = '';
      for (var r = 0; r < 15; r++) rows += '<div class="ms-l"><span class="mw">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ<span class="num ms-n"><i>١</i></span></span></div>';
      syn.innerHTML = '<div class="ms-f"><div class="ms-h"><span class="ms-hs">سورة</span><span class="ms-hj">الجزء</span></div>' +
        '<div class="ms-b" style="font-size:' + size + 'px">' + rows + '</div>' +
        '<div class="ms-ft"><span class="ms-pn">١</span></div></div>';
      document.body.appendChild(syn);
      var synH = syn.getBoundingClientRect().height;
      document.body.removeChild(syn);
      if (availH > 240 && synH > availH) size = Math.max(9, size * availH / synH);
    }
    st.msize = Math.round(size * 10) / 10;
    b.style.fontSize = st.msize + 'px';
  }
  var _msResize = null;
  window.addEventListener('resize', function () {
    if (!document.querySelector('.ms-b')) return;
    clearTimeout(_msResize);
    _msResize = setTimeout(fitMushaf, 140);
  });

  // ---------- المساعد ----------
  function tfText(ed, s, a) {
    return idbGet(tfKey(ed, s, a)).then(function (hit) {
      if (hit && hit.text) return hit.text;
      return fetch(tafsirUrl(ed, s, a)).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (j) {
          var txt = (j && j.text) ? String(j.text) : '';
          if (txt) idbPut(tfKey(ed, s, a), { text: txt });
          return txt;
        });
    }).catch(function () { return ''; });
  }

  function assistantView() {
    var html = '<div class="rbar"><a class="back" href="#/">→</a><div class="rtitle"><b>المساعد</b><i>من النص والتفسير</i></div></div>';
    html += '<div class="searchbar"><input id="aq" type="search" placeholder="اكتب كلمة أو موضوع: صبر، رحمة، الصلاة…" autocomplete="off" spellcheck="false"></div>';
    html += '<div class="szlbl">بيرجّع آيات من نص تنزيل مع تفسير الميسر، ومكتوب مصدر كل حاجة. مفيش توليد ومفيش إجابة من عندي: لو مفيش آية أو تفسير، بيقول مش لاقي.</div>';
    html += '<div id="aout"></div>';
    return html;
  }

  function runAssistant(q) {
    var box = document.getElementById('aout');
    if (!box) return;
    var nq = normQuery(q);
    if (nq.length < 2) { box.innerHTML = '<div class="empty">اكتب حرفين على الأقل.</div>'; return; }
    if (!NORM) buildIndex();
    var hits = [];
    for (var x = 0; x < TOTAL && hits.length < 3; x++) if (NORM[x].t.indexOf(nq) >= 0) hits.push(x);
    if (!hits.length) {
      box.innerHTML = '<div class="empty">مش لاقي آية فيها «' + esc(q) + '».<br><span>جرّب كلمة تانية أو صيغة أقرب للفظ القرآني.</span></div>';
      return;
    }
    var html = '<div class="rcount">' + num(hits.length) + ' آية من النص</div>';
    hits.forEach(function (gi, i) {
      var r = fromGi(gi);
      html += '<div class="acard">' +
        '<div class="a-ay">' + esc(disp(r.s, r.a)) + '</div>' +
        '<div class="a-ref"><a href="#/s/' + r.s + '/' + r.a + '">' + esc(SURAHS[r.s - 1].name) + ' · آية ' + num(r.a) + '</a></div>' +
        '<div class="a-tf" id="atf' + i + '">بيحمّل التفسير…</div>' +
        '<div class="a-src">النص: تنزيل (عثماني) · التفسير: الميسر عبر spa5k/tafsir_api</div></div>';
    });
    box.innerHTML = html;
    hits.forEach(function (gi, i) {
      var r = fromGi(gi);
      tfText('ar-tafsir-muyassar', r.s, r.a).then(function (t) {
        var el = document.getElementById('atf' + i);
        if (!el) return;
        el.textContent = t ? t : 'مش لاقي تفسير مخزّن للآية دي — الآية فوق من النص مباشرة.';
        if (!t) el.classList.add('none');
      });
    });
  }

  function bindAssistant() {
    var inp = document.getElementById('aq');
    if (!inp) return;
    var t = null;
    inp.addEventListener('input', function () {
      clearTimeout(t);
      var v = inp.value;
      t = setTimeout(function () { runAssistant(v); }, 300);
    });
    setTimeout(function () { inp.focus(); }, 60);
  }

  // ---------- وضع الأطفال ----------
  var KIDS_SURAHS = [1, 93, 94, 95, 99, 101, 102, 103, 105, 106, 108, 112, 113, 114];

  function kidsList() {
    var html = '<div class="rbar"><a class="back" href="#/">→</a><div class="rtitle"><b>وضع الأطفال</b><i>سور قصيرة ولعب</i></div></div>';
    html += '<div class="setwrap"><section class="set"><div class="szlbl">سور قصيرة تقراها وتلعب عليها. مفيش حساب، ومفيش أي بيانات بتتسجل — لا اسم ولا سن، والنتيجة على الشاشة بس.</div></section></div>';
    html += '<div class="kgrid">';
    KIDS_SURAHS.forEach(function (s) {
      html += '<a class="kcard" href="#/kids/' + s + '"><b>' + esc(SURAHS[s - 1].name) + '</b><i>' + num(SURAHS[s - 1].count) + ' آية</i></a>';
    });
    return html + '</div>';
  }

  function kidsSurah(s) {
    var refs = refsSurah(s);
    var html = '<div class="rbar"><a class="back" href="#/kids">→</a><div class="rtitle"><b>سورة ' + esc(SURAHS[s - 1].name) + '</b><i>وضع الأطفال</i></div></div>';
    html += '<div class="kayat">';
    refs.forEach(function (r) {
      html += '<div class="kayah"><span class="kt">' + esc(disp(r.s, r.a)) + '</span><span class="knum">' + num(r.a) + '</span></div>';
    });
    html += '</div>';
    html += '<div class="kquiz"><button class="bigbtn" id="kNew">يلا نلعب</button><div id="kQ"></div></div>';
    return html;
  }

  function bindKids(s) {
    var btn = document.getElementById('kNew'), box = document.getElementById('kQ');
    if (!btn || !box) return;
    var refs = refsSurah(s);
    function newQuestion() {
      var n = refs.length;
      if (n < 3) { box.innerHTML = '<div class="kmsg">السورة قصيرة أوي على لعبة ترتيب. اختار سورة تانية.</div>'; return; }
      var i = Math.floor(Math.random() * (n - 1));
      var right = i + 1;
      var pool = [];
      for (var k = 0; k < n; k++) if (k !== right) pool.push(k);
      var opts = [right];
      while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      opts.sort(function () { return Math.random() - 0.5; });
      var h = '<div class="kq-q">إيه الآية اللي بعد «' + esc(disp(refs[i].s, refs[i].a)) + '»؟</div>';
      opts.forEach(function (k) {
        h += '<button class="kq-opt" data-r="' + (k === right ? '1' : '0') + '">' + esc(disp(refs[k].s, refs[k].a)) + '</button>';
      });
      h += '<div class="kq-score" id="kqScore"></div>';
      box.innerHTML = h;
      box.setAttribute('data-done', '');
    }
    btn.addEventListener('click', newQuestion);
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.kq-opt') : null;
      if (!b || box.getAttribute('data-done')) return;
      box.setAttribute('data-done', '1');
      var ok = b.getAttribute('data-r') === '1';
      b.classList.add(ok ? 'ok' : 'no');
      if (!ok) { var g = box.querySelector('.kq-opt[data-r="1"]'); if (g) g.classList.add('ok'); }
      var sc = document.getElementById('kqScore');
      if (sc) sc.innerHTML = ok ? '<b class="kq-ok">صح!</b> <button class="kq-next" id="kNext">آية تانية</button>' : '<b class="kq-no">غلط — الصح ملوّن بالأخضر</b> <button class="kq-next" id="kNext">آية تانية</button>';
      var nb = document.getElementById('kNext');
      if (nb) nb.addEventListener('click', newQuestion);
    });
  }

  // ---------- أكاديمية التجويد ----------
  function tjExample(e) {
    if (!e || !e.seg) return '';
    var ay = disp(e.s, e.a);
    var i = ay.indexOf(e.seg);
    var body = i < 0 ? esc(e.seg) : esc(ay.slice(0, i)) + '<mark>' + esc(e.seg) + '</mark>' + esc(ay.slice(i + e.seg.length));
    return '<span class="tj-ay">' + body + '</span><span class="tj-ref">' + esc(SURAHS[e.s - 1].name) + ' · آية ' + num(e.a) + '</span>';
  }

  function tajweedList() {
    var T = window.TAJWEED;
    if (!T) return '<div class="empty">المحتوى بيتحمّل…</div>';
    var html = '<div class="rbar"><a class="back" href="#/">→</a><div class="rtitle"><b>أكاديمية التجويد</b><i>أحكام التلاوة بالأمثلة</i></div></div>';
    html += '<div class="setwrap"><section class="set"><div class="szlbl">شرح مبسّط لأحكام التجويد، وكل مثال من نص المصحف نفسه ومتحقَّق من الآية. اضغط أي مثال تفتحه في القارئ وتسمعه. مفيش تقييم آلي للتلاوة ولا ادعاء إجازة.</div></section></div>';
    html += '<div class="grid">';
    T.lessons.forEach(function (l) {
      html += '<a class="card" href="#/tajweed/' + l.id + '">' +
        '<span class="c-t">' + esc(l.title) + '</span>' +
        '<span class="c-m">' + num(l.rules.length) + ' حكم</span></a>';
    });
    html += '</div><div class="tf-src">' + esc(T.source) + '</div>';
    return html;
  }

  function tajweedQuiz(L) {
    var T = window.TAJWEED, pool = [];
    T.lessons.forEach(function (l) { l.rules.forEach(function (r) { if (r.ex.length) pool.push(r); }); });
    var qs = [];
    L.rules.forEach(function (r) {
      if (!r.ex.length) return;
      var others = pool.filter(function (x) { return x.name !== r.name; });
      var opts = [r.name];
      for (var i = 0; i < 3 && others.length; i++) opts.push(others.splice(Math.floor(Math.random() * others.length), 1)[0].name);
      opts.sort();
      qs.push({ q: r.ex[0].seg, right: r.name, opts: opts });
    });
    if (!qs.length) return '';
    var html = '<section class="tj-quiz"><h3 class="ah">تدريب</h3>';
    qs.forEach(function (x, i) {
      html += '<div class="tj-q" data-i="' + i + '"><div class="tj-qq">' + num(i + 1) + '. ما الحكم في «' + esc(x.q) + '»؟</div>';
      x.opts.forEach(function (o) {
        html += '<button class="tj-opt" data-right="' + (o === x.right ? '1' : '0') + '">' + esc(o) + '</button>';
      });
      html += '</div>';
    });
    html += '<div class="tj-score" id="tjScore"></div></section>';
    return html;
  }

  function bindTajweedQuiz() {
    var box = document.querySelector('.tj-quiz');
    if (!box) return;
    var answered = {}, right = 0, total = box.querySelectorAll('.tj-q').length;
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.tj-opt') : null;
      if (!b) return;
      var q = b.closest('.tj-q');
      if (!q || answered[q.getAttribute('data-i')]) return;
      answered[q.getAttribute('data-i')] = 1;
      var ok = b.getAttribute('data-right') === '1';
      if (ok) right++;
      b.classList.add(ok ? 'ok' : 'no');
      if (!ok) {
        var good = q.querySelector('.tj-opt[data-right="1"]');
        if (good) good.classList.add('ok');
      }
      var sc = document.getElementById('tjScore');
      var done = Object.keys(answered).length;
      if (sc) sc.textContent = done === total ? ('خلّصت ' + num(right) + ' من ' + num(total) + '. النتيجة على جهازك بس ومش محفوظة.') : ('جاوبت ' + num(done) + ' من ' + num(total));
    });
  }

  function tajweedLesson(id) {
    var T = window.TAJWEED, L = null;
    if (!T) return '<div class="empty">المحتوى بيتحمّل…</div>';
    T.lessons.forEach(function (x) { if (x.id === id) L = x; });
    if (!L) return '<div class="empty">الدرس مش موجود.</div>';
    var html = '<div class="rbar"><a class="back" href="#/tajweed">→</a><div class="rtitle"><b>' + esc(L.title) + '</b><i>أكاديمية التجويد</i></div></div>';
    html += '<article class="page"><p class="tj-intro">' + esc(L.intro) + '</p>';
    L.rules.forEach(function (r) {
      html += '<section class="tj-rule"><h3 class="ah">' + esc(r.name) + '</h3>' +
        '<div class="tj-l"><span>الحروف</span><b>' + esc(r.letters) + '</b></div>' +
        '<p class="tj-how">' + esc(r.how) + '</p>';
      r.ex.forEach(function (e) {
        html += '<a class="tj-ex" href="#/s/' + e.s + '/' + e.a + '">' + tjExample(e) + '</a>';
      });
      if (!r.ex.length) html += '<div class="tj-ex none">مفيش مثال منفصل هنا.</div>';
      html += '</section>';
    });
    html += '</article>' + tajweedQuiz(L);
    return html;
  }

  // ---------- التمرير التلقائي ----------
  var SCR = { on: false, paused: false, raf: 0, last: 0, speed: st.sspeed || 60, lock: null };
  function keepAwake(on) {
    try {
      if (on) {
        if (navigator.wakeLock && !SCR.lock) {
          navigator.wakeLock.request('screen').then(function (l) {
            SCR.lock = l;
            l.addEventListener('release', function () { SCR.lock = null; });
          }).catch(function () {});
        }
      } else if (SCR.lock) { SCR.lock.release(); SCR.lock = null; }
    } catch (e) {}
  }
  function scLabel() {
    var b = document.getElementById('scpause');
    if (b) b.textContent = SCR.paused ? 'متابعة' : 'إيقاف مؤقت';
  }
  function stopScroll() {
    SCR.on = false; SCR.paused = false;
    if (SCR.raf) cancelAnimationFrame(SCR.raf);
    SCR.raf = 0;
    keepAwake(false);
    var b = document.getElementById('scrollBtn');
    if (b) { b.classList.remove('on'); b.textContent = 'تمرير'; }
    var bar = document.getElementById('scbar');
    if (bar) bar.hidden = true;
  }
  function startScroll() {
    if (SCR.on) return;
    SCR.on = true; SCR.paused = false;
    var b = document.getElementById('scrollBtn');
    if (b) { b.classList.add('on'); b.textContent = 'إيقاف'; }
    var bar = document.getElementById('scbar');
    if (bar) { bar.hidden = false; var r = document.getElementById('scspeed'); if (r) r.value = SCR.speed; }
    scLabel();
    keepAwake(true);
    SCR.last = performance.now();
    var step = function (t) {
      if (!SCR.on) return;
      var dt = Math.min(80, t - SCR.last);
      SCR.last = t;
      if (!SCR.paused) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        if (window.pageYOffset >= max - 1) { SCR.paused = true; scLabel(); }
        else window.scrollBy(0, SCR.speed * dt / 1000);
      }
      SCR.raf = requestAnimationFrame(step);
    };
    SCR.raf = requestAnimationFrame(step);
  }

  function readerView(kind, n, focusA) {
    var refs, title, sub, back;
    if (kind === 's') {
      refs = refsSurah(n);
      title = 'سورة ' + SURAHS[n - 1].name;
      sub = (SURAHS[n - 1].type === 'Meccan' ? 'مكية' : 'مدنية') + ' · ' + num(SURAHS[n - 1].count) + ' آية';
    } else if (kind === 'p') {
      refs = refsPage(n);
      if (window.innerWidth < 360) {
        var f0 = refs[0];
        title = 'سورة ' + SURAHS[f0.s - 1].name;
        sub = 'الجزء ' + num(juzOf(f0.s, f0.a));
      } else {
        title = 'صفحة ' + num(n);
        sub = 'من ' + num(604);
      }
    } else if (kind === 'h') {
      refs = refsHizb(n);
      title = 'الحزب ' + num(n);
      sub = 'من ' + num(60);
    } else {
      refs = refsJuz(n);
      title = 'الجزء ' + num(n);
      sub = 'من ' + num(30);
    }
    var html = '<div class="rbar">' +
      '<a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>' + title + '</b><i>' + sub + '</i></div>' +
      '<button class="mode" id="modeBtn">' + (kind === 'p' ? 'سورة' : 'صفحة') + '</button>' +
      '<button class="mode" id="scrollBtn" aria-label="التمرير التلقائي">تمرير</button>' +
      (kind === 'p' ? '<button class="mode' + (st.taj ? ' on' : '') + '" id="tjBtn" aria-label="أحكام التجويد">الأحكام</button>' : '') +
      (kind === 'p' ? '' : '<button class="mode fbtn" id="focusBtn" title="وضع التركيز" aria-label="وضع التركيز">⌖</button>') +
      '</div>';

    html += '<article class="page" id="page">';
    if (kind === 's') {
      html += surahHead(n);
      if (n !== 1 && n !== 9) html += bismillah();
      html += '<div class="ayat">' + renderRefs(refs, { showSurahHeads: false }) + '</div>';
    } else {
      var f = refs[0];
      var narrow = window.innerWidth < 360;
      var wantPage = st.pmode !== 'text' && window.innerWidth >= 380;
      var mp = (kind === 'p' && wantPage) ? mushafPage(n) : null;
      if (!mp && f.a !== 1) {
        html += '<div class="runhead"><span>سورة ' + esc(SURAHS[f.s - 1].name) + '</span>' +
          '<span>الجزء ' + num(juzOf(f.s, f.a)) + '</span></div>';
      }
      if (mp) html += mp;
      else html += '<div class="ayat">' + renderRefs(refs, { showSurahHeads: true }) + '</div>';
    }
    html += '</article>';

    html += '<div class="scbar" id="scbar" hidden>' +
      '<span class="sc-l">سرعة</span>' +
      '<input type="range" id="scspeed" min="10" max="240" step="10" aria-label="سرعة التمرير">' +
      '<button class="sc-b" id="scpause">إيقاف مؤقت</button>' +
      '<button class="sc-b" id="scstop">إغلاق</button>' +
      '</div>';
    html += '<div class="pbar" id="pbar">' +
      '<div class="pprog" id="pprog"><i id="pfill"></i></div>' +
      (kind === 'p' ? '<button class="pb pm" id="pmode" aria-label="تبديل بين عرض الصفحة والنص">' + (mp ? 'نص' : 'صفحة') + '</button>' : '') +
      '<button class="pb" id="pprev" aria-label="السابق">⏮</button>' +
      '<button class="pb play" id="pplay" aria-label="تشغيل">▶</button>' +
      '<button class="pb" id="pnext" aria-label="التالي">⏭</button>' +
      '<button class="pb' + (st.repeat ? ' on' : '') + '" id="prep" aria-label="تكرار الآية">⟳</button>' +
      '<button class="pb" id="pdl" aria-label="تحميل تلاوة السورة">⤓</button>' +
      '<button class="mode" id="precBtn" aria-label="القارئ">' + esc(recName()) + '</button>' +
      '<div class="pinfo" id="pinfo">⤓ بيحمّل تلاوة السورة على الجهاز</div></div>';
    return { html: html, refs: refs, kind: kind, n: n, focusA: focusA };
  }

  function recitersView() {
    var ex = REC_EXTRA();
    var rows = function (arr, mode) {
      return arr.map(function (r, i) {
        var name = mode === 'ayah' ? r[1] : r.n;
        var key = mode === 'ayah' ? r[0] : String(i);
        var on = mode === 'ayah' ? (!surahMode() && st.reciter === r[0]) : (surahMode() && st.mq === i);
        return '<button class="recrow' + (on ? ' on' : '') + '" data-mode="' + mode + '" data-k="' + esc(key) + '">' +
          '<b>' + esc(name) + '</b><i>' + (mode === 'ayah' ? 'أوفلاين' : 'يحتاج إنترنت') + '</i></button>';
      }).join('');
    };
    return '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>القراء</b><i>' + num(RECITERS.length) + ' آية بآية · ' + num(ex.length) + ' سورة كاملة</i></div></div>' +
      '<div class="searchbar"><input id="rq" type="search" inputmode="search" placeholder="دوّر على قارئ" autocomplete="off" spellcheck="false"></div>' +
      '<div class="rechead">آية بآية — بتتحفظ على الجهاز وتشتغل من غير إنترنت (' + num(RECITERS.length) + ')</div>' +
      '<div class="reclist" id="recOff">' + rows(RECITERS, 'ayah') + '</div>' +
      '<div class="rechead">سورة كاملة — تشغيل من الإنترنت، مش بتتحفظ على الجهاز (' + num(ex.length) + ')</div>' +
      '<div class="reclist" id="recOn">' + rows(ex, 'surah') + '</div>' +
      '<div class="szlbl">ترتيب قراء السور الكاملة: المشاهير الأول بترتيب مسمّى (عبد الباسط، المنشاوي، الحصري، العفاسي، الشريم، السديس، المعيقلي، الدوسري، الحذيفي، محمد أيوب)، وبعدهم أبجدي. المصدر (mp3quran.net) مالوش ترتيب شعبي منشور، فده أساس الترتيب المعلن هنا ومش ادعاء شهرة.</div>';
  }

  function searchView(q) {
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>البحث</b><i>في ' + num(TOTAL) + ' آية</i></div></div>' +
      '<div class="searchbar"><input id="q" type="search" inputmode="search" placeholder="اكتب كلمة أو جزءًا من آية" value="' + esc(q || '') + '" autocomplete="off" spellcheck="false"><button id="qclear" class="qclear">✕</button></div>' +
      '<a class="linkrow" href="#/topic">بحث موضوعي بجذور الكلمات ←</a>' +
      '<div id="results" class="results"></div>';
    return html;
  }

  function marksView() {
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>علاماتي</b><i>' + num(st.marks.length) + ' علامة</i></div></div>';
    if (!st.marks.length) {
      html += '<div class="empty">لا توجد علامات بعد.<br><span>اضغط على أي آية أثناء القراءة ثم «علامة».</span></div>';
    } else {
      html += '<div class="mlist">';
      st.marks.forEach(function (m) {
        html += '<a class="mrow" href="#/s/' + m.s + '/' + m.a + '">' +
          '<span class="m-l"><b>سورة ' + esc(SURAHS[m.s - 1].name) + '</b>' +
          '<i>آية ' + num(m.a) + '</i></span>' +
          '<span class="m-t">' + esc(disp(m.s, m.a).slice(0, 70)) + '…</span></a>';
      });
      html += '</div>';
    }
    return html;
  }

  function statsLine() {
    var days = st.days || {};
    var keys = Object.keys(days);
    var totalPages = 0, week = 0;
    var now = new Date();
    for (var i = 0; i < keys.length; i++) {
      totalPages += days[keys[i]];
      var parts = keys[i].split('-');
      var d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
      if ((now - d) / 86400000 < 7) week += days[keys[i]];
    }
    var k = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
    var today = days[k] || 0;
    if (!keys.length) return 'لسه مفيش قراءة مسجّلة. أول ما تفتح صفحة أو سورة هتتحسب هنا.';
    return 'أيام القراءة: ' + num(keys.length) + ' · صفحات اليوم: ' + num(today) +
      ' · آخر ٧ أيام: ' + num(week) + ' صفحة · الإجمالي: ' + num(totalPages) + ' صفحة';
  }

  function settingsView() {
    var themes = [['paper', 'ورقي'], ['light', 'فاتح'], ['night', 'ليلي']];
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>الإعدادات</b><i></i></div></div><div class="setwrap">';
    html += '<section class="set"><h3>المظهر</h3><div class="opts">' +
      themes.map(function (t) {
        return '<button class="opt ' + (st.theme === t[0] ? 'on' : '') + '" data-theme-set="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div></section>';

    html += '<section class="set"><h3>حجم الخط</h3><div class="sizer">' +
      '<button id="minus">أ</button><div class="bars">' +
      '<span class="bar" style="height:8px"></span><span class="bar" style="height:12px"></span><span class="bar" style="height:16px"></span><span class="bar" style="height:20px"></span><span class="bar" style="height:24px"></span>' +
      '</div><button id="plus" class="big">أ</button></div>' +
      '<div class="szlbl">' + ['صغير', 'عادي', 'مريح', 'كبير', 'كبير جدًا'][st.size] + '</div></section>';

    html += '<section class="set"><h3>تباعد الأسطر</h3><div class="opts">' +
      ['مضغوط', 'عادي', 'واسع'].map(function (l, i) {
        return '<button class="opt ' + (st.line === i ? 'on' : '') + '" data-line-set="' + i + '">' + l + '</button>';
      }).join('') + '</div></section>';

    html += '<section class="set"><h3>الفتح الافتراضي</h3><div class="opts">' +
      '<button class="opt ' + (st.mode === 'surah' ? 'on' : '') + '" data-mode-set="surah">سورة</button>' +
      '<button class="opt ' + (st.mode === 'page' ? 'on' : '') + '" data-mode-set="page">صفحة</button>' +
      '</div></section>';

    html += '<section class="set"><h3>إحصائيات القراءة</h3><div class="szlbl">' + statsLine() + '</div></section>';

    html += '<section class="set"><h3>التلاوات على الجهاز</h3>' +
      '<div class="dlstat" id="dlStat">بيتحقق…</div>' +
      '<div class="dlrow"><select id="dlRec" aria-label="قارئ التلاوات المحفوظة">' +
      RECITERS.map(function (r) { return '<option value="' + r[0] + '"' + (st.reciter === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') +
      '</select></div><div class="dlrow"><select id="dlSura" aria-label="السورة">' +
      SURAHS.map(function (S) { return '<option value="' + S.n + '">' + num(S.n) + ' — ' + esc(S.name) + '</option>'; }).join('') +
      '</select><button class="opt" id="dlGo">تحميل السورة</button></div>' +
      '<div class="dlprog" id="dlProg"></div>' +
      '<div class="dllist" id="dlList"></div>' +
      '<div class="opts"><button class="opt" id="dlClear">مسح كل التلاوات</button></div>' +
      '<div class="szlbl">مفيش صوت بيتحمّل لوحده: كل سورة بتتحمّل لما تضغط «تحميل السورة»، وبتشتغل بعد كده بدون إنترنت. سور المصحف كاملة حجمها كبير على الموبايل، فحمّل اللي بتسمعه. سيب الصفحة مفتوحة لحد اكتمال التحميل. لو التحميل وقف أعد المحاولة، هيكمّل الناقص. مسح بيانات المتصفح يمسح التلاوات، والمتصفح ممكن يفرّغها لو مساحة الجهاز قليلة.</div></section>';
    html += '<section class="set"><h3>النسخ الاحتياطي</h3>' +
      '<div class="opts"><button class="opt" id="bkExport">تصدير نسخة</button>' +
      '<button class="opt" id="bkImport">استيراد نسخة</button></div>' +
      '<input type="file" id="bkFile" accept="application/json,.json" hidden>' +
      '<div class="szlbl">ملف JSON فيه العلامات وآخر موضع والإعدادات — يفتح على أي جهاز.</div></section>';

    html += '<a class="linkrow" href="#/about">عن التطبيق والنص</a>';
    html += '<div class="foot">يعمل بدون إنترنت بعد أول فتح.</div></div>';
    return html;
  }

  function aboutView() {
    var html = '<div class="rbar"><a class="back" href="#/">→</a><div class="rtitle"><b>عن التطبيق</b><i>آية · AYAH</i></div></div><div class="about">';

    html += '<h3 class="ah">النص القرآني</h3>' +
      '<p>النص منقول حرفيًا دون أي تعديل أو تصحيح من مشروع تنزيل:</p>' +
      '<p class="src">Tanzil Quran Text (Uthmani, Version 1.1)<br><a href="https://tanzil.net" target="_blank" rel="noopener">tanzil.net</a></p>' +
      '<p class="dim">رخصة النص: المشاع الإبداعي، النسبة 3.0. نص مُراجع ومُراقَب من متخصصين، وتغييره غير مسموح.</p>' +
      '<ul class="facts">' +
      '<li>السور: ' + num(114) + '</li><li>الآيات: ' + num(TOTAL) + '</li>' +
      '<li>الصفحات: ' + num(604) + '</li><li>الأجزاء: ' + num(30) + '</li>' +
      '<li>الأحزاب: ' + num(60) + '</li><li>مواضع السجود: ' + num(D.sajda.length) + '</li>' +
      '</ul>' +
      '<p class="dim">تمت مقارنة كل آية في التطبيق بالملف الأصلي عند البناء: ' + num(TOTAL) + ' آية، صفر اختلاف.</p>' +
      '<p>تخطيط الصفحات — رقم كل سطر وعدد كلمات السطر في ٦٠٤ صفحة، ورقم الجزء وربع الحزب لكل صفحة — مأخوذ من تخطيط مصحف المدينة المنورة المنشور على quran.com (KFGQPC)، ومطابق له سطرًا بسطر. النص نفسه من تنزيل.</p>' +
      '<p class="src">quran.com — Quran.com API v4<br><a href="https://api.quran.com" target="_blank" rel="noopener">api.quran.com</a></p>' +
      '<p class="dim">الفرق عن المصحف المطبوع: الخط هنا خط مجمع الملك فهد عثماني حفص (نفس الخط اللي quran.com بيرسم بيه)، لكنه نسخة ويب واحدة مش الخطوط المخصصة لكل صفحة، والمدّات والعلامات زي ما هي في نص تنزيل، ومفيش زخارف هوامش ولا علامات أحزاب مرسومة جوه الصفحة. المسافات طبيعية بدون تمديد، فآخر السطر ممكن يقف قبل حرف من الطرف.</p>' +
      '<h3 class="ah">الاستماع</h3>' +
      '<p>الصوت بيتحمّل وقت التشغيل من everyayah.com (أرشيف تلاوات منشور)، مفيش أي ملف صوت جوه التطبيق.</p>' +
      '<p class="src">everyayah.com<br><a href="https://everyayah.com" target="_blank" rel="noopener">everyayah.com</a></p>' +
      '<p class="dim">التلاوات المتاحة: العفاسي، عبد الباسط (مرتل)، الحصري، المنشاوي. أي سورة تحمّلها من المشغل أو من «الإعدادات ← التلاوات على الجهاز» بتتحفظ على جهازك وبتشتغل بعد كده بدون إنترنت، ومفيش أي صوت بيتحمّل من غير ما تطلبه.</p>' +
      '<p class="dim">الخط: خط KFGQPC Uthmanic Script HAFS (مجمع الملك فهد) للآيات، ٨٥.٧ كيلوبايت، بيتحمّل مرة واحدة ويتخزن على الجهاز؛ وخط Noto Naskh Arabic (رخصة SIL Open Font License 1.1) مضمَّن جوه التطبيق كبديل يشتغل من غير إنترنت.</p>' +
      '<h3 class="ah">التفسير</h3>' +
      '<p>نصوص التفسير بتتحمّل عند الطلب من مستودع مفتوح، وبتتحفظ على الجهاز بعد أول فتح للآية.</p>' +
      '<p class="src">spa5k/tafsir_api — MIT License<br><a href="https://github.com/spa5k/tafsir_api" target="_blank" rel="noopener">github.com/spa5k/tafsir_api</a></p>' +
      '<p class="dim">الطبعات: الميسر، المختصر، السعدي، الجلالين، ابن كثير، وغريب الكلمات — وترجمتان إنجليزيتان. التحميل عبر jsDelivr.</p>';

    html += '</div>';
    return html;
  }

  // ---------- البحث ----------
  var NORM = null;
  var SKIP = function (c) {
    return (c >= 0x0610 && c <= 0x061A) || (c >= 0x064B && c <= 0x065F) || c === 0x0670 ||
      (c >= 0x06D6 && c <= 0x06ED) || c === 0x0640;
  };
  var REPL = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' };
  function buildIndex() {
    NORM = new Array(TOTAL);
    for (var s = 1; s <= 114; s++) {
      var arr = SURAHS[s - 1].ayahs;
      for (var a = 1; a <= arr.length; a++) {
        var src = disp(s, a), out = '', map = [];
        for (var i = 0; i < src.length; i++) {
          var c = src.charCodeAt(i);
          if (SKIP(c)) continue;
          var ch = src.charAt(i);
          out += REPL[ch] || ch;
          map.push(i);
        }
        NORM[gi(s, a)] = { t: out, m: map };
      }
    }
  }
  function normQuery(q) {
    var out = '';
    for (var i = 0; i < q.length; i++) {
      var c = q.charCodeAt(i);
      if (SKIP(c)) continue;
      var ch = q.charAt(i);
      if (/\s/.test(ch)) { out += ' '; continue; }
      out += REPL[ch] || ch;
    }
    return out.replace(/\s+/g, ' ').trim();
  }
  function runSearch(q) {
    var box = document.getElementById('results');
    if (!box) return;
    var nq = normQuery(q);
    if (nq.length < 2) {
      box.innerHTML = '<div class="empty">اكتب حرفين على الأقل.</div>';
      return;
    }
    var ref = q.trim().match(/^(\d{1,3})\s*[:：\/]\s*(\d{1,3})$/);
    if (ref) {
      var rs = +ref[1], ra = +ref[2];
      if (rs >= 1 && rs <= 114 && ra >= 1 && ra <= SURAHS[rs - 1].count) {
        box.innerHTML = '<a class="rrow jumpcard" href="#/s/' + rs + '/' + ra + '">' +
          '<div class="r-h"><b>انتقل إلى سورة ' + esc(SURAHS[rs - 1].name) + '</b><i>آية ' + num(ra) + '</i></div>' +
          '<div class="r-t">' + esc(disp(rs, ra).slice(0, 120)) + '</div></a>';
        return;
      }
    }
    if (!NORM) buildIndex();
    var hits = [], max = 80;
    for (var x = 0; x < TOTAL && hits.length < max; x++) {
      var idx = NORM[x].t.indexOf(nq);
      if (idx >= 0) hits.push({ x: x, i: idx, len: nq.length });
    }
    if (!hits.length) {
      box.innerHTML = '<div class="empty">لا نتائج.</div>';
      return;
    }
    var html = '';
    var nameHits = SURAHS.filter(function (S) { return normQuery(S.name).indexOf(nq) >= 0; });
    if (nameHits.length && nameHits.length <= 12) {
      html += '<div class="rcount">سور</div><div class="srow">';
      nameHits.forEach(function (S) {
        html += '<a class="schip" href="#/s/' + S.n + '">' + esc(S.name) + '</a>';
      });
      html += '</div>';
    }
    html += '<div class="rcount">' + num(hits.length) + (hits.length >= max ? '+' : '') + ' نتيجة</div>';
    hits.forEach(function (h) {
      var r = fromGi(h.x);
      var src = ayah(r.s, r.a), map = NORM[h.x].m;
      var from = Math.max(0, map[h.i] - 45);
      var to = Math.min(src.length, map[h.i + h.len - 1] + 45);
      var pre = (from > 0 ? '…' : '') + esc(src.slice(from, map[h.i]));
      var mid = '<mark>' + esc(src.slice(map[h.i], map[h.i + h.len - 1] + 1)) + '</mark>';
      var post = esc(src.slice(map[h.i + h.len - 1] + 1, to)) + (to < src.length ? '…' : '');
      html += '<a class="rrow" href="#/s/' + r.s + '/' + r.a + '">' +
        '<div class="r-h"><b>' + esc(SURAHS[r.s - 1].name) + '</b><i>' + num(r.a) + '</i></div>' +
        '<div class="r-t">' + pre + mid + post + '</div></a>';
    });
    box.innerHTML = html;
  }

  // ---------- تتبّع الموضع ----------
  var trackTimer = null;
  function trackPos() {
    var page = document.getElementById('page');
    if (!page) return;
    var nodes = page.querySelectorAll('.aya');
    if (!nodes.length) return;
    var top = 92;
    var found = null;
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (r.bottom > top) { found = nodes[i]; break; }
    }
    if (!found) return;
    var s = +found.getAttribute('data-s'), a = +found.getAttribute('data-a');
    if (!st.last || st.last.s !== s || st.last.a !== a) {
      st.last = { s: s, a: a };
      set('last', st.last);
    }
  }
  function onScroll() {
    clearTimeout(trackTimer);
    trackTimer = setTimeout(trackPos, 220);
  }


  // ---------- الحفظ والمراجعة والملاحظات ----------
  var BOX_DAYS = [1, 3, 7, 14, 30];
  function dkey(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function todayK() { return dkey(new Date()); }
  function inDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return dkey(d); }
  function hk(s, a) { return s + ':' + a; }

  function planList() {
    var P = st.hifz;
    if (!P) return [];
    var out = [], a;
    for (a = P.from; a <= P.to; a++) out.push({ s: P.s, a: a });
    return out;
  }
  function planStats() {
    var list = planList(), learned = 0, due = 0, t = todayK();
    list.forEach(function (x) {
      var r = st.srs[hk(x.s, x.a)];
      if (r) { learned++; if (r.due <= t) due++; }
    });
    return { total: list.length, learned: learned, due: due };
  }
  function newBatch() {
    var P = st.hifz;
    if (!P) return [];
    var out = [], a;
    for (a = P.from; a <= P.to && out.length < P.per; a++) {
      if (!st.srs[hk(P.s, a)]) out.push({ s: P.s, a: a });
    }
    return out;
  }
  function dueBatch() {
    var t = todayK(), out = [];
    planList().forEach(function (x) {
      var r = st.srs[hk(x.s, x.a)];
      if (r && r.due <= t) out.push({ s: x.s, a: x.a });
    });
    return out;
  }

  function hifzView() {
    var P = st.hifz;
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>الحفظ</b><i>خطة ومراجعة على الجهاز</i></div></div><div class="setwrap">';

    if (!P) {
      html += '<section class="set"><h3>خطة حفظ جديدة</h3>' +
        '<p class="dim">اختار سورة ومقطع، وحدد عدد آيات جديدة كل يوم. التطبيق يبني لك مراجعة متباعدة تلقائيًا (١ · ٣ · ٧ · ١٤ · ٣٠ يوم) وكل حاجة محفوظة على جهازك.</p>' +
        '<div class="hz-form">' +
        '<label>السورة<select id="hzS">' + SURAHS.map(function (S) {
          return '<option value="' + S.n + '"' + (S.n === 78 ? ' selected' : '') + '>' + num(S.n) + ' · ' + esc(S.name) + '</option>';
        }).join('') + '</select></label>' +
        '<div class="hz-row"><label>من آية<input id="hzFrom" type="number" min="1" value="1" inputmode="numeric"></label>' +
        '<label>إلى آية<input id="hzTo" type="number" min="1" inputmode="numeric" value=""></label></div>' +
        '<div class="hz-row"><label>جديد كل يوم<input id="hzPer" type="number" min="1" max="30" value="5" inputmode="numeric"></label></div>' +
        '<button class="bigbtn" id="hzStart">ابدأ الخطة</button></div></section>';
      html += '</div>';
      return html;
    }

    var stt = planStats();
    var pct = stt.total ? Math.round(stt.learned / stt.total * 100) : 0;
    var nb = newBatch().length, db = dueBatch().length;
    html += '<section class="set"><h3>سورة ' + esc(SURAHS[P.s - 1].name) + ' · من ' + num(P.from) + ' إلى ' + num(P.to) + '</h3>' +
      '<div class="hz-prog"><div class="hz-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="hz-num">' + num(stt.learned) + ' / ' + num(stt.total) + ' · ' + num(pct) + '٪</div></div>' +
      '<p class="dim">جديد النهارده: ' + num(nb) + ' آية · مستحق للمراجعة: ' + num(db) + ' آية</p>' +
      '<button class="bigbtn" id="hzRun">' + (db ? 'ابدأ المراجعة' : 'ابدأ ورد اليوم') + '</button>' +
      '<div class="opts hz-mode"><button class="opt' + (st.quiz ? '' : ' on') + '" data-mode="read">حفظ</button>' +
      '<button class="opt' + (st.quiz ? ' on' : '') + '" data-mode="quiz">اختبار</button></div>' +
      '<div class="hz-links"><a class="linkrow" href="#/notes">ملاحظاتي</a>' +
      '<button class="linkrow" id="hzEnd">إنهاء الخطة</button></div></section>';
    html += '</div>';
    return html;
  }

  function bindHifz() {
    var P = st.hifz;
    if (!P) {
      var sel = document.getElementById('hzS');
      var from = document.getElementById('hzFrom'), to = document.getElementById('hzTo'), per = document.getElementById('hzPer');
      if (sel) sel.addEventListener('change', function () {
        to.value = SURAHS[+sel.value - 1].count;
      });
      var btn = document.getElementById('hzStart');
      if (btn) btn.addEventListener('click', function () {
        var s = +sel.value, f = +from.value || 1, t = +to.value || SURAHS[s - 1].count, p = +per.value || 5;
        if (f < 1) f = 1;
        if (t > SURAHS[s - 1].count) t = SURAHS[s - 1].count;
        if (t < f) { toast('المقطع غلط'); return; }
        st.hifz = { s: s, from: f, to: t, per: p, start: todayK() };
        set('hifz', st.hifz);
        go('#/hifz');
      });
      return;
    }
    var run = document.getElementById('hzRun');
    if (run) run.addEventListener('click', function () { startRun(); });
    var mode = document.querySelector('.hz-mode');
    if (mode) mode.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (!b) return;
      st.quiz = b.getAttribute('data-mode') === 'quiz';
      set('quiz', st.quiz);
      go('#/hifz');
    });
    var end = document.getElementById('hzEnd');
    if (end) end.addEventListener('click', function () {
      if (!confirm('إنهاء الخطة؟ تقدّمك ومراجعاتك هتفضل محفوظة.')) return;
      st.hifz = null; set('hifz', null); go('#/hifz');
    });
  }

  var SESS = null, SESS_I = 0, QUIZ = null;

  function startRun() {
    var due = dueBatch(), nw = newBatch();
    SESS = due.concat(nw);
    SESS_I = 0;
    QUIZ = null;
    if (!SESS.length) { toast('مفيش جديد ولا مراجعة النهارده — خلصت وردك'); return; }
    go('#/hifz/run');
  }

  function quizOf(x) {
    var W = function (t) { return t.split(/\s+/).filter(function (z) { return z.length; }); };
    var full = W(disp(x.s, x.a));
    var total = SURAHS[x.s - 1].count;
    var correct, hint, ask, cut = 3;

    if (full.length >= 6) {
      hint = full.slice(0, cut).join(' ');
      correct = full.slice(cut, cut + 2).join(' ');
      ask = 'إيه اللي بعد كده؟';
    } else {
      var nx = x.a < total ? x.a + 1 : x.a - 1;
      if (nx < 1 || nx === x.a) return null;
      var nw = W(disp(x.s, nx));
      if (nw.length < 3) return null;
      hint = full.join(' ');
      correct = nw.slice(0, 3).join(' ');
      ask = x.a < total ? 'إيه أول كلمات الآية اللي بعدها؟' : 'إيه أول كلمات الآية اللي قبلها؟';
    }

    var off = full.length >= 6 ? cut : 0;
    var opts = [correct], guard = 0;
    while (opts.length < 4 && guard++ < 80) {
      var a2 = 1 + Math.floor(Math.random() * total);
      if (a2 === x.a) continue;
      var w = W(disp(x.s, a2));
      if (w.length < 4) continue;
      var cand = w.slice(off, off + 3).join(' ');
      if (cand && opts.indexOf(cand) < 0) opts.push(cand);
    }
    if (opts.length < 4) return null;
    for (var i = opts.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), tmp = opts[i];
      opts[i] = opts[j]; opts[j] = tmp;
    }
    return { hint: hint, correct: correct, opts: opts, ask: ask };
  }

  function runView() {
    if (!SESS || !SESS.length) return '<div class="empty">مفيش ورد مفتوح.<br><span>ارجع لصفحة الحفظ وابدأ ورد اليوم.</span></div>';
    var x = SESS[SESS_I];
    var words = disp(x.s, x.a).split(/\s+/).slice(0, 3).join(' ');
    var head = '<div class="rbar"><a class="back" href="#/hifz">→</a>' +
      '<div class="rtitle"><b>' + (st.quiz ? 'اختبار' : 'ورد اليوم') + '</b><i>' + num(SESS_I + 1) + ' من ' + num(SESS.length) + '</i></div></div>';

    if (st.quiz) {
      QUIZ = quizOf(x);
      if (QUIZ) {
        return head + '<div class="runwrap"><div class="card2">' +
          '<div class="rc-meta">سورة ' + esc(SURAHS[x.s - 1].name) + ' · آية ' + num(x.a) + '</div>' +
          '<div class="rc-hint">' + esc(QUIZ.hint) + ' …</div>' +
          '<div class="q-ask">' + esc(QUIZ.ask) + '</div>' +
          '<div class="q-opts" id="qOpts">' + QUIZ.opts.map(function (o, i) {
            return '<button class="q-opt" data-i="' + i + '">' + esc(o) + '</button>';
          }).join('') + '</div>' +
          '<div class="q-res" id="qRes"></div>' +
          '<div class="rc-full" id="rcFull" hidden>' + esc(disp(x.s, x.a)) + '</div>' +
          '</div></div>';
      }
    }

    return head + '<div class="runwrap"><div class="card2" id="rcard">' +
      '<div class="rc-meta">سورة ' + esc(SURAHS[x.s - 1].name) + ' · آية ' + num(x.a) + '</div>' +
      '<div class="rc-hint">' + esc(words) + ' …</div>' +
      '<div class="rc-full" id="rcFull" hidden>' + esc(disp(x.s, x.a)) + '</div>' +
      '</div>' +
      '<div class="rc-actions" id="rcActs">' +
      '<button class="bigbtn" id="rcShow">أظهر الآية</button>' +
      '</div></div>';
  }

  function bindRun() {
    var opts = document.getElementById('qOpts');
    if (opts) {
      opts.addEventListener('click', function (e) {
        var b = e.target.closest('.q-opt');
        if (!b || opts.getAttribute('data-done')) return;
        opts.setAttribute('data-done', '1');
        var pick = b.textContent;
        var ok = pick === QUIZ.correct;
        Array.prototype.forEach.call(opts.querySelectorAll('.q-opt'), function (el) {
          if (el.textContent === QUIZ.correct) el.classList.add('right');
          else if (el === b) el.classList.add('wrong');
        });
        document.getElementById('rcFull').hidden = false;
        document.getElementById('qRes').textContent = ok ? 'صح ✓' : 'الصح: ' + QUIZ.correct;
        setTimeout(function () { grade(ok); }, ok ? 800 : 2200);
      });
      return;
    }
    var show = document.getElementById('rcShow');
    if (show) show.addEventListener('click', function () {
      document.getElementById('rcFull').hidden = false;
      var acts = document.getElementById('rcActs');
      acts.innerHTML = '<button class="bigbtn ok" id="rcGood">حفظتها</button>' +
        '<button class="bigbtn warn" id="rcAgain">محتاج مراجعة</button>' +
        '<button class="linkrow" id="rcSkip">تخطي</button>';
      document.getElementById('rcGood').addEventListener('click', function () { grade(true); });
      document.getElementById('rcAgain').addEventListener('click', function () { grade(false); });
      document.getElementById('rcSkip').addEventListener('click', function () { nextCard(); });
    });
  }

  function grade(ok) {
    var x = SESS[SESS_I], k = hk(x.s, x.a);
    var r = st.srs[k] || { box: 0 };
    if (ok) {
      r.box = Math.min(r.box + 1, BOX_DAYS.length - 1);
      r.due = inDays(BOX_DAYS[r.box]);
    } else {
      r.box = 0;
      r.due = inDays(1);
    }
    r.seen = todayK();
    st.srs[k] = r; set('srs', st.srs);
    toast(ok ? 'تمام — المراجعة بعد ' + num(BOX_DAYS[r.box]) + ' يوم' : 'هتتراجع بكرة');
    nextCard();
  }
  function nextCard() {
    SESS_I++;
    QUIZ = null;
    if (SESS_I >= SESS.length) {
      SESS = null;
      toast('خلصت ورد النهارده');
      go('#/hifz');
      return;
    }
    app.innerHTML = runView();
    bindRun();
  }

  // ---------- مقاصد السور ----------
  function themeExtract(t) {
    var name = '', goals = '';
    var m = t.match(/من مقاصد السورة\s*\n+([\s\S]*?)(\n\s*\[التفسير\]|$)/);
    if (m) goals = m[1].trim();
    var n = t.match(/تسمية السورة\s*\n+([\s\S]*?)(\n\s*من مقاصد السورة|$)/);
    if (n) name = n[1].trim();
    return { name: name, goals: goals };
  }

  function themesView(q) {
    q = q || '';
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>مقاصد السور</b><i>من تفسير الميسر</i></div></div>' +
      '<div class="searchbar"><input id="tq" type="search" placeholder="دوّر على سورة" value="' + esc(q) + '" autocomplete="off" spellcheck="false"></div>' +
      '<div class="mlist" id="tlist">';
    var any = 0;
    SURAHS.forEach(function (S) {
      if (q && S.name.indexOf(q) < 0 && String(S.n).indexOf(q) < 0) return;
      any++;
      html += '<a class="mrow" href="#/themes/' + S.n + '">' +
        '<span class="m-l"><b>' + num(S.n) + ' · ' + esc(S.name) + '</b><i>' + (S.type === 'Meccan' ? 'مكية' : 'مدنية') + '</i></span>' +
        '<span class="m-t">تسمية السورة ومقاصدها</span></a>';
    });
    if (!any) html += '<div class="empty">مفيش سورة بالاسم ده.</div>';
    html += '</div>';
    html += '<div class="setwrap"><section class="set"><a class="bigbtn" href="#/themes-map" style="text-align:center;text-decoration:none">خريطة الموضوعات</a>' +
      '<a class="bigbtn" href="#/tajweed" style="text-align:center;text-decoration:none;margin-top:8px">أكاديمية التجويد</a>' +
      '<a class="bigbtn" href="#/kids" style="text-align:center;text-decoration:none;margin-top:8px">وضع الأطفال</a>' +
      '<a class="bigbtn" href="#/assistant" style="text-align:center;text-decoration:none;margin-top:8px">المساعد</a></section></div>';
    return html;
  }

  function bindThemes() {
    var inp = document.getElementById('tq');
    if (inp) inp.addEventListener('input', function () {
      app.innerHTML = themesView(inp.value.trim());
      var i2 = document.getElementById('tq');
      if (i2) { i2.focus(); i2.setSelectionRange(i2.value.length, i2.value.length); }
      bindThemes();
    });
  }

  var _tmap = null;
  function topicMap() {
    if (_tmap) return _tmap;
    var G = window.SURA_GOALS || {};
    var STOP = {};
    ('من في على إلى عن أن إن ما لا هو هي هم هذا هذه ذلك تلك التي الذي الذين كان كانت قد ثم أو و بل لكن بين كل بعض غير حيث كما عند لدى منذ حتى أي آية آيات سورة السورة الله شيء عليهم فيه فيها به بها له لها منه منها عليه عليها إليه إليها مع بعد قبل كذلك أيضا تعالي سبحانه عز وجل نبي رسول جملة حديث أمر حال أهل جميع بسبب ذكر تعالى قومه أعمالهم الأرض إشارة تنويه إبطال تسلية تثبيت تأكيد إثبات بيان تفصيل إجمال تعداد سياق ختام مطلع افتتاح تعقيب استطراد مقابلهم ضرب عباد تقرير ضمنه عض اذ إذ حل يكون تكون كون يوم سوى شيء شيئ بلى نعم إنما أما أين كيف متى هنا هناك أولئك أولاء هؤلاء أنفسهم نفسه نفس جميعا كلهم').split(' ').forEach(function (w) { STOP[normAr(w)] = 1; });
    var groups = {};
    for (var s = 1; s <= 114; s++) {
      var toks = String((G[s] && G[s].g) || '').replace(/[^\u0621-\u064A\u0660-\u0669\s]/g, ' ').split(/\s+/);
      var seen = {};
      for (var i = 0; i < toks.length; i++) {
        var surf = toks[i];
        var st = stemAr(surf);
        var base = normAr(surf).replace(/^[وفبكل]/, '').replace(/^ال/, '');
        if (!st || st.length < 2 || STOP[base] || STOP[st] || seen[st]) continue;
        seen[st] = 1;
        var grp = groups[st] || (groups[st] = { forms: {}, surahs: [] });
        grp.forms[surf] = (grp.forms[surf] || 0) + 1;
        grp.surahs.push(s);
      }
    }
    var list = Object.keys(groups).map(function (k) {
      var grp = groups[k];
      var forms = Object.keys(grp.forms);
      var plain = forms.filter(function (f) { return !/^[وفبكل]/.test(f); });
      var pool = plain.length ? plain : forms;
      var best = pool.sort(function (a, b) { return grp.forms[b] - grp.forms[a] || a.length - b.length; })[0] || k;
      best = best.replace(/^[وفبكل]/, '');
      return { key: k, label: best, surahs: grp.surahs, forms: Object.keys(grp.forms).join(' ') };
    }).filter(function (x) { return x.surahs.length >= 4; });
    list.sort(function (a, b) { return b.surahs.length - a.surahs.length || a.label.localeCompare(b.label, 'ar'); });
    list.forEach(function (t) { t.q = normAr(t.label + ' ' + t.forms).replace(/\s+/g, ' '); });
    _tmap = list;
    return list;
  }

  function topicMapView(q, sel) {
    var all = topicMap();
    var showAll = sel === 'all';
    if (showAll) sel = '';
    var html = '<div class="rbar"><a class="back" href="#/themes">→</a>' +
      '<div class="rtitle"><b>خريطة الموضوعات</b><i>من مقاصد ' + num(114) + ' سورة</i></div></div>' +
      '<div class="searchbar"><input id="mq" type="search" placeholder="دوّر على موضوع: صبر، جنة، نار…" value="' + esc(q || '') + '" autocomplete="off" spellcheck="false"></div>';
    if (sel) {
      var t = null;
      for (var i = 0; i < all.length; i++) if (all[i].key === sel) { t = all[i]; break; }
      html += '<div class="maphead"><b>' + esc(t ? t.label : sel) + '</b><span>' + num(t ? t.surahs.length : 0) + ' سورة</span>' +
        '<a class="mapclear" href="#/themes-map" aria-label="إلغاء الموضوع">✕</a></div><div class="mlist">';
      if (t) t.surahs.forEach(function (s) {
        var g = String(((window.SURA_GOALS || {})[s] || {}).g || '');
        html += '<a class="mrow" href="#/themes/' + s + '">' +
          '<span class="m-l"><b>' + num(s) + ' · ' + esc(SURAHS[s - 1].name) + '</b><i>' + (SURAHS[s - 1].type === 'Meccan' ? 'مكية' : 'مدنية') + '</i></span>' +
          '<span class="m-t">' + esc(g.slice(0, 150)) + (g.length > 150 ? '…' : '') + '</span></a>';
      });
      html += '</div>';
    } else {
      var shown = 0;
      var needle = normAr(q || '').trim();
      html += '<div class="tmap">';
      var cap = (needle || showAll) ? 1000 : 140;
      all.forEach(function (t) {
        if (needle && t.q.indexOf(needle) < 0) return;
        if (shown >= cap) return;
        shown++;
        html += '<a class="tchip" href="#/themes-map/' + encodeURIComponent(t.key) + '">' + esc(t.label) + ' <i>' + num(t.surahs.length) + '</i></a>';
      });
      html += '</div>';
      if (!shown) html += '<div class="empty">مفيش موضوع بالاسم ده.</div>';
      else if (needle) html += '<div class="tf-src">' + num(shown) + ' نتيجة من أصل ' + num(all.length) + ' موضوعًا في الخريطة.</div>';
      else if (showAll) html += '<div class="tf-src">' + num(all.length) + ' موضوعًا كلها، مستخرجة من نص «من مقاصد السورة» في تفسير الميسر بدون أي إضافة.</div>';
      else html += '<div class="tf-src">' + num(Math.min(140, all.length)) + ' موضوعًا من أصل ' + num(all.length) + '، مستخرجة من نص «من مقاصد السورة» في تفسير الميسر بدون أي إضافة. استخدم البحث للباقي، أو <a href="#/themes-map/all">اعرض الكل</a>.</div>';
    }
    return html;
  }

  function bindTopicMap() {
    var inp = document.getElementById('mq');
    if (inp) inp.addEventListener('input', function () {
      var v = inp.value.trim();
      app.innerHTML = topicMapView(v, '');
      var i2 = document.getElementById('mq');
      if (i2) { i2.focus(); i2.setSelectionRange(i2.value.length, i2.value.length); }
      bindTopicMap();
    });
  }

  function themeView(s) {
    var html = '<div class="rbar"><a class="back" href="#/themes">→</a>' +
      '<div class="rtitle"><b>سورة ' + esc(SURAHS[s - 1].name) + '</b><i>المقاصد والتسمية</i></div></div>' +
      '<div class="setwrap"><section class="set"><div id="thBody" class="th-body">بيحمّل…</div>' +
      '<a class="bigbtn" href="#/s/' + s + '" style="text-align:center;text-decoration:none">افتح السورة</a>' +
      '</section></div>';
    return html;
  }

  function bindTheme(s) {
    var box = document.getElementById('thBody');
    if (!box) return;
    var key = 'theme:ar-tafsir-muyassar:' + s;
    function paint(o) {
      if (!o || (!o.name && !o.goals)) { box.textContent = 'المصدر مش متاح للسورة دي.'; return; }
      box.innerHTML = (o.name ? '<h4>تسمية السورة</h4><p>' + esc(o.name) + '</p>' : '') +
        (o.goals ? '<h4>من مقاصد السورة</h4><p>' + esc(o.goals) + '</p>' : '') +
        '<div class="tf-src">المصدر: تفسير الميسر عبر spa5k/tafsir_api (رخصة MIT)</div>';
    }
    var local = (window.SURA_GOALS || {})[s];
    if (local && (local.n || local.g)) { paint({ name: local.n, goals: local.g }); return; }
    idbGet(key).then(function (hit) {
      if (hit && (hit.name || hit.goals)) { paint(hit); return; }
      fetch(tafsirUrl('ar-tafsir-muyassar', s, 1)).then(function (r) {
        if (!r.ok) throw new Error('http');
        return r.json();
      }).then(function (j) {
        var o = themeExtract(String((j && j.text) || ''));
        idbPut(key, o);
        paint(o);
      }).catch(function () { box.textContent = 'تعذّر التحميل — محتاج إنترنت أول مرة.'; });
    });
  }

  function notesView() {
    var keys = Object.keys(st.notes || {});
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>ملاحظاتي</b><i>' + num(keys.length) + ' ملاحظة</i></div></div>';
    if (!keys.length) {
      html += '<div class="empty">مفيش ملاحظات.<br><span>اضغط أي آية ثم «ملاحظة» واكتب اللي فهمته.</span></div>';
      return html;
    }
    html += '<div class="mlist">';
    keys.forEach(function (k) {
      var p = k.split(':'), s = +p[0], a = +p[1];
      html += '<a class="mrow" href="#/s/' + s + '/' + a + '">' +
        '<span class="m-l"><b>سورة ' + esc(SURAHS[s - 1].name) + '</b><i>آية ' + num(a) + '</i></span>' +
        '<span class="m-t">' + esc(st.notes[k].slice(0, 80)) + '</span></a>';
    });
    html += '</div>';
    return html;
  }


  // ---------- البحث الموضوعي والمتشابهات (على الجهاز) ----------
  function normAr(t) {
    return t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه');
  }
  function stemAr(w) {
    w = normAr(w).replace(/^(وال|بال|كال|فال|لل|ال)/, '').replace(/^(و|ف|ب|ك|ل)/, '');
    w = w.replace(/(هما|هم|هن|كما|كم|كن|نا|ها|ه|ي|ون|ين|ات|ان|ا)$/, '');
    return w.length >= 2 ? w : '';
  }
  var IDX = null;
  function buildTopicIndex() {
    if (IDX) return IDX;
    var post = {}, df = {}, s, a, i;
    for (s = 1; s <= 114; s++) {
      var n = SURAHS[s - 1].count;
      for (a = 1; a <= n; a++) {
        var seen = {}, toks = normAr(disp(s, a)).split(/\s+/);
        for (i = 0; i < toks.length; i++) {
          var st = stemAr(toks[i]);
          if (!st || seen[st]) continue;
          seen[st] = 1;
          (post[st] || (post[st] = [])).push(gi(s, a));
          df[st] = (df[st] || 0) + 1;
        }
      }
    }
    IDX = { post: post, df: df };
    return IDX;
  }
  function similarAyahs(s, a, limit) {
    var ix = buildTopicIndex(), target = {}, toks = normAr(disp(s, a)).split(/\s+/), i;
    for (i = 0; i < toks.length; i++) {
      var st = stemAr(toks[i]);
      if (st) target[st] = 1;
    }
    var score = {};
    Object.keys(target).forEach(function (t) {
      if (ix.df[t] > 300) return;
      (ix.post[t] || []).forEach(function (g) { score[g] = (score[g] || 0) + 1; });
    });
    var me = gi(s, a), arr = [];
    Object.keys(score).forEach(function (g) {
      if (+g === me) return;
      arr.push([+g, score[g]]);
    });
    arr.sort(function (x, y) { return y[1] - x[1] || x[0] - y[0]; });
    return arr.slice(0, limit || 8).filter(function (x) { return x[1] >= 2; }).map(function (x) {
      var p = fromGi(x[0]);
      return { s: p.s, a: p.a, score: x[1] };
    });
  }
  function topicSearch(q) {
    var ix = buildTopicIndex(), st = stemAr(q), hits = [];
    if (!st) return hits;
    var list = ix.post[st] || [];
    list.forEach(function (g) {
      var p = fromGi(g);
      hits.push({ s: p.s, a: p.a });
    });
    return hits;
  }

  function openSimilar(s, a) {
    var list = similarAyahs(s, a, 10);
    sheet.innerHTML = '<div class="sheet-in tall">' +
      '<div class="sh-grab"></div>' +
      '<div class="sh-h"><b>آيات متشابهة · سورة ' + esc(SURAHS[s - 1].name) + '</b><span>آية ' + num(a) + '</span></div>' +
      (list.length
        ? '<div class="sim-list">' + list.map(function (x) {
          return '<a class="sim-row" href="#/s/' + x.s + '/' + x.a + '">' +
            '<span class="sim-m">' + esc(SURAHS[x.s - 1].name) + ' · ' + num(x.a) + '</span>' +
            '<span class="sim-t">' + esc(disp(x.s, x.a).slice(0, 90)) + '…</span></a>';
        }).join('') + '</div>'
        : '<div class="empty">مفيش آية تانية بتشترك معاها في كلمات مميزة كفاية.</div>') +
      '<div class="tf-src">بحث على الجهاز بكلمات الآية نفسها (بدون سيرفر) — مش تفسير ولا حكم.</div>' +
      '</div>';
    sheet.classList.add('on');
    Array.prototype.forEach.call(sheet.querySelectorAll('.sim-row'), function (el) {
      el.addEventListener('click', function () { closeSheet(); });
    });
  }

  function topicView(q) {
    var html = '<div class="rbar"><a class="back" href="#/">→</a>' +
      '<div class="rtitle"><b>بحث موضوعي</b><i>بجذور الكلمات، على الجهاز</i></div></div>' +
      '<div class="searchbar"><input id="tpq" type="search" placeholder="اكتب كلمة: صبر، رحمة، جنة…" value="' + esc(q || '') + '" autocomplete="off" spellcheck="false"></div>' +
      '<div id="tpRes" class="results"></div>';
    return html;
  }
  function bindTopic(q) {
    var inp = document.getElementById('tpq'), box = document.getElementById('tpRes');
    function run(v) {
      v = (v || '').trim();
      if (!v) { box.innerHTML = '<div class="empty">اكتب كلمة عربية عشان تدوّر بجذرها.</div>'; return; }
      var hits = topicSearch(v);
      if (!hits.length) { box.innerHTML = '<div class="empty">مفيش نتائج للكلمة دي. جرّب كلمة تانية أو جذر أقصر.</div>'; return; }
      box.innerHTML = '<div class="res-count">' + num(hits.length) + ' آية</div>' + hits.slice(0, 200).map(function (x) {
        return '<a class="rrow" href="#/s/' + x.s + '/' + x.a + '">' +
          '<div class="r-h"><b>سورة ' + esc(SURAHS[x.s - 1].name) + '</b><i>آية ' + num(x.a) + '</i></div>' +
          '<div class="r-t">' + esc(disp(x.s, x.a).slice(0, 120)) + '…</div></a>';
      }).join('');
    }
    if (inp) {
      inp.addEventListener('input', function () { run(inp.value); });
      run(q);
      if (!q) inp.focus();
    }
  }

  // ---------- الرسم ----------
  var ctx = {};

  function route() {
    var h = location.hash.replace(/^#/, '');
    stopPlayer();
    if (typeof stopScroll === 'function') stopScroll();
    applyTheme();
    window.scrollTo(0, 0);
    var m;

    if (!h || h === '/') {
      app.innerHTML = homeView();
      tabs.style.display = '';
      setTab('home');
      bindHome();
      return;
    }
    if (h === '/reciters') { openReciters(); return; }
    if ((m = h.match(/^\/s\/(\d+)(?:\/(\d+))?$/))) {
      var s = +m[1], a = m[2] ? +m[2] : null;
      if (s < 1 || s > 114) return go('#/');
      openReader('s', s, a);
      return;
    }
    if ((m = h.match(/^\/p\/(\d+)(?:\/(\d+))?$/))) {
      openReader('p', +m[1], m[2] ? +m[2] : null);
      if (st.taj) tjEnsure(+m[1]);
      return;
    }
    if ((m = h.match(/^\/j\/(\d+)$/))) {
      openReader('j', +m[1], null);
      return;
    }
    if ((m = h.match(/^\/h\/(\d+)$/))) {
      openReader('h', +m[1], null);
      return;
    }
    if (h === '/search') {
      app.innerHTML = searchView('');
      tabs.style.display = '';
      setTab('search');
      bindSearch('');
      return;
    }
    if (h.indexOf('/search/') === 0) {
      var q = decodeURIComponent(h.slice(8));
      app.innerHTML = searchView(q);
      tabs.style.display = '';
      setTab('search');
      bindSearch(q);
      return;
    }
    if (h === '/marks') {
      app.innerHTML = marksView();
      tabs.style.display = '';
      setTab('marks');
      return;
    }
    if (h === '/hifz') {
      app.innerHTML = hifzView();
      tabs.style.display = '';
      setTab('hifz');
      bindHifz();
      return;
    }
    if (h === '/hifz/run') {
      app.innerHTML = runView();
      tabs.style.display = 'none';
      bindRun();
      return;
    }
    if (h === '/topic') {
      app.innerHTML = topicView('');
      tabs.style.display = '';
      setTab('search');
      bindTopic('');
      return;
    }
    if (h.indexOf('/topic/') === 0) {
      var tq = decodeURIComponent(h.slice(7));
      app.innerHTML = topicView(tq);
      tabs.style.display = '';
      setTab('search');
      bindTopic(tq);
      return;
    }
    if (h === '/themes-map') {
      app.innerHTML = topicMapView('', '');
      tabs.style.display = '';
      setTab('hifz');
      bindTopicMap();
      return;
    }
    if ((m = h.match(/^\/themes-map\/(.+)$/))) {
      app.innerHTML = topicMapView('', decodeURIComponent(m[1]));
      tabs.style.display = '';
      setTab('hifz');
      bindTopicMap();
      return;
    }
    if (h === '/assistant') {
      app.innerHTML = assistantView();
      tabs.style.display = '';
      setTab('search');
      bindAssistant();
      return;
    }
    if (h === '/kids') {
      app.innerHTML = kidsList();
      tabs.style.display = '';
      setTab('hifz');
      return;
    }
    if ((m = h.match(/^\/kids\/(\d+)$/))) {
      app.innerHTML = kidsSurah(+m[1]);
      tabs.style.display = '';
      setTab('hifz');
      bindKids(+m[1]);
      return;
    }
    if (h === '/tajweed') {
      app.innerHTML = tajweedList();
      tabs.style.display = '';
      setTab('hifz');
      return;
    }
    if ((m = h.match(/^\/tajweed\/(.+)$/))) {
      app.innerHTML = tajweedLesson(m[1]);
      tabs.style.display = '';
      setTab('hifz');
      bindTajweedQuiz();
      return;
    }
    if (h === '/themes') {
      app.innerHTML = themesView('');
      tabs.style.display = '';
      setTab('hifz');
      bindThemes();
      return;
    }
    if ((m = h.match(/^\/themes\/(\d+)$/))) {
      app.innerHTML = themeView(+m[1]);
      tabs.style.display = '';
      setTab('hifz');
      bindTheme(+m[1]);
      return;
    }
    if (h === '/notes') {
      app.innerHTML = notesView();
      tabs.style.display = '';
      setTab('marks');
      return;
    }
    if (h === '/settings') {
      app.innerHTML = settingsView();
      tabs.style.display = '';
      setTab('settings');
      bindSettings();
      return;
    }
    if (h === '/about') {
      app.innerHTML = aboutView();
      tabs.style.display = 'none';
      return;
    }
    go('#/');
  }

  function setTab(name) {
    Array.prototype.forEach.call(tabs.querySelectorAll('a'), function (el) {
      el.classList.toggle('on', el.getAttribute('data-tab') === name);
    });
  }

  function openReciters() {
    app.innerHTML = recitersView();
    tabs.style.display = 'none';
    var q = document.getElementById('rq');
    var filter = function () {
      var v = (q.value || '').trim();
      var rows = app.querySelectorAll('.recrow');
      for (var i = 0; i < rows.length; i++) {
        var t = rows[i].textContent || '';
        rows[i].style.display = (!v || t.indexOf(v) > -1) ? '' : 'none';
      }
    };
    if (q) { q.oninput = filter; q.focus(); }
    app.onclick = function (e) {
      var b = e.target.closest('.recrow');
      if (!b) return;
      var mode = b.getAttribute('data-mode'), k = b.getAttribute('data-k');
      if (mode === 'ayah') { st.reciter = k; st.recMode = 'ayah'; set('reciter', st.reciter); set('recMode', 'ayah'); }
      else { st.mq = +k; st.recMode = 'surah'; set('mq', st.mq); set('recMode', 'surah'); }
      CACHE = null;
      if (AU && !AU.paused) { try { AU.pause(); } catch (er) {} }
      var back = st.lastReader || '#/';
      if (location.hash === back) route(); else go(back);
    };
  }

  function openReader(kind, n, focusA) {
    st.lastReader = location.hash || '#/';
    var v = readerView(kind, n, focusA);
    app.innerHTML = v.html;
    tabs.style.display = 'none';
    ctx = { kind: kind, n: n };
    try {
      var _d = new Date();
      var _k = _d.getFullYear() + '-' + (_d.getMonth() + 1) + '-' + _d.getDate();
      st.days = st.days || {};
      st.days[_k] = (st.days[_k] || 0) + 1;
      set('days', st.days);
    } catch (e) {}
    if (kind === 'p') { fitMushaf(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMushaf); }

    if (focusA) {
      var flashT = null;
      var doFocus = function () {
        var el = document.getElementById('a' + n + '_' + focusA);
        if (!el) return;
        var y = el.getBoundingClientRect().top + window.pageYOffset - 130;
        window.scrollTo(0, Math.max(0, y));
        el.classList.add('flash');
        clearTimeout(flashT);
        flashT = setTimeout(function () { el.classList.remove('flash'); }, 2400);
      };
      setTimeout(doFocus, 40);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { setTimeout(doFocus, 30); });
      }
    }

    var tjb = document.getElementById('tjBtn');
    if (tjb) tjb.onclick = function () {
      if (st.taj) { st.taj = 0; set('taj', 0); route(); return; }
      st.taj = 1; set('taj', 1);
      tjb.textContent = 'بيحمّل…';
      var cs = 1, hm = location.hash.match(/^#\/p\/(\d+)/);
      if (hm) { var rp = refsPage(+hm[1]); cs = rp.length ? rp[0].s : 1; }
      else { var hs = location.hash.match(/^#\/s\/(\d+)/); if (hs) cs = +hs[1]; }
      tjLoad(cs, function () { route(); });
    };

    var scb = document.getElementById('scrollBtn');
    if (scb) scb.onclick = function () { if (SCR.on) stopScroll(); else startScroll(); };
    var scp = document.getElementById('scpause');
    if (scp) scp.onclick = function () { SCR.paused = !SCR.paused; scLabel(); };
    var scs = document.getElementById('scstop');
    if (scs) scs.onclick = stopScroll;
    var scr = document.getElementById('scspeed');
    if (scr) scr.oninput = function () { SCR.speed = +scr.value; set('sspeed', SCR.speed); };

    document.getElementById('modeBtn').onclick = function () {
      if (kind === 'p') {
        var first = refsPage(n)[0];
        go('#/s/' + first.s);
      } else if (kind === 's') {
        var last = st.last && st.last.s === n ? st.last.a : 1;
        go('#/p/' + pageOf(n, last));
      } else if (kind === 'h') {
        go('#/p/' + pageOf(D.hizb[(n - 1) * 4][0], D.hizb[(n - 1) * 4][1]));
      } else {
        go('#/p/' + pageOf(D.juz[n - 1][0], D.juz[n - 1][1]));
      }
    };

    app.querySelector('#page').addEventListener('click', function (e) {
      var mn = e.target.closest ? e.target.closest('.ms-n') : null;
      if (mn) { openSheet(+mn.getAttribute('data-s'), +mn.getAttribute('data-a')); return; }
      var el = e.target.closest ? e.target.closest('.aya') : null;
      if (!el) return;
      if (st.focus && !el.classList.contains('cur')) {
        var prev = document.querySelector('.aya.cur');
        if (prev) prev.classList.remove('cur');
        el.classList.add('cur');
        return;
      }
      openSheet(+el.getAttribute('data-s'), +el.getAttribute('data-a'));
    });

    var fbtn = document.getElementById('focusBtn');
    if (fbtn) {
      fbtn.classList.toggle('on', !!st.focus);
      fbtn.onclick = function () {
        st.focus = !st.focus; set('focus', st.focus);
        fbtn.classList.toggle('on', !!st.focus);
        var ay = document.querySelector('.ayat');
        if (ay) ay.classList.toggle('focus', !!st.focus);
        if (!st.focus) { var c = document.querySelector('.aya.cur'); if (c) c.classList.remove('cur'); }
      };
      var ay0 = document.querySelector('.ayat');
      if (ay0) ay0.classList.toggle('focus', !!st.focus);
    }

    setupPlayer(v.refs, focusA);

    window.addEventListener('scroll', onScroll, { passive: true });
    setTimeout(trackPos, 400);
  }

  // ---------- الاستماع ----------
  var AU = null, CACHE = null, P_IDX = 0, P_REFS = null;
  function stopPlayer() { try { if (AU && !AU.paused) AU.pause(); } catch (e) {} }
  // ---------- تخزين التلاوة للاستماع دون إنترنت ----------
  var DB = null;
  function idbOpen() {
    return new Promise(function (res, rej) {
      if (DB) return res(DB);
      var rq = indexedDB.open('ayah-audio', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('files'); };
      rq.onsuccess = function () { DB = rq.result; res(DB); };
      rq.onerror = function () { rej(rq.error); };
    });
  }
  function idbGet(k) {
    return idbOpen().then(function (db) {
      return new Promise(function (res) {
        var q = db.transaction('files', 'readonly').objectStore('files').get(k);
        q.onsuccess = function () { res(q.result || null); };
        q.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function idbPut(k, blob) {
    return idbOpen().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(blob, k);
        tx.oncomplete = function () { res(true); };
        tx.onerror = tx.onabort = function () { res(false); };
      });
    }).catch(function () { return false; });
  }
  function idbDel(keys) {
    return idbOpen().then(function (db) {
      return new Promise(function (res) {
        var tx = db.transaction('files', 'readwrite');
        var st2 = tx.objectStore('files');
        keys.forEach(function (k) { st2.delete(k); });
        tx.oncomplete = function () { res(true); };
        tx.onerror = function () { res(false); };
      });
    }).catch(function () { return false; });
  }
  function idbKeys() {
    return idbOpen().then(function (db) {
      return new Promise(function (res) {
        var q = db.transaction('files', 'readonly').objectStore('files').getAllKeys();
        q.onsuccess = function () { res(q.result || []); };
        q.onerror = function () { res([]); };
      });
    }).catch(function () { return []; });
  }
  function idbAll() {
    return idbOpen().then(function (db) {
      return new Promise(function (res) {
        var out = [];
        var q = db.transaction('files', 'readonly').objectStore('files').openCursor();
        q.onsuccess = function (e) {
          var c = e.target.result;
          if (!c) { res(out); return; }
          out.push({ k: String(c.key), size: (c.value && c.value.size) || 0 });
          c.continue();
        };
        q.onerror = function () { res(out); };
      });
    }).catch(function () { return []; });
  }
  function isAudioKey(k) {
    var p = String(k).split(':');
    if (p.length !== 3) return false;
    for (var i = 0; i < RECITERS.length; i++) if (RECITERS[i][0] === p[0]) return true;
    return false;
  }
  function mbTxt(b) { return num((b / 1048576).toFixed(1)) + ' م.ب'; }
  function sizeTxt(b) { return b < 102400 ? num(Math.round(b / 1024)) + ' ك.ب' : mbTxt(b); }
  function paintAudio() {
    var statEl = document.getElementById('dlStat'), listEl = document.getElementById('dlList');
    if (!statEl) return;
    idbAll().then(function (rows) {
      var per = {}, totalBytes = 0;
      rows.forEach(function (r) {
        if (!isAudioKey(r.k)) return;
        var p = r.k.split(':');
        if (p[0] !== st.reciter) return;
        var s = +p[1];
        per[s] = per[s] || { n: 0, size: 0 };
        per[s].n++; per[s].size += r.size; totalBytes += r.size;
      });
      var list = Object.keys(per).map(Number).sort(function (a, b) { return a - b; });
      var full = list.filter(function (s) { return per[s].n >= SURAHS[s - 1].count; });
      statEl.textContent = 'القارئ: ' + recName() + ' · سور محفوظة: ' + num(full.length) +
        ' · حجم التلاوات: ' + mbTxt(totalBytes);
      if (!listEl) return;
      if (!list.length) {
        listEl.innerHTML = '<div class="dlempty">مفيش تلاوة محفوظة على الجهاز دلوقتي.</div>';
      } else {
        listEl.innerHTML = list.map(function (s) {
          var done = per[s].n >= SURAHS[s - 1].count;
          return '<div class="dlitem"><span class="dl-n"><b>' + esc(SURAHS[s - 1].name) + '</b>' +
            '<i>' + num(per[s].n) + '/' + num(SURAHS[s - 1].count) + ' آية · ' + mbTxt(per[s].size) +
            (done ? '' : ' · ناقصة') + '</i></span>' +
            '<button class="opt" data-del="' + s + '">حذف</button></div>';
        }).join('');
      }
      if (navigator.storage && navigator.storage.estimate) {
        navigator.storage.estimate().then(function (e) {
          if (!e || !e.usage) return;
          statEl.textContent += ' · التطبيق مستخدم ' + mbTxt(e.usage) + ' من ' + mbTxt(e.quota);
        }).catch(function () {});
      }
    });
  }
  function keyFor(s, a) { return st.reciter + ':' + s + ':' + a; }
  function curSurah() {
    if (!P_REFS || !P_REFS.length) return null;
    return P_REFS[P_IDX] ? P_REFS[P_IDX].s : P_REFS[0].s;
  }
  function updateDlBtn() {
    var b = document.getElementById('pdl');
    if (!b) return;
    var s = curSurah();
    if (!s) return;
    var total = SURAHS[s - 1].count, pre = st.reciter + ':' + s + ':';
    idbKeys().then(function (keys) {
      var have = 0;
      for (var i = 0; i < keys.length; i++) if (String(keys[i]).indexOf(pre) === 0) have++;
      b.textContent = have >= total ? '✓' : '⤓';
      b.classList.toggle('on', have >= total);
      b.setAttribute('title', have >= total ? 'محفوظة — اضغط للحذف' : 'تحميل تلاوة السورة للاستماع دون إنترنت');
    });
  }
  var DL_RUN = false;
  // ---------- قياس الحجم الحقيقي قبل أي تنزيل ----------
  function headLen(url, cb) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : null;
    var opt = { method: 'HEAD', cache: 'no-store' };
    if (ctrl) opt.signal = ctrl.signal;
    fetch(url, opt).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) { cb(null); return; }
      var n = +(r.headers.get('content-length') || 0);
      cb(n > 0 ? n : null);
    }).catch(function () { if (timer) clearTimeout(timer); cb(null); });
  }
  function measureUrls(urls, onTick, cb) {
    var n = urls.length, i = 0, active = 0, finished = 0, total = 0, unknown = 0, MAX = 6;
    if (!n) { cb({ total: 0, unknown: 0, n: 0 }); return; }
    function launch() {
      while (active < MAX && i < n) {
        (function (u) {
          active++;
          headLen(u, function (len) {
            active--; finished++;
            if (len) total += len; else unknown++;
            if (onTick) onTick(finished, n);
            if (finished === n) cb({ total: total, unknown: unknown, n: n });
            else launch();
          });
        })(urls[i++]);
      }
    }
    launch();
  }
  function audioUrls(rec, s, list) {
    var out = [];
    for (var i = 0; i < list.length; i++) out.push('https://everyayah.com/data/' + rec + '/' + pad3(s) + pad3(list[i]) + '.mp3');
    return out;
  }
  function sizeLine(m) {
    if (!m.n) return 'مفيش ملفات محتاجة تنزيل.';
    var t = m.total ? mbTxt(m.total) : 'مش معروف';
    if (m.unknown && m.total) return 'الحجم المقاس من السيرفر (Content-Length): ' + t + ' — و' + num(m.unknown) + ' ملف السيرفر مابلّغش عن حجمه فالمجموع ده حد أدنى.';
    if (m.unknown && !m.total) return 'السيرفر مابلّغش عن حجم ' + num(m.unknown) + ' ملف، فالحجم مش معروف قبل التنزيل.';
    return 'الحجم المقاس من السيرفر (Content-Length): ' + t + '.';
  }
  function etaTxt(doneBytes, totalBytes, ms) {
    if (!totalBytes || !doneBytes || !ms || ms < 800) return '';
    var rate = doneBytes / (ms / 1000);
    if (!rate) return '';
    var left = Math.max(0, totalBytes - doneBytes) / rate;
    if (left < 1) return '';
    var m = Math.floor(left / 60), sec = Math.round(left % 60);
    return ' · تقدير متبقٍ ~' + (m ? num(m) + ' د ' : '') + num(sec) + ' ث';
  }

  function dlSurah(s, onProg, onDone) {
    if (DL_RUN) return false;
    DL_RUN = true;
    var rec = st.reciter, total = SURAHS[s - 1].count, pre = rec + ':' + s + ':';
    var done = 0, bytes = 0, fails = 0;
    idbKeys().then(function (keys) {
      var list = [];
      for (var a = 1; a <= total; a++) if (keys.indexOf(pre + a) < 0) list.push(a);
      var need = list.length;
      function finish() {
        DL_RUN = false;
        if (onDone) onDone(done, bytes, fails);
      }
      function next() {
        if (!list.length) { finish(); return; }
        var ay = list.shift();
        var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 30000) : null;
        fetch('https://everyayah.com/data/' + rec + '/' + pad3(s) + pad3(ay) + '.mp3', ctrl ? { signal: ctrl.signal } : {})
          .then(function (r) {
            if (!r.ok || !/audio|octet-stream/.test(r.headers.get('content-type') || '')) throw new Error('audio');
            return r.blob();
          }).then(function (b) {
            if (!b.size) throw new Error('empty');
            return idbPut(pre + ay, b).then(function (ok) {
              if (!ok) { fails += list.length + 1; list = []; return; }
              bytes += b.size; done++;
            });
          }).catch(function () { fails++; })
          .then(function () {
            if (timer) clearTimeout(timer);
            if (onProg) onProg(done, need, bytes, fails);
            setTimeout(next, 60);
          });
      }
      next();
    }).catch(function () {
      DL_RUN = false;
      if (onDone) onDone(done, bytes, fails + total);
    });
    return true;
  }
  function downloadSurah() {
    var s = curSurah();
    if (!s) return;
    if (DL_RUN) { toast('استنى التحميل الحالي يخلص'); return; }
    var total = SURAHS[s - 1].count, pre = st.reciter + ':' + s + ':';
    idbKeys().then(function (keys) {
      var mine = keys.filter(function (k) { return String(k).indexOf(pre) === 0; });
      if (mine.length >= total) {
        if (!confirm('حذف تلاوة سورة ' + SURAHS[s - 1].name + ' من الجهاز؟')) return;
        idbDel(mine).then(function () { setPInfo('اتحذفت تلاوة السورة'); updateDlBtn(); paintAudio(); });
        return;
      }
      var missing = [];
      for (var a = 1; a <= total; a++) if (keys.indexOf(pre + a) < 0) missing.push(a);
      setPInfo('بيقيس حجم ' + num(missing.length) + ' ملف من السيرفر…');
      measureUrls(audioUrls(st.reciter, s, missing), function (f, n) {
        setPInfo('بيقيس الحجم: ' + num(f) + '/' + num(n));
      }, function (m) {
        var msg = 'تحميل تلاوة سورة ' + SURAHS[s - 1].name + ' — ' + num(missing.length) + ' آية.\n' +
          sizeLine(m) + '\n' +
          'هتتحفظ على الجهاز وتشتغل من غير إنترنت بعد كده.\n' +
          'وقت التنزيل بيتحسب من سرعة النت عندك أثناء التحميل (تقدير، مش وعد).\n' +
          'نكمّل؟';
        if (!confirm(msg)) { setPInfo('اتلغى التحميل'); return; }
        var started = Date.now();
        setPInfo('بيبدأ التحميل…');
        dlSurah(s, function (done, need, bytes, fails) {
          var pct = m.total ? ' · ' + num(Math.round(bytes * 100 / m.total)) + '٪' : '';
          setPInfo('بيحمّل: ' + num(done) + '/' + num(need) + ' · ' + mbTxt(bytes) +
            (m.total ? ' من ' + mbTxt(m.total) : '') + pct +
            etaTxt(bytes, m.total, Date.now() - started) + (fails ? ' · فشل ' + num(fails) : ''));
        }, function (done, bytes, fails) {
          setPInfo('خلص التحميل: ' + num(done) + ' آية · ' + mbTxt(bytes) + (fails ? ' · ' + num(fails) + ' فشلت' : ' · محفوظة على الجهاز'));
          updateDlBtn(); paintAudio();
        });
        if (!started) { setPInfo('فيه تحميل شغال بالفعل، استنى يخلص.'); }
      });
    });
  }
  function playSurahWhole(s) {
    if (!s || s < 1 || s > 114) { setPlayIcon(false); setPInfo('انتهت'); return; }
    var prev = document.querySelector('.aya.playing, .num.playing');
    if (prev) prev.classList.remove('playing');
    setPInfo('سورة ' + SURAHS[s - 1].name + ' · ' + recName() + ' · سورة كاملة — من الإنترنت');
    if (AU && !AU.paused) { try { AU.pause(); } catch (e) {} }
    AU.__surah = s;
    AU.src = surahUrl(s);
    var pr = AU.play();
    if (pr && pr.catch) pr.catch(function () { setPInfo('اضغط ▶ للتشغيل'); });
  }
  function curSurah() {
    if (AU && AU.__surah) return AU.__surah;
    if (P_REFS && P_REFS[P_IDX]) return P_REFS[P_IDX].s;
    return 1;
  }
  function mkAudio() {
    var a = new Audio();
    a.preload = 'auto';
    a.addEventListener('play', function () { setPlayIcon(true); });
    a.addEventListener('pause', function () { setPlayIcon(false); });
    a.addEventListener('error', function () { setPInfo('تعذّر تحميل الصوت — تأكد من الاتصال'); });
    a.addEventListener('timeupdate', function () {
      var f = document.getElementById('pfill');
      if (f && a.duration) f.style.width = Math.min(100, (a.currentTime / a.duration) * 100) + '%';
    });
    a.addEventListener('ended', function () {
      if (st.repeat) { a.currentTime = 0; a.play().catch(function () {}); return; }
      if (surahMode()) { var n = curSurah() + 1; if (n <= 114) playSurahWhole(n); else { setPlayIcon(false); setPInfo('انتهت'); } return; }
      playAt(P_IDX + 1);
    });
    return a;
  }
  function preload(i) {
    if (navigator.onLine === false || !P_REFS || i >= P_REFS.length) { CACHE = null; return; }
    try {
      CACHE = mkAudio();
      CACHE.src = audioUrl(P_REFS[i].s, P_REFS[i].a);
      CACHE.load();
    } catch (e) { CACHE = null; }
  }
  function setupPlayer(refs, focusA) {
    P_REFS = refs;
    P_IDX = 0;
    if (focusA) {
      for (var i = 0; i < refs.length; i++) if (refs[i].a === focusA) { P_IDX = i; break; }
    }
    if (!AU) AU = mkAudio();
    var precB = document.getElementById('precBtn');
    if (precB) precB.onclick = function () { go('#/reciters'); };
    var pp = document.getElementById('pplay');
    if (pp) pp.onclick = function () {
      if (AU.paused) playAt(AU.src ? P_IDX : P_IDX);
      else AU.pause();
    };
    var pn = document.getElementById('pnext');
    if (pn) pn.onclick = function () {
      if (surahMode()) { var n = curSurah() + 1; if (n <= 114) playSurahWhole(n); return; }
      playAt(P_IDX + 1);
    };
    var pv = document.getElementById('pprev');
    if (pv) pv.onclick = function () {
      if (surahMode()) { var n = curSurah() - 1; if (n >= 1) playSurahWhole(n); return; }
      playAt(P_IDX - 1);
    };
    var pmode = document.getElementById('pmode');
    if (pmode) pmode.onclick = function () {
      st.pmode = document.querySelector('.mushaf') ? 'text' : 'page';
      set('pmode', st.pmode);
      route();
    };
    var pdl = document.getElementById('pdl');
    if (pdl) pdl.onclick = downloadSurah;
    var pr = document.getElementById('prep');
    if (pr) pr.onclick = function () {
      st.repeat = !st.repeat; set('repeat', st.repeat);
      pr.classList.toggle('on', !!st.repeat);
    };
    var pg = document.getElementById('pprog');
    if (pg) pg.onclick = function (e) {
      if (!AU.duration) return;
      var rect = pg.getBoundingClientRect();
      var ratio = (e.clientX - rect.left) / rect.width;
      AU.currentTime = Math.max(0, Math.min(AU.duration, ratio * AU.duration));
    };
    setPlayIcon(false);
    var pdl2 = document.getElementById('pdl');
    if (pdl2) pdl2.style.display = surahMode() ? 'none' : '';
    if (surahMode()) setPInfo('القارئ: ' + recName() + ' · سورة كاملة من الإنترنت');
    else setPInfo('⤓ بيحمّل السورة على الجهاز للاستماع بدون إنترنت');
    if (!surahMode()) updateDlBtn();
  }
  function setPlayIcon(on) {
    var b = document.getElementById('pplay');
    if (b) { b.textContent = on ? '❚❚' : '▶'; b.setAttribute('aria-label', on ? 'إيقاف مؤقت' : 'تشغيل'); }
  }
  function setPInfo(t) {
    var el = document.getElementById('pinfo');
    if (el) el.textContent = t;
  }
  function markPlaying(s, a) {
    var prev = document.querySelector('.aya.playing, .num.playing');
    if (prev) prev.classList.remove('playing');
    var el = document.getElementById('a' + s + '_' + a);
    if (el) {
      el.classList.add('playing');
      var y = el.getBoundingClientRect().top + window.pageYOffset - 140;
      if (Math.abs(window.pageYOffset - y) > 80) window.scrollTo(0, Math.max(0, y));
    }
  }
  function playAt(i) {
    if (!P_REFS || !P_REFS.length) return;
    if (surahMode()) { playSurahWhole(P_REFS[i].s); return; }
    if (i < 0) i = 0;
    if (i >= P_REFS.length) { AU.pause(); setPlayIcon(false); setPInfo('انتهت'); return; }
    P_IDX = i;
    var r = P_REFS[i];
    var url = audioUrl(r.s, r.a);
    markPlaying(r.s, r.a);
    setPInfo('سورة ' + SURAHS[r.s - 1].name + ' · آية ' + num(r.a));
    updateDlBtn();
    idbGet(keyFor(r.s, r.a)).then(function (blob) {
      if (blob) {
        if (AU.__obj) URL.revokeObjectURL(AU.__obj);
        AU.__obj = URL.createObjectURL(blob);
        AU.src = AU.__obj;
        setPInfo('سورة ' + SURAHS[r.s - 1].name + ' · آية ' + num(r.a) + ' · من الجهاز');
      } else if (CACHE && CACHE.src && CACHE.src.indexOf(url) >= 0) {
        AU.pause();
        AU = CACHE;
        CACHE = null;
        setPlayIcon(true);
      } else {
        AU.src = url;
      }
      var p = AU.play();
      if (p && p.catch) p.catch(function () { setPInfo('اضغط ▶ للتشغيل'); });
      preload(i + 1);
    });
  }

  // ---------- بطاقة الآية ----------
  // ---------- التفسير والترجمة ----------
  function tfKey(ed, s, a) { return 'tafsir:' + ed + ':' + s + ':' + a; }
  function tfSurahKey(ed, s) { return 'tafsirS:' + ed + ':' + s; }

  function openTafsir(s, a, forceEd) {
    var ed = forceEd || st.tafsir || 'ar-tafsir-muyassar';
    if (!SOURCES.some(function (t) { return t.id === ed; })) ed = 'ar-tafsir-muyassar';
    var cur = srcOf(ed);
    var body = null, dl = null, suKey = tfSurahKey(ed, s), name = SURAHS[s - 1].name;

    function pickHtml() {
      var groups = [['tf', 'تفسير عربي'], ['wf', 'معاني الكلمات'], ['tr', 'ترجمة إنجليزية']];
      var out = '';
      groups.forEach(function (g) {
        var list = SOURCES.filter(function (t) { return t.grp === g[0]; });
        if (!list.length) return;
        out += '<div class="tf-gname">' + g[1] + ' (' + num(list.length) + ')</div>';
        list.forEach(function (t) {
          out += '<button class="tf-row' + (t.id === ed ? ' on' : '') + '" data-ed="' + t.id + '">' +
            '<span class="tf-rn"><b>' + esc(t.label) + '</b><i>' + esc(t.bk || '') + '</i></span></button>';
        });
      });
      return out;
    }
    var nTf = SOURCES.filter(function (t) { return t.grp === 'tf'; }).length;
    var nTr = SOURCES.filter(function (t) { return t.grp === 'tr'; }).length;

    sheet.innerHTML = '<div class="sheet-in tall">' +
      '<div class="sh-grab"></div>' +
      '<div class="sh-h"><b>' + (ed === 'al-muyassar-fi-al-gharib' ? 'معاني الكلمات' : cur.grp === 'tr' ? 'ترجمة' : 'تفسير') + ' · سورة ' + esc(name) + '</b><span>آية ' + num(a) + '</span></div>' +
      '<div class="tf-top"><button class="tf-pickbtn" id="tfPick"><span>' +
        (cur.grp === 'tr' ? 'ترجمة: ' : cur.grp === 'wf' ? 'معاني: ' : 'تفسير: ') + esc(cur.label) +
        '</span><i>▾</i></button><span class="tf-cnt">' + num(nTf) + ' تفسير · ' + num(nTr) + ' ترجمة</span></div>' +
      '<div class="tf-panel" id="tfPanel" hidden>' +
        '<div class="searchbar"><input id="tfQ" type="search" placeholder="دوّر على تفسير أو مترجم" autocomplete="off" spellcheck="false"></div>' +
        '<div class="tf-list" id="tfList">' + pickHtml() + '</div>' +
      '</div>' +
      '<div class="tf-bar"><button class="tf-dl" id="tfDl">⤓ ' + (cur.grp === 'tr' ? 'ترجمة' : 'تفسير') + ' السورة</button></div>' +
      '<div class="tf-body' + (cur.grp === 'tr' ? ' ltr' : '') + '" id="tfBody">بيحمّل…</div>' +
      '<div class="tf-src">' + (cur.grp === 'tr'
        ? 'المصدر: fawazahmed0/quran-api (Unlicense · ملك عام) عبر jsDelivr'
        : 'المصدر: spa5k/tafsir_api (رخصة MIT) عبر ' + (cur.raw ? 'GitHub مباشرة' : 'jsDelivr')) +
      ' · الكتاب والمؤلف من فهرس المصدر · أول فتحة تحتاج إنترنت وبعدها محفوظ على الجهاز</div>' +
      '</div>';
    sheet.classList.add('on');
    body = document.getElementById('tfBody');
    dl = document.getElementById('tfDl');

    function paintDl(have) {
      dl.textContent = (have ? '✓ ' : '⤓ ') + (cur.grp === 'tr' ? 'ترجمة' : 'تفسير') + ' السورة' + (have ? ' محفوظة' : '');
      dl.classList.toggle('on', !!have);
    }
    function show(txt) { body.textContent = txt; }

    idbGet(suKey).then(function (su) { paintDl(su && su.map); });

    dl.addEventListener('click', function () {
      idbGet(suKey).then(function (su) {
        if (su && su.map) {
          if (!confirm('حذف ' + cur.label + ' لسورة ' + name + ' من الجهاز؟')) return;
          idbDel([suKey]).then(function () { paintDl(false); toast('اتحذف من الجهاز'); });
          return;
        }
        dl.disabled = true; dl.textContent = 'بيجيب البيانات…';
        var url = cur.api === 'faw' ? trSurahUrl(cur.id, s) : tfSurahUrl2(cur, s);
        var alt = cur.api === 'faw'
          ? 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/' + cur.id + '/' + s + '.json'
          : tfSurahAlt(cur, s);
        function grab(u) {
          return fetch(u).then(function (r) {
            if (!r.ok) throw new Error('http');
            return r.text();
          });
        }
        grab(url).catch(function () { return grab(alt); }).then(function (raw) {
          var bytes = 0;
          try { bytes = new Blob([raw]).size; } catch (e) { bytes = raw.length; }
          if (!confirm('تنزيل ' + cur.label + ' لسورة ' + name + ' كاملة.\nالحجم: ' + sizeTxt(bytes) + '.\nهيتحفظ على الجهاز ويشتغل من غير إنترنت بعد كده.\nنكمّل؟')) {
            dl.disabled = false; paintDl(false);
            dl.textContent = '⤓ ' + (cur.grp === 'tr' ? 'ترجمة' : 'تفسير') + ' السورة';
            return;
          }
          dl.textContent = 'بيحفظ…';
          var j = JSON.parse(raw), map = {}, n = 0;
          if (cur.api === 'faw') {
            (j.chapter || []).forEach(function (x) { if (x && x.verse && x.text) { map[x.verse] = String(x.text); n++; } });
          } else {
            (j || []).forEach(function (x) { if (x && x.ayah && x.text) { map[x.ayah] = String(x.text); n++; } });
          }
          if (!n) throw new Error('empty');
          return idbPut(suKey, { map: map }).then(function () {
            paintDl(true); dl.disabled = false;
            toast('اتحفظ (' + num(n) + ' آية · ' + sizeTxt(bytes) + ')');
            if (map[a]) show(map[a]);
          });
        }).catch(function () {
          dl.disabled = false; paintDl(false);
          dl.textContent = '⤓ ' + (cur.grp === 'tr' ? 'ترجمة' : 'تفسير') + ' السورة';
          toast('تعذّر التنزيل — جرّب تاني');
        });
      });
    });

    var pickBtn = document.getElementById('tfPick'), tfPanel = document.getElementById('tfPanel'), tfQ = document.getElementById('tfQ');
    if (pickBtn && tfPanel) pickBtn.onclick = function () {
      tfPanel.hidden = !tfPanel.hidden;
      if (!tfPanel.hidden && tfQ) tfQ.focus();
    };
    if (tfQ && tfPanel) tfQ.oninput = function () {
      var v = (tfQ.value || '').trim();
      var rows = tfPanel.querySelectorAll('.tf-row');
      for (var i = 0; i < rows.length; i++) rows[i].style.display = (!v || (rows[i].textContent || '').indexOf(v) > -1) ? '' : 'none';
    };
    if (tfPanel) tfPanel.addEventListener('click', function (e) {
      var b = e.target.closest('.tf-row');
      if (!b) return;
      st.tafsir = b.getAttribute('data-ed'); set('tafsir', st.tafsir);
      openTafsir(s, a);
    });

    idbGet(tfKey(ed, s, a)).then(function (hit) {
      if (hit && hit.text) return hit.text;
      return idbGet(suKey).then(function (su) {
        if (su && su.map && su.map[a]) return su.map[a];
        var url = cur.api === 'faw' ? trUrl(cur.id, s, a) : tfAyahUrl(cur, s, a);
        var altA = cur.api === 'faw' ? url : tfAyahAlt(cur, s, a);
        function grabA(u) {
          return fetch(u).then(function (r) {
            if (!r.ok) throw new Error('http');
            return r.json();
          });
        }
        return grabA(url).catch(function () { return grabA(altA); }).then(function (j) {
          var txt = (j && j.text) ? String(j.text) : '';
          if (!txt) return 'غير متوفر في هذا التفسير لهذه الآية.';
          idbPut(tfKey(ed, s, a), { text: txt });
          return txt;
        });
      });
    }).then(function (txt) { show(txt); })
      .catch(function () { show('تعذّر التحميل — محتاج إنترنت أول مرة.'); });
  }


  // ---------- صورة الآية للمشاركة ----------
  function drawAyahCanvas(s, a) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    g.fillStyle = '#f7f2e7'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#1f5c3a'; g.lineWidth = 5;
    g.strokeRect(46, 46, W - 92, H - 92);
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';

    var text = disp(s, a);
    var maxW = W - 210;
    var sizes = [56, 48, 42, 36, 30, 26];
    var chosen = null;
    for (var k = 0; k < sizes.length; k++) {
      var fs = sizes[k];
      g.font = fs + 'px "Noto Naskh Arabic", serif';
      var words = text.split(/\s+/), lines = [], line = '';
      for (var i = 0; i < words.length; i++) {
        var test = line ? line + ' ' + words[i] : words[i];
        if (g.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
        else line = test;
      }
      if (line) lines.push(line);
      var lh = Math.round(fs * 1.85);
      if (lines.length * lh <= H - 420) { chosen = { fs: fs, lines: lines, lh: lh }; break; }
    }
    if (!chosen) {
      chosen = { fs: 26, lines: [text.slice(0, 400)], lh: 48 };
    }

    g.font = chosen.fs + 'px "Noto Naskh Arabic", serif';
    g.fillStyle = '#141414';
    var totalH = chosen.lines.length * chosen.lh;
    var startY = H / 2 - totalH / 2 + chosen.fs;
    for (var j = 0; j < chosen.lines.length; j++) {
      g.fillText(chosen.lines[j], W / 2, startY + j * chosen.lh);
    }
    g.font = '34px "Noto Naskh Arabic", serif';
    g.fillStyle = '#1f5c3a';
    g.fillText('سورة ' + SURAHS[s - 1].name + ' · آية ' + num(a), W / 2, startY + totalH + 70);
    g.font = '26px "Noto Naskh Arabic", serif';
    g.fillStyle = '#8a8577';
    g.fillText('آية · AYAH', W / 2, H - 92);
    g.font = '18px "Noto Naskh Arabic", serif';
    g.fillText('النص: مشروع تنزيل (tanzil.net)', W / 2, H - 60);
    return cv;
  }

  function openShareImage(s, a) {
    sheet.innerHTML = '<div class="sheet-in tall">' +
      '<div class="sh-grab"></div>' +
      '<div class="sh-h"><b>صورة الآية</b><span>سورة ' + esc(SURAHS[s - 1].name) + ' · آية ' + num(a) + '</span></div>' +
      '<div class="imgwrap" id="imgWrap">بيتجهّز…</div>' +
      '<div class="sh-b"><button class="sb" id="imgSave">⤓ حفظ الصورة</button>' +
      '<button class="sb" id="imgShare">↗ مشاركة</button></div></div>';
    sheet.classList.add('on');

    var wrap = document.getElementById('imgWrap');
    var cv = null;
    document.fonts.load('56px "Noto Naskh Arabic"').then(function () {
      cv = drawAyahCanvas(s, a);
      var url = cv.toDataURL('image/png');
      wrap.innerHTML = '<img alt="صورة الآية" src="' + url + '">';
    }).catch(function () {
      cv = drawAyahCanvas(s, a);
      wrap.innerHTML = '<img alt="صورة الآية" src="' + cv.toDataURL('image/png') + '">';
    });

    document.getElementById('imgSave').addEventListener('click', function () {
      if (!cv) { toast('لسه بتتجهّز'); return; }
      cv.toBlob(function (blob) {
        if (!blob) { toast('تعذّر إنشاء الصورة'); return; }
        var u = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = u; link.download = 'ayah-' + s + '-' + a + '.png';
        document.body.appendChild(link); link.click();
        document.body.removeChild(link);
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        toast('اتحفظت الصورة');
      }, 'image/png');
    });

    document.getElementById('imgShare').addEventListener('click', function () {
      if (!cv) { toast('لسه بتتجهّز'); return; }
      cv.toBlob(function (blob) {
        if (!blob) { toast('تعذّر إنشاء الصورة'); return; }
        var file = new File([blob], 'ayah-' + s + '-' + a + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({
            files: [file],
            title: 'سورة ' + SURAHS[s - 1].name + ' · آية ' + a
          }).catch(function () {});
        } else {
          toast('المشاركة مش متاحة هنا — استخدم «حفظ الصورة»');
        }
      }, 'image/png');
    });
  }

  function openNote(s, a) {
    var k = s + ':' + a;
    var cur = (st.notes && st.notes[k]) || '';
    sheet.innerHTML = '<div class="sheet-in">' +
      '<div class="sh-grab"></div>' +
      '<div class="sh-h"><b>ملاحظة · سورة ' + esc(SURAHS[s - 1].name) + '</b><span>آية ' + num(a) + '</span></div>' +
      '<div class="sh-t note-t">' + esc(disp(s, a)) + '</div>' +
      '<textarea id="noteBox" class="note-box" placeholder="اكتب ملاحظتك على الآية…">' + esc(cur) + '</textarea>' +
      '<div class="sh-b"><button class="sb" id="noteSave">حفظ</button>' +
      '<button class="sb" id="noteDel">حذف</button></div></div>';
    sheet.classList.add('on');
    document.getElementById('noteSave').addEventListener('click', function () {
      var v = document.getElementById('noteBox').value.trim();
      if (v) { st.notes[k] = v; } else { delete st.notes[k]; }
      set('notes', st.notes);
      closeSheet();
      toast(v ? 'اتحفظت الملاحظة' : 'اتحذفت الملاحظة');
    });
    document.getElementById('noteDel').addEventListener('click', function () {
      delete st.notes[k]; set('notes', st.notes);
      closeSheet();
      toast('اتحذفت الملاحظة');
    });
  }

  function openSheet(s, a) {
    var marked = isMarked(s, a);
    sheet.innerHTML = '<div class="sheet-in">' +
      '<div class="sh-grab"></div>' +
      '<div class="sh-h"><b>سورة ' + esc(SURAHS[s - 1].name) + '</b><span>آية ' + num(a) + ' · الجزء ' + num(juzOf(s, a)) + ' · صفحة ' + num(pageOf(s, a)) + '</span></div>' +
      '<div class="sh-t">' + esc(disp(s, a)) + '</div>' +
      '<div class="sh-b">' +
      '<button class="sb" data-act="mark">' + (marked ? '✕ إزالة العلامة' : '⌑ علامة') + '</button>' +
      '<button class="sb" data-act="copy">⧉ نسخ</button>' +
      '<button class="sb" data-act="tafsir">📖 تفسير</button>' +
      '<button class="sb" data-act="words">معاني الكلمات</button>' +
      '<button class="sb" data-act="note">✎ ملاحظة</button>' +
      '<button class="sb" data-act="sim">◈ متشابهات</button>' +
      '<button class="sb" data-act="img">⤴ صورة</button>' +
      '<button class="sb" data-act="page">▤ الصفحة</button>' +
      '</div></div>';
    sheet.classList.add('on');
    sheet.querySelector('.sh-b').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'mark') {
        var added = toggleMark(s, a);
        var el = document.getElementById('a' + s + '_' + a);
        if (el) el.classList.toggle('marked', added);
        closeSheet();
        toast(added ? 'أُضيفت علامة' : 'أُزيلت العلامة');
      } else if (act === 'copy') {
        var txt = disp(s, a) + ' — سورة ' + SURAHS[s - 1].name + '، آية ' + a;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { toast('تم النسخ'); }, function () { toast('تعذّر النسخ'); });
        } else {
          var ta = document.createElement('textarea');
          ta.value = txt; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); toast('تم النسخ'); } catch (err) { toast('تعذّر النسخ'); }
          document.body.removeChild(ta);
        }
        closeSheet();
      } else if (act === 'img') {
        openShareImage(s, a);
      } else if (act === 'sim') {
        openSimilar(s, a);
      } else if (act === 'note') {
        openNote(s, a);
      } else if (act === 'tafsir') {
        openTafsir(s, a);
      } else if (act === 'words') {
        openTafsir(s, a, 'al-muyassar-fi-al-gharib');
      } else if (act === 'page') {
        closeSheet();
        go('#/p/' + pageOf(s, a));
      }
    });
  }
  function openJump(prefS) {
    var opts = SURAHS.map(function (S) {
      return '<option value="' + S.n + '"' + (prefS === S.n ? ' selected' : '') + '>' + num(S.n) + ' — ' + esc(S.name) + '</option>';
    }).join('');
    sheet.innerHTML = '<div class="sheet-in">' +
      '<div class="sh-grab"></div>' +
      '<div class="sh-h"><b>انتقل إلى</b><span>آية محددة، أو صفحة، أو جزء</span></div>' +
      '<div class="jrow"><select id="jSura">' + opts + '</select>' +
      '<input id="jAya" type="number" inputmode="numeric" min="1" placeholder="رقم الآية">' +
      '<button class="jgo" id="jGoAya">آية</button></div>' +
      '<div class="jrow"><input id="jPage" type="number" inputmode="numeric" min="1" max="604" placeholder="صفحة ١ – ٦٠٤">' +
      '<button class="jgo" id="jGoPage">صفحة</button></div>' +
      '<div class="jrow"><input id="jJuz" type="number" inputmode="numeric" min="1" max="30" placeholder="جزء ١ – ٣٠">' +
      '<button class="jgo" id="jGoJuz">جزء</button></div>' +
      '<div class="jhint">تقدر تكتب «٢:٢٥٥» في البحث كمان.</div>' +
      '</div>';
    sheet.classList.add('on');
    var sura = document.getElementById('jSura');
    document.getElementById('jGoAya').onclick = function () {
      var s = +sura.value, av = parseInt(document.getElementById('jAya').value, 10);
      if (!av || av < 1 || av > SURAHS[s - 1].count) { toast('رقم الآية غير صحيح (١ – ' + num(SURAHS[s - 1].count) + ')'); return; }
      closeSheet(); go('#/s/' + s + '/' + av);
    };
    document.getElementById('jGoPage').onclick = function () {
      var p = parseInt(document.getElementById('jPage').value, 10);
      if (!p || p < 1 || p > 604) { toast('رقم الصفحة من ١ إلى ٦٠٤'); return; }
      closeSheet(); go('#/p/' + p);
    };
    document.getElementById('jGoJuz').onclick = function () {
      var j = parseInt(document.getElementById('jJuz').value, 10);
      if (!j || j < 1 || j > 30) { toast('رقم الجزء من ١ إلى ٣٠'); return; }
      closeSheet(); go('#/j/' + j);
    };
  }

  function closeSheet() { sheet.classList.remove('on'); }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });

  // ---------- ربط ----------
  function bindHome() {
    var jb = document.getElementById('jumpBtn');
    if (jb) jb.onclick = function () { openJump(null); };
    var seg = document.getElementById('homeSeg');
    if (seg) seg.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      st._homeTab = b.getAttribute('data-tab');
      app.innerHTML = homeView();
      bindHome();
    });
  }

  function bindSearch(q) {
    var input = document.getElementById('q');
    var clear = document.getElementById('qclear');
    var t = null;
    if (input) {
      input.addEventListener('input', function () {
        clearTimeout(t);
        var v = input.value;
        t = setTimeout(function () { runSearch(v); }, 160);
      });
      if (q) runSearch(q);
      setTimeout(function () { input.focus(); }, 60);
    }
    if (clear) clear.onclick = function () { input.value = ''; runSearch(''); input.focus(); };
  }

  function bindSettings() {
    app.querySelectorAll('[data-theme-set]').forEach(function (b) {
      b.onclick = function () {
        st.theme = b.getAttribute('data-theme-set'); set('theme', st.theme);
        applyTheme();
        app.querySelectorAll('[data-theme-set]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    app.querySelectorAll('[data-line-set]').forEach(function (b) {
      b.onclick = function () {
        st.line = +b.getAttribute('data-line-set'); set('line', st.line); applyTheme();
        app.querySelectorAll('[data-line-set]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    app.querySelectorAll('[data-mode-set]').forEach(function (b) {
      b.onclick = function () {
        st.mode = b.getAttribute('data-mode-set'); set('mode', st.mode);
        app.querySelectorAll('[data-mode-set]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    var be = document.getElementById('bkExport'), bi = document.getElementById('bkImport'), bf = document.getElementById('bkFile');
    if (be) be.onclick = exportBackup;
    if (bi && bf) {
      bi.onclick = function () { bf.click(); };
      bf.onchange = function () { if (bf.files && bf.files[0]) importBackup(bf.files[0]); };
    }
    var dlStat = document.getElementById('dlStat');
    if (dlStat) {
      paintAudio();
      document.getElementById('dlRec').onchange = function () {
        st.reciter = this.value; set('reciter', st.reciter); paintAudio();
      };
      var dgo = document.getElementById('dlGo');
      if (dgo) dgo.onclick = function () {
        if (DL_RUN) { toast('استنى التحميل الحالي يخلص'); return; }
        var s = +document.getElementById('dlSura').value;
        var total = SURAHS[s - 1].count, pre = st.reciter + ':' + s + ':';
        var prog = document.getElementById('dlProg');
        idbKeys().then(function (keys) {
          var mine = keys.filter(function (k) { return String(k).indexOf(pre) === 0; });
          if (mine.length >= total) { if (prog) prog.textContent = 'السورة محفوظة بالفعل على الجهاز.'; return; }
          var missing = [];
          for (var a2 = 1; a2 <= total; a2++) if (keys.indexOf(pre + a2) < 0) missing.push(a2);
          if (prog) prog.textContent = 'بيقيس حجم ' + num(missing.length) + ' ملف من السيرفر…';
          measureUrls(audioUrls(st.reciter, s, missing), function (f, n) {
            if (prog) prog.textContent = 'بيقيس الحجم: ' + num(f) + '/' + num(n);
          }, function (mm) {
          if (!confirm('تنزيل تلاوة سورة ' + SURAHS[s - 1].name + ' — ' + num(missing.length) + ' آية.\n' + sizeLine(mm) + '\nهتتحفظ على الجهاز وتشتغل من غير إنترنت.\nنكمّل؟')) {
            if (prog) prog.textContent = 'اتلغى التنزيل';
            return;
          }
          if (prog) prog.textContent = 'بيبدأ التحميل…';
          dgo.disabled = true;
          var t0 = Date.now();
          var started = dlSurah(s, function (done, need, bytes, fails) {
            var pct = mm.total ? ' · ' + num(Math.round(bytes * 100 / mm.total)) + '٪' : '';
            if (prog) prog.textContent = 'بيحمّل: ' + num(done) + '/' + num(need) + ' · ' + mbTxt(bytes) +
              (mm.total ? ' من ' + mbTxt(mm.total) : '') + pct + etaTxt(bytes, mm.total, Date.now() - t0) + (fails ? ' · فشل ' + num(fails) : '');
          }, function (done, bytes, fails) {
            dgo.disabled = false;
            if (prog) prog.textContent = fails
              ? 'خلص: ' + num(done) + ' آية · ' + mbTxt(bytes) + ' · ' + num(fails) + ' فشلت — راجع الاتصال والمساحة المتاحة وأعد المحاولة'
              : 'خلص: السورة اتحفظت على الجهاز · ' + mbTxt(bytes);
            paintAudio();
          });
          if (!started) { dgo.disabled = false; if (prog) prog.textContent = 'فيه تحميل شغال بالفعل، استنى يخلص.'; }
          });
        });
      };
      var dlist = document.getElementById('dlList');
      if (dlist) dlist.addEventListener('click', function (e) {
        var b = e.target.closest('[data-del]');
        if (!b) return;
        if (DL_RUN) { toast('استنى التحميل الحالي يخلص'); return; }
        var s = +b.getAttribute('data-del');
        if (!confirm('حذف تلاوة سورة ' + SURAHS[s - 1].name + ' من الجهاز؟')) return;
        idbAll().then(function (rows) {
          var pre = st.reciter + ':' + s + ':';
          var keys = rows.filter(function (r) { return r.k.indexOf(pre) === 0; }).map(function (r) { return r.k; });
          idbDel(keys).then(function () { paintAudio(); toast('اتحذفت تلاوة السورة'); });
        });
      });
      var dclr = document.getElementById('dlClear');
      if (dclr) dclr.onclick = function () {
        if (DL_RUN) { toast('استنى التحميل الحالي يخلص'); return; }
        idbAll().then(function (rows) {
          var keys = rows.filter(function (r) { return isAudioKey(r.k); }).map(function (r) { return r.k; });
          if (!keys.length) { toast('مفيش تلاوات محفوظة'); return; }
          if (!confirm('مسح ' + num(keys.length) + ' ملف صوت من الجهاز؟')) return;
          idbDel(keys).then(function () { paintAudio(); updateDlBtn(); toast('اتمسحت التلاوات'); });
        });
      };
    }
    var minus = document.getElementById('minus'), plus = document.getElementById('plus');
    function applySize() {
      st.size = Math.max(0, Math.min(SIZES.length - 1, st.size));
      set('size', st.size); applyTheme();
      var lbl = app.querySelector('.szlbl');
      if (lbl) lbl.textContent = ['صغير', 'عادي', 'مريح', 'كبير', 'كبير جدًا'][st.size];
    }
    if (minus) minus.onclick = function () { st.size--; applySize(); };
    if (plus) plus.onclick = function () { st.size++; applySize(); };
  }

  // ---------- نسخة احتياطية محلية ----------
  function exportBackup() {
    var data = {
      app: 'AYAH', version: 1, exported_at: new Date().toISOString(),
      last: st.last, marks: st.marks,
      settings: { theme: st.theme, size: st.size, line: st.line, mode: st.mode }
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var el = document.createElement('a');
    el.href = url;
    el.download = 'ayah-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(el);
    el.click();
    el.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    toast('تم تنزيل النسخة');
  }

  function importBackup(file) {
    var r = new FileReader();
    r.onload = function () {
      var d;
      try { d = JSON.parse(String(r.result)); } catch (e) { toast('الملف غير صالح'); return; }
      if (!d || typeof d !== 'object') { toast('الملف غير صالح'); return; }
      var n = 0;
      if (Array.isArray(d.marks)) {
        st.marks = d.marks.filter(function (m) { return m && m.s >= 1 && m.s <= 114 && m.a >= 1 && m.a <= SURAHS[m.s - 1].count; })
          .map(function (m) { return { s: m.s, a: m.a, t: m.t || Date.now() }; });
        set('marks', st.marks); n++;
      }
      if (d.last && d.last.s >= 1 && d.last.s <= 114 && d.last.a >= 1 && d.last.a <= SURAHS[d.last.s - 1].count) {
        st.last = { s: d.last.s, a: d.last.a }; set('last', st.last); n++;
      }
      if (d.settings) {
        var g = d.settings;
        if (g.theme) { st.theme = g.theme; set('theme', st.theme); }
        if (typeof g.size === 'number') { st.size = Math.max(0, Math.min(SIZES.length - 1, g.size)); set('size', st.size); }
        if (typeof g.line === 'number') { st.line = Math.max(0, Math.min(LINES.length - 1, g.line)); set('line', st.line); }
        if (g.mode) { st.mode = g.mode; set('mode', st.mode); }
        n++;
      }
      if (!n) { toast('لا توجد بيانات في الملف'); return; }
      applyTheme();
      toast('تم استيراد النسخة');
      route();
    };
    r.readAsText(file);
  }

  // ---------- تشغيل ----------
  applyTheme();
  window.addEventListener('hashchange', route);
  route();

  setTimeout(function () {
    var sp = document.getElementById('splash');
    if (sp) { sp.classList.add('off'); setTimeout(function () { sp.remove(); }, 420); }
  }, 420);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
