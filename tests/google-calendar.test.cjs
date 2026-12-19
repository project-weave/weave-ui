require("./register-typescript.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const {
  calendarPreviewDays,
  calendarRecoveryPath,
  readCalendarSlots,
  saveCalendarDraft,
  takeCalendarDraft
} = require("../src/utils/googleCalendar.ts");

const grid = {
  eventId: "a-poll",
  sortedEventDates: ["2027-03-13", "2027-03-14", "2027-03-20"],
  sortedEventTimes: ["22:00:00", "22:30:00", "23:00:00", "23:30:00", "00:00:00"]
};
const slot = "2027-03-13 23:30:00";
const draft = { column: 1, user: "Ana", selectedTimeSlots: [slot] };

test("only accepts selectable cells in this poll, including an empty selection", () => {
  assert.deepEqual(readCalendarSlots([], grid), []);
  assert.deepEqual(readCalendarSlots([slot, slot], grid), [slot]);
  for (const input of [
    null,
    {},
    "busy",
    [null],
    ["2027-03-13 00:00:00"],
    ["2027-03-14T22:00:00"],
    [slot, "2027-03-15 23:00:00"],
    ["2027-03-13 22:15:00"]
  ]) {
    assert.equal(readCalendarSlots(input, grid), null);
  }
});

test("merges adjacent half hours in poll time, preserving busy days, gaps and midnight", () => {
  assert.deepEqual(
    calendarPreviewDays([slot, "2027-03-13 22:00:00", "2027-03-13 22:30:00", "2027-03-20 23:30:00"], grid),
    [
      {
        date: "2027-03-13",
        ranges: [
          { start: "22:00:00", end: "23:00:00" },
          { start: "23:30:00", end: "00:00:00" }
        ]
      },
      { date: "2027-03-14", ranges: [] },
      { date: "2027-03-20", ranges: [{ start: "23:30:00", end: "00:00:00" }] }
    ]
  );
});

function withTab(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    removeItem: (key) => data.delete(key),
    setItem: (key, value) => data.set(key, value)
  };
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else delete globalThis.sessionStorage;
  });
  return storage;
}

test("a draft restores once, only in its own event", (t) => {
  withTab(t);
  assert.equal(saveCalendarDraft(grid.eventId, draft), true);
  assert.equal(takeCalendarDraft({ ...grid, eventId: "another" }), null);
  assert.deepEqual(takeCalendarDraft(grid), draft);
  assert.equal(takeCalendarDraft(grid), null);
});

test("a missing OAuth cookie can only recover the tab's local poll URL", (t) => {
  withTab(t);
  const id = "B08ZxfYJQUCM2YL-94uY9g";
  saveCalendarDraft(id, draft);
  assert.equal(calendarRecoveryPath(), `/${id}?calendarImport=failed`);
  assert.deepEqual(takeCalendarDraft({ ...grid, eventId: id }), draft);
  assert.equal(calendarRecoveryPath(), null);
  saveCalendarDraft("/outside.example/path", draft);
  assert.equal(calendarRecoveryPath(), null);
});

test("expired, invalid or inaccessible drafts do not overwrite a selection", (t) => {
  const tab = withTab(t);
  saveCalendarDraft(grid.eventId, { ...draft, selectedTimeSlots: ["2027-03-12 23:30:00"] });
  assert.equal(takeCalendarDraft(grid), null);
  saveCalendarDraft(grid.eventId, draft);
  const future = Date.now() + 30 * 60 * 1000;
  t.mock.method(Date, "now", () => future);
  assert.equal(takeCalendarDraft(grid), null);
  tab.getItem = () => "malformed JSON";
  assert.equal(takeCalendarDraft(grid), null);
  tab.getItem = tab.setItem = () => {
    throw new Error("Storage disabled");
  };
  assert.equal(saveCalendarDraft(grid.eventId, draft), false);
  assert.equal(takeCalendarDraft(grid), null);
});

test("a change of account during consent cannot transfer a draft", (t) => {
  withTab(t);
  saveCalendarDraft(grid.eventId, { ...draft, accountId: "ana" });
  assert.equal(takeCalendarDraft({ ...grid, accountId: "bo" }), null);
  assert.equal(takeCalendarDraft({ ...grid, accountId: "ana" }), null);
});

test("login preserves an unfinished event with both date modes in the initiating tab", (t) => {
  withTab(t);
  const { saveNewEventDraft, takeNewEventDraft } = require("../src/utils/newEventDraft.ts");
  const form = {
    availabilityType: 0,
    daysOfTheWeek: new Set(["2023-01-02"]),
    name: "",
    specificDates: new Set(["2027-03-14"]),
    timeRange: { startTime: "21:30:00", endTime: "00:00:00" },
    timeZone: "America/New_York"
  };
  assert.equal(saveNewEventDraft(form), true);
  assert.deepEqual(takeNewEventDraft(), form);
  assert.equal(takeNewEventDraft(), undefined);
  saveNewEventDraft({ ...form, timeZone: "Unknown/Zone" });
  assert.equal(takeNewEventDraft(), undefined);
});

test("login accepts a draft before the inactive date picker mounts", (t) => {
  withTab(t);
  const { saveNewEventDraft, takeNewEventDraft } = require("../src/utils/newEventDraft.ts");
  const form = {
    availabilityType: 1,
    daysOfTheWeek: new Set(["2023-01-02"]),
    name: "Tea",
    timeRange: { startTime: "11:00:00", endTime: "12:00:00" },
    timeZone: "UTC"
  };
  assert.equal(saveNewEventDraft(form), true);
  assert.deepEqual(takeNewEventDraft(), { ...form, specificDates: new Set() });
});
