"use client";

import { format, parseISO } from "date-fns";
import { CalendarPlus, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";
import useAvailabilityGridStore from "@/store/availabilityGridStore";
import { getTimeSlot, TimeSlot } from "@/types/Timeslot";
import axios from "@/utils/axios";
import { calendarPreviewDays, readCalendarSlots, saveCalendarDraft, takeCalendarDraft } from "@/utils/googleCalendar";

const API = "/api/v1/integrations/google-calendar";

type ImportState = { slots: TimeSlot[]; step: "preview" } | { step: "confirm" | "failed" | "loading" | "storage" };

export default function GoogleCalendarImport({
  editing,
  isSaving,
  origin
}: {
  editing: boolean;
  isSaving: boolean;
  origin?: string;
}) {
  const grid = useAvailabilityGridStore((state) => state.eventData);
  const { eventId } = grid;
  const [dialog, setDialog] = useState<ImportState | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const available = origin === window.location.origin;
    setEnabled(available);
    const url = new URL(window.location.href);
    const result = url.searchParams.get("calendarImport");
    // Using Back at Google's consent screen may reload the original page.
    const returning = window.history.state?.calendarDraft === eventId;
    if (!result && !returning) return;

    // Consume the return exactly once, including in React Strict Mode. A refresh
    // or a copied link should open the ordinary poll, never repeat authorization.
    url.searchParams.delete("calendarImport");
    window.history.replaceState({ ...window.history.state, calendarDraft: undefined }, "", url);

    const state = useAvailabilityGridStore.getState();
    const draft = takeCalendarDraft(state.eventData);
    if (!draft) {
      if (result) toast({ description: "Calendar import expired. Start again from Edit.", variant: "failure" });
      return;
    }
    state.setUserGridState(draft.user);
    if (useAvailabilityGridStore.getState().user !== draft.user) {
      toast({ description: "This name is now in use. Choose another name.", variant: "failure" });
      return;
    }
    state.setSelectedTimeSlots(draft.selectedTimeSlots);
    state.setLeftMostColumnInView(draft.column);
    if (!result || result === "cancelled") {
      toast({ description: "Calendar import cancelled" });
      return;
    }
    if (result !== "ready" || !available) {
      setDialog({ step: "failed" });
      return;
    }

    setDialog({ step: "loading" });
    axios
      .post<{ availableSlots: unknown }>(`${API}/preview`, null, { params: { event_id: eventId }, timeout: 25000 })
      .then(({ data }) => {
        const slots = readCalendarSlots(data.availableSlots, state.eventData);
        if (!slots) throw new Error("Invalid calendar preview");
        setDialog((current) => (current?.step === "loading" ? { step: "preview", slots } : current));
      })
      .catch(() => setDialog((current) => (current?.step === "loading" ? { step: "failed" } : current)));
  }, [eventId, origin]);

  function startImport() {
    const { leftMostColumnInView, selectedTimeSlots, user } = useAvailabilityGridStore.getState();
    if (
      !saveCalendarDraft(eventId, { accountId: grid.accountId, column: leftMostColumnInView, selectedTimeSlots, user })
    ) {
      setDialog({ step: "storage" });
      return;
    }
    setDialog(null);
    window.history.replaceState({ ...window.history.state, calendarDraft: eventId }, "");
    window.location.assign(`${API}/start?event_id=${encodeURIComponent(eventId)}`);
  }

  function apply(slots: TimeSlot[]) {
    useAvailabilityGridStore.getState().setSelectedTimeSlots(slots);
    setDialog(null);
    toast({ description: "Selection updated. Save when you’re ready." });
  }

  if (!editing || (!enabled && !dialog)) return null;
  const preview = dialog?.step === "preview" ? dialog.slots : null;
  const loading = dialog?.step === "loading";
  const failed = dialog?.step === "failed";
  const storageBlocked = dialog?.step === "storage";

  return (
    <>
      {enabled && (
        <Button
          aria-label="Import from Google Calendar"
          className="shrink-0 px-3 text-black hover:bg-light-gray"
          disabled={isSaving}
          onClick={() => setDialog({ step: "confirm" })}
          title="Import from Google Calendar"
          type="button"
          variant="ghost"
        >
          <CalendarPlus aria-hidden="true" size={16} strokeWidth={1.5} />
          <span className="sm:hidden">Import</span>
          <span className="hidden sm:inline">Google Calendar</span>
        </Button>
      )}
      <Dialog onOpenChange={(open) => !open && setDialog(null)} open={!!dialog}>
        <DialogContent
          className="top-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[26rem] overflow-y-auto"
          showCloseButton={false}
        >
          <DialogHeader>
            <DialogTitle>
              {preview
                ? "Review your free times"
                : failed || storageBlocked
                  ? "Couldn’t import times"
                  : "Google Calendar"}
            </DialogTitle>
            <DialogDescription className="text-sm text-text-light">
              {loading ? (
                <span className="flex items-center gap-2" role="status">
                  <Loader2 aria-hidden="true" className="motion-safe:animate-spin" size={16} />
                  Checking your availability…
                </span>
              ) : storageBlocked ? (
                "Allow browser storage and cookies so Weave can keep your edits while you visit Google."
              ) : failed ? (
                "Weave couldn’t read your calendar. Your selection hasn’t changed."
              ) : preview ? (
                preview.length ? (
                  "Applying these times replaces your selection. You can edit it before you save."
                ) : (
                  "No free half hours fit this event. Keep your selection or clear it before you save."
                )
              ) : (
                "Weave will check when you’re busy on your primary calendar once. Event details stay private. You’ll review the free times before changing your selection."
              )}
            </DialogDescription>
          </DialogHeader>

          {preview && preview.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-text-light">Event time · {grid.timeZone.replaceAll("_", " ")}</p>
              <ul className="max-h-[40dvh] divide-y divide-border overflow-y-auto rounded-lg bg-input px-3 text-sm">
                {calendarPreviewDays(preview, grid).map(({ date, ranges }) => (
                  <li className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2.5" key={date}>
                    <span className="font-medium">{format(parseISO(date), "EEE, MMM d")}</span>
                    <span className="ml-auto text-right tabular-nums">
                      {!ranges.length && <span className="text-text-light">No free times</span>}
                      {ranges.map(({ end, start }) => (
                        <span className="block" key={start}>
                          {format(parseISO(getTimeSlot(start)), "h:mm a")} –{" "}
                          {format(parseISO(getTimeSlot(end)), "h:mm a")}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button onClick={() => setDialog(null)} type="button" variant="ghost">
              {preview ? "Keep selection" : "Cancel"}
            </Button>
            {preview ? (
              <Button disabled={isSaving} onClick={() => apply(preview)} type="button">
                {preview.length ? "Apply times" : "Clear selection"}
              </Button>
            ) : !loading && enabled ? (
              <Button onClick={startImport} type="button">
                {failed || storageBlocked ? "Try again" : "Continue to Google"}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
