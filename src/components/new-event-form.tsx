"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { format, parse, parseISO, startOfToday } from "date-fns";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FieldErrors, FormProvider, useForm } from "react-hook-form";

import CreatingEventDialog, { CreatingEventStep } from "@/components/creating-event-dialog";
import DaysOfWeekPicker from "@/components/days-of-week-picker";
import { MONTH_FORMAT } from "@/components/event-date-calendar";
import TimeDropdown from "@/components/new-event-from-time-dropdown";
import { Button } from "@/components/ui/button";
import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import SlidingToggle from "@/components/ui/sliding-toggle";
import { TOAST_ICONS } from "@/components/ui/toast-icons";
import { useToast } from "@/components/ui/use-toast";
import useCreateEvent, { CreateEventRequest } from "@/hooks/requests/useCreateEvent";
import { GetEventResponse } from "@/hooks/requests/useGetEvent";
import useUpdateEvent from "@/hooks/requests/useUpdateEvent";
import useElementInView from "@/hooks/useElementInView";
import { AvailabilityType, Event, EventForm, EventFormSchema } from "@/types/Event";
import { EventDate } from "@/types/Timeslot";
import { cn } from "@/utils/cn";
import { formatEventDateRange } from "@/utils/date";
import { markEventJustCreated } from "@/utils/justCreatedEvent";
import { EASE_OUT, SLIDE_DURATION_S } from "@/utils/motion";
import { BEFORE_LOGIN, saveNewEventDraft, takeNewEventDraft } from "@/utils/newEventDraft";
import { getTimeZoneOption, isSupportedTimeZone } from "@/utils/timeZone";

import EventDateCalendar from "./no-ssr-event-date-calendar";
import TimeZoneDropdown from "./timezone-dropdown";

const EVENT_NAME_PLACEHOLDER = "Event Name";

const EVENT_NAME = "What is the name of your event?";
const WHAT_TIMES = "What times work for you?";
const WHAT_AVAILABILITY = "What availability do you want to know?";
const WHAT_TIME_ZONE = "What time zone works for you?";
const CONTINUE = "Create Weave";
const CREATING = "Creating…";
const TO = "–";
// same as the --primary-purple colour token, for the sliding toggle animation
const PRIMARY_PURPLE = "rgb(151, 71, 255)";

const SAVE = "Save";
const SAVING = "Saving…";

type NewEventFormProps = {
  // editing an existing event (from its page): the form starts with the event's details, shows only the form
  // column and its button says Save. Without it, this is the home page's create form.
  editing?: { event: Event; onSaved: () => void };
};

