/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
// E2E harness: loads the built extension into Playwright's Chromium and exercises
// test/index.html + test/editors.html (editors load from esm.sh, needs internet),
// the popup and the dashboard.
//
// usage:  npm run build && npm run test:e2e            (headless)
//         npm run test:e2e -- --headed                 (watch it)
// Branded Chrome ignores --load-extension, so this uses Playwright's Chromium:
//   npx playwright-core install chromium   (or set CHROMIUM_PATH to a Chromium/Chrome-for-Testing exe)
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const extDir = path.join(root, '.output/chrome-mv3');
const testDir = path.join(root, 'test');
const headed = process.argv.includes('--headed');
const exe = process.env.CHROMIUM_PATH || chromium.executablePath();
const shots = path.join(root, '.output/e2e');
fs.mkdirSync(shots, { recursive: true });

const server = http
  .createServer((req, res) => {
    const p = path.join(testDir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    fs.readFile(p, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  })
  .listen(5599);

const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-e2e-'));
const ctx = await chromium.launchPersistentContext(userDir, {
  executablePath: exe,
  headless: !headed,
  acceptDownloads: true,
  args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`, '--autoplay-policy=no-user-gesture-required'],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const extId = sw.url().split('/')[2];

const results = [];
let section = '';
const check = (name, ok, detail = '') => results.push({ name: `${section}${name}`, ok: !!ok, detail });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Storage is inspected through an extension page (has chrome.storage; survives SW restarts).
let probe = null;
async function openProbe() {
  probe = await ctx.newPage();
  for (let i = 0; ; i++) {
    try {
      await probe.goto(`chrome-extension://${extId}/popup.html`);
      return;
    } catch (e) {
      if (i > 40) throw e;
      await sleep(500);
    }
  }
}
const storage = () => probe.evaluate(() => chrome.storage.local.get(null));
const setSettings = (patch) =>
  probe.evaluate(async (p) => {
    const r = await chrome.storage.local.get('settings');
    await chrome.storage.local.set({ settings: { ...r.settings, ...p } });
  }, patch);

const EMAIL = 'you@example.com';
const ADDR = '123 Main Street\nApt 4B\nSpringfield, ST 12345';

// ---------------------------------------------------------------------------
section = 'install: ';
await sleep(800);
await openProbe();
let st = await storage();
check('no sample snippets on fresh install', Array.isArray(st.snippets) && st.snippets.length === 0, st.snippets?.length);
check('schema version 2', st.version === 2, st.version);
check('default prefix is "/"', st.settings?.prefix === '/', st.settings?.prefix);
check('defaults: expand after a key, keep the space, pop sound', st.settings?.expandMode === 'key' && st.settings?.addSpace === true && st.settings?.soundType === 'pop', JSON.stringify(st.settings));
{
  const mf = await probe.evaluate(() => chrome.runtime.getManifest());
  await probe.waitForSelector('text=No snippets yet', { timeout: 3000 }).catch(() => {});
  check('popup shows an empty state with a create button', (await probe.locator('button:has-text("Create a snippet")').count()) === 1);
  check('manifest: scripting + <all_urls> host access (refresh open tabs)', mf.permissions.includes('scripting') && mf.host_permissions.includes('<all_urls>'), JSON.stringify([mf.permissions, mf.host_permissions]));
}

// ---------------------------------------------------------------------------
section = 'migration: ';
// Write Phase-1 (v1) shaped data, then reload the extension -> onInstalled(update) + startup migrate.
await probe.evaluate(async () => {
  const now = Date.now();
  const mk = (trigger, content) => ({ id: crypto.randomUUID(), trigger, content, categoryId: null, createdAt: now, updatedAt: now, useCount: 2, lastUsedAt: now });
  await chrome.storage.local.clear();
  await chrome.storage.local.set({
    version: 1,
    snippets: [mk(';email', 'you@example.com'), mk(';addr', '123 Main Street\nApt 4B\nSpringfield, ST 12345'), mk(';github', 'https://github.com/your-username'), mk(';intro', "Hi! I'm RK. Nice to meet you. Let me know how I can help."), mk(';meeting', 'Hi,\n\nMeeting?'), mk(';sig', 'Best,\nRK')],
    categories: [],
    settings: { enabled: true, prefix: ';', expandOnSpace: true, expandOnTab: true, expandOnEnter: false, theme: 'system', blockedSites: [] },
  });
});
// Restart the service worker (stop via CDP, wake with a message): its startup runs migrate(),
// the same function onInstalled(reason "update") runs. (--load-extension builds can't runtime.reload().)
const swCdp = await ctx.newCDPSession(probe);
await swCdp.send('ServiceWorker.enable');
await swCdp.send('ServiceWorker.stopAllWorkers');
await sleep(500);
await probe.evaluate(() => chrome.runtime.sendMessage({ type: 'ping' }).catch(() => {}));
await sleep(1000);
st = await storage();
check('version bumped to 2', st.version === 2, st.version);
check('";" stripped from triggers', st.snippets.map((s) => s.trigger).sort().join(',') === 'addr,email,github,intro,meeting,sig', st.snippets.map((s) => s.trigger).join(','));
check('prefix switched ";" -> "/"', st.settings.prefix === '/', st.settings.prefix);
check('usage stats kept', st.snippets.every((s) => s.useCount === 2));
check('new settings filled with defaults', st.settings.confetti === true && st.settings.sound === true && st.settings.volume === 0.3, JSON.stringify(st.settings));
check('nothing added on update', st.snippets.length === 6, st.snippets.length);
// Remove the extra snippet so the rest of the run starts from 5 snippets.
await probe.evaluate(async () => {
  const r = await chrome.storage.local.get('snippets');
  await chrome.storage.local.set({ snippets: r.snippets.filter((s) => s.trigger !== 'sig').map((s) => ({ ...s, useCount: 0, lastUsedAt: null })) });
});

// ---------------------------------------------------------------------------
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:5599/index.html');
await page.waitForSelector('#react-input', { timeout: 15000 }).catch(() => {});
await sleep(400);

async function fresh(sel) {
  await page.fill(sel, '');
  await page.focus(sel);
}
const val = (sel) => page.$eval(sel, (e) => e.value);
const ceText = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\u00a0/g, ' '));
const fxCount = (pg = page) => pg.evaluate(() => document.querySelectorAll('rk-snippets-fx').length);
const waitNoFx = (pg = page) => pg.waitForFunction(() => !document.querySelector('rk-snippets-fx'), null, { timeout: 3000 }).catch(() => {});

