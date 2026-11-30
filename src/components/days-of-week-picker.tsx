import { format, parseISO } from "date-fns";
import { Dispatch, forwardRef, MouseEvent, SetStateAction, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import useDragSelect, { extractDragSelectData } from "@/hooks/useDragSelect";
import useRegisterNonPassiveTouchEvents from "@/hooks/useRegisterNonPassiveTouchEvents";
import { DAYS_OF_WEEK_DATES, EventDate } from "@/types/Timeslot";
import { cn } from "@/utils/cn";
import { isLeftClick } from "@/utils/mouseEvent";

type DaysOfWeekPickerProps = {
  className?: string;
  error?: boolean;
  selectedDaysOfWeek: Set<EventDate>;
  setSelectedDaysOfWeek: Dispatch<SetStateAction<Set<EventDate>>>;
  size?: "large" | "small";
};

const DaysOfWeekPicker = forwardRef<HTMLDivElement, DaysOfWeekPickerProps>(
  ({ className, error, selectedDaysOfWeek, setSelectedDaysOfWeek, size }, ref) => {
    const { onMouseDragEnd, onMouseDragMove, onMouseDragStart, onTouchDragEnd, onTouchDragMove, onTouchDragStart } =
      useDragSelect<EventDate>(selectedDaysOfWeek, setSelectedDaysOfWeek);

    return (
      <div
        className={cn(
          "flex h-[15rem] scroll-m-24 flex-col rounded-[8px] bg-input px-5 pb-5 pt-4 sm:h-[16.5rem]",
          {
            "border-red-500": error,
            "card w-full rounded-xl bg-white px-8 pb-8 pt-10 sm:h-full": size === "large"
          },
          className
        )}
        onContextMenu={onMouseDragEnd}
        onMouseLeave={onMouseDragEnd}
        onMouseUp={onMouseDragEnd}
        ref={ref}
      >
        <div className="flex flex-grow justify-between gap-1">
          {DAYS_OF_WEEK_DATES.map((date) => (
            <DayOfWeekButton
              date={date}
              key={`dow-button-${date}`}
              onKeyboardActivate={() =>
                setSelectedDaysOfWeek((previous) => {
                  const next = new Set(previous);
                  if (next.has(date)) next.delete(date);
                  else next.add(date);
                  return next;
                })
              }
              onMouseDragMove={onMouseDragMove}
              onMouseDragStart={onMouseDragStart}
              onTouchDragEnd={onTouchDragEnd}
              onTouchDragMove={onTouchDragMove}
              onTouchDragStart={onTouchDragStart}
              selected={selectedDaysOfWeek.has(date)}
              size={size}
            />
          ))}
        </div>
      </div>
    );
  }
);

export default DaysOfWeekPicker;

function DayOfWeekButton({
  date,
  onKeyboardActivate,
  onMouseDragMove,
  onMouseDragStart,
  onTouchDragEnd,
  onTouchDragMove,
  onTouchDragStart,
  selected,
  size
}) {
  function handleMouseDown(event: MouseEvent) {
    if (isLeftClick(event)) onMouseDragStart(date);
  }
  function handleMouseEnter() {
    onMouseDragMove(date);
  }

  const buttonRef = useRef<HTMLButtonElement>(null);
  const buttonId = useId();

  function handleTouchStart(e: TouchEvent) {
    if (e.cancelable) e.preventDefault();
    const date = extractDragSelectData(e);
    onTouchDragStart(date as EventDate);
  }
  function handleTouchMove(e: TouchEvent) {
    if (e.cancelable) e.preventDefault();
    const date = extractDragSelectData(e);
    onTouchDragMove(date as EventDate);
  }

  useRegisterNonPassiveTouchEvents({ onTouchMove: handleTouchMove, onTouchStart: handleTouchStart, ref: buttonRef });

  const formattedDateOfWeek = format(parseISO(date), "E");

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center text-text-light" key={`days-of-weeks-picker-${date}`}>
      <label
        className={cn("mb-2 text-sm font-normal", {
          "text-xl font-normal md:mb-5 md:text-xl": size === "large"
        })}
        htmlFor={buttonId}
      >
        {formattedDateOfWeek}
      </label>
      <div className="flex h-full w-full flex-grow touch-none">
        <Button
          aria-label={format(parseISO(date), "EEEE")}
          aria-pressed={selected}
          className={cn("h-full w-full min-w-0 touch-none rounded-[5px] bg-primary px-0", {
            "bg-[#E7E7E7] hover:scale-[1.02]": !selected,
            "text-md mx-2 w-[5rem] rounded-[8px] sm:w-[5rem]": size === "large"
          })}
          drag-select-attr={date}
          id={buttonId}
          onClick={(event) => {
            if (event.detail === 0) onKeyboardActivate();
          }}
          onMouseDown={handleMouseDown}
          onMouseEnter={handleMouseEnter}
          onTouchCancel={onTouchDragEnd}
          onTouchEnd={onTouchDragEnd}
          ref={buttonRef}
          type="button"
        />
      </div>
    </div>
  );
}
