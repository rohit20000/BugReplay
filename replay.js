const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');

async function replay(steps, before) {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'chrome' } : {});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    const url = pathToFileURL(require.resolve('./public/store.html'));
    if (before) url.search = '?before';
    await page.goto(url.href);
    for (const step of steps) await page.locator('#' + step).click();
    return Number(await page.locator('#total').innerText());
  } finally {
    await browser.close();
  }
}
module.exports = { replay };
