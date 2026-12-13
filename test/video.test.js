const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require('playwright');

test('video notes become a local Markdown report with editable steps', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bugreplay-video-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'chrome' } : {});
  try {
    const demo = await browser.newPage({ recordVideo: { dir } });
    await demo.setContent('<button>Add item</button>');
    await demo.click('button');
    await demo.close();
    const video = await demo.video().path();
    const page = await browser.newPage({ viewport: { width: 375, height: 780 } });
    page.setDefaultTimeout(6000);
    await page.route('http://127.0.0.1/**', route => route.fulfill({
      contentType: 'text/html', path: path.resolve(__dirname, '../public',
        route.request().url().endsWith('/') ? 'index.html' : 'store.html')
    }));
    await page.goto('http://127.0.0.1/');
    const requests = [];
    page.on('request', r => { if (r.url().startsWith('http')) requests.push(r.url()); });
    await page.getByRole('button', { name: 'Video report', exact: true }).click();
    await page.click('#example');
    assert.match(await page.innerText('#preview'), /INR 1,800/);
    await page.setInputFiles('#clip', { name: 'bad.mp4', mimeType: 'video/mp4', buffer: Buffer.from('bad') });
    await page.getByText(/Cannot play/).waitFor();
    await page.setInputFiles('#clip', video);
    await page.click('#mark');
    assert.equal(await page.locator('#actions').evaluate(el => el.checkValidity()), false);
    await page.keyboard.type('Check the total');
    await page.fill('#actual', 'Total remained unchanged');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    const pending = page.waitForEvent('download');
    await page.getByText('Download Markdown').click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), 'bug-report.md');
    const report = fs.readFileSync(await download.path(), 'utf8');
    assert.ok(report.includes('4. [00:00] Check the total'));
    assert.ok(report.includes(path.basename(video)));
    assert.ok(report.includes('Total remained unchanged'));
    assert.deepEqual(requests, []);
    page.once('dialog', dialog => dialog.accept());
    await page.click('#discard');
    assert.equal(await page.inputValue('#summary'), '');
    assert.equal(await page.isVisible('video'), false);
  } finally {
    await browser.close();
  }
});
