// اختبار العمل دون إنترنت، على مرحلتين بنفس بروفايل المتصفح:
//   node test/offline.mjs warm   → يفتح السايت أونلاين، يسجّل service worker، وينزّل تفسير سورة البقرة
//   node test/offline.mjs check  → يقطع الشبكة ويتأكد إن الصفحات والتفسير المخزّن شغالين
import fs from 'node:fs';
const PHASE = process.argv[2] || 'check';
const BASE = process.env.AYAH_BASE || 'http://127.0.0.1:8123/index.html';
const ROOT = BASE.replace(/index\.html.*$/, '');
const CDP = 'http://127.0.0.1:9222';
const OUT = process.env.SHOT_DIR || '/downloads';

const tab = await (await fetch(`${CDP}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let seq = 0; const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
await new Promise((r) => ws.addEventListener('open', r));
const send = (m, p = {}) => { const id = ++seq; ws.send(JSON.stringify({ id, method: m, params: p })); return new Promise((r) => waiting.set(id, r)); };
const ev = async (x) => { const y = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); const r = y.result?.result; if (r?.subtype === 'error') throw new Error(r.description); return r?.value; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => { const s = await send('Page.captureScreenshot', { format: 'png' }); const p = `${OUT}/${name}.png`; fs.writeFileSync(p, Buffer.from(s.result.data, 'base64')); };

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

if (PHASE === 'warm') {
  await send('Page.navigate', { url: BASE + '#/' });
  await wait(7000);
  console.log('service worker:', await ev(`(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    let n = 0;
    if (keys.length) { const c = await caches.open(keys[keys.length - 1]); n = (await c.keys()).length; }
    return JSON.stringify({ registered: !!reg, controlled: !!navigator.serviceWorker.controller, caches: keys, cachedFiles: n });
  })()`));
  await ev(`location.hash='#/s/2/255'`); await wait(1500);
  await ev(`document.getElementById('a2_255').click()`); await wait(800);
  await ev(`document.querySelector('.sh-b .sb[data-act=tafsir]').click()`); await wait(2500);
  const hasDl = await ev(`!!document.getElementById('tfDl')`);
  console.log('tafsir download button:', hasDl);
  if (hasDl) { await ev(`document.getElementById('tfDl').click()`); await wait(11000); }
  console.log('warm done');
} else {
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  const routes = [
    ['offline-home', '#/', `({ok: /١١٤ سورة/.test(document.body.innerText), text: document.body.innerText.length})`],
    ['offline-reader', '#/s/2/255', `({ok: document.querySelectorAll('.ayat').length > 0, text: document.body.innerText.length})`],
    ['offline-mushaf', '#/p/3', `({ok: document.querySelectorAll('.ml').length === 15, lines: document.querySelectorAll('.ml').length})`],
    ['offline-search', '#/search/صبر', `({ok: document.querySelectorAll('.rrow').length > 20, rows: document.querySelectorAll('.rrow').length})`]
  ];
  let bad = 0;
  for (const [name, hash, expr] of routes) {
    await send('Page.navigate', { url: ROOT + hash });
    await wait(1700);
    const r = JSON.parse(await ev(`JSON.stringify(${expr})`));
    if (!r.ok) bad++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${name}  ${JSON.stringify(r)}`);
    await shot(name);
  }
  await send('Page.navigate', { url: ROOT + '#/s/2/255' }); await wait(2000);
  await ev(`document.getElementById('a2_255').click()`); await wait(800);
  await ev(`document.querySelector('.sh-b .sb[data-act=tafsir]').click()`); await wait(2200);
  const tf = await ev(`(document.getElementById('tfBody')||{}).textContent.length`);
  if (!(tf > 200)) bad++;
  console.log(`${tf > 200 ? 'PASS' : 'FAIL'} offline-tafsir-cached  len=${tf}`);
  await shot('offline-tafsir');
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  console.log(bad === 0 ? 'offline: all checks passed' : `offline: ${bad} check(s) failed`);
  process.exitCode = bad ? 1 : 0;
}
ws.close(); await fetch(`${CDP}/json/close/${tab.id}`).catch(() => {});