export default function NewEventForm({ editing }: NewEventFormProps = {}) {
  const editedEvent = editing?.event;
  const isEditingSpecificDates = !!editedEvent?.isSpecificDates;
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(() =>
    format(
      isEditingSpecificDates && editedEvent!.dates.length > 0
        ? parseISO([...editedEvent!.dates].sort()[0])
        : startOfToday(),
      MONTH_FORMAT
    )
  );
  const [selectedDates, setSelectedDates] = useState(
    () => new Set<EventDate>(isEditingSpecificDates ? editedEvent!.dates : [])
  );
  const [selectedDaysOfWeek, setSelectedDaysOfWeek] = useState(
    () => new Set<EventDate>(editedEvent && !editedEvent.isSpecificDates ? editedEvent.dates : [])
  );

  const isSubmitAttempted = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const timeRangeDropdownsRef = useRef<HTMLDivElement>(null);
  const specificDatesPickerRef = useRef<HTMLDivElement>(null);
  const daysOfWeekPickerRef = useRef<HTMLDivElement>(null);

  const form = useForm<EventForm>({
    defaultValues: editedEvent
      ? {
          availabilityType: editedEvent.isSpecificDates
            ? AvailabilityType.SPECIFIC_DATES
            : AvailabilityType.DAYS_OF_WEEK,
          daysOfTheWeek: new Set<EventDate>(editedEvent.isSpecificDates ? [] : editedEvent.dates),
          name: editedEvent.name,
          specificDates: new Set<EventDate>(editedEvent.isSpecificDates ? editedEvent.dates : []),
          timeRange: { endTime: editedEvent.endTime, startTime: editedEvent.startTime },
          timeZone: editedEvent.timeZone
        }
      : {
          availabilityType: AvailabilityType.SPECIFIC_DATES,
          daysOfTheWeek: new Set<EventDate>(),
          name: "",
          specificDates: new Set<EventDate>(),
          timeRange: {
            endTime: "21:00:00",
            startTime: "09:00:00"
          },
          timeZone: "America/Vancouver"
        },
    mode: "onSubmit",
    resolver: zodResolver(EventFormSchema)
  });

  // Preserve a partially completed poll across the trip to Google, including cancelled logins.
  const initialized = useRef(false);
  useEffect(() => {
    if (editedEvent) return;
    if (!initialized.current) {
      initialized.current = true;
      const draft = takeNewEventDraft();
      if (draft) {
        form.reset(draft);
        setSelectedDates(draft.specificDates);
        setSelectedDaysOfWeek(draft.daysOfTheWeek);
        const first = Array.from(draft.specificDates).sort()[0];
        if (first) setCurrentCalendarMonth(format(parseISO(first), MONTH_FORMAT));
      } else {
        const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (isSupportedTimeZone(detected)) form.setValue("timeZone", detected);
      }
    }
    function retainDraft(event: globalThis.Event) {
      if (!saveNewEventDraft(form.getValues())) event.preventDefault();
    }
    window.addEventListener(BEFORE_LOGIN, retainDraft);
    return () => window.removeEventListener(BEFORE_LOGIN, retainDraft);
  }, [editedEvent, form]);

  // custom validation for form
  const isFormValid =
    !!form.watch("name").trim() &&
    !(
      (form.watch("availabilityType") === AvailabilityType.SPECIFIC_DATES && selectedDates.size === 0) ||
      (form.watch("availabilityType") === AvailabilityType.DAYS_OF_WEEK && selectedDaysOfWeek.size === 0)
    );

  const availabilityType = form.watch("availabilityType");

  // set value of "specificDates" when selectedDates changes
  // only trigger validation of "specificDates" if it has been modified or submit as been attempted
  useEffect(() => {
    form.setValue("specificDates", selectedDates);
    if (isSubmitAttempted.current) form.trigger("specificDates");
  }, [availabilityType, form, selectedDates]);

  // set value of "daysOfTheWeek" when selectedDaysOfTheWeek changes
  // only trigger validation of "daysOfTheWeek" if it has been modified or submit as been attempted
  useEffect(() => {
    form.setValue("daysOfTheWeek", selectedDaysOfWeek);
    if (isSubmitAttempted.current) form.trigger("daysOfTheWeek");
  }, [availabilityType, form, selectedDaysOfWeek]);

  // trigger validation of specificDates and daysOfTheWeek if submit is already attempted
  useEffect(() => {
    switch (availabilityType) {
      case AvailabilityType.SPECIFIC_DATES:
        if (isSubmitAttempted.current) form.trigger("specificDates");
        break;
      case AvailabilityType.DAYS_OF_WEEK:
        if (isSubmitAttempted.current) form.trigger("daysOfTheWeek");
        break;
    }
  }, [availabilityType, form]);

  const formRef = useRef<HTMLFormElement>(null);
  const isFormInView = useElementInView(formRef);

  const { toast } = useToast();
  const router = useRouter();
  const { isPending, isSuccess, mutateAsync } = useCreateEvent();
  const { isPending: isSaving, mutateAsync: saveEvent } = useUpdateEvent();
  const queryClient = useQueryClient();
  // the "creating your Weave" animation: which details have been read back so far, then "Event created"
  const [creating, setCreating] = useState<{
    completedSteps: number;
    isCreated: boolean;
    open: boolean;
    steps: CreatingEventStep[];
  }>({ completedSteps: 0, isCreated: false, open: false, steps: [] });

  function onInvalid(errors: FieldErrors) {
    if (errors.name && nameInputRef.current)
      return nameInputRef.current.scrollIntoView({ behavior: "smooth", block: "start" });

    if (errors.timeRange && timeRangeDropdownsRef.current)
      return timeRangeDropdownsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });

    if (errors.specificDates && specificDatesPickerRef.current)
      return specificDatesPickerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });

    if (errors.daysOfTheWeek && daysOfWeekPickerRef.current)
      return daysOfWeekPickerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function onSubmit({
    availabilityType,
    daysOfTheWeek,
    name,
    specificDates,
    timeRange: { endTime, startTime },
    timeZone
  }: EventForm) {
    let dates: EventDate[] = [];
    switch (availabilityType) {
      case AvailabilityType.SPECIFIC_DATES:
        dates = Array.from(specificDates);
        break;
      case AvailabilityType.DAYS_OF_WEEK:
        dates = Array.from(daysOfTheWeek);
        break;
    }

    const req: CreateEventRequest = {
      dates,
      endTime,
      isSpecificDates: availabilityType === AvailabilityType.SPECIFIC_DATES,
      name,
      startTime,
      timeZone
    };

    if (editedEvent) {
      // Show the change straight away: close the modal and update the event on the page (name, dates and
      // times in the left column and the grid) while it saves. If saving fails, put the old details back.
      const queryKey = ["event", editedEvent.id];
      const previous = queryClient.getQueryData<GetEventResponse>(queryKey);
      if (previous)
        queryClient.setQueryData<GetEventResponse>(queryKey, { ...previous, event: { ...previous.event, ...req } });
      editing?.onSaved();
      try {
        await saveEvent({ eventId: editedEvent.id, request: req });
        toast({ description: "Event saved", duration: 3000, icon: TOAST_ICONS.done, variant: "success" });
      } catch {
        if (previous) queryClient.setQueryData(queryKey, previous);
        toast({ description: "Couldn't save event. Try again.", duration: 3000, variant: "failure" });
      }
      return;
    }

    const steps: CreatingEventStep[] = [
      { activeLabel: "Reading event name", doneLabel: "Event name", value: name },
      { activeLabel: "Setting times", doneLabel: "Times", value: formatTimeRange(startTime, endTime) },
      {
        activeLabel: "Setting time zone",
        doneLabel: "Time zone",
        value: `${getTimeZoneOption(timeZone).name} – ${getTimeZoneOption(timeZone).city}`
      },
      {
        activeLabel: availabilityType === AvailabilityType.SPECIFIC_DATES ? "Adding dates" : "Adding days",
        doneLabel: availabilityType === AvailabilityType.SPECIFIC_DATES ? "Dates" : "Days",
        value: formatDates([...dates].sort(), availabilityType === AvailabilityType.SPECIFIC_DATES)
      }
    ];
    setCreating({ completedSteps: 0, isCreated: false, open: true, steps });

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stepDelay = reduceMotion ? 120 : 480;
    let failed = false;
    const request = mutateAsync(req);
    request.catch(() => (failed = true));
    // read the details back one at a time while the event is being created
    const readBack = (async () => {
      for (let step = 1; step <= steps.length; step++) {
        await wait(stepDelay);
        if (failed) return;
        setCreating((prev) => ({ ...prev, completedSteps: step }));
      }
    })();

    try {
      const [{ eventId }] = await Promise.all([request, readBack]);
      setCreating((prev) => ({ ...prev, isCreated: true }));
      await wait(reduceMotion ? 300 : 900);
      // "Event created" is shown again above the control bar once the event's page has loaded
      markEventJustCreated(eventId);
      router.push(`/${eventId}`);
    } catch {
      setCreating((prev) => ({ ...prev, open: false }));
      toast({ description: "Couldn't create event. Try again.", duration: 3000, variant: "failure" });
    }
  }

  const eventNameInput = (
    <FormField
      control={form.control}
      name="name"
      render={({ field, fieldState: { invalid } }) => (
        <FormItem>
          <FormLabel>{EVENT_NAME}</FormLabel>
          <div className="mt-1.5">
            <Input
              {...field}
              error={invalid}
              id="name"
              placeholder={EVENT_NAME_PLACEHOLDER}
              ref={nameInputRef}
              type="text"
            />
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const startAndEndTimeInput = (
    <FormField
      control={form.control}
      name="timeRange"
      render={() => (
        <FormItem>
          <FormLabel>{WHAT_TIMES}</FormLabel>
          <div className="mb-0.5 mt-2 flex w-full scroll-m-24 items-center justify-between" ref={timeRangeDropdownsRef}>
            <FormField
              control={form.control}
              name="timeRange.startTime"
              render={({ field: { onBlur, onChange, value } }) => (
                <FormItem className="w-full">
                  <TimeDropdown
                    error={form.getFieldState("timeRange").invalid}
                    isStartTime={true}
                    onBlur={onBlur}
                    onChange={(e) => {
                      onChange(e);
                      if (isSubmitAttempted.current) form.trigger("timeRange");
                    }}
                    selected={value}
                  />
                </FormItem>
              )}
            />
            <p className="mx-3 text-sm text-text-light">{TO}</p>
            <FormField
              control={form.control}
              name="timeRange.endTime"
              render={({ field: { onBlur, onChange, value } }) => (
                <FormItem className="w-full">
                  <TimeDropdown
                    error={form.getFieldState("timeRange").invalid}
                    isStartTime={false}
                    onBlur={onBlur}
                    onChange={(e) => {
                      onChange(e);
                      if (isSubmitAttempted.current) form.trigger("timeRange");
                    }}
                    selected={value}
                  />
                </FormItem>
              )}
            />
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const availabilityTypeInput = (
    <>
      <p className="mb-3 text-xs font-normal text-text-light">{WHAT_AVAILABILITY}</p>
      {/* the purple pill fills the selected option edge to edge and slides across when switching */}
      <SlidingToggle
        ariaLabel={WHAT_AVAILABILITY}
        className="w-full"
        onChange={(value) => form.setValue("availabilityType", value)}
        options={[
          {
            activeColor: PRIMARY_PURPLE,
            activeTextClassName: "text-white",
            label: "Specific dates",
            value: AvailabilityType.SPECIFIC_DATES
          },
          {
            activeColor: PRIMARY_PURPLE,
            activeTextClassName: "text-white",
            label: "Days of the week",
            value: AvailabilityType.DAYS_OF_WEEK
          }
        ]}
        value={availabilityType}
      />
    </>
  );

  const isSpecificDates = availabilityType.toString() === AvailabilityType.SPECIFIC_DATES.toString();
  // Both pickers are always rendered in the same spot, the unused one invisible, so the space is always as tall
  // as the taller of the two: switching between them doesn't change the form's height or move anything.
  const dateSelector = (
    <div className="grid [&>*]:col-start-1 [&>*]:row-start-1">
      <div aria-hidden={!isSpecificDates} className={cn("flex flex-col", !isSpecificDates && "invisible")}>
        <FormField
          control={form.control}
          name="specificDates"
          render={({ fieldState: { invalid } }) => (
            <FormItem>
              <EventDateCalendar
                currentMonthOverride={currentCalendarMonth}
                error={invalid}
                forwardedRef={specificDatesPickerRef}
                id="create-event-calendar-sm"
                isViewMode={false}
                key="create-event-calendar-sm"
                selectedDates={selectedDates}
                setCurrentMonthOverride={setCurrentCalendarMonth}
                setSelectedDates={setSelectedDates}
                size="small"
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <div aria-hidden={isSpecificDates} className={cn("flex flex-col", isSpecificDates && "invisible")}>
        <FormField
          control={form.control}
          name="daysOfTheWeek"
          render={({ fieldState: { invalid } }) => (
            <FormItem className="flex flex-1 flex-col">
              <DaysOfWeekPicker
                className="h-auto min-h-[15rem] flex-1 sm:h-auto"
                error={invalid}
                ref={daysOfWeekPickerRef}
                selectedDaysOfWeek={selectedDaysOfWeek}
                setSelectedDaysOfWeek={setSelectedDaysOfWeek}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );

  const largeDateSelector =
    availabilityType.toString() === AvailabilityType.SPECIFIC_DATES.toString() ? (
      <>
        <EventDateCalendar
          currentMonthOverride={currentCalendarMonth}
          error={form.getFieldState("specificDates").invalid}
          id="create-event-calendar-lg"
          isViewMode={false}
          key="create-event-calendar-lg"
          selectedDates={selectedDates}
          setCurrentMonthOverride={setCurrentCalendarMonth}
          setSelectedDates={setSelectedDates}
          size="large"
        />
        <div className="text-red-600 ml-3 h-2 whitespace-nowrap text-2xs font-medium">
          {form.formState.errors.specificDates?.message}
        </div>
      </>
    ) : (
      <>
        <DaysOfWeekPicker
          error={form.getFieldState("daysOfTheWeek").invalid}
          selectedDaysOfWeek={selectedDaysOfWeek}
          setSelectedDaysOfWeek={setSelectedDaysOfWeek}
          size="large"
        />
        <div className="text-red-600 ml-3 h-2 whitespace-nowrap text-2xs font-medium">
          {form.formState.errors.daysOfTheWeek?.message}
        </div>
      </>
    );

  const timeZoneDropdown = (
    <FormField
      control={form.control}
      name="timeZone"
      render={({ field: { onChange, value } }) => (
        <FormItem>
          <FormLabel>{WHAT_TIME_ZONE}</FormLabel>
          <div className="mt-2">
            <TimeZoneDropdown error={form.getFieldState("timeZone").invalid} onChange={onChange} selected={value} />
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const formSubmissionButton = (
    <>
      <AnimatePresence>
        {isFormInView && (
          <motion.div
            animate="shiftUp"
            className={cn(
              "fixed bottom-0 left-0 z-[999] flex w-full justify-center rounded-t-sm bg-white px-9 pb-6 pt-4 shadow-[0px_2px_2px_4px] shadow-gray-200 xs:hidden"
            )}
            exit="shiftDown"
            initial="shiftDown"
            transition={{ duration: SLIDE_DURATION_S, ease: EASE_OUT }}
            variants={{
              shiftDown: { opacity: 0, translateY: 70 },
              shiftUp: { opacity: 1, translateY: 0 }
            }}
          >
            <Button
              className="w-full max-w-[26rem]"
              disabled={!isFormValid || isPending || isSuccess}
              form="new-event-form"
              type="submit"
            >
              {isPending || isSuccess ? CREATING : CONTINUE}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
      <Button
        className="z-[999] hidden w-full align-bottom xs:block"
        disabled={!isFormValid || isPending || isSuccess}
        form="new-event-form"
        type="submit"
      >
        {isPending || isSuccess ? CREATING : CONTINUE}
      </Button>
    </>
  );

  if (editedEvent) {
    // the create form's column on its own, filled in with the event's details
    return (
      <FormProvider {...form}>
        <form
          autoComplete="off"
          className="flex w-full min-w-0 select-none flex-col"
          id="edit-event-form"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            isSubmitAttempted.current = true;
            (document.activeElement as HTMLElement | null)?.blur();
            if (form.formState.isSubmitting || isSaving) return;
            form.handleSubmit(onSubmit, onInvalid)();
          }}
          ref={formRef}
        >
          <div className="mb-5 flex flex-col">{eventNameInput}</div>
          <div className="mb-6 flex w-full flex-col">{startAndEndTimeInput}</div>
          <div className="mb-6"> {timeZoneDropdown}</div>
          <div className="mb-5 flex flex-col">{availabilityTypeInput}</div>
          <div className="mb-6">{dateSelector}</div>
          <Button className="w-full" disabled={!isFormValid || isSaving} type="submit">
            {isSaving ? SAVING : SAVE}
          </Button>
        </form>
      </FormProvider>
    );
  }

  return (
    <>
      {/* same layout as the event page: side padding outside an 82rem-wide grid with a 20rem (22rem on xl)
          left column beside the calendar, 20px apart */}
      <div className="w-full px-6 sm:px-8 lg:px-5">
        <div className="mx-auto grid w-full max-w-[82rem] select-none grid-cols-1 gap-5 max-lg:max-w-[var(--stacked-max-width)] lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
          <FormProvider {...form}>
            <form
              autoComplete="off"
              className="card flex h-full w-full min-w-0 scroll-mt-6 flex-col bg-white px-6 pb-6 pt-5"
              id="new-event-form"
              onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                isSubmitAttempted.current = true;
                // close the phone keyboard so the next page doesn't open zoomed/scrolled where the field was
                (document.activeElement as HTMLElement | null)?.blur();
                if (form.formState.isSubmitting || isPending || isSuccess) return;
                form.handleSubmit(onSubmit, onInvalid)();
              }}
              ref={formRef}
            >
              <div className="mb-5 flex flex-col">{eventNameInput}</div>
              <div className="mb-6 flex w-full flex-col">{startAndEndTimeInput}</div>
              <div className="mb-6"> {timeZoneDropdown}</div>
              <div className="mb-5 flex flex-col">{availabilityTypeInput}</div>
              <div className="mb-6">{dateSelector}</div>
              {formSubmissionButton}
            </form>
          </FormProvider>
          <div className="hidden min-w-0 lg:block">{largeDateSelector}</div>
        </div>
      </div>
      {/* add spacing on the bottom when button is fixed to bottom of*/}
      <div className={cn(isFormInView && "h-16 xs:h-0")} />
      <CreatingEventDialog
        completedSteps={creating.completedSteps}
        isCreated={creating.isCreated}
        open={creating.open}
        steps={creating.steps}
      />
    </>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// "9:00 AM – 9:00 PM", with "(next day)" when the event runs until midnight
function formatTimeRange(startTime: string, endTime: string) {
  const toLabel = (time: string) => format(parse(time, "HH:mm:ss", new Date()), "h:mm a");
  const end = endTime === "00:00:00" ? "12:00 AM (next day)" : toLabel(endTime);
  return `${toLabel(startTime)} – ${end}`;
}

// "Nov 26 – Nov 30, 2026 · 3 dates" or "Mon, Wed, Fri"
function formatDates(dates: string[], isSpecificDates: boolean) {
  if (!isSpecificDates) return dates.map((date) => format(parseISO(date), "EEE")).join(", ");
  return `${formatEventDateRange(dates)} · ${dates.length} ${dates.length === 1 ? "date" : "dates"}`;
}
