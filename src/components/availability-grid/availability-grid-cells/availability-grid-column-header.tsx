import { format, isValid, parseISO, startOfToday } from "date-fns";
import { useShallow } from "zustand/react/shallow";

import { Button } from "@/components/ui/button";
import useAvailabilityGridStore, { isViewMode } from "@/store/availabilityGridStore";
import { AvailabilityType } from "@/types/Event";
import { EventDate, getTimeSlot } from "@/types/Timeslot";
import { cn } from "@/utils/cn";

type AvailabilityGridColumnHeaderProps = {
  borderXSizeStyles: string;
  eventDate: EventDate;
  hasDateGapRight: boolean;
  onMouseEnter: () => void;
};

export default function AvailabilityGridColumnHeader({
  borderXSizeStyles,
  eventDate,
  hasDateGapRight,
  onMouseEnter
}: AvailabilityGridColumnHeaderProps) {
  const { availabilityType, sortedEventTimes } = useAvailabilityGridStore((state) => state.eventData);
  const mode = useAvailabilityGridStore((state) => state.mode);
  const isSaving = useAvailabilityGridStore((state) => state.isSavingAvailability);
  const [selectedTimeSlots, addSelectedTimeSlot, removeSelectedTimeSlot] = useAvailabilityGridStore(
    useShallow((state) => [state.selectedTimeSlots, state.addSelectedTimeSlots, state.removeSelectedTimeSlots])
  );

  // briefly underline a date after it's picked in the mini calendar (but not on hover)
  const isDateFocused = useAvailabilityGridStore(
    (state) => eventDate === state.focusedDate && state.hoveredTimeSlot === null
  );

  const parsedDate = isValid(parseISO(eventDate)) ? parseISO(eventDate) : startOfToday();

  const allTimeSlotsForDate =
    sortedEventTimes.length > 0
      ? sortedEventTimes.slice(0, -1).map((eventTime) => getTimeSlot(eventTime, eventDate))
      : [];
  const isAllTimeSlotForDateSelected =
    allTimeSlotsForDate.length > 0 && allTimeSlotsForDate.every((timeSlot) => selectedTimeSlots.includes(timeSlot));

  function dateClickedHandler() {
    if (isViewMode(mode) || isSaving) return;
    if (isAllTimeSlotForDateSelected) {
      removeSelectedTimeSlot(allTimeSlotsForDate);
    } else {
      addSelectedTimeSlot(allTimeSlotsForDate);
    }
  }

  // the date ("Dec 14") or day ("Sun") above each column: same size, colour and behaviour for both kinds of event.
  // A grey chip you can click to fill the whole column while editing, plain text while viewing.
  const dateChipClassName = cn(
    "text-text-primary flex h-6 items-center justify-center whitespace-nowrap rounded-[6px] border-[1px] border-none bg-input px-2 text-sm font-normal transition-all hover:opacity-80",
    {
      "bg-primary-purple text-white hover:bg-primary-hover": isAllTimeSlotForDateSelected,
      "text-text-primary cursor-default bg-transparent hover:bg-transparent": isViewMode(mode)
    }
  );

  return (
    <div
      className={cn("flex h-full flex-col items-center justify-center border-transparent bg-white", borderXSizeStyles, {
        "pt-2": availabilityType === AvailabilityType.DAYS_OF_WEEK,
        "border-r-2 border-r-dark-gray": hasDateGapRight,
        // while editing, the dotted divider is drawn once for the whole column (see DateGapDivider)
        "border-r-transparent": hasDateGapRight && !isViewMode(mode)
      })}
      onMouseEnter={onMouseEnter}
    >
      {availabilityType === AvailabilityType.SPECIFIC_DATES && (
        <div className="flex flex-col items-center space-y-1">
          <h3 className="text-sm font-normal text-text-light">{format(parsedDate, "EEE")}</h3>
          <Button
            className={dateChipClassName}
            disabled={isSaving}
            onClick={dateClickedHandler}
            type="button"
            variant="ghost"
          >
            <time dateTime={eventDate}>{format(parsedDate, "MMM d")}</time>
          </Button>
        </div>
      )}
      <div
        className={cn("border-b-2 border-transparent pb-2 text-center xl:w-16", {
          "border-primary-purple": isDateFocused
        })}
      >
        {availabilityType === AvailabilityType.DAYS_OF_WEEK && (
          <Button
            className={cn(dateChipClassName, "mb-0.5")}
            disabled={isSaving}
            onClick={dateClickedHandler}
            type="button"
            variant="ghost"
          >
            <time dateTime={eventDate}>{format(parsedDate, "EEE")}</time>
          </Button>
        )}
      </div>
    </div>
  );
}
