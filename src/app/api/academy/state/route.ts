import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";
import { INITIAL_STATE } from "@/lib/seedData";
import type { AcademyState, ClassReminder, StudentProfile } from "@/lib/types";
import { userStoreSupabase } from "@/lib/supabase";
import { studentIdForUsername } from "@/lib/academyState";

export const runtime = "nodejs";

function isAcademyState(value: unknown): value is AcademyState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<AcademyState>;
  return [state.students, state.courses, state.lessons, state.slots, state.reminders].every(
    Array.isArray
  );
}

function mergeStudentState(current: AcademyState, incoming: AcademyState, username: string) {
  const studentId = studentIdForUsername(username);
  const currentStudent = current.students.find((student) => student.id === studentId);
  const incomingStudent = incoming.students.find((student) => student.id === studentId);
  const nextName = incomingStudent?.name?.trim() || currentStudent?.name || username;
  const validCourseIds = new Set(current.courses.map((course) => course.id));
  const requestedEnrollments = (incomingStudent?.enrolledCourseIds ?? []).filter((id) =>
    validCourseIds.has(id)
  );
  const enrolledCourseIds = currentStudent?.enrolledCourseIds.length
    ? currentStudent.enrolledCourseIds
    : requestedEnrollments.length
      ? requestedEnrollments
      : current.courses[0]
        ? [current.courses[0].id]
        : [];

  let students = current.students.map((student) =>
    student.id === studentId && incomingStudent
      ? {
          ...student,
          name: nextName,
          email: incomingStudent.email,
          level: incomingStudent.level,
          phone: incomingStudent.phone,
          timezone: incomingStudent.timezone,
          learningGoals: incomingStudent.learningGoals,
          enrolledCourseIds,
        }
      : student
  );
  if (!currentStudent && incomingStudent) {
    const student: StudentProfile = {
      id: studentId,
      name: nextName,
      email: incomingStudent.email,
      level: incomingStudent.level,
      phone: incomingStudent.phone,
      timezone: incomingStudent.timezone,
      learningGoals: incomingStudent.learningGoals,
      enrolledCourseIds,
    };
    students = [...students, student];
  }

  const slots = current.slots.map((slot) => {
    const proposed = incoming.slots.find((item) => item.id === slot.id);
    if (!proposed) return slot;
    if (
      slot.status === "available" &&
      proposed.status === "booked" &&
      proposed.bookedByStudentId === studentId &&
      proposed.courseId &&
      enrolledCourseIds.includes(proposed.courseId)
    ) {
      return { ...slot, status: "booked" as const, bookedByStudentId: studentId, courseId: proposed.courseId };
    }
    if (slot.status === "booked" && slot.bookedByStudentId === studentId && proposed.status === "available") {
      return { ...slot, status: "available" as const, bookedByStudentId: undefined, courseId: undefined };
    }
    return slot;
  });

  const lessons = current.lessons.map((lesson) => {
    const proposed = incoming.lessons.find((item) => item.id === lesson.id);
    if (!proposed) return lesson;
    const completedBy = new Set(lesson.completedBy.filter((id) => id !== studentId));
    if (proposed.completedBy.includes(studentId)) completedBy.add(studentId);
    return { ...lesson, completedBy: [...completedBy] };
  });

  const reminders: ClassReminder[] = current.reminders.map((reminder) => {
    const proposed = incoming.reminders.find((item) => item.id === reminder.id);
    if (!proposed) return reminder;
    const dismissed = new Set(reminder.dismissedForStudentIds ?? []);
    if (proposed.dismissedForStudentIds?.includes(studentId)) dismissed.add(studentId);
    else dismissed.delete(studentId);
    return { ...reminder, dismissedForStudentIds: [...dismissed] };
  });

  for (const proposed of incoming.reminders) {
    if (current.reminders.some((reminder) => reminder.id === proposed.id)) continue;
    const booking = slots.find(
      (slot) =>
        slot.status === "booked" &&
        slot.bookedByStudentId === studentId &&
        proposed.whenLabel === `${slot.dayLabel} · ${slot.timeLabel}`
    );
    const course = booking && current.courses.find((item) => item.id === booking.courseId);
    if (
      booking &&
      course &&
      proposed.studentName === nextName &&
      proposed.courseTitle === course.title &&
      proposed.zoomLink === course.zoomLink
    ) {
      reminders.push({ ...proposed, dismissedForTeacher: false, dismissedForStudentIds: [] });
    }
  }

  return {
    ...current,
    students,
    slots,
    lessons,
    reminders,
    role: "student" as const,
    activeStudentId: studentId,
  };
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!userStoreSupabase) {
    return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 503 });
  }

  try {
    const { data, error } = await userStoreSupabase
      .from("academy_state")
      .select("state, updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    return NextResponse.json({ state: data?.state ?? null, updatedAt: data?.updated_at ?? null });
  } catch (error) {
    console.error("Could not load academy state:", error);
    return NextResponse.json({ error: "Could not load shared academy data from Supabase." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!userStoreSupabase) {
    return NextResponse.json({ error: "Supabase service role is not configured." }, { status: 503 });
  }

  let body: { state?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!isAcademyState(body.state)) {
    return NextResponse.json({ error: "Invalid academy state." }, { status: 400 });
  }

  try {
    let state: AcademyState;
    let rejectedBookingIds: string[] = [];
    if (session.role === "teacher") {
      state = { ...body.state, role: "teacher" };
    } else {
      const { data, error } = await userStoreSupabase
        .from("academy_state")
        .select("state")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      if (!data?.state || !isAcademyState(data.state)) {
        return NextResponse.json(
          { error: "The administrator must initialize the shared academy calendar first." },
          { status: 409 }
        );
      }
      state = mergeStudentState(data.state, body.state, session.username);
      const studentId = studentIdForUsername(session.username);
      rejectedBookingIds = body.state.slots
        .filter((slot) => slot.status === "booked" && slot.bookedByStudentId === studentId)
        .filter(
          (slot) =>
            !state.slots.some(
              (savedSlot) =>
                savedSlot.id === slot.id &&
                savedSlot.status === "booked" &&
                savedSlot.bookedByStudentId === studentId &&
                savedSlot.courseId === slot.courseId
            )
        )
        .map((slot) => slot.id);
    }

    const { error } = await userStoreSupabase.from("academy_state").upsert(
      { id: 1, state, updated_at: new Date().toISOString(), updated_by: session.username },
      { onConflict: "id" }
    );
    if (error) throw error;
    return NextResponse.json({ saved: true, rejectedBookingIds });
  } catch (error) {
    console.error("Could not save academy state:", error);
    return NextResponse.json({ error: "Could not save shared academy data to Supabase." }, { status: 503 });
  }
}
