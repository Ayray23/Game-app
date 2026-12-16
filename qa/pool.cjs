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
    const p = await browser.newPage({ viewport: { width, height } });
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
  try {
    const a = await page(1280, 720);
    await a.goto(url);
    await a.getByText("Pass and play", { exact: false }).waitFor();
    await check(a, "lobby");
    await a.getByText("Pass and play").click();
    await check(a, "table");
    await click(a, "Break");
    await a.getByText("Shot in motion").waitFor();
    await a.getByRole("button", { name: "Shoot", exact: true }).waitFor();
    await check(a, "shot");
    await a.setViewportSize({ width: 390, height: 844 });
    await check(a, "mobile");
    await a.setViewportSize({ width: 844, height: 390 });
    await check(a, "wide");
    await a.setViewportSize({ width: 1280, height: 720 });
    await click(a, "← Modes");
    await a.getByText("Play computer").click();
    await click(a, "Overhead");
    await click(a, "Break");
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
    assert(
      await b.getByRole("button", { name: "Break", exact: true }).isDisabled(),
    );
    await click(a, "Break");
    await b.getByText("Shot in motion").waitFor();
    await b.getByText(/Your turn/).waitFor();
    await click(b, "Shoot");
    await a.getByText("Shot in motion").waitFor();
    await a
      .getByRole("button", { name: "Overhead", exact: true })
      .and(a.locator(":enabled"))
      .waitFor();
    console.log("two-way play and chat passed");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
