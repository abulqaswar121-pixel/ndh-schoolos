import { computeClassBroadsheet, getActiveProgrammes } from "@/services/calculations";
import type { ScoreRecord, SchoolSettings, Student, Subject, ClassGroup } from "@/types/school";

/** Turns a Nigerian/local phone into wa.me digits (no +). Returns "" when unusable. */
export function whatsappDigits(phone: string): string {
  let d = (phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 11) d = "234" + d.slice(1);
  if (d.length === 10 && !d.startsWith("234")) d = "234" + d;
  return d.length >= 11 && d.length <= 15 ? d : "";
}

export function buildResultMessage(p: {
  student: Student; students: Student[]; subjects: Subject[]; scores: ScoreRecord[];
  classes: ClassGroup[]; settings: SchoolSettings; session: string; term: string;
}): string {
  const lines = [
    `*${p.settings.name}*`,
    `Term result: ${p.term}, ${p.session}`,
    `Learner: *${p.student.fullName}*`,
    "",
  ];
  let any = false;
  for (const prog of getActiveProgrammes(p.settings)) {
    const classId = p.student.programmeClasses?.[prog.id];
    if (!classId) continue;
    const rows = computeClassBroadsheet({ ...p, classId, programmeId: prog.id });
    const row = rows.find((r) => r.student.id === p.student.id);
    if (!row || row.subjectsCounted === 0) continue;
    any = true;
    const cls = p.classes.find((c) => c.id === classId)?.name ?? "";
    lines.push(`${prog.name}${cls ? ` (${cls})` : ""}`);
    lines.push(`Average: ${row.averagePercentage.toFixed(1)}% • Grade ${row.overallGrade}`);
    lines.push(`Position: ${row.position} of ${rows.length}`);
    lines.push("");
  }
  if (!any) lines.push("Scores for this term are not ready yet.", "");
  lines.push("Full report card is on the school portal.");
  return lines.join("\n");
}

export function whatsappResultLink(phone: string, message: string): string {
  const d = whatsappDigits(phone);
  return `https://wa.me/${d}?text=${encodeURIComponent(message)}`;
}
