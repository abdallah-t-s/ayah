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

// mushaf page view
await ev(`location.hash='#/p/3'`); await wait(1500);
const lines = await ev(`document.querySelectorAll('.ml').length`);
check('mushaf-15-lines', lines === 15, 'lines=' + lines);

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
