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

  return { state, setState, hydrated, saveStatus, refreshAcademyState };
}
