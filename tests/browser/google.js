// Requires weave-api/scripts/google-demo.sh. This test uses only the loopback test provider.
async function checkGoogle(page) {
  page.setDefaultTimeout(45000);
  page.setDefaultNavigationTimeout(90000);
  const origin = "http://127.0.0.1:3018";
  if (new URL(page.url()).origin !== origin) throw new Error("Open the local Weave demo first.");
  const demo = await page.request.get(`${origin}/api/v1/demo/authorize`, { maxRedirects: 0 });
  if (!demo.ok() || !(await demo.text()).includes("Weave local test")) {
    throw new Error("The Google demo provider is not running. Refusing to create a poll.");
  }

  const passed = [];
  const errors = [];
  const writes = [];
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const onPageError = (error) => errors.push(error.message);
  const onRequest = (request) => {
    if (request.url().endsWith("/availability") && request.method() === "POST") writes.push(request.postDataJSON());
  };
  page.on("pageerror", onPageError);
  page.on("request", onRequest);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const slot = (coordinate) => page.locator(`[grid-drag-select-attr="${coordinate}"]`);
  const selected = () => page.locator('[grid-drag-select-attr][aria-pressed="true"]').count();
  const calendar = button("Import from Google Calendar");

  async function consent(choice) {
    await calendar.click();
    await button("Continue to Google").click();
    await button(choice).click();
  }

  async function login(choice) {
    await button("Log in").click();
    await link("Continue with Google").click();
    await button(choice).click();
  }

  try {
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    await button("Log in").or(button("Account menu")).waitFor();
    if (await button("Account menu").isVisible()) {
      await button("Account menu").click();
      await button("Log out").click();
      await button("Log in").waitFor();
    }
    const name = `Team tea ${Date.now()}`;
    const nameInput = page.getByPlaceholder("Event Name");
    await nameInput.fill(name);
    const date = page.locator("[drag-select-attr]:visible:not([disabled])").first();
    const dateKey = await date.getAttribute("drag-select-attr");
    await date.click();
    for (const choice of ["Cancel", "Sign in as Ana"]) {
      await login(choice);
      await (choice === "Cancel" ? button("Log in") : button("Account menu")).waitFor();
      await page.waitForFunction((name) => document.querySelector("#name")?.value === name, name);
      await page.locator(`[drag-select-attr="${dateKey}"][aria-pressed="true"]:visible`).first().waitFor();
    }
    passed.push("cancelled and successful login preserve a new event");
    await button("Create Weave").click();
    await page.getByRole("heading", { name, exact: true }).waitFor();
    const url = page.url();
    const eventId = new URL(url).pathname.slice(1);
    const read = async () => (await (await page.request.get(`${origin}/api/v1/event/${eventId}`)).json()).responses;
    await button("Add availability").click();
    assert((await dialog.getByRole("textbox").inputValue()) === "Ana", "Account name was not suggested");
    await button("Continue").click();
    await slot("0_0").click();
    assert((await selected()) === 1, "Missing manual selection");

    await consent("Cancel");
    await calendar.waitFor();
    assert((await selected()) === 1 && page.url() === url, "Cancellation lost the draft or changed the URL");
    await consent("Calendar unavailable");
    await button("Try again").waitFor();
    await button("Cancel").click();
    assert((await selected()) === 1, "Provider error changed the draft");
    await consent("Fully booked");
    await button("Clear selection").waitFor();
    await button("Keep selection").click();
    assert((await selected()) === 1, "Declining a preview changed the draft");
    passed.push("cancel, provider error, busy calendar and keeping a draft");

    await consent("Busy for the first half hour");
    await button("Apply times").waitFor();
    assert(page.url() === url && (await selected()) === 1, "Preview overwrote the original draft");
    await button("Apply times").click();
    assert((await slot("0_0").getAttribute("aria-pressed")) === "false", "Busy slot imported");
    assert((await slot("1_0").getAttribute("aria-pressed")) === "true", "Free slot skipped");
    await slot("1_0").click();
    assert(writes.length === 0 && (await read()).length === 0, "Changes saved before Save");
    const count = await selected();
    await button("Save").click();
    await calendar.waitFor({ state: "hidden" });
    const saved = await read();
    assert(
      writes.length === 1 && saved.length === 1 && saved[0].is_mine && saved[0].availabilities.length === count,
      "Unexpected save"
    );
    assert(!("user_id" in saved[0]) && !("email" in saved[0]), "Poll leaked account data");
    passed.push("private preview, apply, manual edit and explicit save");

    await button("Account menu").click();
    await link("My Weaves").click();
    const poll = page.getByRole("link").filter({ hasText: name });
    await poll.waitFor();
    assert(
      (await poll.innerText()).includes("Created by you") && (await poll.innerText()).includes("Responded"),
      "Missing account history"
    );
    await poll.click();
    await button("Edit").click();
    await calendar.waitFor();
    assert((await selected()) === count && !(await dialog.count()), "Returning account was not recognized");
    await button("View").click();
    passed.push("private event history and returning participant");

    await page.setViewportSize({ width: 375, height: 812 });
    await button("Open menu").click();
    await button("Log out").click();
    await button("Add availability").waitFor();
    assert((await button("Edit existing").count()) === 0, "Guest could choose an account name");
    await button("Add availability").click();
    await dialog.getByRole("textbox").fill("Guest");
    await button("Continue").click();
    await slot("0_0").click();
    await button("Open menu").click();
    await button("Log in").click();
    await button("Back to event").click();
    assert((await selected()) === 1, "Opening login lost the guest draft");

    await calendar.click();
    await button("Continue to Google").click();
    await button("All times free").waitFor();
    // Simulate returning after the short-lived authorization cookie expired.
    await page.context().clearCookies({ name: "weave_google_calendar" });
    await button("All times free").click();
    await button("Try again").waitFor();
    assert(page.url() === url && (await selected()) === 1, "Expired consent lost the draft");
    await button("Try again").click();
    await button("All times free").click();
    await button("Apply times").click();
    assert((await selected()) > 1, "Guest could not import free times");
    await button("View").click();
    await button("Discard").click();
    assert(writes.length === 1 && (await read()).length === 1, "Discarded guest preview was saved");
    passed.push("guest import, expired consent, retry and discard on mobile");

    await button("Open menu").click();
    await login("Sign in as Bo");
    await button("Add availability").waitFor();
    await button("Open menu").click();
    await link("My Weaves").click();
    await page.getByRole("heading", { name: "My Weaves" }).waitFor();
    await page.waitForFunction(() => !document.querySelector('[aria-label="Loading events"]'));
    assert(!(await poll.count()), "Another account saw Ana’s event");
    await button("Open menu").click();
    await button("Log out").click();
    await page.waitForURL(origin + "/");
    passed.push("mobile login, logout, guest protection and account isolation");

    const restricted = await page.context().newPage();
    restricted.setDefaultTimeout(45000);
    restricted.on("pageerror", onPageError);
    try {
      await restricted.addInitScript(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException("Storage full", "QuotaExceededError");
        };
      });
      await restricted.goto(url, { waitUntil: "domcontentloaded" });
      const click = (name) => restricted.getByRole("button", { name, exact: true }).click();
      await click("Add availability");
      await restricted.getByRole("dialog").getByRole("textbox").fill("Offline guest");
      await click("Continue");
      const first = restricted.locator('[grid-drag-select-attr="0_0"]');
      await first.click();
      await click("Import from Google Calendar");
      await click("Continue to Google");
      await restricted.getByText(/Allow browser storage and cookies/).waitFor();
      await click("Cancel");
      assert(restricted.url() === url && (await first.getAttribute("aria-pressed")) === "true", "Storage lost a pick");
      passed.push("manual edits survive unavailable browser storage");
    } finally {
      await restricted.close();
    }

    await page.setViewportSize({ width: 1280, height: 820 });
    const weeklyName = "Weekly " + name;
    await nameInput.fill(weeklyName);
    await page.getByText("Days of the week", { exact: true }).click();
    await button("Wednesday").first().click();
    await login("Sign in as Bo");
    await button("Account menu").waitFor();
    await page.getByRole("button", { name: "Wednesday", exact: true, pressed: true }).first().waitFor();
    assert((await nameInput.inputValue()) === weeklyName, "Login lost the weekday poll");
    await button("Create Weave").click();
    await page.getByRole("heading", { name: weeklyName, exact: true }).waitFor();
    await button("Add availability").click();
    await button("Continue").click();
    await button("View").waitFor();
    assert((await calendar.count()) === 0, "Calendar offered for a poll without specific dates");
    await button("View").click();
    await button("Account menu").click();
    await link("My Weaves").click();
    const weekly = page.getByRole("link").filter({ hasText: weeklyName });
    await weekly.waitFor();
    const summary = await weekly.innerText();
    assert(summary.includes("Wednesday") && !summary.includes("Responded"), "Wrong weekday history");
    await button("Account menu").click();
    await button("Log out").click();
    await page.waitForURL(origin + "/");
    const history = await page.request.get(origin + "/api/v1/account/events");
    assert(history.status() === 401, "Logout left private history accessible");
    passed.push("weekday draft, login without Calendar, creator-only history and revocation");
    assert(errors.length === 0, errors.join("\n"));
    return { passed, writes: writes.length };
  } finally {
    page.off("pageerror", onPageError);
    page.off("request", onRequest);
  }
}
