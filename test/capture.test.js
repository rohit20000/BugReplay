const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { chromium } = require('playwright');

test('capture a checkout tab, review selected frames and edit a suggested report', { timeout: 45000 }, async t => {
  const child = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit']
  });
  t.after(() => child.kill());
  const base = (await once(child.stdout, 'data'))[0].toString().trim();
  const post = (origin, body) => fetch(base + '/analyze', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body
  });
  assert.equal((await post('https://other.invalid', '{}')).status, 403);
  assert.equal((await post(base, '{}')).status, 400);
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--auto-select-tab-capture-source-by-title=Demo checkout', '--enable-usermedia-screen-capturing']
  });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const demo = await context.newPage();
  await demo.goto(base + '/store.html?before');
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(base);
  let submitted;
  await page.route('**/analyze', route => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ json: { title: 'Test draft', steps: ['Observe checkout'], observed: 'Two items' } });
  });
  await page.click('#record');
  await page.getByText(/elapsed/).waitFor();
  await demo.click('#add');
  await demo.click('#add');
  await demo.click('#discount');
  await page.getByText(/Recording .* [1-9]\d*s elapsed/).waitFor();
  await page.click('#stopCapture');
  await page.waitForSelector('#saveVideo');
  assert.ok(await page.locator('video').evaluate(el => el.duration > 0 && el.duration <= 60.2));
  await page.fill('#expected', 'Discount expected');
  // Loading a recording should expose analysis without an extra preview click.
  await page.waitForSelector('#analyze');
  assert.equal(await page.locator('#frames img').count(), 5);
  await page.click('#focusFrame');
  await page.getByText(/Added the paused moment/).waitFor();
  assert.equal(await page.locator('#frames img').count(), 5);
  await page.locator('#frames input').first().uncheck();
  assert.equal(submitted, undefined);
  await page.click('#analyze');
  await page.waitForSelector('#apply');
  assert.deepEqual(Object.keys(submitted).sort(), ['expected', 'images']);
  assert.equal(submitted.images.length, 4);
  assert.ok(submitted.images.every(frame => frame.startsWith('/9j/')));
  assert.equal(await page.inputValue('#summary'), '');
  await page.click('#apply');
  assert.equal(await page.inputValue('#summary'), 'Test draft');
  assert.equal(await page.inputValue('#expected'), 'Discount expected');
  await page.fill('#actual', 'Edited observation');
  assert.match(await page.innerText('#preview'), /Edited observation/);
  page.once('dialog', dialog => dialog.accept());
  await page.click('#discard');
  assert.equal(await page.isVisible('#analyze'), false);
  await page.click('#openDemo');
  await page.waitForSelector('#saveVideo');
  assert.match(await page.inputValue('#expected'), /1,800/);
});