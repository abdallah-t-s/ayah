// فحص سريع للتطبيق قبل أي نشر: بيفتح الصفحات الأساسية في Chrome محلي
// وبيتأكد إن مفيش أخطاء JS وإن العناصر المهمة ظهرت.
// الاستخدام:  node test/smoke.mjs [port]
import fs from 'node:fs';

const PORT = process.argv[2] || '8123';
const BASE = process.env.AYAH_BASE || `http://127.0.0.1:${PORT}/index.html`;
const CDP = 'http://127.0.0.1:9222';

const tab = await (await fetch(`${CDP}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let seq = 0;
const waiting = new Map();
const errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') {
    errors.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text);
  }
});
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((r) => waiting.set(id, r));
};
const ev = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  const rr = res.result?.result;
  if (rr?.subtype === 'error') throw new Error(rr.description);
  return rr?.value;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 6000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await ev(fn); if (v) return v; await wait(150); }
  return null;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });

await send('Page.navigate', { url: BASE + '#/' });
await wait(2500);
await ev('localStorage.clear()');
await send('Page.navigate', { url: BASE + '#/' });
await wait(2500);

check('home', await until(`!!document.querySelector('.hero')`));
check('tabs', (await ev(`document.querySelectorAll('#tabs a').length`)) === 5, '5 tabs');

// reader + flow view
await ev(`location.hash='#/s/2/255'`); await wait(1200);
check('reader-ayah', await until(`!!document.getElementById('a2_255')`));

// mushaf page view (604 pages, printed line breaks)
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
await ev(`location.hash='#/p/469'`); await wait(2200);
const msLines = await ev(`document.querySelectorAll('.ms-l').length`);
check('mushaf-15-lines', msLines === 15, 'lines=' + msLines);
const msHead = await ev(`(document.querySelector('.ms-h')||{}).innerText||''`);
check('mushaf-header', /الجزء/.test(msHead) && /الحزب/.test(msHead) && /سورة/.test(msHead), msHead.replace(/\n/g, ' | ').slice(0, 70));
const msPage = await ev(`(document.querySelector('.ms-pn')||{}).textContent||''`);
check('mushaf-page-number', msPage === '٤٦٩', msPage);
const msOver = await ev(`[...document.querySelectorAll('.ms-l')].filter(l=>l.scrollWidth>l.clientWidth+1).length`);
check('mushaf-no-overflow', msOver === 0, 'over=' + msOver);
const msNums = await ev(`document.querySelectorAll('.ms-n').length`);
check('mushaf-ayah-numbers', msNums >= 5, 'nums=' + msNums);
await ev(`document.querySelector('.ms-n').click()`); await wait(1000);
check('mushaf-number-opens-sheet', await ev(`document.getElementById('sheet').classList.contains('on')`));
await ev(`document.getElementById('sheet').classList.remove('on')`); await wait(200);

// search (the regression guard)
await ev(`location.hash='#/search/صبر'`); await wait(1800);
const rows = await ev(`document.querySelectorAll('.rrow').length`);
check('search-results', rows > 5, 'rows=' + rows);

// topic search
await ev(`location.hash='#/topic'`); await wait(1000);
await ev(`(()=>{const k=document.getElementById('tpq'); k.value='صبر'; k.dispatchEvent(new Event('input')); return 1;})()`);
await wait(1200);
const topicCount = await ev(`(document.querySelector('.res-count')||{}).textContent || ''`);
check('topic-results', /آية/.test(topicCount), topicCount);

// ayah sheet: tafsir + similar + note
await ev(`location.hash='#/s/2/255'`); await wait(1200);
await ev(`document.getElementById('a2_255').click()`); await wait(500);
const sheetBtns = await ev(`[...document.querySelectorAll('.sh-b .sb')].map(b=>b.getAttribute('data-act')).join(',')`);
check('sheet-buttons', sheetBtns.includes('tafsir') && sheetBtns.includes('sim') && sheetBtns.includes('note') && sheetBtns.includes('img'), sheetBtns);
await ev(`document.querySelector('.sh-b .sb[data-act=words]').click()`); await wait(3000);
const wordsTxt = await ev(`(document.getElementById('tfBody')||{}).textContent||''`);
const wordsHead = await ev(`(document.querySelector('.sh-h b')||{}).textContent||''`);
check('word-meanings', /معاني الكلمات/.test(wordsHead) && wordsTxt.length > 30, wordsHead + ' len=' + wordsTxt.length);
await ev(`document.getElementById('sheet').classList.remove('on')`); await wait(300);
await ev(`document.getElementById('a2_255').click()`); await wait(600);
await ev(`document.querySelector('.sh-b .sb[data-act=tafsir]').click()`); await wait(2500);
const tafsirLen = await ev(`(document.getElementById('tfBody')||{}).textContent.length`);
check('tafsir-text', tafsirLen > 50, 'len=' + tafsirLen);

// صورة الآية (إعادة فتح الشيت لأن بانل التفسير بيستبدل المحتوى)
await ev(`document.getElementById('sheet').classList.remove('on')`); await wait(300);
await ev(`document.getElementById('a2_255').click()`); await wait(600);
await ev(`document.querySelector('.sh-b .sb[data-act=img]').click()`); await wait(2500);
const imgW = await ev(`(document.querySelector('#imgWrap img')||{}).naturalWidth || 0`);
check('share-image', imgW === 1080, 'width=' + imgW);

// hifz plan + quiz
await ev(`document.querySelector('.sh-b') && (document.getElementById('sheet').classList.remove('on'), 1)`); await wait(300);
await ev(`location.hash='#/hifz'`); await wait(1200);
const hasSetup = await until(`!!document.getElementById('hzS')`);
if (hasSetup) {
  await ev(`document.getElementById('hzS').value='78'; document.getElementById('hzS').dispatchEvent(new Event('change')); document.getElementById('hzPer').value='3'; document.getElementById('hzStart').click()`);
  await wait(900);
}
check('hifz-plan', !!(await until(`!!document.getElementById('hzRun')`)));
await ev(`document.querySelector('.hz-mode button[data-mode=quiz]').click()`); await wait(800);
await ev(`document.getElementById('hzRun').click()`); await wait(1200);
const qopts = await ev(`document.querySelectorAll('.q-opt').length`);
check('hifz-quiz', qopts === 4 || qopts === 0, 'q-opts=' + qopts + (qopts === 0 ? ' (آية قصيرة → وضع إظهار)' : ''));

// themes
await ev(`location.hash='#/themes/112'`); await wait(2500);
const themeTxt = await ev(`(document.getElementById('thBody')||{}).textContent || ''`);
check('themes', /تسمية السورة/.test(themeTxt), themeTxt.slice(0, 40));

// خريطة الموضوعات
await ev(`location.hash='#/themes-map'`); await wait(1400);
const chips = await ev(`document.querySelectorAll('.tchip').length`);
check('topic-map-chips', chips > 80, 'chips=' + chips);
await ev(`document.querySelector('.tchip').click()`); await wait(1200);
const mapRows = await ev(`document.querySelectorAll('.mlist .mrow').length`);
check('topic-map-rows', mapRows > 3, 'rows=' + mapRows);

// ملاحظة على آية: حفظ + ظهورها في «ملاحظاتي» + إعادة فتحها + حذف
await ev(`location.hash='#/s/2/255'`); await wait(1200);
await ev(`document.getElementById('a2_255').click()`); await wait(600);
await ev(`document.querySelector('.sh-b .sb[data-act=note]').click()`); await wait(600);
await ev(`(()=>{const t=document.getElementById('noteBox'); t.value='ملاحظة اختبار'; t.dispatchEvent(new Event('input',{bubbles:true})); document.getElementById('noteSave').click(); return 1;})()`);
await wait(700);
await ev(`location.hash='#/notes'`); await wait(1000);
const noteRows = await ev(`document.querySelectorAll('.mlist .mrow').length`);
const noteTxt = await ev(`(document.querySelector('.mlist')||{}).textContent||''`);
check('note-save-list', noteRows >= 1 && noteTxt.includes('ملاحظة اختبار'), 'rows=' + noteRows);
await ev(`location.hash='#/s/2/255'`); await wait(1200);
await ev(`document.getElementById('a2_255').click()`); await wait(600);
await ev(`document.querySelector('.sh-b .sb[data-act=note]').click()`); await wait(600);
const noteVal = await ev(`(document.getElementById('noteBox')||{}).value||''`);
check('note-persist', noteVal === 'ملاحظة اختبار', 'val=' + noteVal.slice(0, 20));
await ev(`document.getElementById('noteDel').click()`); await wait(600);
await ev(`location.hash='#/notes'`); await wait(900);
const noteRows2 = await ev(`document.querySelectorAll('.mlist .mrow').length`);
check('note-delete', noteRows2 === 0, 'rows=' + noteRows2);

// أكاديمية التجويد
await ev(`location.hash='#/tajweed'`); await wait(1400);
const tjCards = await ev(`document.querySelectorAll('.grid .card').length`);
check('tajweed-lessons', tjCards === 6, 'cards=' + tjCards);
await ev(`location.hash='#/tajweed/noon'`); await wait(1400);
const tjRules = await ev(`document.querySelectorAll('.tj-rule').length`);
const tjMarks = await ev(`document.querySelectorAll('.tj-ay mark').length`);
check('tajweed-lesson', tjRules === 5 && tjMarks >= 5, 'rules=' + tjRules + ' marks=' + tjMarks);
const tjVerify = await ev(`(()=>{const bad=[];document.querySelectorAll('.tj-ex').forEach(a=>{const m=a.querySelector('.tj-ay mark'); if(!m)return; const p=(a.getAttribute('href')||'').split('/'); if(p.length<4)return; const ay=window.QURAN.surahs[(+p[2])-1].ayahs[(+p[3])-1]; if(!ay||ay.indexOf(m.textContent)<0) bad.push(a.getAttribute('href')); }); return bad.length? bad.join(','):'ok';})()`);
check('tajweed-examples-verified', tjVerify === 'ok', tjVerify);
await ev(`document.querySelectorAll('.tj-q').forEach(q=>q.querySelector('.tj-opt').click())`); await wait(500);
const tjScore = await ev(`(document.getElementById('tjScore')||{}).textContent||''`);
check('tajweed-quiz', /من/.test(tjScore), tjScore);

// وضع الأطفال
await ev(`location.hash='#/kids'`); await wait(1200);
const kidCards = await ev(`document.querySelectorAll('.kcard').length`);
check('kids-list', kidCards === 14, 'cards=' + kidCards);
await ev(`location.hash='#/kids/112'`); await wait(1200);
const kidAy = await ev(`document.querySelectorAll('.kayah').length`);
check('kids-surah', kidAy === 4, 'ayahs=' + kidAy);
const lsBefore = await ev(`JSON.stringify(Object.keys(localStorage).sort())`);
await ev(`document.getElementById('kNew').click()`); await wait(600);
const kidOpts = await ev(`document.querySelectorAll('.kq-opt').length`);
check('kids-quiz', kidOpts === 3, 'opts=' + kidOpts);
await ev(`document.querySelector('.kq-opt[data-r="1"]').click()`); await wait(400);
const kidScore = await ev(`(document.querySelector('.kq-score')||{}).textContent||''`);
check('kids-quiz-answer', /صح/.test(kidScore), kidScore);
const lsAfter = await ev(`JSON.stringify(Object.keys(localStorage).sort())`);
check('kids-no-storage', lsBefore === lsAfter, lsBefore === lsAfter ? 'same' : lsBefore + ' -> ' + lsAfter);

// المساعد
await ev(`location.hash='#/assistant'`); await wait(1400);
check('assistant-input', await until(`!!document.getElementById('aq')`));
await ev(`(()=>{const i=document.getElementById('aq'); i.value='صبر'; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
await wait(4000);
const asCards = await ev(`document.querySelectorAll('.acard').length`);
const asTf = await ev(`(document.querySelector('.a-tf')||{}).textContent||''`);
check('assistant-results', asCards >= 1 && asTf.length > 20, 'cards=' + asCards + ' tf=' + asTf.slice(0, 25));
await ev(`(()=>{const i=document.getElementById('aq'); i.value='زززززز'; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
await wait(1500);
const asEmpty = await ev(`(document.querySelector('#aout .empty')||{}).textContent||''`);
check('assistant-not-found', /مش لاقي/.test(asEmpty), asEmpty.slice(0, 30));

// offline audio (settings)
await ev(`location.hash='#/settings'`); await wait(1200);
const dlStat = await ev(`(document.getElementById('dlStat')||{}).textContent||''`);
const dlList0 = await ev(`(document.getElementById('dlList')||{}).textContent||''`);
check('audio-section', /القارئ/.test(dlStat) && /مفيش تلاوة|آية/.test(dlList0), dlStat.slice(0, 40) + ' | ' + dlList0.slice(0, 20));
check('audio-nothing-auto', !/آية/.test(dlList0), dlList0.slice(0, 30));
await ev(`window.confirm = function(){ return true; }`);
await ev(`(()=>{var s=document.getElementById('dlSura'); s.value='112'; return s.value;})()`);
await ev(`document.getElementById('dlGo').click()`);
let dlDone = '', dlOk = false;
for (let i = 0; i < 45; i++) {
  await wait(1000);
  dlDone = await ev(`(document.getElementById('dlProg')||{}).textContent||''`);
  if (/خلص:/.test(dlDone)) { dlOk = /خلص: السورة/.test(dlDone); break; }
}
check('audio-download-surah', dlOk, dlDone.slice(0, 60));
const dlList1 = await ev(`(document.getElementById('dlList')||{}).textContent||''`);
check('audio-list-saved', /الإخلاص/.test(dlList1) && /آية/.test(dlList1) && /م\.ب/.test(dlList1), dlList1.slice(0, 50));
await ev(`document.querySelector('#dlList [data-del]').click()`); await wait(1500);
const dlList2 = await ev(`(document.getElementById('dlList')||{}).textContent||''`);
check('audio-delete-surah', /مفيش تلاوة/.test(dlList2), dlList2.slice(0, 40));

// about
await ev(`location.hash='#/about'`); await wait(900);
check('about', await until(`!!document.querySelector('.about')`));

check('no-js-errors', errors.length === 0, errors.slice(0, 2).join(' | '));

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail ? '  [' + r.detail + ']' : ''));
console.log(`\n${results.length - failed.length}/${results.length} passed`);

ws.close();
await fetch(`${CDP}/json/close/${tab.id}`).catch(() => {});
process.exit(failed.length ? 1 : 0);
