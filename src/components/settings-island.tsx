"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, Link2, Pencil } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  MODAL_SIZE
} from "@/components/ui/dialog";
import { TOAST_ICONS } from "@/components/ui/toast-icons";
import { toast } from "@/components/ui/use-toast";
import useAvailabilityEntry from "@/hooks/useAvailabilityEntry";
import useAvailabilityGridStore, { isEditMode } from "@/store/availabilityGridStore";
import { cn } from "@/utils/cn";
import { EASE_OUT, SLIDE_DURATION_S } from "@/utils/motion";

import BestTimesAvailableSwitch from "./availability-grid/best-times-available-switch";
import EditAvailabilityDialog from "./availability-grid/dialog/edit-availability-dialog";
import EditExistingAvailabilityDialog from "./availability-grid/dialog/edit-existing-availability-dialog";
import GoogleCalendarImport from "./availability-grid/dialog/google-calendar-import";

// true when the slots picked in edit mode differ from what the user last saved
function hasUnsavedChanges() {
  const { eventData, selectedTimeSlots, user } = useAvailabilityGridStore.getState();
  const saved = eventData.eventResponses.find(({ alias }) => alias === user)?.availabilities ?? [];
  if (saved.length !== selectedTimeSlots.length) return true;
  const savedSet = new Set(saved);
  return selectedTimeSlots.some((timeSlot) => !savedSet.has(timeSlot));
}

// true for someone adding their availability for the first time who hasn't yet had every date on screen
// (the reminder is only shown once per visit)
function shouldRemindAboutUnseenDates() {
  const { eventData, getFirstUnseenColumn, unseenDatesPromptShown, user } = useAvailabilityGridStore.getState();
  if (unseenDatesPromptShown) return false;
  const hasSavedAvailability = eventData.eventResponses.some(({ alias }) => alias === user);
  return !hasSavedAvailability && getFirstUnseenColumn() !== null;
}

function submitAvailability() {
  // saving switches back to view mode once the request succeeds
  (document.getElementById("availability-grid") as HTMLFormElement | null)?.requestSubmit();
}

interface SettingsIslandProps {
  googleCalendarOrigin?: string;
  // resolves to true when the link was copied
  onCopyClick?: () => Promise<boolean>;
}

// shared hover + press-down feedback for every button in the control bar
const PRESSABLE =
  "transition-[background-color,transform] duration-150 ease-out-strong active:scale-[0.97] motion-reduce:transition-none";
// The View and Edit icons are lined up like the + in New Weave: about as tall as the capital letters and
// centred on them (which sit a little above the button's middle), drawn with the same ~1.3px line as the text
const MODE_ICON_ALIGN = "shrink-0 -translate-y-px";
const MODE_ICON_STROKE = 1.3;
// how long the copy button stays green with a check after copying
const COPIED_FEEDBACK_MS = 1500;

