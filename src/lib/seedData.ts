import { AcademyState } from "./types";

export const INITIAL_STATE: AcademyState = {
  role: "teacher",
  activeStudentId: "stu-abril",
  students: [
    {
      id: "stu-abril",
      name: "Abril",
      email: "abril@example.com",
      level: "English Student",
      enrolledCourseIds: ["crs-kids", "crs-basic"],
    },
  ],
  courses: [
    {
      id: "crs-kids",
      title: "Kids",
      level: "Kids",
      description: "Songs, stories, phonics, games, and fun everyday English for kids.",
      zoomLink: "https://zoom.us/j/glowspeak-kids",
    },
    {
      id: "crs-basic",
      title: "Basic",
      level: "A1/A2",
      description: "Core vocabulary, everyday phrases, and foundational grammar.",
      zoomLink: "https://zoom.us/j/glowspeak-basic",
    },
    {
      id: "crs-intermediate",
      title: "Intermediate",
      level: "B1/B2",
      description: "Fluency, idioms, phrasal verbs, and natural conversation practice.",
      zoomLink: "https://zoom.us/j/glowspeak-intermediate",
    },
    {
      id: "crs-intensive",
      title: "Intensive",
      level: "B2/C1",
      description: "Fast-track speaking, executive communication, and exam/interview prep.",
      zoomLink: "https://zoom.us/j/glowspeak-intensive",
    },
  ],
  lessons: [
    {
      id: "les-1",
      courseId: "crs-kids",
      title: "Phonics, Colors & Animal Friends",
      content: "Sing along with Gracie's Corner phonics and practice animal & color words.",
      completedBy: [],
    },
    {
      id: "les-2",
      courseId: "crs-basic",
      title: "Everyday Greetings & Introductions",
      content: "Practice introducing yourself, asking simple questions, and daily routines.",
      completedBy: [],
    },
    {
      id: "les-3",
      courseId: "crs-intermediate",
      title: "Phrasal Verbs for Small Talk",
      content: "Practice 'bring up', 'catch up', 'tune in', and 'wrap up' in casual conversations.",
      resourceUrl: "https://example.com/phrasal-verbs-deck",
      completedBy: [],
    },
    {
      id: "les-4",
      courseId: "crs-intensive",
      title: "Structuring Project Updates",
      content: "Use the Situation-Impact-Next Steps framework for crisp stakeholder demos.",
      resourceUrl: "https://example.com/biz-templates",
      completedBy: [],
    },
  ],
  slots: [
    { id: "slt-1", dayLabel: "Wed, Dec 30", timeLabel: "17:00 CET", status: "available" },
    { id: "slt-2", dayLabel: "Wed, Dec 30", timeLabel: "18:30 CET", status: "available" },
    { id: "slt-3", dayLabel: "Thu, Dec 31", timeLabel: "10:00 CET", status: "available" },
    { id: "slt-4", dayLabel: "Thu, Dec 31", timeLabel: "12:00 CET", status: "unavailable" },
    { id: "slt-5", dayLabel: "Fri, Jan 1", timeLabel: "16:00 CET", status: "available" },
    { id: "slt-6", dayLabel: "Sat, Jan 2", timeLabel: "11:00 CET", status: "available" },
  ],
  reminders: [],
};
