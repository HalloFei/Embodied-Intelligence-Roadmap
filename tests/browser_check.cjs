'use strict';

/**
 * End-to-end browser checks for dist/index.html.
 *
 * Requirements: Node.js 22+ (global WebSocket/fetch) and an installed
 * Chromium-based browser. Override browser discovery with BROWSER_PATH.
 * No npm packages, no network access and no test framework are required.
 */

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const PAGE = pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findBrowser() {
  if (process.env.BROWSER_PATH) {
    assert.ok(fs.existsSync(process.env.BROWSER_PATH), `BROWSER_PATH does not exist: ${process.env.BROWSER_PATH}`);
    return process.env.BROWSER_PATH;
  }
  const candidates = process.platform === 'win32'
    ? [
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
        ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  assert.ok(found, 'No Chromium-based browser found; set BROWSER_PATH to Chrome/Edge/Chromium');
  return found;
}

async function main() {
  assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'index.html')), 'dist/index.html is missing; run python scripts/build.py');
  const browserPath = findBrowser();
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'roadmap-browser-'));
  const downloadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadmap-download-'));
  const port = 9300 + Math.floor(Math.random() * 500);
  const args = [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--no-default-browser-check', '--disable-dev-shm-usage', '--disable-background-networking',
    `--remote-debugging-port=${port}`, `--user-data-dir=${userData}`,
    '--remote-allow-origins=*', '--window-size=1440,1000', 'about:blank',
  ];
  if (process.platform === 'linux') args.unshift('--no-sandbox');

  const proc = spawn(browserPath, args, { stdio: 'ignore' });
  let ws;
  const browserErrors = [];
  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();

  try {
    let target = null;
    for (let i = 0; i < 80; i++) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json/list`);
        const targets = await response.json();
        target = targets.find((item) => item.type === 'page');
        if (target) break;
      } catch (error) { /* browser still starting */ }
      await sleep(200);
    }
    assert.ok(target, 'Could not connect to the headless browser debugging endpoint');

    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const handler = pending.get(message.id);
        if (!handler) return;
        pending.delete(message.id);
        if (message.error) handler.reject(new Error(JSON.stringify(message.error)));
        else handler.resolve(message.result);
        return;
      }
      if (message.method === 'Runtime.exceptionThrown') {
        browserErrors.push('EXCEPTION: ' + (message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text));
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        browserErrors.push('console.error: ' + message.params.args.map((arg) => arg.value || arg.description || '').join(' '));
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        browserErrors.push('log.error: ' + message.params.entry.text);
      }
      for (const handler of listeners.get(message.method) || []) handler(message.params);
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const once = (method, timeout = 15000) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), timeout);
      const handler = (params) => {
        clearTimeout(timer);
        listeners.get(method).splice(listeners.get(method).indexOf(handler), 1);
        resolve(params);
      };
      listeners.set(method, [...(listeners.get(method) || []), handler]);
    });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (result.exceptionDetails) {
        throw new Error('evaluate failed: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
      }
      return result.result.value;
    };
    const navigate = async () => {
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url: PAGE });
      await loaded;
      for (let i = 0; i < 60; i++) {
        const ready = await evaluate('document.readyState === "complete" && document.querySelectorAll(".mission").length === 13');
        if (ready) return;
        await sleep(100);
      }
      throw new Error('page did not finish rendering');
    };
    const click = async (selector) => {
      const clicked = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('missing click target'); el.click(); return true; })()`);
      assert.equal(clicked, true);
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await navigate();
    await sleep(300);

    const structure = await evaluate(`(() => ({
      missions: document.querySelectorAll('.mission').length,
      proofs: document.querySelectorAll('input[data-check]').length,
      viva: document.querySelectorAll('.viva-card').length,
      projects: document.querySelectorAll('.project-card').length,
      frontiers: document.querySelectorAll('.frontier-card').length,
      layers: document.querySelectorAll('.layer').length,
      acts: document.querySelectorAll('.act').length,
      localLinks: [...document.querySelectorAll('a[href^="../"]')].length,
      hasStartSection: !!document.getElementById('start'),
      hasOldBaseline: document.body.innerText.includes('这个仓库里的你'),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))()`);
    assert.deepEqual(structure, {
      missions: 13, proofs: 26, viva: 24, projects: 15, frontiers: 7, layers: 5, acts: 5,
      localLinks: 0, hasStartSection: false, hasOldBaseline: false, scrollWidth: 1440, innerWidth: 1440,
    });

    // Route builder: focus changes for one of the three tracks and weekly-hours estimate updates.
    await click('[data-track="sim2real"]');
    await click('[data-hours="16"]');
    const route = await evaluate(`(() => ({
      weeks: document.querySelector('.eta-number')?.textContent,
      focusIds: [...document.querySelectorAll('.mission.is-focus')].map((node) => node.dataset.id),
      trackPressed: document.querySelector('[data-track="sim2real"]').getAttribute('aria-pressed'),
      hourPressed: document.querySelector('[data-hours="16"]').getAttribute('aria-pressed'),
    }))()`);
    assert.equal(route.weeks, '31');
    assert.deepEqual(route.focusIds, ['M02', 'M08', 'M09', 'M10', 'M11', 'M12']);
    assert.equal(route.trackPressed, 'true');
    assert.equal(route.hourPressed, 'true');

    // Evidence checkbox persists together with the chosen route after a reload.
    await click('input[data-check="m01a"]');
    await sleep(150);
    assert.equal(await evaluate('document.querySelector("[data-nav-done]").textContent'), '1');
    assert.equal(await evaluate('document.querySelector("#mission-M01 [data-status]").textContent'), '1 / 2');
    await navigate();
    await sleep(200);
    assert.equal(await evaluate('document.querySelector("input[data-check=\\"m01a\\"]").checked'), true);
    assert.equal(await evaluate('document.querySelector("[data-track=\\"sim2real\\"]").getAttribute("aria-pressed")'), 'true');
    assert.equal(await evaluate('document.querySelector("[data-hours=\\"16\\"]").getAttribute("aria-pressed")'), 'true');

    // Hash navigation opens a collapsed mission.
    await evaluate('location.hash = "#mission-M08"');
    await sleep(350);
    assert.equal(await evaluate('document.getElementById("mission-M08").open'), true);

    // Project filter.
    await click('[data-project-filter="vla"]');
    const visibleProjects = await evaluate(`[...document.querySelectorAll('.project-card')].filter((card) => !card.hidden).map((card) => card.dataset.project)`);
    assert.deepEqual(visibleProjects, ['libero', 'lerobot', 'openvla', 'openpi']);
    await click('[data-project-filter="all"]');

    // Oral-defense self-rating and random picker.
    await click('#viva-V01 summary');
    await click('[data-viva-rate="V01"][data-rating="ok"]');
    assert.equal(await evaluate('document.querySelector("[data-viva-ok]").textContent'), '1');
    assert.equal(await evaluate('document.getElementById("viva-V01").classList.contains("is-mastered")'), true);
    await click('[data-action="random-viva"]');
    await sleep(450);
    assert.match(await evaluate('document.getElementById("toast").textContent'), /^抽到 V\d{2} · /);

    // Import: unknown keys, wrong value types and prototype-looking keys are discarded.
    const importResult = await evaluate(`(async () => {
      const input = document.getElementById('import-file');
      const payload = { app: 'embodied-intelligence-roadmap', version: 1, state: {
        checks: { m02a: true, m02b: true, m05a: true, bad_id: true, m03a: false, m04a: 'yes' },
        viva: { V01: 'ok', V02: 'stuck', V03: 'nonsense', BAD: 'ok' },
        track: 'control', hours: 24, evil: 'ignored'
      }};
      const transfer = new DataTransfer();
      transfer.items.add(new File([JSON.stringify(payload)], 'progress.json', { type: 'application/json' }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 450));
      return {
        storage: JSON.parse(localStorage.getItem('embodied-intelligence-roadmap-v1')),
        navDone: document.querySelector('[data-nav-done]').textContent,
        vivaOk: document.querySelector('[data-viva-ok]').textContent,
        vivaStuck: document.querySelector('[data-viva-stuck]').textContent,
        m02status: document.querySelector('#mission-M02 [data-status]')?.textContent,
        trackPressed: document.querySelector('[data-track="control"]')?.getAttribute('aria-pressed'),
        hoursPressed: document.querySelector('[data-hours="24"]')?.getAttribute('aria-pressed'),
      };
    })()`);
    assert.deepEqual(importResult.storage, {
      checks: { m02a: true, m02b: true, m05a: true },
      viva: { V01: 'ok', V02: 'stuck' },
      track: 'control', hours: 24,
    });
    assert.equal(importResult.navDone, '3');
    assert.equal(importResult.vivaOk, '1');
    assert.equal(importResult.vivaStuck, '1');
    assert.equal(importResult.m02status, '2 / 2');
    assert.equal(importResult.trackPressed, 'true');
    assert.equal(importResult.hoursPressed, 'true');

    // Reset asks for confirmation, then returns to a fresh state.
    const resetResult = await evaluate(`(async () => {
      window.confirm = () => true;
      document.querySelector('[data-action="reset"]').click();
      await new Promise((resolve) => setTimeout(resolve, 250));
      return {
        storage: JSON.parse(localStorage.getItem('embodied-intelligence-roadmap-v1')),
        navDone: document.querySelector('[data-nav-done]').textContent,
        m01checked: document.querySelector('input[data-check="m01a"]').checked,
        learningPressed: document.querySelector('[data-track="learning"]').getAttribute('aria-pressed'),
      };
    })()`);
    assert.deepEqual(resetResult, {
      storage: { checks: {}, viva: {}, track: 'learning', hours: 10 },
      navDone: '0', m01checked: false, learningPressed: 'true',
    });

    // Export actually downloads a valid JSON state file.
    try { await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir, eventsEnabled: true }); } catch (error) { /* older protocol */ }
    await click('[data-action="export"]');
    let exported = null;
    for (let i = 0; i < 30; i++) {
      const files = fs.readdirSync(downloadDir).filter((name) => name.endsWith('.json'));
      if (files.length) { exported = JSON.parse(fs.readFileSync(path.join(downloadDir, files[0]), 'utf8')); break; }
      await sleep(100);
    }
    assert.ok(exported, 'export did not produce a JSON file');
    assert.equal(exported.app, 'embodied-intelligence-roadmap');
    assert.deepEqual(Object.keys(exported.state).sort(), ['checks', 'hours', 'track', 'viva']);
    assert.deepEqual(exported.state.checks, {});

    // Mobile layout: a fresh load under a 390px viewport must not overflow horizontally.
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate();
    await sleep(250);
    const mobile = await evaluate(`(() => {
      const bad = [];
      for (const el of document.querySelectorAll('body *')) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.right > 392 && getComputedStyle(el).position !== 'fixed') {
          if (!el.closest('.sol-scroll') && !el.closest('.topnav') && !el.closest('.roadmap-strip') && !el.closest('.route-shell')) {
            bad.push({ tag: el.tagName, cls: String(el.className), right: Math.round(rect.right) });
          }
        }
      }
      return { innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, bad: bad.slice(0, 10) };
    })()`);
    assert.deepEqual(mobile, { innerWidth: 390, scrollWidth: 390, bad: [] });

    assert.deepEqual(browserErrors, [], 'browser console/runtime errors were reported');
    console.log('ok: browser checks passed (13 missions, 26 evidence items, 24 viva cards; route, filters, persistence, import/export/reset and mobile layout)');
  } finally {
    try { if (ws) ws.close(); } catch (error) { /* ignore */ }
    try { proc.kill(); } catch (error) { /* ignore */ }
    await sleep(250);
    try { fs.rmSync(userData, { recursive: true, force: true }); } catch (error) { /* ignore */ }
    try { fs.rmSync(downloadDir, { recursive: true, force: true }); } catch (error) { /* ignore */ }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
