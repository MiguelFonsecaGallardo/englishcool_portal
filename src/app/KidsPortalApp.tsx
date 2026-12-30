"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  PlayCircle,
  RefreshCw,
  Star,
  User,
  Video,
} from "lucide-react";
import { INITIAL_STATE } from "@/lib/seedData";
import type { AuthenticatedSession } from "@/lib/session";
import { AcademyState } from "@/lib/types";
import { usePersistentAcademyState } from "./usePersistentAcademyState";

const KIDS_VIDEOS = [
  {
    id: "vid-1",
    title: "Gracie's Corner: Phonics Song",
    duration: "3 min",
    emoji: "🔤",
    color: "from-amber-200 to-orange-200 border-amber-300",
    description: "Sing along with Gracie's Corner phonics and letter sounds!",
    url: "https://www.youtube.com/results?search_query=gracie%27s+corner+phonics+song",
  },
  {
    id: "vid-2",
    title: "Animal Friends Adventure",
    duration: "4 min",
    emoji: "🦁",
    color: "from-emerald-200 to-teal-200 border-emerald-300",
    description: "Meet lions, penguins, and monkeys while learning English!",
    url: "https://www.youtube.com/results?search_query=english+animals+vocabulary+for+kids",
  },
  {
    id: "vid-3",
    title: "Colors, Shapes & Rainbows",
    duration: "3 min",
    emoji: "🌈",
    color: "from-sky-200 to-cyan-200 border-sky-300",
    description: "Spot bright colors and shapes in the playground!",
    url: "https://www.youtube.com/results?search_query=english+colors+and+shapes+for+kids",
  },
];

const QUIZ_QUESTIONS = [
  { emoji: "🍎", clue: "A crunchy red fruit", answer: "Apple", options: ["Apple", "Banana", "Car"] },
  { emoji: "🐶", clue: "A friendly pet that barks", answer: "Dog", options: ["Cat", "Dog", "Fish"] },
  { emoji: "🚀", clue: "It flies to space!", answer: "Rocket", options: ["Boat", "Bus", "Rocket"] },
  { emoji: "🌈", clue: "Colorful arc after rain", answer: "Rainbow", options: ["Cloud", "Rainbow", "Sun"] },
  { emoji: "⭐", clue: "Shines in the night sky", answer: "Star", options: ["Star", "Tree", "Shoe"] },
];