section = 'prefix: ';
await fresh('#plain-input');
await page.keyboard.type('/email ');
check('/email + Space', (await val('#plain-input')) === EMAIL + ' ', await val('#plain-input'));
for (const t of ['https://x.com/email ', 'a/b/email ', 'http://github ', 'foo/email ', ';email ', 'x:/email ']) {
  await fresh('#plain-input');
  await page.keyboard.type(t);
  check(`"${t.trim()}" not expanded`, (await val('#plain-input')) === t, await val('#plain-input'));
}
await fresh('#plain-input');
await page.keyboard.type('(/email ');
check('after "(" expands', (await val('#plain-input')) === '(' + EMAIL + ' ', await val('#plain-input'));

section = 'input: ';
await fresh('#plain-input');
await page.keyboard.type('hi /email ');
await page.keyboard.press('Backspace');
check('Backspace reverts', (await val('#plain-input')) === 'hi /email', await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('/email ');
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('ArrowRight');
await page.keyboard.press('Backspace');
check('Backspace after other key = normal', (await val('#plain-input')) === EMAIL, await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('x /email ');
await page.keyboard.press('Control+z');
check('Ctrl+Z undoes', (await val('#plain-input')) === 'x /email', await val('#plain-input'));

section = 'textarea: ';
await fresh('#plain-textarea');
await page.keyboard.type('Ship to: /addr ');
check('multi-line', (await val('#plain-textarea')) === 'Ship to: ' + ADDR + ' ', JSON.stringify(await val('#plain-textarea')));
await page.keyboard.press('Backspace');
check('Backspace reverts multi-line', (await val('#plain-textarea')) === 'Ship to: /addr', JSON.stringify(await val('#plain-textarea')));

section = 'contenteditable: ';
await page.$eval('#plain-ce', (e) => (e.innerHTML = ''));
await page.focus('#plain-ce');
await page.keyboard.type('Mail /email ');
check('single line', (await ceText('#plain-ce')) === 'Mail ' + EMAIL + ' ', JSON.stringify(await ceText('#plain-ce')));
await page.keyboard.press('Backspace');
check('Backspace reverts', (await ceText('#plain-ce')).trim() === 'Mail /email', JSON.stringify(await ceText('#plain-ce')));
await page.$eval('#plain-ce', (e) => (e.innerHTML = ''));
await page.focus('#plain-ce');
await page.keyboard.type('line1');
await page.keyboard.press('Enter');
await page.keyboard.type('/addr ');
let ce = await ceText('#plain-ce');
check('multi-line on 2nd line', ce.includes('line1') && ce.includes('Springfield, ST 12345') && !ce.includes('/addr'), JSON.stringify(ce));
await page.keyboard.press('Backspace');
ce = await ceText('#plain-ce');
check('Backspace reverts multi-line', ce.includes('/addr') && !ce.includes('Main Street'), JSON.stringify(ce));

section = 'fields: ';
if (await page.$('#react-input')) {
  await page.focus('#react-input');
  await page.keyboard.type('gh: /github ');
  const s1 = await page.$eval('#react-state', (e) => e.textContent);
  check('React state updated', s1.includes('gh: https://github.com/your-username '), s1);
} else check('React loaded from CDN', false);
await fresh('#tab-a');
await page.keyboard.type('hello');
await page.keyboard.press('Tab');
check('Tab without match moves focus', (await page.evaluate(() => document.activeElement.id)) === 'tab-b');
await fresh('#tab-a');
await page.keyboard.type('/email');
await page.keyboard.press('Tab');
check('Tab with match expands, keeps focus', (await page.evaluate(() => document.activeElement.id)) === 'tab-a' && (await val('#tab-a')) === EMAIL, await val('#tab-a'));
await fresh('#chat');
await page.keyboard.type('/email');
await page.keyboard.press('Enter');
const sent = await page.$eval('#chat-log', (e) => e.firstChild?.textContent);
check('Enter off by default: chat sends literally', sent === 'sent: "/email"', sent);
await fresh('#pw');
await page.keyboard.type('/email ');
check('password not expanded', (await val('#pw')) === '/email ');
await page.locator('#shadow-input').click();
await page.keyboard.type('/email ');
check('shadow input', (await page.locator('#shadow-input').inputValue()) === EMAIL + ' ');
await page.locator('#shadow-ce').click();
await page.keyboard.type('a /github ');
check('shadow contenteditable', (await page.locator('#shadow-ce').innerText()).replace(/\u00a0/g, ' ') === 'a https://github.com/your-username ');
const f1 = page.frameLocator('#frame-srcdoc');
await f1.locator('input').click();
await page.keyboard.type('/email ');
check('iframe srcdoc input', (await f1.locator('input').inputValue()) === EMAIL + ' ');
await f1.locator('[contenteditable]').click();
await page.keyboard.type('/addr ');
check('iframe srcdoc CE multi-line', (await f1.locator('[contenteditable]').innerText()).includes('Apt 4B'));
const f2 = page.frameLocator('#frame-blank');
await f2.locator('textarea').click();
await page.keyboard.type('/intro ');
check('about:blank (document.write) iframe', (await f2.locator('textarea').inputValue()).startsWith("Hi! I'm RK."));

// ---------------------------------------------------------------------------
section = 'confetti: ';
await waitNoFx();
await fresh('#plain-input');
await page.keyboard.type('/email ');
await page.waitForSelector('rk-snippets-fx', { state: 'attached', timeout: 1000 }).catch(() => {});
let fx = await page.evaluate(() => {
  const h = document.querySelector('rk-snippets-fx');
  if (!h) return null;
  const inp = document.querySelector('#plain-input').getBoundingClientRect();
  // Expected caret x: input left + padding + border + text width (measured with a canvas).
  const cs = getComputedStyle(document.querySelector('#plain-input'));
  const c = document.createElement('canvas').getContext('2d');
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ex = inp.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) + c.measureText(document.querySelector('#plain-input').value).width;
  const s = getComputedStyle(h);
  return {
    x: +h.dataset.x, y: +h.dataset.y, ex, top: inp.top, bottom: inp.bottom,
    particles: h.shadowRoot.querySelectorAll('i').length,
    fixed: s.position, pe: s.pointerEvents, z: s.zIndex,
  };
});
check('appears after expansion', fx, 'no overlay');
{
  await sleep(110);
  const box = await page.locator('#plain-input').boundingBox();
  await page.screenshot({ path: path.join(shots, 'confetti.png'), clip: { x: box.x - 20, y: box.y - 90, width: 360, height: 150 } });
}
if (fx) {
  check('at caret x (input, mirror div)', Math.abs(fx.x - fx.ex) <= 6, `x=${fx.x} expected≈${fx.ex.toFixed(1)}`);
  check('at caret y (inside the field)', fx.y >= fx.top && fx.y <= fx.bottom, `y=${fx.y} field ${fx.top}-${fx.bottom}`);
  check('24–32 particles', fx.particles >= 24 && fx.particles <= 32, fx.particles);
  check('fixed, click-through, max z-index', fx.fixed === 'fixed' && fx.pe === 'none' && fx.z === '2147483647', JSON.stringify(fx));
}
await sleep(800);
check('slow: still floating at ~0.9 s', (await fxCount()) === 1, await fxCount());
await sleep(1100);
check('removed after the animation (~1.6 s)', (await fxCount()) === 0, await fxCount());

await waitNoFx();
await page.$eval('#plain-ce', (e) => (e.innerHTML = ''));
await page.focus('#plain-ce');
await page.keyboard.type('Hello there /github ');
await page.waitForSelector('rk-snippets-fx', { state: 'attached', timeout: 1000 }).catch(() => {});
fx = await page.evaluate(() => {
  const h = document.querySelector('rk-snippets-fx');
  const r = getSelection().getRangeAt(0).getClientRects()[0];
  return h ? { x: +h.dataset.x, y: +h.dataset.y, ex: r.right, ey: r.top + r.height / 2 } : null;
});
check('at caret in contenteditable (range rect)', fx && Math.abs(fx.x - fx.ex) <= 3 && Math.abs(fx.y - fx.ey) <= 3, JSON.stringify(fx));

await waitNoFx();
await fresh('#plain-textarea');
await page.keyboard.type('a\nb\n/email ');
await page.waitForSelector('rk-snippets-fx', { state: 'attached', timeout: 1000 }).catch(() => {});
fx = await page.evaluate(() => {
  const h = document.querySelector('rk-snippets-fx');
  const ta = document.querySelector('#plain-textarea').getBoundingClientRect();
  return h ? { y: +h.dataset.y, top: ta.top } : null;
});
check('textarea: y follows the 3rd line', fx && fx.y > fx.top + 40, JSON.stringify(fx));

await waitNoFx();
await setSettings({ confetti: false });
await sleep(150);
await fresh('#plain-input');
await page.keyboard.type('/email ');
await sleep(250);
check('setting off: no confetti', (await fxCount()) === 0 && (await val('#plain-input')) === EMAIL + ' ');
await setSettings({ confetti: true });
await sleep(150);

await page.emulateMedia({ reducedMotion: 'reduce' });
await fresh('#plain-input');
await page.keyboard.type('/email ');
await sleep(250);
check('prefers-reduced-motion: no confetti', (await fxCount()) === 0 && (await val('#plain-input')) === EMAIL + ' ');
await page.emulateMedia({ reducedMotion: 'no-preference' });

section = 'sound: ';
const cdp = await ctx.newCDPSession(page);
let audioNodes = 0;
let audioContexts = 0;
cdp.on('WebAudio.audioNodeCreated', () => audioNodes++);
cdp.on('WebAudio.contextCreated', () => audioContexts++);
await cdp.send('WebAudio.enable');
await page.reload();
await sleep(800);
// Enabling replays contexts created by earlier expansions in this tab; count from here.
audioContexts = 0;
audioNodes = 0;
await fresh('#plain-input');
await page.keyboard.type('just typing, no trigger ');
await sleep(200);
check('no AudioContext before the first expansion (lazy)', audioContexts === 0, audioContexts);
const nodeTypes = [];
let sources = 0;
cdp.on('WebAudio.audioNodeCreated', (e) => {
  nodeTypes.push(e.node?.nodeType);
  if (/BufferSource/.test(e.node?.nodeType ?? '')) sources++;
});
await page.keyboard.type('/email ');
await sleep(600);
check('default sound (bundled MP3) plays on expansion', audioContexts === 1 && sources === 1, `contexts=${audioContexts} buffer sources=${sources} types=${nodeTypes.join(',')}`);
{
  const info = await probe.evaluate(async () => {
    const bytes = await (await fetch(chrome.runtime.getURL('/sounds/default.mp3'))).arrayBuffer();
    const buf = await new AudioContext().decodeAudioData(bytes);
    return { kb: Math.round(bytes.byteLength / 1024), seconds: +buf.duration.toFixed(2) };
  });
  check('default.mp3 is bundled and decodes', info.seconds > 0, JSON.stringify(info));
}
await setSettings({ sound: false });
await sleep(150);
const before = audioNodes;
await fresh('#plain-input');
await page.keyboard.type('/email ');
await sleep(300);
check('setting off: silent', audioNodes === before, `${before} -> ${audioNodes}`);
await setSettings({ sound: true });
await sleep(150);
const before2 = audioNodes;
await page.emulateMedia({ reducedMotion: 'reduce' });
await fresh('#plain-input');
await page.keyboard.type('/email ');
await sleep(300);
check('reduced motion still plays sound', audioNodes > before2, `${before2} -> ${audioNodes}`);
await page.emulateMedia({ reducedMotion: 'no-preference' });

// Custom sound: a tiny generated WAV (0.1 s, 440 Hz) stored the way the dashboard stores uploads.
{
  const rate = 8000, n = 800;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000), 44 + i * 2);
  globalThis.TEST_WAV = `data:audio/wav;base64,${buf.toString('base64')}`;
}
await probe.evaluate((dataUrl) => chrome.storage.local.set({ customSound: { name: 'ding.wav', dataUrl } }), TEST_WAV);
await setSettings({ soundType: 'custom' });
await sleep(150);
const before3 = sources;
await fresh('#plain-input');
await page.keyboard.type('/email ');
await sleep(500);
check('custom sound plays the uploaded file', sources === before3 + 1 && (await val('#plain-input')) === EMAIL + ' ', `buffer sources ${before3} -> ${sources}`);
await setSettings({ soundType: 'pop' });
await sleep(150);
await fresh('#plain-input');
await page.keyboard.type('/email ');
await sleep(400);
check('back to the default sound', sources === before3 + 2, `buffer sources ${before3} -> ${sources}`);
await probe.evaluate(() => chrome.storage.local.remove('customSound'));

