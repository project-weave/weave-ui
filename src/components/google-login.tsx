"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { useSession } from "@/hooks/requests/useSession";
import { BEFORE_LOGIN } from "@/utils/newEventDraft";

// The backend redirects only to the home page, account page or a canonical event URL.
export function GoogleLogin() {
  const path = usePathname();
  return (
    <Button
      asChild
      className="w-full gap-3 rounded-full border border-[#747775] bg-white text-black hover:bg-input"
      variant="ghost"
    >
      <a
        href={`/api/v1/auth/google/start?return_to=${encodeURIComponent(path)}`}
        onClick={(event) => {
          if (!window.dispatchEvent(new Event(BEFORE_LOGIN, { cancelable: true }))) {
            event.preventDefault();
            toast({ description: "Allow browser storage to keep your event draft.", variant: "failure" });
          }
        }}
      >
        <Image alt="" height={18} src="/google.png" width={18} />
        Continue with Google
      </a>
    </Button>
  );
}

export function useLoginResult() {
  const { data, isPending } = useSession();
  useEffect(() => {
    if (isPending) return;
    const url = new URL(window.location.href);
    const result = url.searchParams.get("login");
    if (!result) return;
    url.searchParams.delete("login");
    window.history.replaceState(window.history.state, "", url);
    if (result === "success" && data?.user) toast({ description: "Logged in to Weave", variant: "success" });
    else if (result === "cancelled") toast({ description: "Login cancelled" });
    else toast({ description: "Couldn’t log in. Try again.", variant: "failure" });
  }, [data, isPending]);
}
