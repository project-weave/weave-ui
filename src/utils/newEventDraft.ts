import { AvailabilityType, EventFormSchema } from "../types/Event";
import { EventDateSchema, EventTimeSchema } from "../types/Timeslot";
import { z } from "zod";

import { isSupportedTimeZone } from "./timeZone";

// Only capture an unfinished create form when the user leaves for Google.
export const BEFORE_LOGIN = "weave:before-login";
const KEY = "weave:createBeforeLogin";
const DraftSchema = z.object({
  availabilityType: z.nativeEnum(AvailabilityType),
  daysOfTheWeek: z.array(EventDateSchema),
  expiresAt: z.number(),
  name: z.string(),
  specificDates: z.array(EventDateSchema),
  timeRange: z.object({ endTime: EventTimeSchema, startTime: EventTimeSchema }),
  timeZone: z.string().refine(isSupportedTimeZone)
});

export function saveNewEventDraft(values: z.input<typeof EventFormSchema>) {
  const { availabilityType, daysOfTheWeek, name, specificDates, timeRange, timeZone } = values;
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({
        availabilityType,
        daysOfTheWeek: Array.from(daysOfTheWeek ?? []),
        expiresAt: Date.now() + 15 * 60 * 1000,
        name,
        specificDates: Array.from(specificDates ?? []),
        timeRange,
        timeZone
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function takeNewEventDraft() {
  try {
    const saved = sessionStorage.getItem(KEY);
    if (!saved) return;
    sessionStorage.removeItem(KEY);
    const { expiresAt, daysOfTheWeek, specificDates, ...form } = DraftSchema.parse(JSON.parse(saved));
    if (expiresAt > Date.now())
      return { ...form, daysOfTheWeek: new Set(daysOfTheWeek), specificDates: new Set(specificDates) };
  } catch {
    return;
  }
}
