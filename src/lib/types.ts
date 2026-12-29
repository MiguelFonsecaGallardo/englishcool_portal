export type Role = "teacher" | "student";

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  level: string;
  phone?: string;
  timezone?: string;
  learningGoals?: string;
  enrolledCourseIds: string[];
}

export interface LessonItem {
  id: string;
  courseId: string;
  title: string;
  content: string;
  resourceUrl?: string;
  completedBy: string[];
}

export interface CourseItem {
  id: string;
  title: string;
  level: string;
  description: string;
  zoomLink: string;
}

export interface AvailabilitySlot {
  id: string;
  dayLabel: string; // e.g. "Wed, Dec 30"
  timeLabel: string; // e.g. "18:00 CET"
  status: "available" | "booked" | "unavailable";
  bookedByStudentId?: string;
  courseId?: string;
}

export interface ClassReminder {
  id: string;
  title: string;
  studentName: string;
  courseTitle: string;
  whenLabel: string;
  zoomLink: string;
  dismissedForTeacher?: boolean;
  dismissedForStudentIds?: string[];
}

export interface AcademyState {
  role: Role;
  activeStudentId: string;
  students: StudentProfile[];
  courses: CourseItem[];
  lessons: LessonItem[];
  slots: AvailabilitySlot[];
  reminders: ClassReminder[];
}
