"use client";

import { useState } from "react";

import NewEventForm from "@/components/new-event-form";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import useGetEvent from "@/hooks/requests/useGetEvent";
import useAvailabilityGridStore from "@/store/availabilityGridStore";
import { cn } from "@/utils/cn";
import { showComingSoon } from "@/utils/comingSoon";

// Calendar with a pencil, drawn in the button's text colour. At 14px its lines are the same ~0.9px as the
// Best times star's (the star is 14px with a 1.5 stroke on a 24 grid; this icon is on a 25 grid)
const CALENDAR_STROKE = (1.5 * 25) / 24;
function CalendarEditIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 25 25">
      <path
        d="M8.37981 14.2967L8.83066 13.8458C9.51408 13.1624 10.6221 13.1624 11.3055 13.8458C11.9889 14.5292 11.9889 15.6373 11.3055 16.3207L10.8547 16.7715M8.37981 14.2967L2.98486 19.6916C2.65279 20.0237 2.44816 20.462 2.40684 20.9298L2.33605 21.7312C2.28127 22.3512 2.80015 22.8701 3.42016 22.8153L4.22152 22.7445C4.68932 22.7032 5.12766 22.4986 5.45974 22.1665L10.8547 16.7715M8.37981 14.2967L10.8547 16.7715"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={CALENDAR_STROKE}
      />
      <path
        d="M12 21H20C21.1046 21 22 20.1046 22 19V10H4V13M10 4V2M10 4V6M10 4H17.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={CALENDAR_STROKE}
      />
      <path
        d="M22 10V6C22 4.89543 21.1046 4 20 4H18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={CALENDAR_STROKE}
      />
      <path
        d="M18 2V6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={CALENDAR_STROKE}
      />
      <path
        d="M4 10V6C4 4.89543 4.8954 4 6 4H6.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={CALENDAR_STROKE}
      />
    </svg>
  );
}

// turn on once weave-api's PUT /v1/event/:event_id is deployed
const EDIT_EVENT_ENABLED = false;

/**
 * "Edit event" (a calendar-edit icon, the size of the Best times star) beside the event's title. Opens the create form's column, filled in
 * with the event's details, as a modal; Save updates the event. Events are made without accounts, so anyone
 * with the link can edit them.
 */
export default function EditEventButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const eventId = useAvailabilityGridStore((state) => state.eventData.eventId);
  const { data } = useGetEvent(eventId);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      {/* a 40px square like the dock's buttons: no background until hovered, then the same grey */}
      <button
        aria-label="Edit event"
        className={cn(
          "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-black transition-[background-color,transform] duration-150 ease-out-strong hover:bg-light-gray focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none",
          className
        )}
        disabled={!data}
        // editing events needs the API's PUT /v1/event/:event_id, which isn't deployed yet: until then the
        // icon is just for show and says "Coming soon" (flip EDIT_EVENT_ENABLED once it's live)
        onClick={() => (EDIT_EVENT_ENABLED ? setOpen(true) : showComingSoon())}
        title="Edit event"
        type="button"
      >
        <CalendarEditIcon className="h-3.5 w-3.5" />
      </button>
      {data && (
        <DialogContent
          // tall: centred on every screen, scrolls inside if the screen is shorter than the form
          className="top-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[26rem] gap-5 overflow-y-auto md:top-1/2"
          onCloseAutoFocus={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Edit event</DialogTitle>
            <DialogDescription className="sr-only">
              Change the event&apos;s name, times, time zone or dates.
            </DialogDescription>
          </DialogHeader>
          <NewEventForm editing={{ event: data.event, onSaved: () => setOpen(false) }} />
        </DialogContent>
      )}
    </Dialog>
  );
}
