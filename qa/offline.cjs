const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const page = await b.newPage({ viewport: { width: 360, height: 640 } });
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => console.log('error', e.message));
    await page.goto('http://localhost:4173/tictactoe');
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    await page.context().setOffline(true);
    await page.reload();
    await page.locator('.ax-choice').nth(1).click();
    await page.locator('.cell').first().click();
    assert.equal(await page.locator('.cell.x').count(), 1);
    await page.goBack();
    await page.locator('.ax-choice').nth(2).click();
    await page.locator('.cell').first().click();
    await page.waitForSelector('.cell.o');
    console.log('offline cold navigation, local and solo pass');
  } finally {
    await b.close();
  }
})();
