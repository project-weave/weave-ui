"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, Plus } from "lucide-react";
import Link from "next/link";

import { GoogleLogin } from "@/components/google-login";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/requests/useSession";
import { Event } from "@/types/Event";
import axios from "@/utils/axios";
import { formatEventDateRange } from "@/utils/date";

type AccountEvent = {
  hasResponded: boolean;
  isOwner: boolean;
} & Pick<Event, "dates" | "id" | "isSpecificDates" | "name">;

export default function AccountPage() {
  const session = useSession();
  const user = session.data?.user;
  const events = useQuery({
    queryKey: ["account-events", user?.id],
    enabled: !!user,
    queryFn: async () => (await axios.get<{ events: AccountEvent[] }>("/api/v1/account/events")).data.events,
    retry: false
  });

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 pb-16 pt-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-tight">My Weaves</h1>
        <Button asChild>
          <Link href="/">
            <Plus aria-hidden="true" size={15} /> New Weave
          </Link>
        </Button>
      </div>
      {session.isPending || (user && events.isPending) ? (
        <Skeleton aria-label="Loading events" className="h-36 rounded-xl bg-input" />
      ) : session.isError || (user && events.isError) ? (
        <section className="card space-y-4" role="alert">
          <p>Couldn’t load your events.</p>
          <Button onClick={() => window.location.reload()}>Try again</Button>
        </section>
      ) : !user ? (
        <section className="card mx-auto max-w-sm space-y-4">
          <p>Log in to see events you created or answered with your account.</p>
          {session.data?.googleLoginOrigin === window.location.origin ? (
            <GoogleLogin />
          ) : (
            <p className="text-sm text-text-light">Google login is unavailable on this site.</p>
          )}
        </section>
      ) : events.data?.length ? (
        <ul className="space-y-3">
          {events.data.map((event) => (
            <li key={event.id}>
              <Link
                className="card flex h-auto items-center gap-4 p-4 transition-colors hover:border-primary focus-visible:outline-primary"
                href={`/${event.id}`}
              >
                <span className="hidden rounded-lg bg-secondary p-3 text-primary-dark sm:block">
                  <CalendarDays aria-hidden="true" size={20} strokeWidth={1.5} />
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block break-words text-base font-medium">{event.name}</span>
                  <span className="block text-sm text-text-light">
                    {formatEventDateRange([...event.dates].sort(), event.isSpecificDates)} ·{" "}
                    {event.isOwner ? "Created by you" : "Responded"}
                    {event.isOwner && event.hasResponded && " · Responded"}
                  </span>
                </span>
                <ArrowUpRight aria-hidden="true" className="shrink-0" size={18} strokeWidth={1.5} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <section className="card space-y-2 px-6 py-12 text-center">
          <CalendarDays aria-hidden="true" className="mx-auto mb-4 text-primary" size={30} strokeWidth={1.5} />
          <h2 className="text-lg font-medium">No events yet</h2>
          <p className="text-sm text-text-light">Events you create or respond to while logged in will appear here.</p>
        </section>
      )}
    </main>
  );
}
