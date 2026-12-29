import { AcademyState } from "./types";

export const INITIAL_STATE: AcademyState = {
  role: "teacher",
  activeStudentId: "stu-ana",
  students: [
    {
      id: "stu-ana",
      name: "Ana Pérez",
      email: "ana@example.com",
      level: "B2 Upper-Intermediate",
      enrolledCourseIds: ["crs-conv", "crs-biz"],
    },
    {
      id: "stu-carlos",
      name: "Carlos Ruiz",
      email: "carlos@example.com",
      level: "B1 Intermediate",
      enrolledCourseIds: ["crs-conv", "crs-travel"],
    },
    {
      id: "stu-abril",
      name: "Abril",
      email: "abril@example.com",
      level: "English Student",
      enrolledCourseIds: ["crs-conv"],
    },
  ],
  courses: [
    {
      id: "crs-conv",
      title: "Conversational English B2",
      level: "B2",
      description: "Fluency, idioms, phrasal verbs, and natural debate practice.",
      zoomLink: "https://zoom.us/j/glowspeak-b2",
    },
    {
      id: "crs-biz",
      title: "Business English & Interviews",
      level: "B2/C1",
      description: "Executive emails, presentations, salary negotiation, and STAR answers.",
      zoomLink: "https://zoom.us/j/glowspeak-biz",
    },
    {
      id: "crs-travel",
      title: "Travel & Everyday English",
      level: "B1",
      description: "Airports, dining, hotels, and real-world survival phrases.",
      zoomLink: "https://zoom.us/j/glowspeak-travel",
    },
  ],
  lessons: [
    {
      id: "les-1",
      courseId: "crs-conv",
      title: "Phrasal Verbs for Small Talk",
      content: "Practice 'bring up', 'catch up', 'tune in', and 'wrap up' in casual conversations.",
      resourceUrl: "https://example.com/phrasal-verbs-deck",
      completedBy: ["stu-ana"],
    },
    {
      id: "les-2",
      courseId: "crs-biz",
      title: "Structuring Project Updates",
      content: "Use the Situation-Impact-Next Steps framework for crisp stakeholder demos.",
      resourceUrl: "https://example.com/biz-templates",
      completedBy: [],
    },
    {
      id: "les-3",
      courseId: "crs-travel",
      title: "Navigating Delays & Rebooking",
      content: "Polite escalation scripts for flights, trains, and hotel front desks.",
      completedBy: ["stu-carlos"],
    },
  ],
  slots: [
    { id: "slt-1", dayLabel: "Wed, Dec 30", timeLabel: "17:00 CET", status: "available" },
    { id: "slt-2", dayLabel: "Wed, Dec 30", timeLabel: "18:30 CET", status: "booked", bookedByStudentId: "stu-ana", courseId: "crs-conv" },
    { id: "slt-3", dayLabel: "Thu, Dec 31", timeLabel: "10:00 CET", status: "available" },
    { id: "slt-4", dayLabel: "Thu, Dec 31", timeLabel: "12:00 CET", status: "unavailable" },
    { id: "slt-5", dayLabel: "Fri, Jan 1", timeLabel: "16:00 CET", status: "available" },
    { id: "slt-6", dayLabel: "Sat, Jan 2", timeLabel: "11:00 CET", status: "available" },
  ],
  reminders: [
    {
      id: "rem-1",
      title: "Live Speaking Session",
      studentName: "Ana Pérez",
      courseTitle: "Conversational English B2",
      whenLabel: "Wed, Dec 30 · 18:30 CET",
      zoomLink: "https://zoom.us/j/glowspeak-b2",
    },
  ],
};
