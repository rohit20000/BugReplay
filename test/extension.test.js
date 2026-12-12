const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require('playwright');

test('recorder exports only trusted structural clicks and supports discard', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bugreplay-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const ext = path.join(dir, 'extension');
  fs.cpSync(path.resolve(__dirname, '../extension'), ext, { recursive: true });
  const manifest = require('../extension/manifest.json');
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting']);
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
    const report = JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
    assert.deepEqual(report, { version: 1, steps: [
      { action: 'click', kind: 'button', path: [2, 2] },
      { action: 'click', kind: 'link', path: [2, 3] }
    ] });
    await inject();
    const next = await panel.boundingBox();
    await page.mouse.click(next.x + next.width - 40, next.y + next.height - 30);
    assert.equal(await panel.count(), 0);
  } finally {
    await context.close();
  }
});
