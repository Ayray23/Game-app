const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => console.log(e.message));
    await p.goto('http://localhost:5173/tictactoe');
    await p.waitForSelector('.level-grid');
    for (const [width, height] of [
      [1366, 768],
      [1024, 600],
      [768, 1024],
      [390, 844],
      [375, 812],
      [412, 915],
      [1280, 732],
      [320, 568],
    ]) {
      await p.setViewportSize({ width, height });
      console.log(
        width,
        await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          document.documentElement.scrollHeight - innerHeight,
          ...[...document.querySelectorAll('.level-grid span')]
            .filter((x) => x.scrollWidth > x.clientWidth)
            .map((x) => x.innerText),
        ]),
      );
      if ([1024, 390].includes(width))
        await p.screenshot({ path: '/tmp/m' + width + '.png', fullPage: true });
    }
    for (const [i, name] of [
      'Beginner',
      'Amateur',
      'Professional',
      'Expert',
      'Legendary',
      'Adaptive',
    ].entries()) {
      await p.getByRole('radio', { name, exact: true }).check();
      assert.equal(
        await p.evaluate(() => localStorage.getItem('xo:level')),
        String(i),
      );
    }
    await p.reload();
    await p.getByRole('radio', { name: 'Adaptive' }).waitFor();
    assert(await p.getByRole('radio', { name: 'Adaptive' }).isChecked());
    await p.click('.start-solo');
    await p.getByText('Options').click();
    await p.getByRole('radio', { name: 'Beginner' }).check();
    await p.getByText('Back to game').click();
    await p.getByText('Beginner · Balanced').waitFor();
    console.log('all selections saved, in-game pass');
  } finally {
    await b.close();
  }
})();
