import type { EventData } from "@/store/eventDataSlice";
import type { TimeSlot } from "@/types/Timeslot";

type CalendarGrid = Pick<EventData, "accountId" | "eventId" | "sortedEventDates" | "sortedEventTimes">;
type Draft = { accountId?: string; column: number; selectedTimeSlots: TimeSlot[]; user: string };

// Keep manual edits only in the tab making the round trip. Google credentials
// and the private preview never go into browser storage.
const DRAFT_KEY = "weave:calendarDraft";
const DRAFT_LIFETIME = 15 * 60 * 1000;

export function saveCalendarDraft(eventId: string, draft: Draft): boolean {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, eventId, expiresAt: Date.now() + DRAFT_LIFETIME }));
    return true;
  } catch {
    return false;
  }
}

// A callback with no valid cookie cannot tell the server which poll to
// redirect to. Recover only a local poll path from this tab, never a URL.
export function calendarRecoveryPath(): null | string {
  try {
    const { eventId, expiresAt } = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") ?? {};
    if (typeof eventId === "string" && /^[\w-]{22}$/.test(eventId) && expiresAt > Date.now()) {
      return `/${eventId}?calendarImport=failed`;
    }
  } catch {}
  return null;
}

export function takeCalendarDraft(grid: CalendarGrid): Draft | null {
  try {
    const stored = sessionStorage.getItem(DRAFT_KEY);
    if (!stored) return null;
    const draft = JSON.parse(stored);
    if (draft.eventId !== grid.eventId) return null;
    sessionStorage.removeItem(DRAFT_KEY);
    if (draft.accountId !== grid.accountId) return null;
    if (!Number.isFinite(draft.expiresAt) || draft.expiresAt <= Date.now()) return null;
    if (typeof draft.user !== "string" || !draft.user.trim() || !Number.isInteger(draft.column)) return null;
    const selectedTimeSlots = readCalendarSlots(draft.selectedTimeSlots, grid);
    return selectedTimeSlots && { column: draft.column, selectedTimeSlots, user: draft.user };
  } catch {
    return null;
  }
}

// The last time labels the bottom of the grid. It cannot start a slot.
export function readCalendarSlots(value: unknown, grid: CalendarGrid): null | TimeSlot[] {
  if (!Array.isArray(value)) return null;
  const dates = new Set(grid.sortedEventDates);
  const times = new Set(grid.sortedEventTimes.slice(0, -1));
  const slots = new Set<TimeSlot>();
  for (const slot of value) {
    if (typeof slot !== "string" || slot[10] !== " " || !dates.has(slot.slice(0, 10)) || !times.has(slot.slice(11))) {
      return null;
    }
    slots.add(slot);
  }
  return Array.from(slots);
}

// Use the event's wall-clock rows directly, including the midnight end label.
// Converting through the browser's local zone can shift a date or skip a row.
export function calendarPreviewDays(slots: TimeSlot[], { sortedEventDates, sortedEventTimes }: CalendarGrid) {
  const free = new Set(slots);
  return sortedEventDates.map((date) => {
    const ranges: { end: string; start: string }[] = [];
    for (let i = 0; i < sortedEventTimes.length - 1; i++) {
      const start = sortedEventTimes[i];
      if (!free.has(`${date} ${start}`)) continue;
      const end = sortedEventTimes[i + 1];
      const previous = ranges[ranges.length - 1];
      if (previous?.end === start) previous.end = end;
      else ranges.push({ start, end });
    }
    return { date, ranges };
  });
}
