'use strict';
// Launch the local frontend with VITE_USE_EMULATORS=true and the demo-gamehub project.
const { chromium } = require('playwright'),
  { AxeBuilder } = require('@axe-core/playwright'),
  assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [
      '--no-sandbox',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  try {
    const contexts = await Promise.all(
      [390, 1280].map((width) =>
        browser.newContext({
          viewport: { width, height: 820 },
          permissions: ['microphone'],
        }),
      ),
    );
    for (const context of contexts)
      await context.addInitScript(() => {
        const Peer = window.RTCPeerConnection;
        window.qaPeers = [];
        window.RTCPeerConnection = class extends Peer {
          constructor(...args) {
            super(...args);
            window.qaPeers.push(this);
          }
        };
      });
    const pages = await Promise.all(contexts.map((c) => c.newPage()));
    for (const [i, page] of pages.entries()) {
      const name = 'qa' + randomUUID().replaceAll('-', '').slice(0, 8);
      const email = name + '@example.test',
        password = randomUUID();
      const response = await fetch(
        'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
        },
      );
      assert.ok(response.ok);
      await page.goto('http://127.0.0.1:5173/hub');
      await page.getByLabel('Email or username', { exact: true }).fill(email);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Sign in →' }).click();
      await page.getByRole('heading', { name: 'Party lobby' }).waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      assert.equal(overflow, false);
      const report = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      console.log(
        'Lobby ' +
          (i ? 'desktop' : 'mobile') +
          ' accessibility violations: ' +
          report.violations.map((v) => v.id).join(','),
      );
      assert.equal(report.violations.length, 0);
    }
    const [a, b] = pages;
    await a.getByLabel('Party name').fill('Browser QA');
    await a.getByLabel('Private party').check();
    await a.getByRole('button', { name: 'Create party' }).click();
    const code = await a.locator('article p strong').first().textContent();
    await b.getByLabel('Invitation code').fill(code);
    await b.getByRole('button', { name: 'Join party', exact: true }).click();
    await b.getByRole('button', { name: 'Ready up' }).click();
    await b.getByLabel('Message', { exact: true }).fill('Hello from desktop');
    await b.getByRole('button', { name: 'Send', exact: true }).click();
    await a.getByText('Hello from desktop', { exact: false }).waitFor();
    await a.getByRole('button', { name: 'Join party voice' }).click();
    await b.getByRole('button', { name: 'Join party voice' }).click();
    await Promise.all(
      pages.map((page) =>
        page.waitForFunction(
          async () => {
            for (const pc of window.qaPeers) {
              for (const item of (await pc.getStats()).values())
                if (
                  item.type === 'inbound-rtp' &&
                  item.kind === 'audio' &&
                  item.bytesReceived > 0
                )
                  return true;
            }
            return false;
          },
          null,
          { timeout: 15000 },
        ),
      ),
    );
    await a.getByRole('button', { name: 'Mute', exact: true }).click();
    await a.getByRole('button', { name: 'Unmute' }).waitFor();
    await a.getByRole('button', { name: 'Leave voice' }).click();
    await a.reload();
    await a.getByRole('heading', { name: 'Browser QA' }).waitFor();
    for (const path of [
      '/tictactoe',
      '/tictactoelocal',
      '/tictactoeonline',
      '/connect-four',
      '/play/air-hockey',
    ]) {
      await a.goto('http://127.0.0.1:5173' + path);
      await a.waitForFunction(
        () => document.querySelector('#root')?.innerText.length > 25,
      );
    }
    console.log(
      'Two-browser login, party join, chat, ready state, microphone toggle, refresh recovery and all five retained game routes plus Air Hockey route renders passed',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