// ---------------------------------------------------------------------------
section = 'when to expand: ';
await setSettings({ addSpace: false });
await sleep(150);
await fresh('#plain-input');
await page.keyboard.type('/email ');
check('"Keep the space" off: Space expands with nothing after', (await val('#plain-input')) === EMAIL, JSON.stringify(await val('#plain-input')));
await page.keyboard.type('!');
check('…and keeps typing right after it', (await val('#plain-input')) === EMAIL + '!', await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('/email ');
await page.keyboard.press('Backspace');
check('…Backspace still reverts', (await val('#plain-input')) === '/email', await val('#plain-input'));
await setSettings({ addSpace: true, expandMode: 'instant' });
await sleep(150);
await fresh('#plain-input');
await page.keyboard.type('hi /email');
await sleep(150);
check('"As I type": expands with no extra key', (await val('#plain-input')) === 'hi ' + EMAIL, await val('#plain-input'));
await page.keyboard.press('Backspace');
check('…Backspace reverts to the trigger', (await val('#plain-input')) === 'hi /email', await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('/emailx');
await sleep(150);
check('…expands as soon as it matches (typing continues after)', (await val('#plain-input')) === EMAIL + 'x', await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('https://x.com/email');
await sleep(150);
check('…boundary rule still applies (URL untouched)', (await val('#plain-input')) === 'https://x.com/email', await val('#plain-input'));
await fresh('#plain-ce');
await page.$eval('#plain-ce', (e) => (e.innerHTML = ''));
await page.focus('#plain-ce');
await page.keyboard.type('To /addr');
await sleep(250);
check('…multi-line in contenteditable', (await ceText('#plain-ce')).includes('Springfield, ST 12345') && !(await ceText('#plain-ce')).includes('/addr'), await ceText('#plain-ce'));
// Prefix-overlap: /e would fire before /email could be typed, so it waits for a key instead.
await probe.evaluate(async () => {
  const r = await chrome.storage.local.get('snippets');
  const now = Date.now();
  await chrome.storage.local.set({ snippets: [...r.snippets, { id: 'short-e', trigger: 'e', content: 'EEE', categoryId: null, createdAt: now, updatedAt: now, useCount: 0, lastUsedAt: null }] });
});
await sleep(150);
await fresh('#plain-input');
await page.keyboard.type('/email');
await sleep(150);
check('…a trigger that starts a longer one doesn\'t steal it (/e vs /email)', (await val('#plain-input')) === EMAIL, await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('/e ');
check('…the shorter one still expands with Space', (await val('#plain-input')) === 'EEE ', await val('#plain-input'));
// Per-snippet override: global "after a key", but /github is "as I type".
await setSettings({ expandMode: 'key' });
await probe.evaluate(async () => {
  const r = await chrome.storage.local.get('snippets');
  await chrome.storage.local.set({ snippets: r.snippets.filter((s) => s.id !== 'short-e').map((s) => (s.trigger === 'github' ? { ...s, mode: 'instant' } : s)) });
});
await sleep(150);
await fresh('#plain-input');
await page.keyboard.type('/github');
await sleep(150);
check('per-snippet "As I type" overrides the global setting', (await val('#plain-input')) === 'https://github.com/your-username', await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('/email');
await sleep(150);
check('…others still wait for a key', (await val('#plain-input')) === '/email', await val('#plain-input'));
await probe.evaluate(async () => {
  const r = await chrome.storage.local.get('snippets');
  await chrome.storage.local.set({ snippets: r.snippets.map(({ mode, ...s }) => s) });
});
await sleep(150);

// ---------------------------------------------------------------------------
section = 'refresh open tabs: ';
// What the service worker does after an update: inject the new content script into open tabs.
// The old copy must step aside so there is exactly one working instance.
{
  const tabId = await probe.evaluate(async () => (await chrome.tabs.query({ url: 'http://localhost:5599/index.html' }))[0]?.id);
  const res = await probe.evaluate(
    (id) => chrome.scripting.executeScript({ target: { tabId: id, allFrames: true }, files: ['/content-scripts/content.js'], injectImmediately: true }).then((r) => r.length, (e) => String(e)),
    tabId,
  );
  check('scripting.executeScript can inject into open tabs', typeof res === 'number' && res >= 1, res);
  await sleep(300);
  await probe.evaluate(async () => {
    const r = await chrome.storage.local.get('snippets');
    await chrome.storage.local.set({ snippets: r.snippets.map((s) => (s.trigger === 'email' ? { ...s, content: 'new@example.com' } : s)) });
  });
  await sleep(200);
  await page.bringToFront();
  await waitNoFx();
  await fresh('#plain-input');
  await page.keyboard.type('/email ');
  await sleep(200);
  check('after re-injection: edited snippet expands once, with the new text', (await val('#plain-input')) === 'new@example.com ', await val('#plain-input'));
  check('…one confetti burst (no duplicate script)', (await fxCount()) === 1, await fxCount());
  await fresh('#plain-input');
  await page.keyboard.type('hi /email ');
  await page.keyboard.press('Backspace');
  check('…Backspace revert still works', (await val('#plain-input')) === 'hi /email', await val('#plain-input'));
  await probe.evaluate(async (email) => {
    const r = await chrome.storage.local.get('snippets');
    await chrome.storage.local.set({ snippets: r.snippets.map((s) => (s.trigger === 'email' ? { ...s, content: email } : s)) });
  }, EMAIL);
  await sleep(150);
}

// ---------------------------------------------------------------------------
section = 'editors: ';
const ed = await ctx.newPage();
ed.on('pageerror', (e) => console.log('editors pageerror:', e.message));
await ed.goto('http://localhost:5599/editors.html');
await ed.waitForFunction(() => window.__editorsReady, null, { timeout: 90000 }).catch(() => console.log('editors did not all load'));
await sleep(500);
const model = (id) => ed.$eval(id, (e) => e.textContent);
const EDITORS = [
  ['Notion-style', '#notion', '#notion-state', '#notion-menu'],
  ['ProseMirror', '#pm .ProseMirror', '#pm-state'],
  ['Lexical', '#lex', '#lex-state'],
  ['Slate', '#slate [data-slate-editor]', '#slate-state', '#slate-menu'],
  ['Quill', '#quill .ql-editor', '#quill-state', '#quill-menu'],
];
for (const [name, sel, state, menu] of EDITORS) {
  if (!(await ed.$(sel))) {
    check(`${name} loaded`, false, await model(state));
    continue;
  }
  await ed.click(sel);
  await ed.keyboard.type('Hi /email');
  await sleep(150);
  if (menu) check(`${name}: "/" opened its own menu`, (await ed.$eval(menu, (m) => m.dataset.open)) === 'true');
  await ed.keyboard.press(' ');
  await sleep(300);
  if (menu) check(`${name}: its menu closed after expansion`, (await ed.$eval(menu, (m) => m.dataset.open)) === 'false');
  await ed.keyboard.type('x');
  await sleep(200);
  let m = await model(state);
  check(`${name}: single-line in model`, m.includes(`Hi ${EMAIL} x`) && !m.includes('/email'), m);
  await ed.keyboard.press('Backspace');
  await ed.keyboard.press('Enter');
  await ed.keyboard.type('To /addr ');
  await sleep(300);
  m = await model(state);
  check(`${name}: multi-line in model`, m.includes('123 Main Street') && m.includes('Springfield, ST 12345') && !m.includes('/addr'), m);
  await ed.keyboard.press('Enter');
  await ed.keyboard.type('R /github ');
  await sleep(300);
  await ed.keyboard.press('Backspace');
  await sleep(300);
  m = await model(state);
  check(`${name}: Backspace revert`, m.includes('R /github') && !m.includes('your-username'), m);
  if (menu) await ed.keyboard.press('Escape'); // close the reopened slash menu (Escape blurs Lexical)
  await ed.keyboard.press('End');
  await ed.keyboard.press('Enter');
  await ed.keyboard.type('F /email fast!');
  await sleep(400);
  m = await model(state);
  check(`${name}: fast typing kept`, m.includes(`F ${EMAIL} fast!`), m);
}
// "As I type" in rich editors (async paste path): expands with no key, typing continues after.
await setSettings({ expandMode: 'instant' });
await sleep(150);
for (const [name, sel, state, menu] of EDITORS) {
  if (!(await ed.$(sel))) continue;
  await ed.click(sel);
  await ed.keyboard.press('End');
  await ed.keyboard.press('Enter');
  await ed.keyboard.type('I /email');
  await sleep(350);
  await ed.keyboard.type(' ok');
  await sleep(300);
  const m = await model(state);
  check(`${name}: "As I type" expands in the model`, m.includes(`I ${EMAIL} ok`) && !m.includes('I /email'), m);
  if (menu) check(`${name}: …its slash menu closed`, (await ed.$eval(menu, (x) => x.dataset.open)) === 'false');
}
await setSettings({ expandMode: 'key' });
await sleep(150);
await ed.close();

// ---------------------------------------------------------------------------
section = 'popup: ';
const pop = await ctx.newPage();
await pop.emulateMedia({ colorScheme: 'dark' });
await pop.setViewportSize({ width: 380, height: 600 });
await pop.goto(`chrome-extension://${extId}/popup.html`);
await pop.waitForSelector('[data-trigger="email"]');
await sleep(400);
const cnt = await pop.textContent('[data-testid=snippet-count]');
check('shows "5 snippets"', cnt === '5 snippets', cnt);
const bg = await pop.evaluate(() => {
  const c = (el) => getComputedStyle(el).backgroundColor;
  const rootEl = document.getElementById('root');
  return {
    html: c(document.documentElement), body: c(document.body), root: c(rootEl),
    margin: getComputedStyle(document.body).margin,
    bodyH: Math.round(document.body.getBoundingClientRect().height), rootH: Math.round(rootEl.getBoundingClientRect().height),
    appH: Math.round(rootEl.firstElementChild.getBoundingClientRect().height),
  };
});
const DARK = 'rgb(20, 20, 22)';
check('html, body, #root all dark', bg.html === DARK && bg.body === DARK && bg.root === DARK, JSON.stringify(bg));
check('no default body margin', bg.margin === '0px', bg.margin);
check('body height = content height (popup sizes to content, no gap)', bg.bodyH === bg.rootH && bg.rootH === bg.appH, JSON.stringify(bg));
// Pixel check: size the viewport like Chrome does (to the content), plus a taller one, no white rows.
for (const h of [bg.rootH, 600]) {
  await pop.setViewportSize({ width: 380, height: h });
  await sleep(100);
  const buf = await pop.screenshot();
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  let white = 0;
  for (let y = info.height - 12; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (data[i] > 230 && data[i + 1] > 230 && data[i + 2] > 230) white++;
    }
  check(`no white strip at bottom (viewport ${h}px)`, white === 0, `${white} white px`);
}
await pop.setViewportSize({ width: 380, height: bg.rootH });
await pop.screenshot({ path: path.join(shots, 'popup-dark.png') });

await pop.click('button[aria-label="New snippet"]');
await pop.waitForSelector('form[aria-label="New snippet"]');
await sleep(300);
await pop.screenshot({ path: path.join(shots, 'popup-new.png') });
await pop.fill('form[aria-label="New snippet"] input', 'email');
await pop.fill('form[aria-label="New snippet"] textarea', 'dup');
await pop.click('form[aria-label="New snippet"] button[type=submit]');
const dupErr = await pop.textContent('form[aria-label="New snippet"] [role=alert]').catch(() => '');
check('duplicate trigger rejected', /already used/.test(dupErr), dupErr);
await pop.fill('form[aria-label="New snippet"] input', '');
await pop.fill('form[aria-label="New snippet"] input', '/sig'); // leading prefix is stripped
await pop.fill('form[aria-label="New snippet"] textarea', 'Best,\nRK');
await pop.click('form[aria-label="New snippet"] button[type=submit]');
await pop.waitForSelector('[data-trigger="sig"]');
check('add (typed "/sig" stored as "sig")', (await storage()).snippets.some((s) => s.trigger === 'sig'));
await pop.click('[data-trigger="github"] button');
await pop.waitForSelector('form[aria-label="Edit snippet"]');
await sleep(250);
await pop.screenshot({ path: path.join(shots, 'popup-edit.png') });
await pop.fill('form[aria-label="Edit snippet"] textarea', 'https://github.com/rk');
await pop.click('form[aria-label="Edit snippet"] button[type=submit]');
await sleep(300);
check('quick edit saves', (await storage()).snippets.find((s) => s.trigger === 'github')?.content === 'https://github.com/rk');
// ⋯ menu
await pop.click('[data-trigger="sig"] button[aria-label="Actions for /sig"]');
await pop.waitForSelector('[role=menu]');
await sleep(250);
await pop.screenshot({ path: path.join(shots, 'popup-menu.png') });
{
  const m = await pop.evaluate(() => {
    const r = document.querySelector('[role=menu]').getBoundingClientRect();
    return { items: [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((b) => b.textContent), top: r.top, bottom: r.bottom, vh: innerHeight, focus: document.activeElement?.textContent };
  });
  check('⋯ opens a menu (Edit, Duplicate, Copy text, Delete)', ['Edit', 'Duplicate', 'Copy text', 'Delete'].every((x) => m.items.includes(x)), m.items.join(','));
  check('…fully inside the popup, first item focused', m.top >= 0 && m.bottom <= m.vh + 1 && m.focus === 'Edit', JSON.stringify(m));
}
await pop.keyboard.press('Escape');
await sleep(250);
check('…Escape closes it', (await pop.locator('[role=menu]').count()) === 0);
await pop.click('[data-trigger="sig"] button[aria-label="Actions for /sig"]');
await pop.click('[role=menu] button:has-text("Duplicate")');
await sleep(400);
check('Duplicate → sig-copy', (await storage()).snippets.some((s) => s.trigger === 'sig-copy' && s.content === 'Best,\nRK'));
await pop.click('[data-trigger="sig-copy"] button[aria-label="Actions for /sig-copy"]');
await pop.click('[role=menu] button:has-text("Delete")');
check('Delete asks once more', (await pop.locator('[role=menu] button:has-text("Click again to delete")').count()) === 1 && (await storage()).snippets.some((s) => s.trigger === 'sig-copy'));
await pop.click('[role=menu] button:has-text("Click again to delete")');
await sleep(500);
check('…then deletes', (await pop.locator('[data-trigger="sig-copy"]').count()) === 0 && !(await storage()).snippets.some((s) => s.trigger === 'sig-copy'));
await pop.click('[data-trigger="sig"] button[aria-label="Actions for /sig"]');
await pop.click('[role=menu] button:has-text("Delete")');
await pop.click('[role=menu] button:has-text("Click again to delete")');
await sleep(500);
check('delete', (await pop.locator('[data-trigger="sig"]').count()) === 0 && !(await storage()).snippets.some((s) => s.trigger === 'sig'));
await pop.fill('input[type=search]', 'addr');
await sleep(400);
check('search filters', (await pop.locator('[data-trigger]').count()) === 1);
await pop.close();

// ---------------------------------------------------------------------------
section = 'dashboard: ';
const dash = await ctx.newPage();
await dash.emulateMedia({ colorScheme: 'dark' });
await dash.setViewportSize({ width: 1280, height: 860 });
dash.on('pageerror', (e) => console.log('dashboard pageerror:', e.message));
await dash.goto(`chrome-extension://${extId}/options.html`);
await dash.waitForSelector('[data-trigger="email"]');
await sleep(300);
await dash.screenshot({ path: path.join(shots, 'dashboard-snippets.png') });

// Create
await dash.click('button:has-text("New snippet")');
await dash.waitForSelector('#drawer-trigger');
await sleep(300);
await dash.fill('#drawer-trigger', 'email');
await dash.fill('#drawer-content', 'x');
await dash.click('button:has-text("Create snippet")');
const dErr = await dash.textContent('[role=dialog] [role=alert]').catch(() => '');
check('duplicate rejected in drawer', /already used/.test(dErr), dErr);
await dash.fill('#drawer-trigger', 'thanks');
await dash.fill('#drawer-content', 'Thanks a lot!\nRK');
await sleep(250);
await dash.screenshot({ path: path.join(shots, 'dashboard-drawer.png') });
await dash.click('button:has-text("Create snippet")');
await dash.waitForSelector('[data-trigger="thanks"]');
check('create', (await storage()).snippets.some((s) => s.trigger === 'thanks' && s.content === 'Thanks a lot!\nRK'));
// Created snippet works immediately in an open tab
await page.bringToFront();
await fresh('#plain-textarea');
await page.keyboard.type('/thanks ');
check('new snippet live in open tab', (await val('#plain-textarea')) === 'Thanks a lot!\nRK ', JSON.stringify(await val('#plain-textarea')));
await dash.bringToFront();

// Category create + assign
await dash.click('button[aria-label="New category"]');
await dash.fill('[role=dialog] input', 'Work');
await dash.click('button:has-text("Create category")');
await sleep(400);
let cats = (await storage()).categories;
check('category created', cats.length === 1 && cats[0].name === 'Work', JSON.stringify(cats));
await dash.click('[data-trigger="thanks"] button');
await dash.waitForSelector('#drawer-trigger');
await dash.click('[role=dialog] button[aria-pressed]:has-text("Work")');
await dash.fill('#drawer-content', 'Thank you!');
await dash.click('button:has-text("Save changes")');
await sleep(500);
let thanks = (await storage()).snippets.find((s) => s.trigger === 'thanks');
check('edit content + assign category', thanks.content === 'Thank you!' && thanks.categoryId === cats[0].id, JSON.stringify(thanks));
await dash.click('button[aria-pressed]:has-text("Work")'); // sidebar filter
await sleep(400);
check('category filter', (await dash.locator('[data-testid=dashboard-list] [data-trigger]').count()) === 1);
await dash.screenshot({ path: path.join(shots, 'dashboard-category.png') });
// Rename trigger
await dash.click('[data-trigger="thanks"] button');
await dash.fill('#drawer-trigger', 'ty');
await dash.click('button:has-text("Save changes")');
await sleep(400);
check('rename trigger', (await storage()).snippets.some((s) => s.trigger === 'ty'));
// Delete category -> snippet uncategorized
await dash.hover('li:has(button:has-text("Work"))');
await dash.click('button[aria-label="Edit category Work"]');
await dash.click('[role=dialog] button:has-text("Delete")');
await dash.click('[role=dialog] button:has-text("Delete category?")');
await sleep(500);
st = await storage();
check('delete category uncategorizes its snippets', st.categories.length === 0 && st.snippets.find((s) => s.trigger === 'ty').categoryId === null);
// ⋯ menu: Move to category, Duplicate, Delete
await dash.click('button[aria-label="New category"]');
await dash.fill('[role=dialog] input', 'Personal');
await dash.click('button:has-text("Create category")');
await sleep(400);
await dash.click('[data-trigger="ty"] button[aria-label="Actions for /ty"]');
await dash.waitForSelector('[role=menu]');
await sleep(250);
await dash.screenshot({ path: path.join(shots, 'dashboard-menu.png') });
await dash.click('[role=menu] button:has-text("Personal")');
await sleep(400);
cats = (await storage()).categories;
check('⋯ Move to category', (await storage()).snippets.find((s) => s.trigger === 'ty').categoryId === cats.find((c) => c.name === 'Personal')?.id);
await dash.click('[data-trigger="ty"] button[aria-label="Actions for /ty"]');
await dash.click('[role=menu] button:has-text("Copy text")');
await sleep(300);
check('⋯ Copy text shows a toast', (await dash.locator('[role=status]:has-text("Copied")').count()) === 1);
// Delete snippet from the drawer
await dash.click('[data-trigger="ty"] button');
await dash.click('[role=dialog] button:has-text("Delete")');
await dash.click('[role=dialog] button:has-text("Delete snippet?")');
await sleep(500);
check('delete snippet (drawer)', !(await storage()).snippets.some((s) => s.trigger === 'ty') && (await dash.locator('[data-trigger="ty"]').count()) === 0);
await dash.hover('li:has(button:has-text("Personal"))');
await dash.click('button[aria-label="Edit category Personal"]');
await dash.click('[role=dialog] button:has-text("Delete")');
await dash.click('[role=dialog] button:has-text("Delete category?")');
await sleep(400);
// Per-snippet "Expands" in the drawer
await dash.click('[data-trigger="github"] button');
await dash.waitForSelector('#drawer-trigger');
await dash.click('[role=dialog] [role=radiogroup][aria-label="Expands"] button:has-text("As I type")');
await dash.click('button:has-text("Save changes")');
await sleep(400);
check('drawer: per-snippet "As I type" saved', (await storage()).snippets.find((s) => s.trigger === 'github').mode === 'instant');
await dash.click('[data-trigger="github"] button');
await dash.waitForSelector('#drawer-trigger');
await dash.click('[role=dialog] [role=radiogroup][aria-label="Expands"] button:has-text("Default")');
await dash.click('button:has-text("Save changes")');
await sleep(400);
check('drawer: back to Default removes the override', !('mode' in (await storage()).snippets.find((s) => s.trigger === 'github')));
// Search
await dash.fill('input[aria-label="Search snippets"]', 'github.com');
await sleep(400);
check('search matches content', (await dash.locator('[data-testid=dashboard-list] [data-trigger]').count()) === 1);
await dash.fill('input[aria-label="Search snippets"]', '');

// ---------------------------------------------------------------------------
section = 'settings: ';
await dash.click('nav >> text=Settings');
await dash.waitForSelector('#set-confetti');
await sleep(300);
await dash.screenshot({ path: path.join(shots, 'dashboard-settings.png'), fullPage: true });
await dash.fill('#set-volume', '0.6');
await dash.click('#set-confetti');
await dash.click('#set-sound');
await dash.click('#set-enter');
await dash.click('[role=radiogroup][aria-label=Prefix] >> text=;');
await dash.click('[role=radiogroup][aria-label=Theme] >> text=Light');
await sleep(500);
st = await storage();
check('saved: confetti/sound/enter', st.settings.confetti === false && st.settings.sound === false && st.settings.expandOnEnter === true, JSON.stringify(st.settings));
check('saved: prefix ";"', st.settings.prefix === ';');
check('saved: volume 0.6', st.settings.volume === 0.6, st.settings.volume);
check('theme applies instantly', !(await dash.evaluate(() => document.documentElement.classList.contains('dark'))));
// When to expand + keep the space
await dash.click('[role=radiogroup][aria-label="When to expand"] >> text=As I type');
await dash.click('#set-addspace');
await sleep(400);
st = await storage();
check('saved: "As I type" + keep space off', st.settings.expandMode === 'instant' && st.settings.addSpace === false, JSON.stringify(st.settings));
await page.bringToFront();
await fresh('#plain-input');
await page.keyboard.type(';email');
await sleep(150);
check('open tab switches to "As I type" instantly', (await val('#plain-input')) === EMAIL, await val('#plain-input'));
await dash.bringToFront();
await dash.click('[role=radiogroup][aria-label="When to expand"] >> text=After a key');
await dash.click('#set-addspace');
await sleep(300);
// Sound upload (custom sound)
{
  const wav = path.join(os.tmpdir(), 'rk-ding.wav');
  fs.writeFileSync(wav, Buffer.from(TEST_WAV.split(',')[1], 'base64'));
  await dash.setInputFiles('#sound-file', wav);
  await dash.waitForSelector('[data-testid=sound-name]:has-text("rk-ding.wav")', { timeout: 3000 }).catch(() => {});
  st = await storage();
  check('upload a sound: stored + selected', st.customSound?.name === 'rk-ding.wav' && st.customSound.dataUrl.startsWith('data:audio/wav;base64,') && st.settings.soundType === 'custom', JSON.stringify({ n: st.customSound?.name, t: st.settings.soundType }));
  const txt = path.join(os.tmpdir(), 'rk-not-audio.txt');
  fs.writeFileSync(txt, 'hello');
  await dash.setInputFiles('#sound-file', txt);
  check('non-audio file rejected', /audio file/.test(await dash.textContent('[role=alert]').catch(() => '')));
  await dash.screenshot({ path: path.join(shots, 'dashboard-sound.png'), fullPage: true });
  await dash.click('button:has-text("Remove")');
  await sleep(400);
  st = await storage();
  check('remove sound: back to Pop', !st.customSound && st.settings.soundType === 'pop', JSON.stringify(st.settings.soundType));
}
// Open tab picks up the new prefix instantly
await page.bringToFront();
await fresh('#plain-input');
await page.keyboard.type(';email ');
check('open tab uses new prefix ";"', (await val('#plain-input')) === EMAIL + ' ', await val('#plain-input'));
await fresh('#plain-input');
await page.keyboard.type('/email ');
check('old prefix "/" no longer expands', (await val('#plain-input')) === '/email ');
await dash.bringToFront();
// Custom prefix
await dash.click('[role=radiogroup][aria-label=Prefix] >> text=Custom');
await dash.fill('#custom-prefix', 'ab');
await dash.click('button:has-text("Use prefix")');
check('custom prefix: letters rejected', /symbol/.test(await dash.textContent('[role=alert]').catch(() => '')));
await dash.fill('#custom-prefix', '!!');
await dash.click('button:has-text("Use prefix")');
await sleep(300);
check('custom prefix "!!" saved', (await storage()).settings.prefix === '!!');
// Blocked site
await dash.fill('#blocked-input', 'http://localhost:5599/index.html');
await dash.click('button:has-text("Block site")');
await sleep(300);
check('blocked site normalized to host', JSON.stringify((await storage()).settings.blockedSites) === '["localhost"]', JSON.stringify((await storage()).settings.blockedSites));
await page.bringToFront();
await fresh('#plain-input');
await page.keyboard.type('!!email ');
check('blocked site: no expansion', (await val('#plain-input')) === '!!email ');
await dash.bringToFront();
// Persistence across reload
await dash.reload();
await dash.waitForSelector('#set-confetti');
await sleep(300);
const persisted = await dash.evaluate(() => ({
  confetti: document.querySelector('#set-confetti').getAttribute('aria-checked'),
  sound: document.querySelector('#set-sound').getAttribute('aria-checked'),
  custom: document.querySelector('#custom-prefix')?.value,
  volume: document.querySelector('#set-volume').value,
  light: !document.documentElement.classList.contains('dark'),
  blocked: document.querySelector('[data-testid=blocked-list]').textContent,
}));
check('persist after reload', persisted.confetti === 'false' && persisted.sound === 'false' && persisted.custom === '!!' && persisted.volume === '0.6' && persisted.light && persisted.blocked.includes('localhost'), JSON.stringify(persisted));
await dash.screenshot({ path: path.join(shots, 'dashboard-settings-light.png'), fullPage: true });
await dash.click('button[aria-label="Unblock localhost"]');
await dash.click('[role=radiogroup][aria-label=Prefix] >> text=/');
await dash.click('[role=radiogroup][aria-label=Theme] >> text=System');
await dash.click('#set-confetti');
await dash.click('#set-sound');
await dash.click('#set-enter');
await sleep(400);
st = await storage();
check('restored defaults', st.settings.prefix === '/' && st.settings.blockedSites.length === 0 && st.settings.confetti && st.settings.sound && !st.settings.expandOnEnter && st.settings.expandMode === 'key' && st.settings.addSpace, JSON.stringify(st.settings));

// ---------------------------------------------------------------------------
section = 'import/export: ';
await dash.click('nav >> text=Import & export');
await dash.waitForSelector('#export-btn');
const [download] = await Promise.all([dash.waitForEvent('download'), dash.click('#export-btn')]);
const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
check('export has version + data', exported.app === 'rk-snippets' && exported.version === 2 && exported.snippets.length === 5 && exported.settings.prefix === '/', `${download.suggestedFilename()} v${exported.version} n=${exported.snippets?.length}`);
const v1File = path.join(os.tmpdir(), 'rk-v1-import.json');
fs.writeFileSync(v1File, JSON.stringify({ version: 1, snippets: [{ trigger: ';hello', content: 'Hello there' }, { trigger: ';email', content: 'new@example.com' }, { trigger: 'bad trigger', content: 'x' }, { nope: 1 }], settings: { prefix: ';' } }));
await dash.setInputFiles('#import-file', v1File);
await dash.waitForSelector('[data-testid=import-summary]');
check('v1 file validated (2 ok, 2 skipped)', (await dash.textContent('[data-testid=import-summary]')).includes('Found 2 snippets'), await dash.textContent('[data-testid=import-summary]'));
await dash.screenshot({ path: path.join(shots, 'dashboard-import.png') });
await dash.click('#import-btn');
await sleep(500);
st = await storage();
check('merge: adds "hello", updates "email", keeps others', st.snippets.length === 6 && st.snippets.find((s) => s.trigger === 'hello')?.content === 'Hello there' && st.snippets.find((s) => s.trigger === 'email')?.content === 'new@example.com', st.snippets.map((s) => s.trigger).join(','));
check('settings not imported unless asked', st.settings.prefix === '/');
fs.writeFileSync(v1File, '{ not json');
await dash.setInputFiles('#import-file', v1File);
check('invalid JSON shows an error', /valid JSON/.test(await dash.textContent('[role=alert]').catch(() => '')));
fs.writeFileSync(v1File, JSON.stringify(exported));
await dash.setInputFiles('#import-file', v1File);
await dash.waitForSelector('[data-testid=import-summary]');
await dash.click('[role=radio]:has-text("Replace")');
await dash.click('#import-btn');
await sleep(500);
st = await storage();
check('replace restores the export exactly', st.snippets.length === 5 && st.snippets.find((s) => s.trigger === 'email')?.content === EMAIL && !st.snippets.some((s) => s.trigger === 'hello'));

// ---------------------------------------------------------------------------
section = 'help & developer: ';
await dash.click('nav >> text=Help');
await dash.waitForSelector('section[aria-label=Help]');
await sleep(300);
check('help: how-to, tips, privacy and version', (await dash.textContent('section[aria-label=Help]')).match(/How to use it[\s\S]*Good to know[\s\S]*Your privacy[\s\S]*version \d/) !== null);
await dash.screenshot({ path: path.join(shots, 'dashboard-help.png'), fullPage: true });
await dash.click('nav >> text=Developer');
await dash.waitForSelector('[data-testid=developer-card]');
await sleep(800);
{
  const link = await dash.$eval('#portfolio-link', (a) => ({ href: a.href, target: a.target, rel: a.rel }));
  check('developer: portfolio link opens in a new tab', link.href === 'https://rishankoiry.vercel.app/' && link.target === '_blank' && link.rel.includes('noopener'), JSON.stringify(link));
  const txt = await dash.textContent('section[aria-label=Developer]');
  check('developer: name, email and links', ['Rishan Koiry', 'Open to freelance', 'koiryrishan1@gmail.com', 'GitHub', 'WhatsApp'].every((x) => txt.includes(x)));
  await dash.screenshot({ path: path.join(shots, 'dashboard-developer.png'), fullPage: true });
}

// usage tracking
section = '';
check('usage counts recorded', st.snippets.find((s) => s.trigger === 'email')?.useCount > 0);

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : '   -> ' + r.detail}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`);
await ctx.close();
server.close();
fs.rmSync(userDir, { recursive: true, force: true });
process.exit(results.every((r) => r.ok) ? 0 : 1);