export function SettingsIsland({ googleCalendarOrigin, onCopyClick }: SettingsIslandProps) {
  const eventId = useAvailabilityGridStore((state) => state.eventData.eventId);
  const mode = useAvailabilityGridStore((state) => state.mode);
  const editing = isEditMode(mode);
  const isSaving = useAvailabilityGridStore((state) => state.isSavingAvailability);
  const cancelEditing = useAvailabilityGridStore((state) => state.cancelEditing);
  const { namePromptOpen, openAvailability, setNamePromptOpen } = useAvailabilityEntry();
  const hasSavedAvailability = useAvailabilityGridStore((state) =>
    state.eventData.eventResponses.some(({ alias }) => state.user !== "" && alias === state.user)
  );
  // Before someone adds their availability they get a single "Add availability" button;
  // afterwards the control becomes a toggle between viewing and editing.
  const hasStarted = editing || hasSavedAvailability;

  const hasParticipants = useAvailabilityGridStore((state) => state.eventData.allParticipants.length > 0);
  const [editExistingOpen, setEditExistingOpen] = useState(false);
  const [unsavedPromptOpen, setUnsavedPromptOpen] = useState(false);
  const [unseenDatesPromptOpen, setUnseenDatesPromptOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(copiedTimeoutRef.current), []);

  async function onCopy() {
    if (!onCopyClick || !(await onCopyClick())) return;
    setCopied(true);
    clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
  }

  function onViewClick() {
    if (!editing) return;
    if (hasUnsavedChanges()) setUnsavedPromptOpen(true);
    else switchToView();
  }

  function switchToView() {
    cancelEditing();
    toast({ description: "Viewing all availability", icon: TOAST_ICONS.viewing });
  }

  // every save goes through here so first-time responders get the unseen-dates reminder
  function save() {
    if (shouldRemindAboutUnseenDates()) {
      useAvailabilityGridStore.getState().setUnseenDatesPromptShown(true);
      setUnseenDatesPromptOpen(true);
      return;
    }
    submitAvailability();
  }

  function saveAndView() {
    setUnsavedPromptOpen(false);
    save();
  }

  function seeUnseenDates() {
    setUnseenDatesPromptOpen(false);
    const { getFirstUnseenColumn, setLeftMostColumnInView } = useAvailabilityGridStore.getState();
    const firstUnseenColumn = getFirstUnseenColumn();
    if (firstUnseenColumn !== null) setLeftMostColumnInView(firstUnseenColumn);
  }

  function saveAnyway() {
    setUnseenDatesPromptOpen(false);
    submitAvailability();
  }

  function discardAndView() {
    setUnsavedPromptOpen(false);
    switchToView();
  }

  // a toast confirms switching into edit mode (however it happens: the toggle, Add availability, the name
  // prompt). Switching back to view is toasted where the user does it, so page changes and saves (which
  // also reset to view) don't produce a stray toast.
  useEffect(
    () =>
      useAvailabilityGridStore.subscribe((state, prev) => {
        if (state.mode !== prev.mode && isEditMode(state.mode))
          toast({ description: "Editing your availability", icon: TOAST_ICONS.editing });
      }),
    []
  );

  // position of the sliding View/Edit pill: it sits under whichever button is active
  const viewButtonRef = useRef<HTMLButtonElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const [modePillRect, setModePillRect] = useState({ left: 0, width: 0 });
  const reduceMotion = useReducedMotion();
  useLayoutEffect(() => {
    const active = editing ? editButtonRef.current : viewButtonRef.current;
    if (!active) return;
    const measure = () => setModePillRect({ left: active.offsetLeft, width: active.offsetWidth });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(active);
    return () => observer.disconnect();
  }, [editing, hasStarted]);

  const contentRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState<null | number>(null);
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => setContentWidth(content.offsetWidth));
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {/* Floats over the page on mobile; on desktop it sits in the page flow, just below the event container */}
      <div className="fixed bottom-4 left-1/2 z-[48] w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 pb-[env(safe-area-inset-bottom)] sm:bottom-6 lg:relative lg:bottom-auto lg:left-auto lg:mx-auto lg:mt-5 lg:shrink-0 lg:translate-x-0">
        {/* The card's width follows its contents with an ease-out transition so switching modes isn't jumpy */}
        <div
          aria-label="Availability controls"
          className="card h-auto w-auto overflow-hidden rounded-xl p-0 transition-[width] duration-200 ease-out-strong motion-reduce:transition-none"
          role="toolbar"
          style={{ width: contentWidth === null ? undefined : contentWidth + 2 }}
        >
          <div className="flex w-max min-w-0 items-center gap-1.5 p-1.5 sm:gap-2" ref={contentRef}>
            {hasStarted ? (
              <div
                aria-label="Availability mode"
                className="relative flex h-10 shrink-0 items-stretch overflow-hidden rounded-[8px] bg-input"
                role="group"
              >
                {/* one pill slides between View and Edit, changing from red to yellow as it goes */}
                <motion.span
                  animate={{
                    // same as the --yellow / --salmon colour tokens
                    backgroundColor: editing ? "rgb(255, 241, 170)" : "rgb(255, 175, 175)",
                    x: modePillRect.left
                  }}
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 rounded-[5px]"
                  initial={false}
                  style={{ width: modePillRect.width }}
                  transition={{ duration: reduceMotion ? 0 : SLIDE_DURATION_S, ease: EASE_OUT }}
                />
                <Button
                  aria-label="View"
                  aria-pressed={!editing}
                  className={cn(
                    "relative h-10 gap-1.5 rounded-[5px] bg-transparent px-3 text-sm text-black hover:bg-black/5 focus-visible:ring-inset focus-visible:ring-offset-0",
                    PRESSABLE,
                    !editing && "hover:bg-transparent"
                  )}
                  disabled={isSaving}
                  onClick={onViewClick}
                  ref={viewButtonRef}
                  type="button"
                  variant="ghost"
                >
                  <EyeIcon />
                  <span className="hidden xs:inline">View</span>
                </Button>
                <Button
                  aria-label="Edit"
                  aria-pressed={editing}
                  className={cn(
                    "relative h-10 gap-1.5 rounded-[5px] bg-transparent px-3 text-sm text-black hover:bg-black/5 focus-visible:ring-inset focus-visible:ring-offset-0",
                    PRESSABLE,
                    editing && "hover:bg-transparent"
                  )}
                  disabled={isSaving}
                  onClick={() => !editing && openAvailability()}
                  ref={editButtonRef}
                  type="button"
                  variant="ghost"
                >
                  <Pencil
                    absoluteStrokeWidth
                    aria-hidden="true"
                    className={MODE_ICON_ALIGN}
                    size={12}
                    strokeWidth={MODE_ICON_STROKE}
                  />
                  <span className="hidden xs:inline">Edit</span>
                </Button>
              </div>
            ) : (
              <>
                <Button
                  className={cn("h-10 shrink-0 rounded-[8px] px-3 text-sm min-[400px]:px-4", PRESSABLE)}
                  disabled={isSaving}
                  onClick={openAvailability}
                  type="button"
                >
                  {/* "Add" on phones too narrow for the full label next to Edit existing */}
                  <span>
                    Add<span className="hidden min-[370px]:inline"> availability</span>
                  </span>
                </Button>
                {/* Without accounts, refreshing forgets who you are: this lets someone pick their name and edit
                    what they saved. Grey like Best times and Copy link. */}
                {hasParticipants && (
                  <Button
                    className={cn(
                      "h-10 shrink-0 rounded-[8px] px-3 text-sm text-black hover:bg-light-gray min-[400px]:px-4",
                      PRESSABLE
                    )}
                    disabled={isSaving}
                    onClick={() => setEditExistingOpen(true)}
                    type="button"
                    variant="ghost"
                  >
                    Edit existing
                  </Button>
                )}
              </>
            )}

            <GoogleCalendarImport editing={editing} isSaving={isSaving} key={eventId} origin={googleCalendarOrigin} />
            {editing ? (
              <Button
                className={cn(
                  "h-10 shrink-0 rounded-[8px] bg-success px-3 text-sm text-black hover:bg-success/70",
                  PRESSABLE
                )}
                disabled={isSaving}
                onClick={save}
                type="button"
              >
                Save
              </Button>
            ) : (
              <BestTimesAvailableSwitch />
            )}

            {/* no copy link while editing */}
            {!editing && (
              <Button
                aria-label={copied ? "Link copied" : "Copy event link"}
                className={cn(
                  "h-10 w-10 shrink-0 rounded-[8px] p-0 hover:bg-light-gray",
                  PRESSABLE,
                  copied && "bg-success hover:bg-success"
                )}
                onClick={onCopy}
                title={copied ? "Link copied" : "Copy event link"}
                type="button"
                variant="ghost"
              >
                {copied ? (
                  <Check
                    absoluteStrokeWidth
                    aria-hidden="true"
                    className="h-[15px] w-[15px] duration-200 ease-out-strong animate-in fade-in-0 zoom-in-95"
                    strokeWidth={1.75}
                  />
                ) : (
                  <Link2
                    absoluteStrokeWidth
                    aria-hidden="true"
                    className="h-[15px] w-[15px] duration-200 animate-in fade-in-0"
                    strokeWidth={1.5}
                  />
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
      <Dialog onOpenChange={setUnsavedPromptOpen} open={unsavedPromptOpen}>
        <DialogContent
          className={MODAL_SIZE}
          // don't put a focus outline back on the View/Edit toggle when this closes
          onCloseAutoFocus={(e) => e.preventDefault()}
          showCloseButton={false}
        >
          <DialogHeader>
            <DialogTitle>Save your availability?</DialogTitle>
            <DialogDescription className="text-sm text-text-light">
              You have changes that haven&apos;t been saved yet.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-end gap-2 sm:gap-0">
            <Button onClick={discardAndView} type="button" variant="ghost">
              Discard
            </Button>
            <Button autoFocus onClick={saveAndView} type="button">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog onOpenChange={setUnseenDatesPromptOpen} open={unseenDatesPromptOpen}>
        <DialogContent
          className={MODAL_SIZE}
          // don't put a focus outline back on the Save button when this closes
          onCloseAutoFocus={(e) => e.preventDefault()}
          showCloseButton={false}
        >
          <DialogHeader>
            <DialogTitle>There are more days</DialogTitle>
            <DialogDescription className="text-sm text-text-light">
              There are more days you haven&apos;t seen yet. Do you want to save anyway?
            </DialogDescription>
          </DialogHeader>
          {/* side by side from sm up; on phones the labels don't fit in one row, so the buttons stack full width */}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button onClick={saveAnyway} type="button" variant="ghost">
              Save anyway
            </Button>
            <Button autoFocus onClick={seeUnseenDates} type="button">
              See other days
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <EditExistingAvailabilityDialog onOpenChange={setEditExistingOpen} open={editExistingOpen} />
      <EditAvailabilityDialog
        allowModeSelection={false}
        initialViewMode="add-new"
        onOpenChange={setNamePromptOpen}
        open={namePromptOpen}
        title="Add your availability"
        trigger={null}
      />
    </>
  );
}

// The View eye (same drawing as public/icons/weave/eye.svg), drawn in the button's text colour so it matches the
// label, including when the button is disabled
function EyeIcon() {
  return (
    <svg aria-hidden="true" className={cn("h-4 w-4 shrink-0", MODE_ICON_ALIGN)} fill="none" viewBox="0 0 15 15">
      <path
        d="M1.875 8.125C4.125 3.125 10.875 3.125 13.125 8.125"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={(MODE_ICON_STROKE * 15) / 16}
      />
      <path
        d="M5.625 8.75C5.625 9.78553 6.46447 10.625 7.5 10.625C8.53553 10.625 9.375 9.78553 9.375 8.75C9.375 7.71447 8.53553 6.875 7.5 6.875C6.46447 6.875 5.625 7.71447 5.625 8.75Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={(MODE_ICON_STROKE * 15) / 16}
      />
    </svg>
  );
}
