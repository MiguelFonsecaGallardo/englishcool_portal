"use client";

import { useEffect, useRef, useState } from "react";
import type { AuthenticatedSession } from "@/lib/session";
import type { AcademyState } from "@/lib/types";
import { normalizeAcademyState } from "@/lib/academyState";

const STORAGE_KEY = "glowspeak_academy_state_v1";

export type AcademySaveStatus = "loading" | "saving" | "saved" | "error";

export function usePersistentAcademyState(session: AuthenticatedSession, activeStudentId: string) {
  const [state, setState] = useState<AcademyState>(() =>
    normalizeAcademyState(null, session.role, session.username, activeStudentId)
  );
  const [hydrated, setHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<AcademySaveStatus>("loading");
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveSequence = useRef(0);

  useEffect(() => {
    let active = true;
    let cached: Partial<AcademyState> | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      cached = raw ? (JSON.parse(raw) as Partial<AcademyState>) : null;
    } catch {
      cached = null;
    }

    fetch("/api/academy/state")
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Could not load shared academy data.");
        return data as { state?: Partial<AcademyState> | null };
      })
      .then((data) => {
        if (!active) return;
        const selected = data.state ?? cached;
        setState(normalizeAcademyState(selected, session.role, session.username, activeStudentId));
        if (data.state) setSaveStatus("saved");
        else if (session.role === "student") setSaveStatus("error");
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        setState(normalizeAcademyState(cached, session.role, session.username, activeStudentId));
        setSaveStatus("error");
        setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [activeStudentId, session.role, session.username]);

  useEffect(() => {
    if (!hydrated) return;
    const snapshot = normalizeAcademyState(state, session.role, session.username, activeStudentId);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // The database remains the persistent source when browser storage is unavailable.
    }

    const sequence = ++saveSequence.current;
    setSaveStatus("saving");
    const timer = setTimeout(() => {
      saveQueue.current = saveQueue.current
        .catch(() => undefined)
        .then(async () => {
          if (sequence !== saveSequence.current) return;
          const response = await fetch("/api/academy/state", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: snapshot }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || "Could not save shared academy data.");
          if (sequence === saveSequence.current) setSaveStatus("saved");
        })
        .catch(() => {
          if (sequence === saveSequence.current) setSaveStatus("error");
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [activeStudentId, hydrated, session.role, session.username, state]);

  const refreshAcademyState = async () => {
    setSaveStatus("loading");
    try {
      const response = await fetch("/api/academy/state", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not refresh shared academy data.");
      setState(normalizeAcademyState(data.state, session.role, session.username, activeStudentId));
      setSaveStatus(data.state ? "saved" : "error");
      return Boolean(data.state);
    } catch {
      setSaveStatus("error");
      return false;
    }
  };

  const refreshAvailability = async () => {
    setSaveStatus("loading");
    try {
      const response = await fetch("/api/academy/state", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.state) {
        throw new Error(data.error || "Could not refresh class availability.");
      }
      setState((previous) => ({ ...previous, slots: data.state.slots }));
      setSaveStatus("saved");
      return true;
    } catch {
      setSaveStatus("error");
      return false;
    }
  };

  const confirmStateSaved = async (bookingId?: string) => {
    const sequence = ++saveSequence.current;
    setSaveStatus("saving");
    try {
      await saveQueue.current.catch(() => undefined);
      const snapshot = normalizeAcademyState(state, session.role, session.username, activeStudentId);
      const saveResponse = await fetch("/api/academy/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: snapshot }),
      });
      const saveData = await saveResponse.json().catch(() => ({}));
      if (!saveResponse.ok) {
        throw new Error(saveData.error || `Database save failed (HTTP ${saveResponse.status}).`);
      }
      if (bookingId && saveData.rejectedBookingIds?.includes(bookingId)) {
        throw new Error("This slot is no longer available or is not assigned to your course. Refresh availability and choose another slot.");
      }

      const readResponse = await fetch("/api/academy/state", { cache: "no-store" });
      const readData = await readResponse.json().catch(() => ({}));
      if (!readResponse.ok || !readData.state) {
        throw new Error(readData.error || `Database verification failed (HTTP ${readResponse.status}).`);
      }

      if (session.role === "student") {
        const activeBookings = snapshot.slots.filter(
          (slot) => slot.status === "booked" && slot.bookedByStudentId === activeStudentId
        );
        const studentBookings = bookingId
          ? activeBookings.filter((slot) => slot.id === bookingId)
          : activeBookings.slice(-1);
        const storedSlots = readData.state.slots as AcademyState["slots"];
        const allBookingsStored = studentBookings.every((booking) =>
          storedSlots.some(
            (slot) =>
              slot.id === booking.id &&
              slot.status === "booked" &&
              slot.bookedByStudentId === activeStudentId &&
              slot.courseId === booking.courseId
          )
        );
        if (!studentBookings.length || !allBookingsStored) {
          throw new Error("The server accepted the save, but could not find this student's booked slots in the database. Refresh availability and try again.");
        }
      }

      setState(normalizeAcademyState(readData.state, session.role, session.username, activeStudentId));
      if (sequence === saveSequence.current) setSaveStatus("saved");
      return { ok: true, message: "Reservation confirmed: it was read back from the database." };
    } catch (error) {
      if (sequence === saveSequence.current) setSaveStatus("error");
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Could not confirm the reservation in the database.",
      };
    }
  };

  return {
    state,
    setState,
    hydrated,
    saveStatus,
    refreshAcademyState,
    refreshAvailability,
    confirmStateSaved,
  };
}
