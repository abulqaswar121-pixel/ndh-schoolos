import type { BroadsheetIssue, HalqahBroadsheetIntake } from "../types/halqahBroadsheet";
import type { ScoreRecord } from "../types/school";

/** Preserve the extraction, but never silently clamp, zero-fill or import invalid marks. */
export function broadsheetIssues(
  batch: Pick<HalqahBroadsheetIntake, "students" | "scoreRecords">,
): BroadsheetIssue[] {
  const issues: BroadsheetIssue[] = [];
  for (const record of batch.scoreRecords) {
    const student = batch.students.find((s) => s.id === record.studentId);
    if (!student) throw new Error("Score refers to a learner outside this intake.");
    for (const component of ["ca1", "ca2", "exam"] as const) {
      const value = record.scores[component];
      const maximum = component === "exam" ? 60 : 20;
      if (value === null) continue;
      if (typeof value !== "number" || !Number.isFinite(value))
        throw new Error("Marks must be finite numbers or explicit null.");
      if (value < 0 || value > maximum)
        issues.push({
          studentId: student.id,
          fullName: student.fullName,
          subjectId: record.subjectId,
          component,
          suppliedValue: value,
          maximum,
          code: "OUT_OF_RANGE",
        });
    }
  }
  return issues;
}

/**
 * Score conversion only, NOT a roster writer or permission bypass.
 * Call only after a reviewed replacement resolves the actual saved class/subject IDs.
 * The original transfer JSON keeps nulls; native ScoreRecord represents blanks by absent keys.
 */
export function toValidatedBroadsheetScores(
  batch: HalqahBroadsheetIntake,
  bindings: { classIds: Record<string, string>; subjectIds: Record<string, string> },
): ScoreRecord[] {
  if (broadsheetIssues(batch).length)
    throw new Error(
      "Resolve out-of-range source marks before importing this Halqah. No scores were converted.",
    );
  const bound = (map: Record<string, string>, id: string, kind: string) => {
    if (!Object.hasOwn(map, id) || !map[id]?.trim())
      throw new Error(`Review the actual saved ${kind} ID for ${id}.`);
    return map[id]!;
  };
  return batch.scoreRecords.map((record) => {
    const student = batch.students.find((s) => s.id === record.studentId)!;
    if (
      record.session !== batch.session ||
      record.term !== batch.term ||
      student.programmeClasses[record.programmeId] !== record.classId
    )
      throw new Error("Score row does not match its learner placement, session or term.");
    if (
      !batch.subjects.some((s) => s.id === record.subjectId && s.programmeId === record.programmeId)
    )
      throw new Error("Subject is outside the score programme.");
    const scores: Record<string, number> = {};
    for (const component of ["ca1", "ca2", "exam"] as const) {
      const value = record.scores[component];
      if (value !== null) scores[component] = value;
    }
    return {
      ...record,
      classId: bound(bindings.classIds, record.classId, "class"),
      subjectId: bound(bindings.subjectIds, record.subjectId, "subject"),
      scores,
    };
  });
}
