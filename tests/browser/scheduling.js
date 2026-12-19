async function checkScheduling(page) {
  page.setDefaultTimeout(45000);
  page.setDefaultNavigationTimeout(90000);
  const origin = new URL(page.url()).origin;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)) {
    throw new Error("Open the local app before running these checks.");
  }
  const passed = [];
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) {
      consoleErrors.push(message.text());
    }
  });
  let missing = true;
  let creates = 0;
  let saves = 0;
  let reads = 0;
  let submittedTimeZone;
  let event = {
    id: "regression-missing",
    name: "Regression event",
    isSpecificDates: true,
    startTime: "09:00:00",
    endTime: "11:00:00",
    dates: ["2026-11-02", "2026-11-03", "2026-11-04"],
    timeZone: "America/Vancouver"
  };
  let responses = [
    { alias: "Alice", userId: "alice", availabilities: ["2026-11-02 09:00:00"] },
    { alias: "Bob", userId: "bob", availabilities: ["2026-11-02 09:00:00"] }
  ];
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.unroute("**/api/v1/auth/session");
  await page.route("**/api/v1/auth/session", (route) => route.fulfill({ json: { user: null } }));
  await page.unroute("**/api/v1/event**");
  await page.route("**/api/v1/event**", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      reads++;
      return route.fulfill({
        status: missing ? 404 : 200,
        contentType: "application/json",
        body: JSON.stringify(missing ? {} : { event, responses })
      });
    }
    if (request.url().endsWith("/availability")) {
      saves++;
      await new Promise((resolve) => setTimeout(resolve, 350));
      if (saves === 1) return route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
      const body = request.postDataJSON();
      responses = [...responses.filter((response) => response.alias !== body.alias), { ...body, userId: "saved-user" }];
      return route.fulfill({ status: 200, contentType: "application/json", body: '{"success":true}' });
    }
    creates++;
    if (creates === 1) return route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
    const body = request.postDataJSON();
    submittedTimeZone = body.time_zone;
    event = {
      ...event,
      id: "regression-created",
      name: body.name,
      dates: body.dates,
      isSpecificDates: body.is_specific_dates,
      startTime: body.start_time,
      endTime: body.end_time,
      timeZone: body.time_zone
    };
    return route.fulfill({ status: 200, contentType: "application/json", body: '{"event_id":"regression-created"}' });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.removeItem("timeZone"));
  await page.goto(`${origin}/regression-missing`);
  await page.getByRole("heading", { name: "Event not found", exact: true }).waitFor();
  assert((await page.getByRole("heading", { name: "Mock Event", exact: true }).count()) === 0, "404 leaked demo data");
  missing = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await page.getByRole("heading", { name: event.name, exact: true }).waitFor();
  passed.push("event errors and retry");

  await page.goto(origin);
  const detectedTimeZone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  await page.getByPlaceholder("Event Name", { exact: true }).fill("Creation regression");
  const date = page.locator("[drag-select-attr]:visible:not([disabled])").first();
  await date.focus();
  await page.keyboard.press("Space");
  assert((await date.getAttribute("aria-pressed")) === "true", "Keyboard date selection failed");
  await page.keyboard.press("Space");
  assert((await date.getAttribute("aria-pressed")) === "false", "Keyboard date deselection failed");
  await page.keyboard.press("Space");
  const selectedDateLabel = await date.getAttribute("aria-label");
  await page.getByText("Days of the week", { exact: true }).click();
  await page.getByRole("button", { name: "Monday", exact: true }).press("Space");
  await page.getByText("Specific dates", { exact: true }).click();
  assert(
    (await page.getByRole("button", { name: selectedDateLabel, exact: true }).first().getAttribute("aria-pressed")) ===
      "true",
    "Switching date modes lost the selected date"
  );
  await page.getByText("Days of the week", { exact: true }).click();
  assert(
    (await page.getByRole("button", { name: "Monday", exact: true }).getAttribute("aria-pressed")) === "true",
    "Switching date modes lost the selected weekday"
  );
  await page.getByRole("combobox", { name: "Start time" }).fill("9am");
  await page.getByRole("option", { name: "9:00 AM", exact: true }).click();
  await button("Create Weave").click();
  await page.getByText("Couldn't create event. Try again.", { exact: true }).waitFor();
  await button("Create Weave").click();
  await page.waitForURL("**/regression-created");
  assert(creates === 2, "Creation did not retry exactly once");
  assert(submittedTimeZone === detectedTimeZone, "Creation submitted a different time zone than displayed");
  passed.push("keyboard selection, AM/PM search, weekday creation, and failed-create retry");

  event = {
    ...event,
    id: "regression-save",
    name: "Regression event with a long title that must wrap on smaller screens",
    isSpecificDates: true,
    startTime: "09:00:00",
    endTime: "11:00:00",
    dates: ["2026-11-02", "2026-11-03", "2026-11-04"]
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/${event.id}`);
  await button("Add availability").click();
  const namePrompt = page.getByRole("dialog", { name: "Add your availability", exact: true });
  assert((await button("Log in").count()) === 0, "Google login shown without a configured origin");
  assert(
    (await namePrompt.getByRole("button", { name: "Back", exact: true }).count()) === 0,
    "Name prompt exposes participant switching"
  );
  await page.getByPlaceholder("What is your name?", { exact: true }).fill("Regression Person");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await namePrompt.waitFor({ state: "hidden" });
  assert((await button("Import from Google Calendar").count()) === 0, "Calendar shown without a configured origin");
  const selected = () => page.locator('[grid-drag-select-attr][aria-pressed="true"]').count();
  const firstSlot = page.locator('[grid-drag-select-attr="0_0"]');
  await firstSlot.press("Space");
  assert((await selected()) === 1, "Keyboard time-slot selection failed");
  await firstSlot.press("Space");
  const firstBounds = await firstSlot.boundingBox();
  const lastBounds = await page.locator('[grid-drag-select-attr="2_0"]').boundingBox();
  await page.mouse.move(firstBounds.x + firstBounds.width / 2, firstBounds.y + firstBounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(lastBounds.x + lastBounds.width / 2, lastBounds.y + lastBounds.height / 2, { steps: 10 });
  await page.mouse.up();
  assert((await selected()) === 3, "Dragging did not select three time slots");
  const save = () =>
    page.getByRole("toolbar", { name: "Availability controls" }).getByRole("button", { name: "Save", exact: true });
  await save().click();
  assert((await page.locator("#availability-grid").getAttribute("aria-busy")) === "true", "Save has no pending state");
  assert(await button("View").isDisabled(), "Participant can change during saving");
  await page.getByText("Couldn't save. Try again.", { exact: true }).waitFor();
  assert((await selected()) === 3, "Failed save lost the draft");
  const readsBeforeRetry = reads;
  await save().click();
  await page.getByText("Availability saved", { exact: true }).waitFor();
  assert(reads > readsBeforeRetry, "Save did not refetch event data");
  assert(saves === 2, "Unexpected duplicate saves");
  passed.push("save pending state, draft recovery, retry and refetch");

  await button("Edit").click();
  assert((await page.getByRole("dialog").count()) === 0, "Desktop asks a known participant for their name again");
  assert((await selected()) === 3, "Desktop re-entry did not load saved availability");
  await firstSlot.press("Space");
  await button("View").click();
  await button("Discard").click();
  assert(saves === 2, "Discard submitted the form");

  await page.setViewportSize({ width: 375, height: 812 });
  await button("Hide participants").click();
  await button("Show participants").click();
  await button("Bob").click();
  assert((await button("Bob").getAttribute("aria-pressed")) === "true", "Participant filter did not change");
  await button("Show all responses").click();
  await button("Edit").click();
  assert((await selected()) === 3, "Mobile re-entry did not restore saved times");
  await button("View").click();
  passed.push("desktop and mobile re-entry, participants and discarding changes");

  await page.reload();
  await button("Edit existing").click();
  await page.getByRole("radio", { name: "Bob", exact: true }).click();
  await button("Confirm").click();
  assert((await selected()) === 1, "Guest re-entry did not load the chosen participant");
  await button("View").click();
  await page.reload();
  await button("Add availability").click();
  await page.getByPlaceholder("What is your name?").fill("Discarded draft");
  await button("Continue").click();
  await button("View").click();
  await button("Add availability").click();
  assert((await page.getByRole("dialog").count()) === 0, "Unsaved guest was prompted twice");
  assert((await selected()) === 0 && saves === 2, "Guest selection leaked between participants");
  await button("View").click();
  passed.push("guest selection and reuse preserve saved responses");

  await page.setViewportSize({ width: 1440, height: 900 });
  await button("Add a time zone to compare").click();
  await page.getByPlaceholder("Search city, zone or GMT offset").fill("New York");
  await page
    .getByRole("option", { name: /New York/ })
    .first()
    .click();
  await page.getByRole("button", { name: /time zone: .*New York/ }).waitFor();
  await button("Best times").click();
  assert((await button("Best times").getAttribute("aria-pressed")) === "true", "Best times did not toggle");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.regressionCopiedLink = text;
        }
      }
    })
  );
  await page.getByRole("button", { name: "Copy event link", exact: true }).click();
  await page.getByText("Link copied", { exact: true }).waitFor();
  assert((await page.evaluate(() => window.regressionCopiedLink)) === page.url(), "Copied the wrong URL");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error("Clipboard unavailable");
        }
      }
    })
  );
  await page.getByRole("button", { name: "Copy event link", exact: true }).click();
  await page.getByText("Couldn't copy link", { exact: true }).waitFor();
  passed.push("settings and truthful clipboard feedback");

  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    assert(
      (await page.evaluate(() => document.documentElement.scrollWidth)) <= width,
      `Horizontal overflow at ${width}px`
    );
  }
  passed.push("responsive layout from 320px to 1440px");

  event = {
    ...event,
    id: "regression-dates",
    endTime: "21:00:00",
    dates: Array.from({ length: 31 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10))
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/${event.id}`);
  const navigation = page.getByRole("navigation", { name: "Date navigation", exact: true });
  const previous = navigation.getByRole("button", { name: "Previous dates" });
  const next = navigation.getByRole("button", { name: "Next dates" });
  await previous.waitFor();
  assert(await previous.isDisabled(), "Previous is enabled on first page");
  for (let i = 0; i < 31 && !(await next.isDisabled()); i++) await next.click();
  assert(await next.isDisabled(), "Next is enabled at the end");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: /Tuesday, December 1, 9:00 AM/ }).waitFor();
  assert(await next.isDisabled(), "Resize did not clamp to the last window");
  const scroll = page.locator("#availability-grid .grid-scrollbar").first();
  const header = scroll.locator(".sticky.top-0").first();
  const before = await header.boundingBox();
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  assert((await scroll.evaluate((el) => el.scrollTop)) > 0, "Time rows did not scroll");
  assert(Math.abs((await header.boundingBox()).y - before.y) < 2, "Date header scrolled off screen");
  passed.push("sticky date header, pagination boundaries, and resize clamping");
  assert(pageErrors.length === 0, pageErrors.join("\n"));
  assert(consoleErrors.length === 0, consoleErrors.join("\n"));
  return { passed, creates, saves, unhandledPageErrors: pageErrors, consoleErrors };
}
