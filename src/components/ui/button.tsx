import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/utils/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center outline-none rounded-[8px] font-normal transition-[color,background-color,transform] duration-150 ease-out-strong active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:border-0 disabled:text-text-light disabled:pointer-events-none disabled:bg-input",
  {
    defaultVariants: {
      size: "default",
      variant: "default"
    },
    variants: {
      size: {
        // matches the buttons in the floating control dock: 40px tall, 16px each side, 14px text, 8px corners (everything inside a 12px card gets 8px).
        // Inputs, dropdowns, the sliding toggle and the calendar arrows use the same height and corners.
        default: "h-10 gap-1.5 rounded-[8px] px-4 py-0 text-sm font-normal",
        icon: "h-10 w-10",
        lg: "h-11 rounded-[8px] px-8",
        sm: "h-9 rounded-[8px] px-3"
      },
      variant: {
        dark: "bg-primary-dark text-primary-foreground hover:bg-primary-dark-hover",
        "dark-disabled": "text-primary-dark bg-primary-foreground",
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        "default-disabled": "text-black bg-input",
        "default-disabled-white": "text-black bg-white",
        failure: "bg-failure text-failure-foreground hover:bg-failure/90",
        ghost: "bg-input font-normal",
        link: "text-primary underline-offset-4 hover:underline",
        outline: "border border-primary border-2 text-secondary hover:bg-accent",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80"
      }
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ asChild = false, className, size, variant, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ className, size, variant }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