export default function KidsPortalApp({ session }: { session: AuthenticatedSession }) {
  const studentId =
    session.username === "abril"
      ? "stu-abril"
      : `stu-${session.username.toLowerCase().replace(/[^a-z0-9_-]/g, "")}`;
  const { state, setState, saveStatus, refreshAvailability, confirmStateSaved } =
    usePersistentAcademyState(session, studentId);
  const [bookingCourseId, setBookingCourseId] = useState<string>("");
  const [bookingConfirmation, setBookingConfirmation] = useState("");
  const [confirmingBooking, setConfirmingBooking] = useState(false);

  // Personal info
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileLevel, setProfileLevel] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileTimezone, setProfileTimezone] = useState("");
  const [profileGoals, setProfileGoals] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [showPersonalInfo, setShowPersonalInfo] = useState(false);

  // Kids videos & games state
  const [watchedVideos, setWatchedVideos] = useState<string[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<string>("");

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

  const visibleCourses = useMemo(
    () => state.courses.filter((c) => activeStudent.enrolledCourseIds.includes(c.id)),
    [state.courses, activeStudent]
  );

  const visibleReminders = useMemo(
    () =>
      state.reminders.filter((r) => !(r.dismissedForStudentIds ?? []).includes(activeStudent.id)),
    [state.reminders, activeStudent.id]
  );

  function dismissReminder(reminderId: string) {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === reminderId
          ? {
              ...r,
              dismissedForStudentIds: Array.from(
                new Set([...(r.dismissedForStudentIds ?? []), activeStudent.id])
              ),
            }
          : r
      ),
    }));
  }

  function toggleLessonCompletion(lessonId: string) {
    setState((prev) => ({
      ...prev,
      lessons: prev.lessons.map((l) => {
        if (l.id !== lessonId) return l;
        const done = l.completedBy.includes(activeStudent.id);
        return {
          ...l,
          completedBy: done
            ? l.completedBy.filter((id) => id !== activeStudent.id)
            : [...l.completedBy, activeStudent.id],
        };
      }),
    }));
  }

  function bookSlot(slotId: string) {
    if (!bookingCourseId) return;
    const targetSlot = state.slots.find((s) => s.id === slotId);
    const course = state.courses.find((c) => c.id === bookingCourseId);
    if (!targetSlot || targetSlot.status !== "available" || !course) return;
    setBookingConfirmation("");

    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slotId
          ? { ...s, status: "booked", bookedByStudentId: activeStudent.id, courseId: course.id }
          : s
      ),
      reminders: [
        {
          id: `rem-${Date.now()}`,
          title: "Live Speaking Session",
          studentName: activeStudent.name,
          courseTitle: course.title,
          whenLabel: `${targetSlot.dayLabel} · ${targetSlot.timeLabel}`,
          zoomLink: course.zoomLink,
        },
        ...prev.reminders,
      ],
    }));
  }

  async function handleConfirmBooking() {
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
  }

  function cancelSlot(slotId: string) {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === slotId
          ? { ...s, status: "available", bookedByStudentId: undefined, courseId: undefined }
          : s
      ),
    }));
  }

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

  function handleQuizAnswer(option: string) {
    const current = QUIZ_QUESTIONS[quizIndex];
    if (option === current.answer) {
      setQuizScore((s) => s + 1);
      setQuizFeedback(`🎉 Awesome! "${current.answer}" is right!`);
    } else {
      setQuizFeedback(`😊 Nice try! The answer is "${current.answer}".`);
    }
    setTimeout(() => {
      setQuizFeedback("");
      setQuizIndex((prev) => (prev + 1) % QUIZ_QUESTIONS.length);
    }, 1200);
  }

  const currentQuestion = QUIZ_QUESTIONS[quizIndex];

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-sky-50 to-emerald-50">
      <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Playground Header */}
        <header className="rounded-3xl border-4 border-amber-300 bg-gradient-to-r from-amber-100 via-rose-100 to-sky-100 p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-amber-300 via-orange-300 to-rose-300 flex items-center justify-center text-3xl shadow-sm">
              🎪
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  Englishcool Kids Playground
                </h1>
                <span className="rounded-full bg-emerald-400 px-2.5 py-0.5 text-xs font-bold text-white">
                  Kids Club
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600">by April Fonseca</p>
              <p className="text-sm font-medium text-slate-700">
                Hi {session.username}! Watch videos, play games & join your English classes! 🌈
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
            <span className="rounded-full border-2 border-sky-300 bg-white px-3.5 py-1.5 text-sm font-bold text-sky-800">
              ⭐ {quizScore} pts
            </span>
            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                className="rounded-full border-2 border-rose-300 bg-white px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>

        {/* Videos & Games Playground Row */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Fun English Videos */}
          <section className="lg:col-span-7 rounded-3xl border-4 border-sky-300 bg-white p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PlayCircle className="h-6 w-6 text-sky-500" />
                <h2 className="text-lg font-extrabold text-slate-900">🎬 Fun English Videos</h2>
              </div>
              <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">
                {watchedVideos.length}/{KIDS_VIDEOS.length} watched
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {KIDS_VIDEOS.map((vid) => {
                const watched = watchedVideos.includes(vid.id);
                return (
                  <div
                    key={vid.id}
                    className={`rounded-2xl border-2 bg-gradient-to-br ${vid.color} p-4 flex flex-col justify-between gap-3`}
                  >
                    <div className="space-y-1">
                      <div className="text-3xl">{vid.emoji}</div>
                      <h3 className="font-bold text-sm text-slate-900">{vid.title}</h3>
                      <p className="text-xs text-slate-700">{vid.description}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <a
                        href={vid.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() =>
                          setWatchedVideos((prev) =>
                            prev.includes(vid.id) ? prev : [...prev, vid.id]
                          )
                        }
                        className="rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-600"
                      >
                        Watch ({vid.duration})
                      </a>
                      {watched && (
                        <span className="text-xs font-bold text-emerald-800">✅ Done</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* English Playground Game */}
          <section className="lg:col-span-5 rounded-3xl border-4 border-emerald-300 bg-white p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-6 w-6 text-emerald-500" />
                <h2 className="text-lg font-extrabold text-slate-900">🎮 Word Match Game</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" /> Score: {quizScore}
              </span>
            </div>

            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-4 text-center space-y-3">
              <div className="text-5xl">{currentQuestion.emoji}</div>
              <p className="text-sm font-bold text-slate-800">{currentQuestion.clue}</p>
              <div className="grid grid-cols-3 gap-2">
                {currentQuestion.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleQuizAnswer(opt)}
                    className="rounded-xl border-2 border-emerald-300 bg-white py-2 text-xs font-extrabold text-slate-800 hover:bg-emerald-200"
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {quizFeedback && (
                <p className="text-xs font-extrabold text-emerald-800">{quizFeedback}</p>
              )}
            </div>
          </section>
        </div>

        {/* Next Class Reminders */}
        <section className="rounded-3xl border-4 border-rose-300 bg-white p-5 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-rose-500" />
              <h2 className="font-extrabold text-base text-slate-900">Next Class Reminders</h2>
            </div>
            <span className="text-xs font-bold text-rose-800 bg-rose-100 rounded-full px-2.5 py-0.5">
              {visibleReminders.length} upcoming
            </span>
          </div>

          {visibleReminders.length === 0 ? (
            <p className="text-sm text-slate-600">No upcoming reminders right now.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {visibleReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold uppercase tracking-wide text-orange-700">
                      {rem.whenLabel}
                    </div>
                    <div className="font-bold text-slate-900">
                      {rem.courseTitle} · <span className="text-rose-700">{rem.studentName}</span>
                    </div>
                    <a
                      href={rem.zoomLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:underline pt-1"
                    >
                      <Video className="h-3.5 w-3.5" /> Join Class Room
                    </a>
                  </div>
                  <button
                    onClick={() => dismissReminder(rem.id)}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-600 border border-slate-200"
                  >
                    Dismiss
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Collapsible Personal Information */}
        <section className="rounded-3xl border-4 border-amber-300 bg-white p-5 shadow-md space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-amber-600" />
              <h2 className="font-extrabold text-base text-slate-900">My Personal Information</h2>
            </div>
            <div className="flex items-center gap-2">
              {profileSaved && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Saved!
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowPersonalInfo((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border-2 border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900"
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
                <label className="text-xs font-bold text-slate-600">Full Name *</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Email *</label>
                <input
                  type="email"
                  required
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">English Level</label>
                <input
                  type="text"
                  value={profileLevel}
                  onChange={(e) => setProfileLevel(e.target.value)}
                  className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Phone / WhatsApp</label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Timezone</label>
                <input
                  type="text"
                  value={profileTimezone}
                  onChange={(e) => setProfileTimezone(e.target.value)}
                  className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Learning Goals</label>
                <input
                  type="text"
                  value={profileGoals}
                  onChange={(e) => setProfileGoals(e.target.value)}
                  className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between pt-1">
                {profileError ? (
                  <p className="text-xs font-bold text-rose-600">{profileError}</p>
                ) : (
                  <span className="text-xs text-slate-500">Saved locally to your profile.</span>
                )}
                <button
                  type="submit"
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-900 hover:bg-amber-500"
                >
                  Save Personal Info
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Availability Calendar + Courses/Lessons */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-5 rounded-3xl border-4 border-sky-300 bg-white p-5 shadow-md space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-sky-600" />
              <h2 className="font-extrabold text-base text-slate-900">Class Calendar</h2>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">Book slot for course:</label>
              <select
                value={bookingCourseId}
                onChange={(e) => setBookingCourseId(e.target.value)}
                className="w-full rounded-xl border-2 border-sky-200 bg-white px-3 py-2 text-sm"
              >
                {visibleCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void refreshAvailability()}
              disabled={saveStatus === "loading" || saveStatus === "saving"}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh availability
            </button>

            {state.slots.some((slot) => slot.status === "booked" && slot.bookedByStudentId === activeStudent.id) && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => void handleConfirmBooking()}
                  disabled={confirmingBooking}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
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

            <div className="space-y-2.5">
              {state.slots.map((slot) => {
                const isMine = slot.bookedByStudentId === activeStudent.id;
                return (
                  <div
                    key={slot.id}
                    className="rounded-2xl border-2 border-sky-100 bg-sky-50/60 p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {slot.dayLabel} · {slot.timeLabel}
                      </div>
                      <div className="text-xs text-slate-600 capitalize">{slot.status}</div>
                    </div>
                    {slot.status === "available" && (
                      <button
                        onClick={() => bookSlot(slot.id)}
                        className="rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-600"
                      >
                        Book
                      </button>
                    )}
                    {slot.status === "booked" && isMine && (
                      <button
                        onClick={() => cancelSlot(slot.id)}
                        className="rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-200"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-7 rounded-3xl border-4 border-emerald-300 bg-white p-5 shadow-md space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-emerald-600" />
              <h2 className="font-extrabold text-base text-slate-900">My Courses & Lessons</h2>
            </div>

            <div className="space-y-4">
              {visibleCourses.map((course) => {
                const courseLessons = state.lessons.filter((l) => l.courseId === course.id);
                return (
                  <div
                    key={course.id}
                    className="rounded-2xl border-2 border-emerald-100 bg-emerald-50/50 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-slate-900">{course.title}</h3>
                        <p className="text-xs text-slate-600">{course.description}</p>
                      </div>
                      <a
                        href={course.zoomLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
                      >
                        <Video className="h-3.5 w-3.5" /> Join Class
                      </a>
                    </div>

                    <div className="space-y-2">
                      {courseLessons.map((lesson) => {
                        const done = lesson.completedBy.includes(activeStudent.id);
                        return (
                          <div
                            key={lesson.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white p-3 border border-emerald-100"
                          >
                            <div>
                              <div className="text-sm font-bold text-slate-900">{lesson.title}</div>
                              <div className="text-xs text-slate-600">{lesson.content}</div>
                            </div>
                            <button
                              onClick={() => toggleLessonCompletion(lesson.id)}
                              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                                done
                                  ? "bg-emerald-500 text-white"
                                  : "bg-amber-200 text-slate-900 hover:bg-amber-300"
                              }`}
                            >
                              {done ? "✅ Completed" : "Mark Done"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
