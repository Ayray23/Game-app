'use strict';
// Signed-in progression and social screens, two players and one outsider.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { randomUUID } = require('node:crypto');
const APP = 'http://127.0.0.1:5173';
const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-gamehub/databases/(default)/documents';
const password = 'Qa-' + randomUUID();
const step = (text) => console.log('PASS', text);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function open(width = 412) {
    const context = await browser.newContext({ viewport: { width, height: 860 } });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => errors.push(e.message));
    return page;
  }
  async function sign(page, name, email, signup) {
    await page.goto(APP + (signup ? '/signup' : '/login'));
    if (signup) {
      await page.locator('[name=username]').fill(name);
      await page.locator('[name=confirm]').fill(password);
    }
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.click('.auth-submit');
    await page.waitForURL(APP + '/');
    await page.getByRole('button', { name: 'Notifications' }).waitFor();
  }
  async function account(prefix, width) {
    const name = prefix + randomUUID().slice(0, 6), email = name + '@example.test';
    const page = await open(width);
    await sign(page, name, email, true);
    return { page, name, email };
  }
  async function profile(page) {
    await page.goto(APP + '/');
    await page.locator('.gh-player-button').click();
    const dialog = page.locator('.hub-modal');
    await dialog.locator('.profile-progression').waitFor();
    return dialog;
  }
  async function stats(page, expected) {
    const dialog = await profile(page);
    for (const [label, value] of Object.entries(expected)) {
      await dialog.locator('.profile-stat', { hasText: label }).first().locator('b', { hasText: new RegExp('^' + value + '$') }).waitFor();
    }
    return dialog;
  }
  try {
    const a = await account('ada'), b = await account('bola', 1280), c = await account('chi');
    step('three accounts signed up');

    await a.page.goto(APP + '/tictactoeonline');
    await a.page.getByRole('button', { name: 'Create Room' }).click();
    await a.page.waitForFunction(() => sessionStorage.getItem('gamehub_room_ttt'));
    const room = await a.page.evaluate(() => JSON.parse(sessionStorage.getItem('gamehub_room_ttt')).roomId);
    await b.page.goto(APP + '/tictactoeonline?room=' + room);
    await b.page.getByRole('button', { name: 'Join room' }).click();
    const square = (page, n) => page.getByRole('button', { name: 'Square ' + n + ', empty' });
    for (let round = 1; round <= 5; round += 1) {
      for (const [who, n] of [[a, 1], [b, 4], [a, 2], [b, 5], [a, 3]]) await square(who.page, n).click();
    }
    step('five online rounds played');

    let dialog = await stats(a.page, { Games: 5, Wins: 5, Losses: 0 });
    await dialog.getByText('Level 2').waitFor();
    await dialog.getByText('✓ Five victories').waitFor();
    await dialog.locator('.match-row').first().waitFor();
    step('winner profile: statistics, level 2, milestones and history');
    await a.page.reload();
    await stats(a.page, { Games: 5, Wins: 5 });
    step('progression persists after refresh');
    const again = await open();
    await sign(again, a.name, a.email, false);
    await stats(again, { Games: 5, Wins: 5 });
    step('progression persists after signing in again');

    dialog = await stats(b.page, { Games: 5, Wins: 0, Losses: 5 });
    await dialog.getByText('✓ First match').waitFor();
    assert.equal(await dialog.getByText('✓ First victory').count(), 0);
    await stats(c.page, { Games: 0, Wins: 0 });
    step('progression is separate per account');

    const uid = await a.page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open('firebaseLocalStorageDb');
      request.onsuccess = () => {
        const all = request.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll();
        all.onsuccess = () => resolve(all.result[0].value.uid);
      };
      request.onerror = reject;
    }));
    const patch = await fetch(DOCS + '/players/' + uid + '?updateMask.fieldPaths=totalGames&updateMask.fieldPaths=wins&updateMask.fieldPaths=points', {
      method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { totalGames: { integerValue: '25' }, wins: { integerValue: '25' }, points: { integerValue: '75' } } }),
    });
    assert.equal(patch.status, 200);
    dialog = await stats(a.page, { Games: 25, Wins: 25 });
    await dialog.getByText('All milestones reached').waitFor();
    step('25-match and 25-win milestones shown');

    const social = async (user, tab) => {
      await user.page.goto(APP + '/?social=' + tab);
      const modal = user.page.locator('.hub-modal');
      await modal.getByRole('heading', { name: tab, exact: true }).waitFor();
      return modal;
    };
    await social(c, 'Friends'); // provisions C's hub profile
    await social(b, 'Friends');
    let modal = await social(a, 'Friends');
    await modal.getByPlaceholder('Enter username…').fill(b.name);
    await modal.getByRole('button', { name: 'Search', exact: true }).click();
    await modal.getByRole('button', { name: 'Send request' }).click();
    await modal.getByText('Friend request sent successfully.').waitFor();
    step('account discovery and friend request');
    modal = await social(b, 'Notifications');
    await modal.getByRole('button', { name: 'accept' }).click();
    step('recipient sees and accepts the request');
    modal = await social(a, 'Messages');
    await modal.getByRole('button', { name: /^Message/ }).click();
    await modal.getByLabel('Message', { exact: true }).fill('private hello');
    await modal.getByRole('button', { name: 'Send', exact: true }).click();
    await modal.getByText('private hello').waitFor();
    modal = await social(b, 'Notifications');
    await modal.getByRole('button', { name: 'Message 1' }).waitFor();
    step('recipient sees an unread message');
    await modal.getByRole('button', { name: 'Message 1' }).click();
    modal = await social(b, 'Messages');
    await modal.getByRole('button', { name: /^Message/ }).click();
    await modal.getByText('private hello').waitFor();
    await modal.getByRole('button', { name: 'Message', exact: true }).waitFor();
    step('message delivered and unread count cleared');
    modal = await social(c, 'Messages');
    await modal.getByText('Add a friend to start a conversation.').waitFor();
    assert.equal(await c.page.getByText('private hello').count(), 0);
    step('outsider sees no conversation');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
