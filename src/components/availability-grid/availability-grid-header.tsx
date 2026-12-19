import { PointerEvent, RefObject, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import NavArrowButton from "@/components/ui/nav-arrow-button";
import useAvailabilityGridStore from "@/store/availabilityGridStore";
import { cn } from "@/utils/cn";

type AvailabilityGridHeaderProps = {
  // the grid's sideways scroll area, which the scroll line follows and moves
  scrollerRef: RefObject<HTMLElement | null>;
};

export default function AvailabilityGridHeader({ scrollerRef }: AvailabilityGridHeaderProps) {
  const sortedEventDates = useAvailabilityGridStore((state) => state.eventData.sortedEventDates);
  const [leftMostColumnInView, viewWindowSize, nextPage, previousPage, setLeftMostColumnInView] =
    useAvailabilityGridStore(
      useShallow((state) => [
        state.leftMostColumnInView,
        state.availabilityGridViewWindowSize,
        state.nextPage,
        state.previousPage,
        state.setLeftMostColumnInView
      ])
    );

  const numDays = sortedEventDates.length;
  if (numDays === 0) return null;

  const maxLeftMostColumn = Math.max(0, numDays - viewWindowSize);
  // nothing to navigate when every date already fits on screen
  if (maxLeftMostColumn === 0) return null;

  return (
    // date dots sit at the far left of the calendar, arrows on the right
    <nav aria-label="Date navigation" className="flex min-h-[2rem] items-center justify-between">
      <DatePositionIndicator
        firstVisible={leftMostColumnInView}
        numDays={numDays}
        onSelect={setLeftMostColumnInView}
        scrollerRef={scrollerRef}
        visibleCount={viewWindowSize}
      />
      <div className="flex shrink-0 items-center gap-3">
        <div className="flex items-center gap-1.5">
          <NavArrowButton
            aria-controls="availability-grid-dates"
            direction="previous"
            disabled={leftMostColumnInView === 0}
            label="Previous dates"
            onClick={previousPage}
          />
          <NavArrowButton
            aria-controls="availability-grid-dates"
            direction="next"
            disabled={leftMostColumnInView === maxLeftMostColumn}
            label="Next dates"
            onClick={nextPage}
          />
        </div>
      </div>
    </nav>
  );
}

type DatePositionIndicatorProps = {
  firstVisible: number;
  numDays: number;
  onSelect: (column: number) => void;
  scrollerRef: RefObject<HTMLElement | null>;
  visibleCount: number;
};

const DOT_SIZE_PX = 6;
const DOT_GAP_PX = 4;

/**
 * One small dot per date on a single line; the dates currently on screen are purple. When there are more
 * dates than dots fit (it never runs into the arrows), it becomes a short scroll bar instead (see DateScrollLine).
 */
function DatePositionIndicator({
  firstVisible,
  numDays,
  onSelect,
  scrollerRef,
  visibleCount
}: DatePositionIndicatorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [capacity, setCapacity] = useState(numDays);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() =>
      setCapacity(Math.max(1, Math.floor((container.clientWidth + DOT_GAP_PX) / (DOT_SIZE_PX + DOT_GAP_PX))))
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    // flex-1 + right margin: uses the free space on the left but always keeps clear of the arrows
    <div aria-hidden="true" className="mr-6 flex min-w-0 flex-1 items-center overflow-hidden" ref={containerRef}>
      {numDays > capacity ? (
        <DateScrollLine
          firstVisible={firstVisible}
          numDays={numDays}
          scrollerRef={scrollerRef}
          visibleCount={visibleCount}
        />
      ) : (
        <div className="flex items-center" style={{ gap: DOT_GAP_PX }}>
          {Array.from({ length: numDays }, (_, index) => {
            const isVisible = index >= firstVisible && index < firstVisible + visibleCount;
            return (
              <button
                className={cn(
                  "shrink-0 rounded-full transition-colors duration-200",
                  isVisible ? "bg-primary" : "bg-light-gray hover:bg-dark-gray"
                )}
                key={index}
                onClick={() => onSelect(index)}
                style={{ height: DOT_SIZE_PX, width: DOT_SIZE_PX }}
                tabIndex={-1}
                type="button"
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

const LINE_WIDTH_PX = 96;
const MIN_THUMB_PX = 12;

type DateScrollLineProps = {
  firstVisible: number;
  numDays: number;
  scrollerRef: RefObject<HTMLElement | null>;
  visibleCount: number;
};

/**
 * A short horizontal scroll bar for weaves with too many dates for dots: the purple bar is the dates on screen,
 * the grey is the rest. It follows the grid as it scrolls, and dragging it (or tapping the grey) scrolls the grid.
 */
function DateScrollLine({ firstVisible, numDays, scrollerRef, visibleCount }: DateScrollLineProps) {
  const thumbRef = useRef<HTMLDivElement>(null);
  const thumbWidth = Math.max(MIN_THUMB_PX, Math.round((LINE_WIDTH_PX * visibleCount) / numDays));
  const travel = LINE_WIDTH_PX - thumbWidth;
  // where the pointer grabbed the bar, so dragging doesn't make it jump
  const grabOffsetRef = useRef<null | number>(null);

  function maxScroll(scroller: HTMLElement) {
    return Math.max(1, scroller.scrollWidth - scroller.clientWidth);
  }

  // follow the grid's scroll position directly (every frame, not just whole columns) so it glides with it
  useEffect(() => {
    const scroller = scrollerRef.current;
    const thumb = thumbRef.current;
    if (!scroller || !thumb) return;
    function place() {
      const progress = Math.min(1, Math.max(0, scroller!.scrollLeft / maxScroll(scroller!)));
      thumb!.style.transform = `translateX(${progress * travel}px)`;
    }
    place();
    scroller.addEventListener("scroll", place, { passive: true });
    return () => scroller.removeEventListener("scroll", place);
  }, [scrollerRef, travel, firstVisible]);

  function scrollToPointer(event: PointerEvent<HTMLDivElement>) {
    const scroller = scrollerRef.current;
    if (!scroller || grabOffsetRef.current === null) return;
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - grabOffsetRef.current;
    scroller.scrollLeft = (Math.min(Math.max(x, 0), travel) / Math.max(1, travel)) * maxScroll(scroller);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const thumb = thumbRef.current;
    if (!thumb) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const thumbRect = thumb.getBoundingClientRect();
    const onThumb = event.clientX >= thumbRect.left && event.clientX <= thumbRect.right;
    // grabbing the bar keeps it under the pointer; tapping the grey centres the bar there
    grabOffsetRef.current = onThumb ? event.clientX - thumbRect.left : thumbWidth / 2;
    scrollToPointer(event);
  }

  function handlePointerEnd() {
    grabOffsetRef.current = null;
  }

  return (
    // a taller invisible strip around the 4px line makes it easy to grab
    <div
      className="flex h-4 shrink-0 cursor-pointer touch-none items-center"
      onLostPointerCapture={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={scrollToPointer}
      onPointerUp={handlePointerEnd}
      style={{ width: LINE_WIDTH_PX }}
    >
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-light-gray">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary"
          ref={thumbRef}
          style={{ width: thumbWidth }}
        />
      </div>
    </div>
  );
}
