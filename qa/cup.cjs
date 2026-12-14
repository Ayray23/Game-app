const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 640 } }),
      url = 'http://localhost:5173/tictactoe';
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => console.log('error', e.message));
    await p.goto(url + '?mode=cup');
    await p.fill('textarea', 'A\nB\nC\nD');
    await p.click('.ax-primary');
    for (let j = 0; j < 3; j++) {
      for (let n of [0, 3, 1, 4, 2]) await p.locator('.cell').nth(n).click();
      if (j < 2) await p.getByText('Play now').click();
    }
    await p.getByText('A wins the cup!').waitFor();
    await p.getByText('Review', { exact: true }).click();
    await p.getByText('Next', { exact: true }).click();
    await p.getByText('Move 1 / 5').waitFor();
    await p.goto(url + '?mode=locker');
    await p.getByText('Unlocked', { exact: false }).first().waitFor();
    await p.goto(url + '?mode=history');
    await p.waitForSelector('section button');
    assert.equal(await p.locator('section button').count(), 3);
    await p.goto(url + '?mode=survival');
    await p.locator('.cell').first().click();
    await p.waitForSelector('.cell.o');
    console.log('bracket, replay, unlocks, history, survival opening passed');
  } finally {
    await b.close();
  }
})();
