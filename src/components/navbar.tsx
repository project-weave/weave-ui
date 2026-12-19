"use client";

import { ChevronDown, Menu, Plus, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { GoogleLogin, useLoginResult } from "@/components/google-login";
import ParticipantAvatar from "@/components/participant-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  MODAL_SIZE
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLogout, useSession } from "@/hooks/requests/useSession";
import useAvailabilityGridStore, { isEditMode } from "@/store/availabilityGridStore";
import { showComingSoon } from "@/utils/comingSoon";

const LINK =
  "rounded-none text-[13px] text-text-light transition-colors hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const MENU_ITEM =
  "w-full rounded-[5px] px-3 py-2.5 text-left text-sm text-black transition-colors hover:bg-light-gray/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * On phones the navigation and account controls share a single menu.
 */
export default function NavBar() {
  const pathname = usePathname();
  // Reset popovers during navigation. A delayed close from the previous page
  // can otherwise dismiss a menu the user has just opened on the new page.
  return <Navigation key={pathname} pathname={pathname} />;
}

function Navigation({ pathname }: { pathname: string }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const isHome = pathname === "/";
  const [loginOpen, setLoginOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { data: session } = useSession();
  const logout = useLogout();
  const user = session?.user;
  const name = user && ([user.firstName, user.lastName].filter(Boolean).join(" ") || user.email);
  const canLogin = !!session?.googleLoginOrigin && session.googleLoginOrigin === window.location.origin;
  const editing = useAvailabilityGridStore((state) => isEditMode(state.mode));
  useLoginResult();

  const accountActions = user ? (
    <>
      <div className="min-w-0 px-3 py-2 text-[13px]">
        <div className="truncate font-medium">{name}</div>
        <div className="truncate text-text-light">{user.email}</div>
      </div>
      <div className="mx-3 my-1 h-px bg-light-gray" />
      <Link
        className={MENU_ITEM}
        href="/account"
        onClick={() => {
          setAccountOpen(false);
          setMenuOpen(false);
        }}
      >
        My Weaves
      </Link>
      <button className={MENU_ITEM} disabled={logout.isPending} onClick={() => logout.mutate()} type="button">
        {logout.isPending ? "Logging out…" : "Log out"}
      </button>
    </>
  ) : null;

  function openLogin() {
    setMenuOpen(false);
    setLoginOpen(true);
  }

  function comingSoon() {
    setMenuOpen(false);
    showComingSoon();
  }

  // goes home to the new event form
  function newWeave() {
    setMenuOpen(false);
    router.push("/");
  }

  return (
    <nav aria-label="Main navigation" className="absolute inset-x-0 top-0 z-50 h-[3.25rem] md:h-[3.75rem]">
      {/* same side padding and 82rem width as the page content, so the wordmark lines up with the cards */}
      <div className="h-full w-full px-6 sm:px-8 lg:px-5">
        <div className="mx-auto flex h-full w-full max-w-[82rem] items-center justify-between">
          <div className="flex items-center gap-6">
            <Link
              aria-label="Weave home"
              className="flex items-center rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="/"
            >
              {/* the purple mark with the wordmark, the mark exactly as tall as the W. Nudged up 1px so its middle lines up
                  with the middle of the capitals in "Our story" and "How it works". */}
              <Image
                alt="Weave"
                className="h-[13px] w-auto -translate-y-px"
                height={13}
                priority
                src="/logo-wordmark.svg"
                width={76}
              />
            </Link>
            <div className="hidden items-center gap-5 sm:flex">
              <button className={LINK} onClick={comingSoon} type="button">
                Our story
              </button>
              <button className={LINK} onClick={comingSoon} type="button">
                How it works
              </button>
            </div>
          </div>

          <div className="hidden items-center gap-4 sm:flex">
            {user && name ? (
              <Popover onOpenChange={setAccountOpen} open={accountOpen}>
                <PopoverTrigger asChild>
                  <button
                    aria-label="Account menu"
                    className="flex items-center gap-2 rounded-full p-1 pr-2 text-sm hover:bg-input focus-visible:ring-2 focus-visible:ring-primary"
                    type="button"
                  >
                    <ParticipantAvatar className="h-7 w-7 text-xs" name={name} />
                    <span className="max-w-36 truncate">{user.firstName || name}</span>
                    <ChevronDown aria-hidden="true" size={14} />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="flex w-64 flex-col gap-0.5 p-1.5" sideOffset={6}>
                  {accountActions}
                </PopoverContent>
              </Popover>
            ) : (
              canLogin && (
                <button className={LINK} onClick={openLogin} type="button">
                  Log in
                </button>
              )
            )}
          </div>

          {/* phones: one menu button, opening a left-aligned list */}
          <Popover onOpenChange={setMenuOpen} open={menuOpen}>
            <PopoverTrigger asChild>
              <button
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                className="-mr-2 flex h-9 w-9 items-center justify-center rounded-[8px] text-black transition-colors hover:bg-light-gray/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
                type="button"
              >
                {menuOpen ? (
                  <X aria-hidden="true" className="h-5 w-5" />
                ) : (
                  <Menu aria-hidden="true" className="h-5 w-5" />
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="flex w-[calc(100vw-3rem)] flex-col items-stretch gap-0.5 rounded-[8px] bg-white p-1.5 sm:hidden"
              sideOffset={6}
            >
              <button className={MENU_ITEM} onClick={comingSoon} type="button">
                Our story
              </button>
              <button className={MENU_ITEM} onClick={comingSoon} type="button">
                How it works
              </button>
              {user
                ? accountActions
                : canLogin && (
                    <button className={MENU_ITEM} onClick={openLogin} type="button">
                      Log in
                    </button>
                  )}
              {!isHome && (
                <>
                  <div className="mx-3 my-1 h-px bg-light-gray" />
                  <NewWeaveButton className="justify-start" onClick={newWeave} />
                </>
              )}
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <Dialog onOpenChange={setLoginOpen} open={loginOpen}>
        <DialogContent className={MODAL_SIZE}>
          <DialogHeader>
            <DialogTitle>{editing ? "Finish editing first" : "Log in to Weave"}</DialogTitle>
            <DialogDescription className="text-sm text-text-light">
              {editing
                ? "Save or discard your availability before logging in so you don’t lose your selection."
                : "Create an account or log in to find your events on any device. Google Calendar access is optional."}
            </DialogDescription>
          </DialogHeader>
          {editing ? <Button onClick={() => setLoginOpen(false)}>Back to event</Button> : <GoogleLogin />}
        </DialogContent>
      </Dialog>
    </nav>
  );
}

/** "+ New Weave": the call to action in the home page hero and, on other pages, the top right of the nav. */
export function NewWeaveButton({ className, onClick }: { className?: string; onClick: () => void }) {
  return (
    <Button className={className} onClick={onClick} type="button">
      <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
      New Weave
    </Button>
  );
}
