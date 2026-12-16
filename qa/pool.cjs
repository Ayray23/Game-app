const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
    ],
  });
  const url = (process.env.SITE || "http://localhost:5173") + "/pool";
  const errors = [];
  async function page(width, height) {
    const p = await browser.newPage({
      hasTouch: true,
      viewport: { width, height },
    });
    p.setDefaultTimeout(30000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 155));
    });
    return p;
  }
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  async function check(p, id) {
    await p.waitForTimeout(650);
    console.log(
      id,
      await p.evaluate(() => [
        innerWidth,
        innerHeight,
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
        !!document.querySelector("canvas").getContext("webgl2"),
      ]),
    );
    if (process.env.SNAP) await p.screenshot({ path: "/tmp/" + id + ".jpg" });
  }
  async function pull(p, touch = false, cancel = false) {
    const table = p.locator(".poolScene canvas");
    const box = await table.boundingBox();
    const vertical = box.height > box.width;
    const x = box.x + box.width / 2 - (vertical ? 0 : box.height * 0.53);
    const y = box.y + box.height / 2 + (vertical ? box.height * 0.26 : -10);
    const dx = vertical ? 0 : -160,
      dy = vertical ? 155 : 0;
    const meter = p.getByRole("meter");
    if (touch) {
      const client = await p.context().newCDPSession(p);
      const fire = (type, x, y) =>
        client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y }] : [],
        });
      await fire("touchStart", x, y);
      await fire("touchMove", x + dx, y + dy);
      await meter.waitFor();
      assert(Number(await meter.getAttribute("aria-valuenow")) >= 90);
      await fire(cancel ? "touchCancel" : "touchEnd");
    } else {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx, y + dy, { steps: 4 });
      await meter.waitFor();
      assert(Number(await meter.getAttribute("aria-valuenow")) >= 90);
      if (cancel) await p.mouse.move(x, y);
      await p.mouse.up();
    }
    await meter.waitFor({ state: "hidden" });
  }
  try {
    const a = await page(1280, 720);
    await a.goto(url);
    await a.getByText("Pass and play", { exact: false }).waitFor();
    await check(a, "lobby");
    await a.getByText("Pass and play").click();
    await check(a, "table");
    await pull(a, false, true);
    await a.getByText(/Break the rack/).waitFor();
    await a.setViewportSize({ width: 390, height: 844 });
    await a.waitForTimeout(350);
    await pull(a, true, true);
    await a.getByText(/Break the rack/).waitFor();
    await pull(a, true);
    await a.getByText("Shot in motion").waitFor();
    await click(a, "← Modes");
    await a.setViewportSize({ width: 1280, height: 720 });
    await a.getByText("Pass and play").click();
    await a.waitForTimeout(450);
    await pull(a);
    await a.getByText("Shot in motion").waitFor();
    await a.getByText("Shot in motion").waitFor({ state: "hidden" });
    await check(a, "shot");
    await a.setViewportSize({ width: 390, height: 844 });
    await check(a, "mobile");
    await a.setViewportSize({ width: 844, height: 390 });
    await check(a, "wide");
    await a.setViewportSize({ width: 1280, height: 720 });
    await click(a, "← Modes");
    await a.getByText("Play computer").click();
    await click(a, "Table settings");
    await click(a, "Overhead");
    await click(a, "Done");
    await pull(a);
    await a.getByText(/Thinking/).waitFor();
    await a.getByText("Shot in motion").waitFor();
    await click(a, "← Modes");
    await a.getByText("Create a room or join friends").click();
    await a.getByPlaceholder("Your name").fill("Gold");
    await click(a, "Create room");
    const room = (await a.locator(".fourTools b").innerText()).split(" ")[1];
    const b = await page(390, 844);
    await b.goto(url + "?room=" + room);
    await b.getByPlaceholder("Your name").fill("Teal");
    await click(b, "Join room");
    await b.locator(".poolHud").waitFor();
    await a.getByText("Teal", { exact: true }).waitFor();
    await check(a, "online");
    await check(b, "guest");
    await a.getByPlaceholder("Message…").fill("Good luck");
    await click(a, "Send");
    await b.locator(".fourFloat").click();
    await b.getByText(/Good luck/).waitFor();
    await click(b, "Close");
    assert.equal(
      await b.locator(".poolScene canvas").getAttribute("tabindex"),
      "-1",
    );
    await pull(a);
    await b.getByText("Shot in motion").waitFor();
    await b.getByText(/Your turn/).waitFor();
    await b.locator(".poolScene canvas").focus();
    await b.keyboard.down("Space");
    await b.waitForTimeout(500);
    await b.keyboard.up("Space");
    await a.getByText("Shot in motion").waitFor();
    console.log("two-way play and chat passed");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
