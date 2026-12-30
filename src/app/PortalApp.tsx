"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserCheck,
  Video,
} from "lucide-react";
import { INITIAL_STATE } from "@/lib/seedData";
import type { AuthenticatedSession } from "@/lib/session";
import KidsPortalApp from "./KidsPortalApp";
import { usePersistentAcademyState } from "./usePersistentAcademyState";
import {
  ACCESS_REQUESTS_STORAGE_KEY,
  AcademyState,
  AccessRequest,
  AvailabilitySlot,
  ClassReminder,
} from "@/lib/types";

export default function EnglishcoolApp({ session }: { session: AuthenticatedSession }) {
  if (session.role === "student" && session.portalMode === "kids") {
    return <KidsPortalApp session={session} />;
  }

  const isTeacher = session.role === "teacher";
  const studentId =
    session.role === "student"
      ? session.username === "abril"
        ? "stu-abril"
        : `stu-${session.username.toLowerCase().replace(/[^a-z0-9_-]/g, "")}`
      : INITIAL_STATE.activeStudentId;
  const { state, setState, saveStatus, refreshAcademyState, refreshAvailability, confirmStateSaved } =
    usePersistentAcademyState(session, studentId);

  // Teacher forms
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonCourseId, setNewLessonCourseId] = useState(INITIAL_STATE.courses[0].id);
  const [newLessonContent, setNewLessonContent] = useState("");
  const [newLessonUrl, setNewLessonUrl] = useState("");

  const [newSlotDay, setNewSlotDay] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  });
  const [newSlotTime, setNewSlotTime] = useState("18:00 CET");

  // Student booking selection
  const [bookingCourseId, setBookingCourseId] = useState<string>("");
  const [bookingConfirmation, setBookingConfirmation] = useState("");
  const [confirmingBooking, setConfirmingBooking] = useState(false);

  // Student personal info form
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileLevel, setProfileLevel] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileTimezone, setProfileTimezone] = useState("");
  const [profileGoals, setProfileGoals] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [showPersonalInfo, setShowPersonalInfo] = useState(true);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [accessRequestError, setAccessRequestError] = useState("");

  // Teacher student management form
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [stuName, setStuName] = useState("");
  const [stuEmail, setStuEmail] = useState("");
  const [stuLevel, setStuLevel] = useState("B1 Intermediate");
  const [stuPhone, setStuPhone] = useState("");
  const [stuTimezone, setStuTimezone] = useState("");
  const [stuGoals, setStuGoals] = useState("");
  const [stuError, setStuError] = useState("");
  const [inviteStatus, setInviteStatus] = useState<{ url: string; email: string } | null>(null);
  const [backupStatus, setBackupStatus] = useState<string>("");
  const [resettingStudentId, setResettingStudentId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [resetPasswordMsg, setResetPasswordMsg] = useState("");
  const [dbCheckLoading, setDbCheckLoading] = useState(false);
  const [dbTable, setDbTable] = useState("notes");
  const [dbCheckResult, setDbCheckResult] = useState<{
    connected: boolean;
    configured: boolean;
    url?: string;
    table?: string;
    rows?: Record<string, unknown>[];
    message: string;
  } | null>(null);
  const [storedUsers, setStoredUsers] = useState<
    Array<{
      username: string;
      email: string;
      name: string;
      hasPassword: boolean;
      lastLoginAt?: string;
      lastFailedLoginAt?: string;
      failedLoginCount: number;
    }>
  >([]);

  useEffect(() => {
    if (!isTeacher) return;
    fetch("/api/auth/requests")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.requests) {
          setAccessRequests(data.requests as AccessRequest[]);
        }
      })
      .catch(() => {
        // ignore network errors
      });
    fetch("/api/auth/users")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.users) {
          setStoredUsers(data.users);
        }
      })
      .catch(() => {
        // ignore network errors
      });
  }, [isTeacher]);

  const pendingRequests = useMemo(
    () => accessRequests.filter((r) => r.status === "pending"),
    [accessRequests]
  );

  async function handleAccessRequest(requestId: string, decision: "accepted" | "rejected") {
    const target = accessRequests.find((r) => r.id === requestId);
    setAccessRequestError("");
    try {
      const res = await fetch("/api/auth/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: requestId, decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccessRequestError(data.error || "Could not update the student request.");
        return;
      }

      setAccessRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r))
      );

      if (decision === "accepted" && target) {
        const newStudentId = `stu-${target.desiredUsername.toLowerCase().replace(/[^a-z0-9_-]/g, "") || Date.now()}`;
        setState((prev) => {
          if (prev.students.some((s) => s.id === newStudentId || s.email === target.email)) {
            return prev;
          }
          return {
            ...prev,
            students: [
              ...prev.students,
              {
                id: newStudentId,
                name: target.name,
                email: target.email,
                level: target.level,
                learningGoals: target.message,
                enrolledCourseIds: prev.courses[0] ? [prev.courses[0].id] : [],
              },
            ],
          };
        });
        if (data.inviteUrl) {
          setInviteStatus({ url: data.inviteUrl, email: target.email });
        }
      }
    } catch {
      // ignore network errors
    }
  }

  function resetStudentForm() {
    setEditingStudentId(null);
    setStuName("");
    setStuEmail("");
    setStuLevel("B1 Intermediate");
    setStuPhone("");
    setStuTimezone("");
    setStuGoals("");
    setStuError("");
  }

  function startEditStudent(stu: AcademyState["students"][number]) {
    setEditingStudentId(stu.id);
    setStuName(stu.name);
    setStuEmail(stu.email);
    setStuLevel(stu.level);
    setStuPhone(stu.phone ?? "");
    setStuTimezone(stu.timezone ?? "");
    setStuGoals(stu.learningGoals ?? "");
    setStuError("");
  }

  function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = stuName.trim();
    const trimmedEmail = stuEmail.trim();
    if (!trimmedName || !trimmedEmail) {
      setStuError("Name and email are required.");
      return;
    }

    if (editingStudentId) {
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === editingStudentId
            ? {
                ...s,
                name: trimmedName,
                email: trimmedEmail,
                level: stuLevel.trim() || s.level,
                phone: stuPhone.trim() || undefined,
                timezone: stuTimezone.trim() || undefined,
                learningGoals: stuGoals.trim() || undefined,
              }
            : s
        ),
      }));
    } else {
      const newId = `stu-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        students: [
          ...prev.students,
          {
            id: newId,
            name: trimmedName,
            email: trimmedEmail,
            level: stuLevel.trim() || "B1 Intermediate",
            phone: stuPhone.trim() || undefined,
            timezone: stuTimezone.trim() || undefined,
            learningGoals: stuGoals.trim() || undefined,
            enrolledCourseIds: prev.courses[0] ? [prev.courses[0].id] : [],
          },
        ],
      }));
    }
    resetStudentForm();
  }

  function handleDeleteStudent(targetId: string) {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== targetId),
      slots: prev.slots.map((slot) =>
        slot.bookedByStudentId === targetId
          ? { ...slot, status: "available", bookedByStudentId: undefined, courseId: undefined }
          : slot
      ),
    }));
    if (editingStudentId === targetId) {
      resetStudentForm();
    }
  }

  async function handleCheckSupabase(selectRows = false) {
    setDbCheckLoading(true);
    try {
      const query = selectRows
        ? `/api/admin/supabase-check?table=${encodeURIComponent(dbTable)}&select=1`
        : `/api/admin/supabase-check?table=${encodeURIComponent(dbTable)}`;
      const res = await fetch(query);
      const data = await res.json();
      setDbCheckResult(data);
    } catch {
      setDbCheckResult({
        connected: false,
        configured: false,
        message: "Network error while checking Supabase connection.",
      });
    } finally {
      setDbCheckLoading(false);
    }
  }

  async function handleAdminResetPassword(stu: AcademyState["students"][number], username?: string) {
    if (resetPasswordValue.length < 8) {
      setResetPasswordMsg("Password must be at least 8 characters.");
      return;
    }
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          email: stu.email,
          name: stu.name,
          newPassword: resetPasswordValue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetPasswordMsg(data.error || "Could not reset password.");
        return;
      }
      setResetPasswordMsg(data.message || "Password updated.");
      setResetPasswordValue("");
      setResettingStudentId(null);
      fetch("/api/auth/users")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.users) setStoredUsers(d.users);
        })
        .catch(() => {});
    } catch {
      setResetPasswordMsg("Network error while resetting password.");
    }
  }

  async function handleSendInvite(stu: AcademyState["students"][number]) {
    try {
      const res = await fetch("/api/auth/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: stu.name,
          email: stu.email,
          studentId: stu.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStuError(data.error || "Could not create invitation.");
        return;
      }
      setInviteStatus({ url: data.inviteUrl, email: stu.email });
      window.location.href = data.mailtoUrl;
    } catch {
      setStuError("Network error while creating invitation.");
    }
  }

  function escapeCsvCell(value: string) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  function parseCsvRows(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell);
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }

  function exportBackupCsv() {
    const lines = ["section,id,payload"];
    const sections: Array<[string, Array<{ id: string }>]> = [
      ["students", state.students],
      ["courses", state.courses],
      ["lessons", state.lessons],
      ["slots", state.slots],
      ["reminders", state.reminders],
    ];
    for (const [section, items] of sections) {
      for (const item of items) {
        lines.push(
          [escapeCsvCell(section), escapeCsvCell(item.id), escapeCsvCell(JSON.stringify(item))].join(",")
        );
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `englishcool-backup-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus("CSV backup exported.");
  }

  function importBackupCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const rows = parseCsvRows(String(reader.result ?? ""));
        const nextStudents: AcademyState["students"] = [];
        const nextCourses: AcademyState["courses"] = [];
        const nextLessons: AcademyState["lessons"] = [];
        const nextSlots: AcademyState["slots"] = [];
        const nextReminders: AcademyState["reminders"] = [];

        for (let i = 1; i < rows.length; i++) {
          const [section, , payload] = rows[i];
          if (!section || !payload) continue;
          const parsed = JSON.parse(payload);
          if (section === "students") nextStudents.push(parsed);
          else if (section === "courses") nextCourses.push(parsed);
          else if (section === "lessons") nextLessons.push(parsed);
          else if (section === "slots") nextSlots.push(parsed);
          else if (section === "reminders") nextReminders.push(parsed);
        }

        setState((prev) => ({
          ...prev,
          students: nextStudents.length ? nextStudents : prev.students,
          courses: nextCourses.length ? nextCourses : prev.courses,
          lessons: nextLessons.length ? nextLessons : prev.lessons,
          slots: nextSlots.length ? nextSlots : prev.slots,
          reminders: nextReminders.length ? nextReminders : prev.reminders,
        }));
        setBackupStatus("CSV backup imported successfully.");
      } catch {
        setBackupStatus("Invalid CSV backup file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const activeStudent = useMemo(
    () =>
      state.students.find((s) => s.id === studentId) ?? {
        id: studentId,
        name: session.username,
        email: "",
        level: "English Student",
        enrolledCourseIds: [INITIAL_STATE.courses[0].id],
      },
    [state.students, studentId, session.username]
  );

  useEffect(() => {
    if (activeStudent && activeStudent.enrolledCourseIds.length > 0) {
      setBookingCourseId((prev) =>
        activeStudent.enrolledCourseIds.includes(prev) ? prev : activeStudent.enrolledCourseIds[0]
      );
    }
  }, [activeStudent]);

  useEffect(() => {
    if (!activeStudent) return;
    setProfileName(activeStudent.name);
    setProfileEmail(activeStudent.email);
    setProfileLevel(activeStudent.level);
    setProfilePhone(activeStudent.phone ?? "");
    setProfileTimezone(activeStudent.timezone ?? "");
    setProfileGoals(activeStudent.learningGoals ?? "");
  }, [activeStudent]);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = profileName.trim();
    const trimmedEmail = profileEmail.trim();
    if (!trimmedName || !trimmedEmail) {
      setProfileError("Name and email are required.");
      setProfileSaved(false);
      return;
    }
    setProfileError("");
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === activeStudent.id
          ? {
              ...s,
              name: trimmedName,
              email: trimmedEmail,
              level: profileLevel.trim() || s.level,
              phone: profilePhone.trim() || undefined,
              timezone: profileTimezone.trim() || undefined,
              learningGoals: profileGoals.trim() || undefined,
            }
          : s
      ),
    }));
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3000);
  }

  const visibleCourses = useMemo(() => {
    if (isTeacher) return state.courses;
    return state.courses.filter((c) => activeStudent.enrolledCourseIds.includes(c.id));
  }, [isTeacher, state.courses, activeStudent]);

  const visibleReminders = useMemo(() => {
    return state.reminders.filter((r) => {
      if (isTeacher) return !r.dismissedForTeacher;
      const dismissed = r.dismissedForStudentIds ?? [];
      return !dismissed.includes(activeStudent.id) && r.studentName === activeStudent.name;
    });
  }, [state.reminders, isTeacher, activeStudent]);

  const toggleEnrollment = (studentId: string, courseId: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        const exists = s.enrolledCourseIds.includes(courseId);
        return {
          ...s,
          enrolledCourseIds: exists
            ? s.enrolledCourseIds.filter((id) => id !== courseId)
            : [...s.enrolledCourseIds, courseId],
        };
      }),
    }));
  };

  const addLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLessonTitle.trim()) return;
    setState((prev) => ({
      ...prev,
      lessons: [
        {
          id: `les-${Date.now()}`,
          courseId: newLessonCourseId,
          title: newLessonTitle.trim(),
          content: newLessonContent.trim() || "Class notes & speaking prompts.",
          resourceUrl: newLessonUrl.trim() || undefined,
          completedBy: [],
        },
        ...prev.lessons,
      ],
    }));
    setNewLessonTitle("");
    setNewLessonContent("");
    setNewLessonUrl("");
  };

  const toggleLessonComplete = (lessonId: string) => {
    const stuId = activeStudent.id;
    setState((prev) => ({
      ...prev,
      lessons: prev.lessons.map((l) => {
        if (l.id !== lessonId) return l;
        const done = l.completedBy.includes(stuId);
        return {
          ...l,
          completedBy: done ? l.completedBy.filter((id) => id !== stuId) : [...l.completedBy, stuId],
        };
      }),
    }));
  };

  const addAvailabilitySlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlotDay.trim() || !newSlotTime.trim()) return;
    const selectedDate = new Date(`${newSlotDay}T12:00:00`);
    if (Number.isNaN(selectedDate.getTime())) return;
    const slot: AvailabilitySlot = {
      id: `slt-${Date.now()}`,
      dayLabel: selectedDate.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
      timeLabel: newSlotTime.trim(),
      status: "available",
    };
    setState((prev) => ({ ...prev, slots: [...prev.slots, slot] }));
  };

  const cycleSlotStatus = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => {
        if (s.id !== slotId) return s;
        const nextStatus =
          s.status === "available" ? "unavailable" : s.status === "unavailable" ? "available" : "available";
        return { ...s, status: nextStatus, bookedByStudentId: undefined, courseId: undefined };
      }),
    }));
  };

  const bookSlotAsStudent = (slot: AvailabilitySlot) => {
    if (slot.status !== "available") return;
    setBookingConfirmation("");
    const course =
      state.courses.find((c) => c.id === bookingCourseId) ??
      state.courses.find((c) => activeStudent.enrolledCourseIds.includes(c.id)) ??
      state.courses[0];

    const reminder: ClassReminder = {
      id: `rem-${Date.now()}`,
      title: "Booked 1:1 Class",
      studentName: activeStudent.name,
      courseTitle: course.title,
      whenLabel: `${slot.dayLabel} · ${slot.timeLabel}`,
      zoomLink: course.zoomLink,
    };

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slot.id
          ? { ...s, status: "booked", bookedByStudentId: activeStudent.id, courseId: course.id }
          : s
      ),
      reminders: [reminder, ...prev.reminders],
    }));
  };

  const handleConfirmBooking = async () => {
    setConfirmingBooking(true);
    setBookingConfirmation("");
    const activeBookings = state.slots.filter(
      (slot) => slot.status === "booked" && slot.bookedByStudentId === activeStudent.id
    );
    const latestReminder = state.reminders.find((reminder) => reminder.studentName === activeStudent.name);
    const selectedBooking = latestReminder
      ? activeBookings.find((slot) => latestReminder.whenLabel === `${slot.dayLabel} · ${slot.timeLabel}`)
      : undefined;
    const confirmation = await confirmStateSaved(
      selectedBooking?.id ?? activeBookings[activeBookings.length - 1]?.id
    );
    setBookingConfirmation(confirmation.message);
    setConfirmingBooking(false);
  };

  const dismissReminder = (reminderId: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => {
        if (r.id !== reminderId) return r;
        if (isTeacher) return { ...r, dismissedForTeacher: true };
        const existing = r.dismissedForStudentIds ?? [];
        return { ...r, dismissedForStudentIds: [...existing, activeStudent.id] };
      }),
    }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* Top Bar */}
      <header
        className={`y2k-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4 ${
          isTeacher ? "ring-2 ring-pink-300/80" : "ring-2 ring-sky-200/80"
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`h-12 w-12 rounded-2xl flex items-center justify-center shadow-sm ${
              isTeacher
                ? "bg-gradient-to-br from-pink-300 via-purple-200 to-sky-200 text-purple-900"
                : "bg-gradient-to-br from-sky-200 to-emerald-200 text-slate-900"
            }`}
          >
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <div>
                <h1 className="text-xl font-bold tracking-tight">Englishcool Academy</h1>
                <p className="text-xs font-medium text-slate-500">by April Fonseca</p>
              </div>
              {isTeacher && (
                <span className="rounded-full bg-pink-200/90 px-2.5 py-0.5 text-xs font-semibold text-pink-900">
                  Y2K Teacher Mode
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600">
              {isTeacher
                ? "Manage courses, student enrollments, lessons & live availability."
                : `Welcome back, ${activeStudent.name} (${activeStudent.level}).`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              saveStatus === "error"
                ? "bg-rose-100 text-rose-800"
                : saveStatus === "saving" || saveStatus === "loading"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {saveStatus === "error"
              ? "Not saved"
              : saveStatus === "saving"
                ? "Saving…"
                : saveStatus === "loading"
                  ? "Loading…"
                  : "Saved"}
          </span>
          <span className="rounded-full border border-purple-100 bg-white/90 px-3 py-1.5 text-sm font-semibold">
            {isTeacher ? "Administrator" : activeStudent.name}
          </span>
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      {/* Administrator Alert: Pending Access / Class Requests */}
      {isTeacher && pendingRequests.length > 0 && (
        <section
          role="alert"
          className="y2k-card rounded-3xl border-2 border-amber-300 bg-amber-50/90 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-amber-600" />
              <h2 className="font-bold text-base text-amber-950">
                New Student & Class Booking Requests
              </h2>
            </div>
            <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              {pendingRequests.length} pending
            </span>
          </div>

          {accessRequestError && (
            <p role="alert" className="rounded-xl bg-rose-100 px-3 py-2 text-sm font-medium text-rose-800">
              {accessRequestError}
            </p>
          )}

          <div className="space-y-2.5">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-white/95 p-3.5"
              >
                <div className="space-y-0.5 text-sm">
                  <div className="font-semibold text-slate-900">
                    {req.name}{" "}
                    <span className="text-xs font-medium text-purple-700">
                      (@{req.desiredUsername})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {req.email} · {req.level}
                  </div>
                  {req.message && (
                    <div className="text-xs text-slate-700 pt-0.5">
                      “{req.message}”
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAccessRequest(req.id, "accepted")}
                    className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAccessRequest(req.id, "rejected")}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Next Class Reminders */}
      <section className="y2k-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-purple-600" />
            <h2 className="font-bold text-base">Next Class Reminders</h2>
          </div>
          <span className="text-xs font-semibold text-purple-700 bg-purple-100 rounded-full px-2.5 py-0.5">
            {visibleReminders.length} upcoming
          </span>
        </div>

        {visibleReminders.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming reminders right now.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visibleReminders.map((rem) => (
              <div
                key={rem.id}
                className="rounded-2xl border border-pink-200/80 bg-gradient-to-r from-pink-50 via-purple-50 to-sky-50 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wide text-purple-700">
                    {rem.whenLabel}
                  </div>
                  <div className="font-semibold text-slate-900">
                    {rem.courseTitle} · <span className="text-purple-800">{rem.studentName}</span>
                  </div>
                  <a
                    href={rem.zoomLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline pt-1"
                  >
                    <Video className="h-3.5 w-3.5" /> Join Class Room
                  </a>
                </div>
                <button
                  onClick={() => dismissReminder(rem.id)}
                  className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Student Personal Information */}
      {!isTeacher && (
        <section className="y2k-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-sky-600" />
              <h2 className="font-bold text-base">My Personal Information</h2>
            </div>
            <div className="flex items-center gap-2">
              {profileSaved && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Personal info saved
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowPersonalInfo((prev) => !prev)}
                aria-expanded={showPersonalInfo}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900"
              >
                {showPersonalInfo ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Show
                  </>
                )}
              </button>
            </div>
          </div>

          {showPersonalInfo && (
            <form onSubmit={handleSaveProfile} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Full Name *</label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Email *</label>
              <input
                type="email"
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">English Level</label>
              <select
                value={profileLevel}
                onChange={(e) => setProfileLevel(e.target.value)}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              >
                <option value="A1 Beginner">A1 Beginner</option>
                <option value="A2 Elementary">A2 Elementary</option>
                <option value="B1 Intermediate">B1 Intermediate</option>
                <option value="B2 Upper-Intermediate">B2 Upper-Intermediate</option>
                <option value="C1 Advanced">C1 Advanced</option>
                <option value="C2 Proficient">C2 Proficient</option>
                <option value="English Student">English Student</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Phone / WhatsApp</label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+34 600 000 000"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Timezone</label>
              <input
                type="text"
                value={profileTimezone}
                onChange={(e) => setProfileTimezone(e.target.value)}
                placeholder="e.g. Europe/Madrid (CET)"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Learning Goals</label>
              <input
                type="text"
                value={profileGoals}
                onChange={(e) => setProfileGoals(e.target.value)}
                placeholder="e.g. Speaking fluency, job interviews"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
              {profileError ? (
                <p className="text-xs font-medium text-rose-600">{profileError}</p>
              ) : (
                <p className="text-xs text-slate-500">
                  Changes are saved locally to your student profile.
                </p>
              )}
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-sky-500 to-purple-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
              >
                Save Personal Info
              </button>
            </div>
          </form>
          )}
        </section>
      )}

      {/* Administrator: Manage Students */}
      {isTeacher && (
        <section className="y2k-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-purple-600" />
              <h2 className="font-bold text-base">Manage Students</h2>
            </div>
            <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-700">
              {state.students.length} students
            </span>
          </div>

          <form
            onSubmit={handleSaveStudent}
            className="grid gap-3 rounded-2xl border border-purple-100 bg-purple-50/50 p-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Full Name *</label>
              <input
                type="text"
                required
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                placeholder="Student name"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Email *</label>
              <input
                type="email"
                required
                value={stuEmail}
                onChange={(e) => setStuEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">English Level</label>
              <select
                value={stuLevel}
                onChange={(e) => setStuLevel(e.target.value)}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              >
                <option value="A1 Beginner">A1 Beginner</option>
                <option value="A2 Elementary">A2 Elementary</option>
                <option value="B1 Intermediate">B1 Intermediate</option>
                <option value="B2 Upper-Intermediate">B2 Upper-Intermediate</option>
                <option value="C1 Advanced">C1 Advanced</option>
                <option value="C2 Proficient">C2 Proficient</option>
                <option value="English Student">English Student</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Phone / WhatsApp</label>
              <input
                type="tel"
                value={stuPhone}
                onChange={(e) => setStuPhone(e.target.value)}
                placeholder="+34 600 000 000"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Timezone</label>
              <input
                type="text"
                value={stuTimezone}
                onChange={(e) => setStuTimezone(e.target.value)}
                placeholder="Europe/Madrid (CET)"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Learning Goals</label>
              <input
                type="text"
                value={stuGoals}
                onChange={(e) => setStuGoals(e.target.value)}
                placeholder="Speaking fluency, interviews..."
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
              {stuError ? (
                <p className="text-xs font-medium text-rose-600">{stuError}</p>
              ) : (
                <span className="text-xs text-slate-500">
                  {editingStudentId ? "Editing existing student" : "Add a new student to the academy"}
                </span>
              )}
              <div className="flex items-center gap-2">
                {editingStudentId && (
                  <button
                    type="button"
                    onClick={resetStudentForm}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingStudentId ? "Save Changes" : "Add Student"}
                </button>
              </div>
            </div>
          </form>

          <div className="grid gap-2.5 md:grid-cols-2">
            {state.students.map((stu) => {
              const authUser = storedUsers.find(
                (u) => u.email.toLowerCase() === stu.email.toLowerCase()
              );
              return (
              <div
                key={stu.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-3.5"
              >
                <div className="space-y-0.5 text-sm">
                  <div className="font-semibold text-slate-900">
                    {stu.name}{" "}
                    <span className="text-xs font-medium text-purple-700">({stu.level})</span>
                  </div>
                  <div className="text-xs text-slate-600">{stu.email}</div>
                  {(stu.phone || stu.timezone) && (
                    <div className="text-xs text-slate-500">
                      {[stu.phone, stu.timezone].filter(Boolean).join(" · ")}
                    </div>
                  )}
                  {authUser && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        @{authUser.username}
                      </span>
                      {authUser.lastLoginAt ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Logged in
                        </span>
                      ) : authUser.hasPassword ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          Never logged in
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          No password
                        </span>
                      )}
                      {authUser.failedLoginCount > 0 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                          Failed logins: {authUser.failedLoginCount}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSendInvite(stu)}
                    title="Send invitation email"
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <Mail className="h-3.5 w-3.5" /> Invite
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResettingStudentId((prev) => (prev === stu.id ? null : stu.id));
                      setResetPasswordValue("");
                      setResetPasswordMsg("");
                    }}
                    title="Reset student password"
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Reset Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditStudent(stu)}
                    className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStudent(stu.id)}
                    aria-label={`Delete ${stu.name}`}
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {resettingStudentId === stu.id && (
                  <div className="w-full flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 mt-1">
                    <input
                      type="password"
                      minLength={8}
                      value={resetPasswordValue}
                      onChange={(e) => setResetPasswordValue(e.target.value)}
                      placeholder="New password (min. 8 chars)"
                      className="flex-1 min-w-[180px] rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleAdminResetPassword(stu, authUser?.username)}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      Save Password
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResettingStudentId(null);
                        setResetPasswordValue("");
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              );
            })}
          </div>

          {resetPasswordMsg && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              {resetPasswordMsg}
            </div>
          )}

          {inviteStatus && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
              Invitation created for <span className="font-semibold">{inviteStatus.email}</span>. Link:{" "}
              <a href={inviteStatus.url} className="underline break-all font-medium">
                {inviteStatus.url}
              </a>
            </div>
          )}

          {/* CSV Backup & Restore */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-purple-100 pt-4">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Data Backup (CSV):</span>{" "}
              {backupStatus || "Export or import all academy data."}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportBackupCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-50"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50">
                <Upload className="h-3.5 w-3.5" /> Import CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={importBackupCsv}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Supabase Database Connection Check */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-purple-100 pt-4">
            <div className="space-y-0.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Database className="h-3.5 w-3.5 text-emerald-600" />
                Database Connection (Supabase)
              </div>
              {dbCheckResult ? (
                <p
                  className={
                    dbCheckResult.connected
                      ? "font-medium text-emerald-700"
                      : "font-medium text-rose-700"
                  }
                >
                  {dbCheckResult.message}
                  {dbCheckResult.url ? ` (${dbCheckResult.url})` : ""}
                </p>
              ) : (
                <p>Verify the connection to your Vercel Supabase database.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={dbTable}
                onChange={(e) => setDbTable(e.target.value)}
                aria-label="Select Supabase table"
                className="rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="notes">notes</option>
                <option value="app_users">app_users</option>
              </select>
              <button
                type="button"
                onClick={() => handleCheckSupabase(false)}
                disabled={dbCheckLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5" />
                {dbCheckLoading ? "Checking..." : "Test Connection"}
              </button>
              <button
                type="button"
                onClick={() => handleCheckSupabase(true)}
                disabled={dbCheckLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
              >
                Select
              </button>
            </div>
          </div>
          {dbCheckResult?.rows && (
            <div className="max-h-60 overflow-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs">
              {dbCheckResult.rows.length === 0 ? (
                <p className="text-slate-500">No rows found in {dbCheckResult.table}.</p>
              ) : (
                <pre className="whitespace-pre-wrap break-all text-slate-700">
                  {JSON.stringify(dbCheckResult.rows, null, 2)}
                </pre>
              )}
            </div>
          )}
        </section>
      )}

      {/* Main Grid: Availability Calendar + Courses/Lessons */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Availability Calendar */}
        <section className="lg:col-span-5 y2k-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-pink-600" />
              <h2 className="font-bold text-base">Teacher Availability Calendar</h2>
            </div>
            {isTeacher && (
              <button
                type="button"
                onClick={() => void refreshAcademyState()}
                disabled={saveStatus === "loading" || saveStatus === "saving"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh from database
              </button>
            )}
            {!isTeacher && (
              <button
                type="button"
                onClick={() => void refreshAvailability()}
                disabled={saveStatus === "loading" || saveStatus === "saving"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh availability
              </button>
            )}
          </div>

          {!isTeacher && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Book slot for enrolled course:</label>
              <select
                value={bookingCourseId}
                onChange={(e) => setBookingCourseId(e.target.value)}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
              >
                {visibleCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isTeacher && state.slots.some((slot) => slot.status === "booked" && slot.bookedByStudentId === activeStudent.id) && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => void handleConfirmBooking()}
                disabled={confirmingBooking}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {confirmingBooking ? "Checking database…" : "Confirm reservation saved"}
              </button>
              {bookingConfirmation && (
                <p role="status" className={`text-xs ${bookingConfirmation.startsWith("Reservation confirmed") ? "text-emerald-700" : "text-rose-700"}`}>
                  {bookingConfirmation}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            {state.slots.map((slot) => {
              const bookedStudent = state.students.find((s) => s.id === slot.bookedByStudentId);
              const badgeStyle =
                slot.status === "available"
                  ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                  : slot.status === "booked"
                  ? "bg-purple-100 text-purple-900 border-purple-200"
                  : "bg-slate-100 text-slate-500 border-slate-200";

              return (
                <div
                  key={slot.id}
                  className="flex items-center justify-between rounded-2xl border border-white bg-white/80 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-sm font-semibold">{slot.dayLabel}</div>
                    <div className="text-xs text-slate-500">{slot.timeLabel}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}>
                      {slot.status === "booked" && bookedStudent
                        ? `Booked · ${bookedStudent.name.split(" ")[0]}`
                        : slot.status}
                    </span>

                    {isTeacher ? (
                      <button
                        onClick={() => cycleSlotStatus(slot.id)}
                        className="rounded-full bg-pink-100 hover:bg-pink-200 px-2.5 py-1 text-xs font-semibold text-pink-900"
                      >
                        Toggle
                      </button>
                    ) : (
                      slot.status === "available" && (
                        <button
                          onClick={() => bookSlotAsStudent(slot)}
                          className="rounded-full bg-gradient-to-r from-emerald-300 to-sky-300 px-3 py-1 text-xs font-bold text-slate-900"
                        >
                          Book
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isTeacher && (
            <form onSubmit={addAvailabilitySlot} className="pt-2 border-t border-purple-100 flex flex-wrap gap-2">
              <input
                type="date"
                value={newSlotDay}
                onChange={(e) => setNewSlotDay(e.target.value)}
                required
                aria-label="Availability date"
                className="min-w-36 flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
              />
              <input
                value={newSlotTime}
                onChange={(e) => setNewSlotTime(e.target.value)}
                placeholder="Time (e.g. 17:00 CET)"
                className="min-w-28 flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-pink-400 to-purple-400 px-3 py-2 text-xs font-bold text-white flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" /> Add availability slot
              </button>
            </form>
          )}
        </section>

        {/* Courses & Lessons */}
        <section className="lg:col-span-7 space-y-6">
          <div className="y2k-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-purple-600" />
              <h2 className="font-bold text-base">
                {isTeacher ? "All English Courses" : "Your Enrolled Classes"}
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {visibleCourses.map((course) => {
                const courseLessons = state.lessons.filter((l) => l.courseId === course.id);
                return (
                  <div
                    key={course.id}
                    className="rounded-2xl border border-purple-100 bg-white/85 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-butter-200 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                        Level {course.level}
                      </span>
                      <span className="text-xs text-slate-500">{courseLessons.length} lessons</span>
                    </div>
                    <h3 className="font-bold text-slate-900">{course.title}</h3>
                    <p className="text-xs text-slate-600">{course.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="y2k-card rounded-3xl p-5 space-y-4">
            <h2 className="font-bold text-base">Class Materials & Notes</h2>

            {isTeacher && (
              <form onSubmit={addLesson} className="rounded-2xl bg-pink-50/70 border border-pink-200/70 p-3.5 space-y-2.5">
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={newLessonCourseId}
                    onChange={(e) => setNewLessonCourseId(e.target.value)}
                    className="rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
                  >
                    {state.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <input
                    value={newLessonTitle}
                    onChange={(e) => setNewLessonTitle(e.target.value)}
                    placeholder="Lesson title..."
                    className="rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  value={newLessonContent}
                  onChange={(e) => setNewLessonContent(e.target.value)}
                  placeholder="Vocabulary, grammar notes, homework..."
                  rows={2}
                  className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    value={newLessonUrl}
                    onChange={(e) => setNewLessonUrl(e.target.value)}
                    placeholder="Optional resource URL (Slides, PDF, Quiz)..."
                    className="flex-1 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2 text-xs font-bold text-white"
                  >
                    Publish Lesson
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {state.lessons
                .filter((l) => isTeacher || activeStudent.enrolledCourseIds.includes(l.courseId))
                .map((lesson) => {
                  const course = state.courses.find((c) => c.id === lesson.courseId);
                  const done = lesson.completedBy.includes(activeStudent.id);
                  return (
                    <div
                      key={lesson.id}
                      className="rounded-2xl border border-white bg-white/85 p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-purple-700">
                          {course?.title ?? "Course"}
                        </div>
                        <div className="font-semibold text-sm">{lesson.title}</div>
                        <p className="text-xs text-slate-600">{lesson.content}</p>
                        {lesson.resourceUrl && (
                          <a
                            href={lesson.resourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-xs font-semibold text-sky-700 hover:underline"
                          >
                            Open Resource →
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isTeacher && (
                          <button
                            onClick={() => toggleLessonComplete(lesson.id)}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border ${
                              done
                                ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                                : "bg-white text-slate-600 border-slate-200"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {done ? "Done" : "Mark Done"}
                          </button>
                        )}
                        {isTeacher && (
                          <button
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                lessons: prev.lessons.filter((item) => item.id !== lesson.id),
                              }))
                            }
                            aria-label="Delete lesson"
                            className="rounded-full p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Teacher Enrollments Matrix */}
          {isTeacher && (
            <div className="y2k-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-pink-600" />
                <h2 className="font-bold text-base">Student Class Enrollments</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-purple-100 text-slate-500">
                      <th className="py-2 pr-3">Student</th>
                      {state.courses.map((c) => (
                        <th key={c.id} className="py-2 px-2">
                          {c.level}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {state.students.map((stu) => (
                      <tr key={stu.id} className="border-b border-purple-50">
                        <td className="py-2.5 pr-3 font-semibold">{stu.name}</td>
                        {state.courses.map((c) => {
                          const checked = stu.enrolledCourseIds.includes(c.id);
                          return (
                            <td key={c.id} className="py-2.5 px-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleEnrollment(stu.id, c.id)}
                                className="h-4 w-4 accent-pink-500 rounded"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
