import { INITIAL_STATE } from "@/lib/seedData";
import type { AcademyState, Role, StudentProfile } from "@/lib/types";

export function studentIdForUsername(username: string) {
  return username === "abril"
    ? "stu-abril"
    : `stu-${username.toLowerCase().replace(/[^a-z0-9_-]/g, "")}`;
}

export function normalizeAcademyState(
  saved: Partial<AcademyState> | null | undefined,
  role: Role,
  username: string,
  activeStudentId: string
): AcademyState {
  const base = { ...INITIAL_STATE, ...saved, role, activeStudentId } as AcademyState;
  const baseStudents = Array.isArray(saved?.students) ? saved.students : INITIAL_STATE.students;
  const students = [
    ...baseStudents,
    ...INITIAL_STATE.students.filter((student) => !baseStudents.some((item) => item.id === student.id)),
  ];

  if (role === "student" && !students.some((student) => student.id === activeStudentId)) {
    const student: StudentProfile = {
      id: activeStudentId,
      name: username,
      email: "",
      level: "English Student",
      enrolledCourseIds: [base.courses[0]?.id].filter((id): id is string => Boolean(id)),
    };
    students.push(student);
  }

  return { ...base, students, role, activeStudentId };
}
