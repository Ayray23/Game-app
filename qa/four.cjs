const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  });
  const url = (process.env.SITE || "http://localhost:5173") + "/connect-four";
  const errors = [];
  async function page(w, h) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    p.setDefaultTimeout(9500);
    p.on("pageerror", (e) => errors.push(e.message));
    return p;
  }
  const click = (p, t) => p.getByRole("button", { name: t }).first().click();
  const drop = (p, n) => click(p, "Drop in column " + n);
  async function check(p) {
    const size = await p.evaluate(() => [
      innerWidth,
      innerHeight,
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
      document.querySelector(".fourGrid").getBoundingClientRect().height,
    ]);
    console.log(size);
    assert(size[0] >= size[2] && size[1] >= size[3] && size[4] > 120);
  }
  try {
    const a = await page(1280, 720),
      b = await page(375, 667);
    await a.goto(url);
    await click(a, "Pass and play");
    await check(a);
    for (const n of [1, 2, 1, 2, 1, 2, 1]) await drop(a, n);
    await a.getByText(/Coral won/).waitFor();
    await a.getByText(/Round 2.*Gold/).waitFor();
    await click(a, "Modes");
    await click(a, "Play computer");
    await click(a, "Expert");
    await drop(a, 4);
    await a.locator('.fourGrid [data-disc="1"]').waitFor();
    await click(a, "Modes");
    await click(a, "Online");
    await a.getByPlaceholder("Your name").fill("Alpha");
    await click(a, "Create room");
    const code = (await a.locator(".fourTools b").innerText()).split(" ")[1];
    await check(a);
    await b.goto(url + "?room=" + code);
    await b.getByPlaceholder("Your name").fill("Beta");
    await click(b, "Join room");
    await b.locator(".fourGrid").waitFor();
    await check(b);
    await check(a);
    await a.getByPlaceholder("Message…").fill("hello");
    await click(a, "Send");
    await click(b, "Chat");
    await b.getByText(/hello/).waitFor();
    await click(b, "Close");
    for (const n of [1, 2, 1, 2, 1, 2, 1]) await drop(n === 1 ? a : b, n);
    await b.getByText(/Alpha won/).waitFor();
    await b.getByText(/Round 2.*Your turn/).waitFor();
    await drop(b, 3);
    await a.locator('.fourGrid [data-disc="1"]').waitFor();
    assert.deepEqual(errors, []);
    console.log("passed");
  } catch (e) {
    console.log(errors);
    for (const c of browser.contexts())
      for (const p of c.pages())
        console.log((await p.locator("body").innerText()).slice(0, 500));
    throw e;
  } finally {
    await browser.close();
  }
})();
