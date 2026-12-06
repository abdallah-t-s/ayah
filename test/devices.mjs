// فحص الأداء والتوافق مع أحجام الشاشات على السايت المنشور.
// الاستخدام: AYAH_BASE=https://... node test/devices.mjs
const BASE = process.env.AYAH_BASE || 'http://127.0.0.1:8123/index.html';
const CDP = 'http://127.0.0.1:9222';

const tab = await (await fetch(`${CDP}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let seq = 0; const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => { const id = ++seq; ws.send(JSON.stringify({ id, method, params })); return new Promise((r) => waiting.set(id, r)); };
const ev = async (x) => { const y = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); const r = y.result?.result; if (r?.subtype === 'error') throw new Error(r.description); return r?.value; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');

// 1) الأداء: تحميل بارد بدون كاش
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: BASE + '#/' });
await wait(6000);
const perf = JSON.parse(await ev(`(() => {
  const n = performance.getEntriesByType('navigation')[0] || {};
  const res = performance.getEntriesByType('resource');
  const enc = res.reduce((a, r) => a + (r.encodedBodySize || 0), 0);
  const dec = res.reduce((a, r) => a + (r.decodedBodySize || 0), 0);
  const paint = {};
  performance.getEntriesByType('paint').forEach((p) => { paint[p.name] = Math.round(p.startTime); });
  return JSON.stringify({
    dcl: Math.round(n.domContentLoadedEventEnd || 0),
    load: Math.round(n.loadEventEnd || 0),
    fcp: paint['first-contentful-paint'] || 0,
    requests: res.length,
    kbOnWire: Math.round(enc / 1024),
    kbDecoded: Math.round(dec / 1024)
  });
})()`));
console.log(`perf  FCP=${perf.fcp}ms  DCL=${perf.dcl}ms  load=${perf.load}ms  requests=${perf.requests}  on-wire=${perf.kbOnWire}KB  decoded=${perf.kbDecoded}KB`);
await send('Network.setCacheDisabled', { cacheDisabled: false });

// 2) التوافق: تجاوز أفقي + حجم خط المصحف عند أحجام شاشات مختلفة
const widths = [320, 360, 390, 430, 768, 1024, 1440];
const routes = [['home', '#/'], ['reader', '#/s/2/255'], ['mushaf', '#/p/3'], ['search', '#/search/صبر']];
let bad = 0;
for (const w of widths) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 700 });
  const row = [];
  for (const [label, hash] of routes) {
    await ev(`location.hash='${hash}'`);
    await wait(700);
    const r = JSON.parse(await ev(`(() => {
      let fs = 0;
      document.querySelectorAll('div,span,p').forEach((el) => {
        const st = getComputedStyle(el);
        if (st.fontFamily.indexOf('Naskh') !== -1 && (el.textContent || '').trim().length > 20) fs = Math.max(fs, parseFloat(st.fontSize) || 0);
      });
      return JSON.stringify({ ov: Math.max(0, document.documentElement.scrollWidth - window.innerWidth), fs: Math.round(fs * 10) / 10 });
    })()`));
    const floor = label === 'mushaf' ? 15 : 18;
    const ok = r.ov <= 1 && (label === 'search' || r.fs >= floor);
    if (!ok) bad++;
    row.push(`${label}:${ok ? 'ok' : 'BAD(ov=' + r.ov + ',fs=' + r.fs + ')'}`);
  }
  console.log(`w=${w}  ${row.join('  ')}`);
}
console.log(bad === 0 ? '\nno layout issues across viewports' : `\n${bad} layout issue(s)`);
ws.close(); await fetch(`${CDP}/json/close/${tab.id}`).catch(() => {});
process.exit(bad ? 1 : 0);
