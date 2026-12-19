import { useEffect, useRef } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";

import ParticipantAvatar from "@/components/participant-avatar";
import { Button } from "@/components/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useSession } from "@/hooks/requests/useSession";
import useAvailabilityGridStore from "@/store/availabilityGridStore";
import { cn } from "@/utils/cn";

type EditAvailabiltyFormType = {
  enteredUserName: string;
  isEnterNewAvailability: boolean;
  selectedUserName: string;
};

const WHAT_IS_YOUR_NAME = "What is your name?";
const CONTINUE = "Continue";

export default function EditAvailabilityForm({
  isDialogOpen,
  mode,
  onCancel,
  onComplete
}: {
  isDialogOpen: boolean;
  mode: "add-new" | "edit-existing";
  onCancel?: () => void;
  onComplete?: () => void;
}) {
  const { data: session } = useSession();
  const accountId = useAvailabilityGridStore((state) => state.eventData.accountId);
  const allUserNames = useAvailabilityGridStore((state) => state.eventData.allParticipants);
  const firstName = accountId && session?.user?.id === accountId ? session.user.firstName : "";
  const suggestedName = allUserNames.some((name) => name.toLowerCase() === firstName.toLowerCase()) ? "" : firstName;
  const form = useForm<EditAvailabiltyFormType>({
    defaultValues: {
      enteredUserName: suggestedName,
      isEnterNewAvailability: mode === "add-new",
      selectedUserName: ""
    },
    mode: "onSubmit",
    reValidateMode: "onChange"
  });

  const isEnterNewAvailability = form.watch("isEnterNewAvailability");

  useEffect(() => {
    if (!isDialogOpen) {
      const timeout = setTimeout(() => {
        isSubmitAttempted.current = false;
        form.reset();
      }, 100);
      return () => clearTimeout(timeout);
    }
  }, [form, isDialogOpen]);

  useEffect(() => {
    form.setValue("isEnterNewAvailability", mode === "add-new");
  }, [mode, form]);

  useEffect(() => {
    if (isEnterNewAvailability) {
      if (isSubmitAttempted.current) form.trigger("enteredUserName");
    } else {
      if (isSubmitAttempted.current) form.trigger("selectedUserName");
    }
  }, [form, isEnterNewAvailability]);

  const isSubmitAttempted = useRef(false);
  const setUserGridState = useAvailabilityGridStore((state) => state.setUserGridState);

  const nameInput = (
    <FormField
      control={form.control}
      name="enteredUserName"
      render={({ field, fieldState: { invalid } }) => (
        <FormItem className="space-y-2">
          <FormLabel className="sr-only">Your name</FormLabel>
          <FormControl>
            <Input
              {...field}
              // 16px text on phones so iOS doesn't zoom in when the field is tapped
              className="text-base placeholder:text-base sm:text-sm sm:placeholder:text-sm"
              error={invalid}
              placeholder={WHAT_IS_YOUR_NAME}
              type="text"
            />
          </FormControl>
          <FormMessage className="static m-0 whitespace-normal text-xs font-normal text-red" />
        </FormItem>
      )}
      rules={{
        validate: (value, formValues) => {
          if (formValues.isEnterNewAvailability) {
            if (value.trim().length === 0) return "Name must be at least 1 character long";
            if (allUserNames.some((name) => name.toLowerCase() === value.trim().toLowerCase()))
              return "This name is already taken.";
          }
        }
      }}
    />
  );

  const existingUserSelection = (
    // using Controller rather than FormField beacause for some reason FormField causing a bug
    // where it updates the value of "enteredUserName"" as well
    <Controller
      control={form.control}
      name="selectedUserName"
      render={({ field }) => (
        <div className="space-y-2">
          <div className="grid-scrollbar grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
            {allUserNames.map((userName, index) => (
              <button
                aria-pressed={field.value === userName}
                className={cn(
                  "inline-flex min-h-[2.5rem] w-full min-w-0 items-center gap-1.5 rounded-[8px] border border-transparent bg-input px-2 py-2 font-normal outline-none duration-100 focus-visible:ring-2 focus-visible:ring-ring",
                  {
                    "border-black": userName === field.value
                  }
                )}
                key={`edit-availability-button-${userName}`}
                onBlur={field.onBlur}
                onClick={() => {
                  field.onChange(userName);
                  form.trigger("selectedUserName");
                }}
                ref={index === 0 ? field.ref : undefined}
                title={userName}
                type="button"
              >
                <ParticipantAvatar className="h-5 w-5 text-[0.6rem]" name={userName} />
                <span className="truncate text-2xs">{userName}</span>
              </button>
            ))}
          </div>
          {form.formState.errors.selectedUserName && (
            <p className="text-xs text-red">{form.formState.errors.selectedUserName.message}</p>
          )}
        </div>
      )}
      rules={{
        validate: (value, formValues) => {
          if (!formValues.isEnterNewAvailability && value === "") {
            return "You must select a user.";
          }
        }
      }}
    />
  );

  return (
    <FormProvider {...form}>
      <form
        className="space-y-4"
        id="edit-availability-dialog"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          isSubmitAttempted.current = true;
          form.handleSubmit((data) => {
            const userName = mode === "add-new" ? data.enteredUserName.trim() : data.selectedUserName;
            setUserGridState(userName);
            onComplete?.();
          })();
        }}
      >
        {mode === "add-new" ? nameInput : existingUserSelection}
        <div className="flex justify-end gap-2">
          <Button onClick={onCancel} type="button" variant="ghost">
            Close
          </Button>
          <Button type="submit">{CONTINUE}</Button>
        </div>
      </form>
    </FormProvider>
  );
}
