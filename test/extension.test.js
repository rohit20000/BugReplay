const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require('playwright');

test('extension exports trusted clicks and dashboard validates imports offline', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bugreplay-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const ext = path.join(dir, 'extension');
  fs.cpSync(path.resolve(__dirname, '../extension'), ext, { recursive: true });
  const manifest = require('../extension/manifest.json');
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'tabCapture', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  // Simulate a toolbar grant on the test origin in this temporary copy only.
  fs.writeFileSync(path.join(ext, 'manifest.json'), JSON.stringify({
    ...manifest, host_permissions: ['http://127.0.0.1/*']
  }));
  const context = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
    channel: 'chromium', executablePath: process.env.BUGREPLAY_CHROMIUM || undefined,
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  try {
    context.setDefaultTimeout(6000);
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const page = context.pages()[0];
    const popup = await context.newPage();
    await popup.goto(worker.url().replace('worker.js', 'popup.html'));
    await popup.getByText('Record this tab').waitFor();
    await popup.getByText('Record clicks only').waitFor();
    await popup.close();
    await page.bringToFront();
    await page.route('http://127.0.0.1/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<input type="password"><button id="private"><span>secret</span></button><a href="#private">next</a>'
    }));
    await page.goto('http://127.0.0.1/private');
    const inject = () => worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['record.js'] });
    });
    await inject();
    await inject();
    const panel = page.locator('html > div');
    assert.equal(await panel.count(), 1);
    await page.fill('input', 'secret');
    await page.click('input');
    await page.evaluate(() => document.querySelector('button').click());
    await page.click('span');
    await page.click('a');
    const box = await panel.boundingBox();
    const download = page.waitForEvent('download');
    await page.mouse.click(box.x + 45, box.y + box.height - 30);
    const exported = await (await download).path();
    const report = JSON.parse(fs.readFileSync(exported, 'utf8'));
    assert.deepEqual(report, { version: 1, steps: [
      { action: 'click', kind: 'button', path: [2, 2] },
      { action: 'click', kind: 'link', path: [2, 3] }
    ] });
    await inject();
    const next = await panel.boundingBox();
    await page.mouse.click(next.x + next.width - 40, next.y + next.height - 30);
    assert.equal(await panel.count(), 0);

    const dashboard = await context.newPage();
    await dashboard.route('http://127.0.0.1/**', route => route.fulfill({
      contentType: 'text/html',
      path: path.resolve(__dirname, '../public',
        route.request().url().endsWith('/') ? 'index.html' : 'store.html')
    }));
    await dashboard.goto('http://127.0.0.1/');
    await dashboard.getByText('Import recording').click();
    const input = dashboard.locator('#report');
    const rows = dashboard.locator('#timeline li');
    const requests = [];
    dashboard.on('request', request => requests.push(request.url()));
    await input.setInputFiles(exported);
    await rows.nth(1).waitFor();
    assert.deepEqual(await rows.locator('code').allTextContents(), ['HTML › 2 › 2', 'HTML › 2 › 3']);
    assert.match(await dashboard.innerText('#status'), /Buttons: 1 · Links: 1/);
    await dashboard.click('#clear');
    assert.equal(await rows.count(), 0);
    await dashboard.click('#sample');
    assert.equal(await rows.count(), 3);
    const sample = await rows.allTextContents();
    await dashboard.click('#clear');
    await input.setInputFiles(path.resolve(__dirname, '../examples/sample.json'));
    await rows.nth(2).waitFor();
    assert.deepEqual(await rows.allTextContents(), sample);
    for (const [contents, message] of [
      ['{}', 'Missing recording version'],
      ['{"version":1}', 'Missing click list'],
      ['{', 'Cannot parse JSON'],
      [JSON.stringify({ version: 2, steps: [] }), 'Unsupported version'],
      [JSON.stringify({ version: 1, steps: [] }), 'no clicks'],
      [JSON.stringify({ version: 1, steps: Array(101).fill(report.steps[0]) }), 'Too many clicks'],
      [JSON.stringify({ version: 1, steps: [{ ...report.steps[0], path: ['<script>'] }] }), 'Invalid click at step 1'],
      ['x'.repeat(262145), 'File too large']
    ]) {
      await input.setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(contents) });
      await dashboard.locator('#status').filter({ hasText: message }).waitFor();
      assert.equal(await rows.count(), 0);
    }
    assert.deepEqual(requests, []);
  } finally {
    await context.close();
  }
});
