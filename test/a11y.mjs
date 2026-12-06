// فحص إتاحة آلي للصفحات الأساسية: أسماء الأزرار، alt للصور، labels للحقول،
// تكرار المعرفات، حجم أهداف اللمس، ولغة/اتجاه الصفحة.
// الاستخدام: node test/a11y.mjs [port]
const PORT = process.argv[2] || '8123';
const BASE = process.env.AYAH_BASE || `http://127.0.0.1:${PORT}/index.html`;
const CDP = 'http://127.0.0.1:9222';

const tab = await (await fetch(`${CDP}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let seq = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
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

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: BASE + '#/' });
await wait(3000);

const AUDIT = `(() => {
  const name = (el) => {
    const al = el.getAttribute('aria-label');
    if (al && al.trim()) return al.trim();
    const t = (el.textContent || '').trim();
    if (t) return t;
    const ti = el.getAttribute('title');
    if (ti && ti.trim()) return ti.trim();
    const img = el.querySelector('img[alt]');
    if (img && img.getAttribute('alt').trim()) return img.getAttribute('alt').trim();
    return '';
  };
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const out = { nameless: [], smallTargets: [], imgsNoAlt: [], unlabeled: [], dupIds: [], lang: document.documentElement.lang, dir: document.documentElement.dir, headings: [], overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth) };
  document.querySelectorAll('button, a[href], [role=button]').forEach((el) => {
    if (!vis(el)) return;
    if (!name(el)) out.nameless.push(el.outerHTML.slice(0, 90));
    const r = el.getBoundingClientRect();
    if ((r.width < 24 || r.height < 24) && !el.closest('.sr-only')) out.smallTargets.push((name(el) || el.className) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  });
  document.querySelectorAll('img').forEach((el) => { if (el.getAttribute('alt') === null) out.imgsNoAlt.push(el.src.slice(0, 60)); });
  document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach((el) => {
    if (!vis(el)) return;
    const has = el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.labels?.length || el.id && document.querySelector('label[for="' + el.id + '"]');
    if (!has) out.unlabeled.push(el.outerHTML.slice(0, 80));
  });
  const ids = {};
  document.querySelectorAll('[id]').forEach((el) => { ids[el.id] = (ids[el.id] || 0) + 1; });
  Object.keys(ids).forEach((k) => { if (ids[k] > 1) out.dupIds.push(k); });
  document.querySelectorAll('h1,h2,h3,h4').forEach((h) => { if (vis(h)) out.headings.push(h.tagName + ':' + (h.textContent || '').trim().slice(0, 24)); });
  return JSON.stringify(out);
})()`;

const routes = [
  ['home', '#/'],
  ['reader', '#/s/2/255'],
  ['mushaf', '#/p/3'],
  ['search', '#/search/صبر'],
  ['topic', '#/topic'],
  ['hifz', '#/hifz'],
  ['themes', '#/themes'],
  ['themes-map', '#/themes-map'],
  ['assistant', '#/assistant'],
  ['kids', '#/kids'],
  ['kids-surah', '#/kids/112'],
  ['tajweed', '#/tajweed'],
  ['tajweed-lesson', '#/tajweed/noon'],
  ['marks', '#/marks'],
  ['settings', '#/settings'],
  ['about', '#/about']
];

let problems = 0;
for (const [label, hash] of routes) {
  await ev(`location.hash='${hash}'`);
  await wait(1400);
  const raw = await ev(AUDIT);
  const a = JSON.parse(raw);
  const issues = [];
  if (a.nameless.length) issues.push('أزرار/روابط بلا اسم: ' + a.nameless.length + ' → ' + a.nameless[0]);
  if (a.smallTargets.length) issues.push('هدف لمس < 24px: ' + a.smallTargets.slice(0, 3).join(' | '));
  if (a.imgsNoAlt.length) issues.push('صور بلا alt: ' + a.imgsNoAlt.length);
  if (a.unlabeled.length) issues.push('حقول بلا تسمية: ' + a.unlabeled.length + ' → ' + a.unlabeled[0]);
  if (a.overflow > 1) issues.push('تجاوز أفقي: ' + a.overflow + 'px');
  if (a.dupIds.length) issues.push('معرفات مكررة: ' + a.dupIds.slice(0, 3).join(','));
  if (label === 'home' && (a.lang !== 'ar' || a.dir !== 'rtl')) issues.push('lang/dir غلط: ' + a.lang + '/' + a.dir);
  if (issues.length) { problems += issues.length; console.log('FAIL ' + label); issues.forEach((i) => console.log('     - ' + i)); }
  else console.log('PASS ' + label);
}

console.log(`\n${problems === 0 ? 'no issues found' : problems + ' issue group(s)'}`);
ws.close();
await fetch(`${CDP}/json/close/${tab.id}`).catch(() => {});
process.exit(problems ? 1 : 0);
