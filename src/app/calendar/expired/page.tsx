"use client";

import { useEffect } from "react";

import { calendarRecoveryPath } from "@/utils/googleCalendar";

export default function CalendarExpired() {
  useEffect(() => {
    const path = calendarRecoveryPath();
    if (path) window.location.replace(path);
  }, []);

  return (
    <section className="card mx-auto mt-16 max-w-md space-y-3" role="alert">
      <h1 className="text-xl font-medium">Calendar import expired</h1>
      <p className="text-sm text-text-light">
        Reopen the event link to try again. Allow cookies and browser storage for Weave, or enter your times manually.
      </p>
    </section>
  );
}
