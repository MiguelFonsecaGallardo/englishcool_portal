"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Video,
} from "lucide-react";
import { INITIAL_STATE } from "@/lib/seedData";
import { AcademyState, AvailabilitySlot, ClassReminder, Role } from "@/lib/types";

const STORAGE_KEY = "glowspeak_academy_state_v1";

export default function GlowSpeakApp() {
  const [state, setState] = useState<AcademyState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);

  // Teacher forms
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonCourseId, setNewLessonCourseId] = useState(INITIAL_STATE.courses[0].id);
  const [newLessonContent, setNewLessonContent] = useState("");
  const [newLessonUrl, setNewLessonUrl] = useState("");

  const [newSlotDay, setNewSlotDay] = useState("Mon, Jan 4");
  const [newSlotTime, setNewSlotTime] = useState("18:00 CET");

  // Student booking selection
  const [bookingCourseId, setBookingCourseId] = useState<string>("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AcademyState;
        setState(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state, hydrated]);

  const isTeacher = state.role === "teacher";
  const activeStudent = useMemo(
    () => state.students.find((s) => s.id === state.activeStudentId) ?? state.students[0],
    [state.students, state.activeStudentId]
  );

  useEffect(() => {
    if (activeStudent && activeStudent.enrolledCourseIds.length > 0) {
      setBookingCourseId((prev) =>
        activeStudent.enrolledCourseIds.includes(prev) ? prev : activeStudent.enrolledCourseIds[0]
      );
    }
  }, [activeStudent]);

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

  const setRole = (role: Role) => setState((prev) => ({ ...prev, role }));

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
    const slot: AvailabilitySlot = {
      id: `slt-${Date.now()}`,
      dayLabel: newSlotDay.trim(),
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

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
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
              <h1 className="text-xl font-bold tracking-tight">GlowSpeak English Academy</h1>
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
          <div className="inline-flex rounded-full bg-white/90 p-1 border border-purple-100">
            <button
              onClick={() => setRole("teacher")}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                isTeacher
                  ? "bg-gradient-to-r from-pink-300 to-purple-300 text-purple-950 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Teacher (Admin)
            </button>
            <button
              onClick={() => setRole("student")}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                !isTeacher
                  ? "bg-gradient-to-r from-sky-300 to-emerald-200 text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Student View
            </button>
          </div>

          {!isTeacher && (
            <select
              value={activeStudent.id}
              onChange={(e) => setState((prev) => ({ ...prev, activeStudentId: e.target.value }))}
              className="rounded-full border border-purple-200 bg-white/90 px-3 py-1.5 text-sm font-medium"
            >
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={resetDemoData}
            className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
          >
            Reset Demo
          </button>
        </div>
      </header>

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

      {/* Main Grid: Availability Calendar + Courses/Lessons */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Availability Calendar */}
        <section className="lg:col-span-5 y2k-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-pink-600" />
            <h2 className="font-bold text-base">Teacher Availability Calendar</h2>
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
            <form onSubmit={addAvailabilitySlot} className="pt-2 border-t border-purple-100 flex gap-2">
              <input
                value={newSlotDay}
                onChange={(e) => setNewSlotDay(e.target.value)}
                placeholder="Day (e.g. Tue, Jan 5)"
                className="w-1/2 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
              />
              <input
                value={newSlotTime}
                onChange={(e) => setNewSlotTime(e.target.value)}
                placeholder="Time (e.g. 17:00 CET)"
                className="w-1/3 rounded-xl border border-purple-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-pink-400 to-purple-400 px-3 py-2 text-xs font-bold text-white flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" /> Add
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
