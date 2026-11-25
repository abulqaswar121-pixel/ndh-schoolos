import { z } from "zod";
import type { SchoolDatabaseSnapshot, Student } from "@/types/school";
import { placementProgrammes } from "./learnerPlacements";

export const learnerDetailSchema = z.object({
  studentId: z.string().min(1).max(100),
  programmeClasses: z.record(z.string(), z.string().max(100)).default({}),
  fullName: z.string().trim().max(200).default(""),
  gender: z.enum(["Male", "Female", ""]).default(""),
  dateOfBirth: z.string().max(10).refine(v => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use YYYY-MM-DD").default(""),
  guardianName: z.string().trim().max(200).default(""),
  guardianRelationship: z.string().trim().max(100).default(""),
  parentPhone: z.string().trim().max(30).default(""),
  homeAddress: z.string().trim().max(500).default(""),
  healthNotes: z.string().trim().max(500).default(""),
});
export type LearnerDetailRow = z.infer<typeof learnerDetailSchema>;
export function applyLearnerDetails(snapshot: SchoolDatabaseSnapshot, input: LearnerDetailRow[]): SchoolDatabaseSnapshot {
  const rows = z.array(learnerDetailSchema).min(1).max(400).parse(input);
  if (new Set(rows.map(r => r.studentId)).size !== rows.length) throw new Error("A learner appears more than once. Remove the duplicate before saving.");
  if (rows.some(r => !snapshot.students.some(s => s.id === r.studentId))) throw new Error("Learner not found in your class list.");
  return { ...snapshot, students: snapshot.students.map(student => {
    const row = rows.find(r => r.studentId === student.id);
    if (!row) return student;
    const changes = Object.fromEntries(Object.entries(row).filter(([key, value]) => key !== "studentId" && key !== "programmeClasses" && value !== ""));
    const placements = { ...student.programmeClasses };
    for (const [programmeId, classId] of Object.entries(row.programmeClasses)) {
      if (!classId) continue;
      if (!placementProgrammes(snapshot).some(p => p.id === programmeId) || !snapshot.classes.some(c => c.programmeId === programmeId && c.id === classId)) throw new Error("Choose a saved Conventional or Arabic class.");
      placements[programmeId] = classId;
    }
    return { ...student, ...changes, programmeClasses: placements, fullName: row.fullName ? row.fullName.toUpperCase() : student.fullName } as Student;
  }) };
}