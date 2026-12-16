const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const home = "http://127.0.0.1:5173";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--no-sandbox", "--disable-gpu"],
  });
  const errors = [];
  const p = await browser.newPage({ viewport: { width: 375, height: 740 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  try {
    await p.goto(home + "/store");
    await p.getByText("Nova avatar", { exact: true }).waitFor();
    await p.goto(home + "/signup");
    const pass = randomUUID(),
      user = "U" + pass.slice(0, 7);
    for (const [name, value] of Object.entries({
      username: user,
      email: user + "@example.test",
      password: pass,
      confirm: pass,
    }))
      await p.locator("[name=" + name + "]").fill(value);
    await p.click(".auth-submit");
    await p.waitForURL(home + "/");
    await p.locator('.hub-nav a[href="/store"]').click();
    await click("Claim 150 welcome coins");
    await p.getByText("Bonus claimed", { exact: true }).waitFor();
    await click("40 coins");
    await click("Confirm");
    await p.getByText("Unequip", { exact: true }).waitFor();
    await p.reload();
    await p.getByText("Unequip", { exact: true }).waitFor();
    await click("History");
    await p.getByText("Welcome bonus").waitFor();
    await click("Premium");
    await p.getByText("7 days of Premium").waitFor();
    assert(
      await p
        .getByRole("button", { name: "150 coins", exact: true })
        .isDisabled(),
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.getByText("← GameHub").click();
    await p.waitForFunction(() =>
      document.querySelector(".profile-avatar")?.textContent.includes("🌠"),
    );
    const b = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    b.setDefaultTimeout(12000);
    b.on("pageerror", (e) => errors.push(e.message));
    await b.goto(home + "/signup");
    const other = "B" + pass.slice(0, 7);
    for (const [name, value] of Object.entries({
      username: other,
      email: other + "@example.test",
      password: pass,
      confirm: pass,
    }))
      await b.locator("[name=" + name + "]").fill(value);
    await b.click(".auth-submit");
    await b.waitForURL(home + "/");
    await b.locator('.hub-nav a[href="/store"]').click();
    const press = (name) =>
      b.getByRole("button", { name, exact: true }).click();
    await press("Claim 150 welcome coins");
    await press("Premium");
    await press("150 coins");
    await press("Confirm");
    await b.getByText(/Premium through/).waitFor();
    await b.goto(home + "/connect-four");
    await b.getByText("Invite a friend or join a room").click();
    await b.getByRole("checkbox").check();
    await b.getByPlaceholder("Your name").fill("Host");
    await press("Create room");
    const room = (await b.locator(".fourTools b").innerText()).split(" ").pop();
    await p.goto(home + "/connect-four?room=" + room);
    await p.getByPlaceholder("Your name").fill("Friend");
    await click("Join room");
    await p.locator(".fourFloat").click();
    await p.locator(".giftOpen").click();
    await p.getByText(/Heart · 5/).click();
    await click("Send Heart for 5 coins");
    await b.locator(".giftFlight").waitFor();
    await b.locator(".giftOpen").click();
    await b.getByRole("dialog").getByText("Close").click();
    await b.goto(home + "/store");
    await press("Gifts");
    await b.getByText("5 coins · Received 1", { exact: true }).waitFor();
    console.log(
      "PASS VIP host and guest, in-match gift and persistent collection",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS mobile store, sign up, daily, confirmation, cosmetics after reload, history, insufficient coins",
    );
  } catch (e) {
    console.log(errors, (await p.locator("body").innerText()).slice(0, 430));
    throw e;
  } finally {
    await browser.close();
  }
})();
