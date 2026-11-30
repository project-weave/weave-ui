import { ChevronLeft, ChevronRight } from "lucide-react";
import { ButtonHTMLAttributes } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

type NavArrowButtonProps = {
  direction: "next" | "previous";
  label: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "type">;

/**
 * The square previous/next arrow used everywhere dates are paged (calendar grid, create page calendar,
 * mini calendar): purple when it can be used, just a grey arrow (no square) when there's nothing further that way.
 */
export default function NavArrowButton({ className, direction, label, ...props }: NavArrowButtonProps) {
  const Icon = direction === "next" ? ChevronRight : ChevronLeft;
  return (
    <Button
      aria-label={label}
      className={cn(
        "h-7 w-7 shrink-0 rounded-[6px] p-[6px] transition-[background-color,transform] duration-150 ease-out-strong active:scale-[0.97] disabled:bg-transparent disabled:text-dark-gray",
        className
      )}
      title={label}
      type="button"
      {...props}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
    </Button>
  );
}
