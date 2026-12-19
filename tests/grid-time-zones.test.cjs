require("./register-typescript.cjs");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadGridTimeZones, saveGridTimeZones } = require("../src/utils/timeZone.ts");

function withStorage(t, storage) {
  global.window = { localStorage: storage };
  t.after(() => delete global.window);
}

test("grid preferences restore only supported zones, never a previous participant", (t) => {
  const state = {
    timeZone: "UTC",
    extraTimeZones: ["UTC", null, "Unknown/Zone", "Europe/Paris", "Europe/Paris", "Asia/Tokyo", "Australia/Sydney"],
    user: "Previous participant",
    eventData: { accountId: "old account" },
    selectedTimeSlots: ["2027-03-14 11:30:00"]
  };
  withStorage(t, { getItem: () => JSON.stringify({ state, version: 0 }) });
  assert.deepEqual(loadGridTimeZones(3), { selectedTimeZone: "UTC", extraTimeZones: ["Europe/Paris", "Asia/Tokyo"] });
});

test("grid preferences survive a reload using the existing storage format", (t) => {
  const data = new Map();
  withStorage(t, { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) });
  saveGridTimeZones("America/Vancouver", ["UTC"]);
  assert.deepEqual(JSON.parse(data.get("timeZone")), {
    state: { extraTimeZones: ["UTC"], timeZone: "America/Vancouver" },
    version: 0
  });
  assert.deepEqual(loadGridTimeZones(3), { selectedTimeZone: "America/Vancouver", extraTimeZones: ["UTC"] });
});

test("unavailable, corrupt or full storage does not interrupt the grid", (t) => {
  const defaults = { selectedTimeZone: "", extraTimeZones: [] };
  assert.deepEqual(loadGridTimeZones(3), defaults);
  const unavailable = () => {
    throw new DOMException("Storage full", "QuotaExceededError");
  };
  withStorage(t, { getItem: unavailable, setItem: unavailable });
  assert.deepEqual(loadGridTimeZones(3), defaults);
  assert.doesNotThrow(() => saveGridTimeZones("UTC", []));
  window.localStorage.getItem = () => "bad JSON";
  assert.deepEqual(loadGridTimeZones(3), defaults);
});
