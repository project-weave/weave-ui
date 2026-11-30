"use client";

import { useState } from "react";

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
import useAvailabilityGridStore from "@/store/availabilityGridStore";
import { cn } from "@/utils/cn";

type EditExistingAvailabilityDialogProps = {
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

/**
 * Without accounts, someone coming back to an event (or refreshing) picks whose availability they're editing:
 * the participants as grey pills, laid out like the event's left column. Picking one turns it purple and
 * enables Confirm, which opens that person's availability for editing. Not secure, but the way to do it until
 * there are accounts.
 */
export default function EditExistingAvailabilityDialog({ onOpenChange, open }: EditExistingAvailabilityDialogProps) {
  const participants = useAvailabilityGridStore((state) => state.eventData.allParticipants);
  const setUserGridState = useAvailabilityGridStore((state) => state.setUserGridState);
  const [selected, setSelected] = useState<null | string>(null);

  function changeOpen(next: boolean) {
    if (!next) setSelected(null);
    onOpenChange(next);
  }

  function confirm() {
    if (!selected) return;
    setUserGridState(selected);
    changeOpen(false);
  }

  return (
    <Dialog onOpenChange={changeOpen} open={open}>
      <DialogContent
        className={cn(MODAL_SIZE, "max-h-[calc(100dvh-2rem)] overflow-y-auto")}
        onCloseAutoFocus={(e) => e.preventDefault()}
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle>Edit existing availability</DialogTitle>
          <DialogDescription className="text-sm text-text-light">
            Choose whose availability you&apos;re editing.
          </DialogDescription>
        </DialogHeader>
        {/* same pills and wrapping as the participant list in the event's left column */}
        <div
          aria-label="Participants"
          className="grid-scrollbar flex max-h-60 flex-wrap gap-2 overflow-y-auto"
          role="radiogroup"
        >
          {participants.map((name) => {
            const isSelected = name === selected;
            return (
              <button
                aria-checked={isSelected}
                className={cn(
                  "box-border inline-flex min-w-0 max-w-full shrink-0 items-center rounded-[8px] bg-input px-2.5 py-1 text-2xs font-normal text-black outline-none transition-[background-color,color] duration-150 hover:bg-light-gray focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                  isSelected && "bg-primary text-white hover:bg-primary-hover"
                )}
                key={name}
                onClick={() => setSelected(name)}
                role="radio"
                title={name}
                type="button"
              >
                <span className="max-w-[10rem] truncate">{name}</span>
              </button>
            );
          })}
        </div>
        <DialogFooter className="flex-row justify-end gap-2 sm:space-x-0">
          <Button onClick={() => changeOpen(false)} type="button" variant="ghost">
            Close
          </Button>
          {/* grey until a name is picked, then purple */}
          <Button disabled={!selected} onClick={confirm} type="button">
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
