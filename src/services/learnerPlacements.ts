import { isStaffAssignedToClass } from "./classTeacherAssignments";
import type { ActivePortalSession, SchoolDatabaseSnapshot, Student } from "@/types/school";

export function isHalqahProgramme(programme: { name: string; groupLabel?: string }) {
  return /halq|tahf|qur/i.test(`${programme.name} ${programme.groupLabel || ""}`);
}
export function placementProgrammes(db: SchoolDatabaseSnapshot) {
  return db.settings.halqahPlacementEnabled
    ? db.settings.programmes.filter((p) => !isHalqahProgramme(p))
    : [];
}
export function hasHalqahAssignment(db: SchoolDatabaseSnapshot, portal: ActivePortalSession) {
  if (
    !db.settings.halqahPlacementEnabled ||
    !db.settings.enableQuranModule ||
    !["class_teacher", "muallim"].includes(portal.role)
  )
    return false;
  const staff = db.staff.find((s) => s.id === portal.staffId);
  return Boolean(
    staff &&
    db.classes.some(
      (c) =>
        isStaffAssignedToClass(c, staff) &&
        db.settings.programmes.some((p) => p.id === c.programmeId && isHalqahProgramme(p)),
    ),
  );
}
export function canEditLearnerPlacement(
  db: SchoolDatabaseSnapshot,
  portal: ActivePortalSession,
  student: Student,
) {
  if (!db.settings.halqahPlacementEnabled) return false;
  if (portal.role === "admin") return true;
  if (!hasHalqahAssignment(db, portal)) return false;
  const staff = db.staff.find((s) => s.id === portal.staffId);
  return Boolean(
    staff &&
    db.classes.some(
      (c) =>
        student.programmeClasses[c.programmeId] === c.id &&
        isStaffAssignedToClass(c, staff) &&
        db.settings.programmes.some((p) => p.id === c.programmeId && isHalqahProgramme(p)),
    ),
  );
}
export function validatePlacementChange(
  db: SchoolDatabaseSnapshot,
  old: Student,
  next: Student,
  portal: ActivePortalSession,
) {
  const targets = new Set(placementProgrammes(db).map((p) => p.id));
  for (const id of new Set([
    ...Object.keys(old.programmeClasses),
    ...Object.keys(next.programmeClasses),
  ])) {
    if (old.programmeClasses[id] === next.programmeClasses[id]) continue;
    if (!canEditLearnerPlacement(db, portal, old) || !targets.has(id))
      throw new Error(
        "Only your Halqah learners' Conventional and Arabic placements can be changed.",
      );
    const classId = next.programmeClasses[id];
    if (!classId || !db.classes.some((c) => c.id === classId && c.programmeId === id))
      throw new Error("Choose a saved class in the correct section.");
  }
}
