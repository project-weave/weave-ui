import { addDays, addMinutes, format, parseISO } from "date-fns";

import { GetEventResponse } from "@/hooks/requests/useGetEvent";
import { AvailabilityType, EventResponse } from "@/types/Event";
import { EVENT_TIME_FORMAT, EventDate, EventTime, getTimeSlot, TimeSlot } from "@/types/Timeslot";

export const TIME_SLOT_INTERVAL_MINUTES = 30;

export type EventData = {
  accountId?: string;
  allParticipants: string[];
  availabilityType: AvailabilityType;
  eventId: string;
  eventName: string;
  eventResponses: EventResponse[];
  sortedEventDates: EventDate[];
  sortedEventTimes: EventTime[];
  timeSlotsToParticipants: Record<TimeSlot, string[]>;
  timeZone: string;
};

export type EventDataSlice = {
  eventData: EventData;
  setEventData: (data: GetEventResponse) => void;
};

export const createEventDataSlice = (set, get): EventDataSlice => ({
  eventData: {
    allParticipants: [],
    availabilityType: AvailabilityType.DAYS_OF_WEEK,
    eventId: "",
    eventName: "",
    eventResponses: [],
    sortedEventDates: ["2023-01-01"],
    sortedEventTimes: ["00:00:00"],
    timeSlotsToParticipants: {},
    timeZone: ""
  },
  setEventData: (data: GetEventResponse) => {
    if (!data) return;
    const { accountId, event, responses } = data;
    const availabilityType = event.isSpecificDates ? AvailabilityType.SPECIFIC_DATES : AvailabilityType.DAYS_OF_WEEK;

    const sortedEventTimes: EventTime[] = [];
    let currentTime = parseISO(getTimeSlot(event.startTime));

    let endTime = parseISO(getTimeSlot(event.endTime));
    if (event.endTime === "00:00:00") {
      endTime = addDays(endTime, 1);
    }

    while (currentTime <= endTime) {
      const formattedTime = format(currentTime, EVENT_TIME_FORMAT);
      sortedEventTimes.push(formattedTime);
      currentTime = addMinutes(currentTime, TIME_SLOT_INTERVAL_MINUTES);
    }

    const sortedEventDates = event.dates.sort((date1: EventDate, date2: EventDate) => {
      return parseISO(date1).getTime() - parseISO(date2).getTime();
    });

    const allParticipants = responses
      .map((response) => response.alias)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

    const timeSlotsToParticipants: Record<TimeSlot, string[]> = {};
    responses.forEach(({ alias, availabilities }) => {
      (availabilities || []).forEach((timeSlot) => {
        if (timeSlotsToParticipants[timeSlot] === undefined) {
          timeSlotsToParticipants[timeSlot] = [];
        }
        timeSlotsToParticipants[timeSlot].push(alias);
      });
    });

    const eventData = {
      accountId,
      allParticipants: allParticipants,
      availabilityType,
      eventId: event.id,
      eventName: event.name,
      eventResponses: responses,
      sortedEventDates,
      sortedEventTimes,
      timeSlotsToParticipants,
      timeZone: event.timeZone
    } as EventData;

    // A session change in another tab must not transfer a draft to the next account.
    if (get().eventData.accountId !== accountId) get().clearUser();
    const mine = accountId && responses.find((response) => response.isMine);
    return set({ eventData, ...(mine && !get().user ? { user: mine.alias } : {}) });
  }
});
