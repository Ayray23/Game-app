const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1024, height: 600 } }),
      q = await b.newPage({ viewport: { width: 360, height: 640 } }),
      v = await b.newPage(),
      url = 'http://localhost:5173/tictactoe';
    for (const page of [p, q, v]) {
      page.setDefaultTimeout(5000);
      page.on('pageerror', (e) => console.log('ERROR', e.message));
    }
    await p.goto(url);
    for (let m of [
      'classic',
      'vanishing',
      'power',
      'blitz',
      'ultimate',
      'infinity',
    ]) {
      await p.selectOption('.ax-rule select', m);
      await p.locator('.ax-choice').nth(1).click();
      await p.waitForSelector('.ax-board');
      console.log(
        m,
        await p.evaluate(() => [
          document.querySelector('.ax-board').offsetWidth,
          document.documentElement.scrollHeight - innerHeight,
        ]),
      );
      await p.locator('.cell').first().click();
      if (m === 'classic') {
        for (let n of [3, 1, 4, 2]) await p.locator('.cell').nth(n).click();
        await p.getByText('Round 2').waitFor();
        assert.equal(await p.locator('.ax-score strong').innerText(), '1 – 0');
      }
      await p.goBack();
    }
    await p.goto(url + '?mode=solo');
    await p.locator('.cell').first().click();
    await p.waitForSelector('.cell.o');
    await p.goto(url + 'online?rules=vanishing');
    await p.getByPlaceholder('Your display name').fill('Raymond');
    await p.check('input[type=checkbox]');
    await p.getByText('Create Room').click();
    let link = new URL(
      await p.locator('.invite a').getAttribute('href'),
    ).searchParams
      .get('text')
      .split('\n')[1];
    await q.goto(link);
    await q.getByPlaceholder('Your display name').fill('Ada');
    await q.click('button[type=submit]');
    await p.locator('.score-strip').getByText('Ada').waitFor();
    await v.goto(link);
    await v.getByText('Watch as spectator').click();
    await v.waitForSelector('.ax-board');
    for (const [page, i] of [
      [p, 0],
      [q, 3],
      [p, 1],
      [q, 4],
      [p, 2],
    ])
      await page.locator('.cell').nth(i).click();
    await v.waitForSelector('.cell.won');
    await p.getByText('Request rematch').click();
    await q.getByText('Accept rematch').click();
    await p.waitForSelector('.cell:enabled');
    await q.click('.chat-launch');
    await q.fill('.chat-form input', 'hello');
    await q.click('.chat-form button');
    await p.getByText('hello').waitFor();
    console.log('invite, spectator win, rematch and chat passed');
  } finally {
    await b.close();
  }
})();
