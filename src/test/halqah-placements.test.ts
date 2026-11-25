import { describe, expect, it } from "vitest";
import { createSeedDatabase } from "@/data/seedMarkazAcademy";
import { applyLearnerDetails, learnerDetailSchema } from "@/services/learnerDetails";
import { canEditLearnerPlacement } from "@/services/learnerPlacements";
import { getAuthorizedSnapshot } from "@/services/accessControl";
import { mergePortalChanges } from "@/services/portalPolicy";
import { getStudentProgrammeLabels } from "@/services/schoolExperience";
import type { ActivePortalSession, Student } from "@/types/school";

const teacher: ActivePortalSession = { isAuthenticated: true, role: "muallim", staffId: "teacher", displayName: "Teacher", subtitle: "" };
function fixture() {
  const db = createSeedDatabase();
  db.settings.multiProgrammeEnabled = true;
  db.settings.enableQuranModule = true;
  db.settings.halqahPlacementEnabled = true;
  db.settings.programmes = [{ id: "h", name: "Halqah", groupLabel: "Halqah" }, { id: "c", name: "Conventional", groupLabel: "Class" }, { id: "a", name: "Arabic", groupLabel: "Fasl", includeInReports: false }];
  db.classes = [{ id: "h1", name: "Hafs", programmeId: "h", levelOrder: 1 }, { id: "h2", name: "Warsh", programmeId: "h", levelOrder: 2 }, { id: "c1", name: "Basic 1", programmeId: "c", levelOrder: 1 }, { id: "c2", name: "Basic 2", programmeId: "c", levelOrder: 2 }, { id: "a1", name: "Fasl al-Awwal أ", programmeId: "a", levelOrder: 1 }, { id: "a2", name: "Fasl al-Awwal ب", programmeId: "a", levelOrder: 1 }];
  db.staff = [{ id: "teacher", staffCode: "TEST", role: "Mu'allim", phone: "", email: "", bankName: "", accountNumber: "", joinedDate: "2026-09-01", salary: { baseSalary: 0, teachingAllowance: 0, overtime: 0, transport: 0, absenceFines: 0, pension: 0, salaryAdvanceRepayment: 0 }, assignedClassIds: ["h1"], assignedSubjectIds: [], systemRole: "muallim", status: "Active", fullName: "Teacher" }];
  const student: Student = { id: "learner", admissionId: "MKS/001", fullName: "CORRECT NAME", gender: "Male", dateOfBirth: "", bloodGroup: "O+", healthNotes: "", homeAddress: "", status: "Active", admissionDate: "2026-09-01", guardianName: "Parent", guardianRelationship: "Father", parentPhone: "08012345678", parentEmail: "", manualFeeWaiver: 500, programmeClasses: { h: "h1", c: "c1" } };
  db.students = [student, { ...student, id: "outside", programmeClasses: { h: "h2", c: "c2" } }];
  return db;
}
describe("Halqah-led learner placement", () => {
  it("lets the Halqah teacher assign Conventional and Arabic while keeping the Halqah and fees", () => {
    const db = fixture();
    const scope = getAuthorizedSnapshot(db, teacher);
    const next = applyLearnerDetails(scope, [learnerDetailSchema.parse({ studentId: "learner", fullName: "confirmed name", programmeClasses: { c: "c2", a: "a2" } })]);
    const merged = mergePortalChanges(db, next, teacher);
    expect(merged.students.find(s => s.id === "learner")?.programmeClasses).toEqual({ h: "h1", c: "c2", a: "a2" });
    expect(merged.students.find(s => s.id === "learner")?.manualFeeWaiver).toBe(500);
    expect(merged.students.find(s => s.id === "learner")?.fullName).toBe("CONFIRMED NAME");
  });
  it("offers destination classes without exposing another Halqah's learners", () => {
    const scope = getAuthorizedSnapshot(fixture(), teacher);
    expect(scope.classes.map(c => c.id)).toContain("a2");
    expect(scope.classes.map(c => c.id)).toContain("c2");
    expect(scope.students.map(s => s.id)).toEqual(["learner"]);
  });
  it("never treats unassigned classes as belonging to a missing staff account", () => {
    const scope = getAuthorizedSnapshot(fixture(), { ...teacher, staffId: "missing" });
    expect(scope.students).toEqual([]);
    expect(scope.classes).toEqual([]);
  });
  it("rejects moving the Halqah on the server", () => {
    const db = fixture(); const scope = getAuthorizedSnapshot(db, teacher); const student = scope.students[0];
    if (!student) throw new Error("Missing fixture student");
    scope.students = [{ ...student, programmeClasses: { ...student.programmeClasses, h: "h2" } }];
    expect(() => mergePortalChanges(db, scope, teacher)).toThrow("Only your Halqah");
  });
  it("rejects another teacher's learner and a subject teacher's placement edit", () => {
    const db = fixture(); const outside = db.students[1]; const learner = db.students[0];
    if (!outside || !learner) throw new Error("Missing students");
    expect(canEditLearnerPlacement(db, teacher, outside)).toBe(false);
    expect(canEditLearnerPlacement(db, { ...teacher, role: "subject_teacher" }, learner)).toBe(false);
    const next = getAuthorizedSnapshot(db, teacher);
    next.students.push({ ...outside, programmeClasses: { ...outside.programmeClasses, a: "a1" } });
    expect(() => mergePortalChanges(db, next, teacher)).toThrow("cannot add or remove");
  });
  it("rejects a class in the wrong programme and unknown Arabic class", () => {
    const db = fixture();
    for (const programmeClasses of [{ a: "c1" }, { a: "unknown" }]) expect(() => applyLearnerDetails(db, [learnerDetailSchema.parse({ studentId: "learner", programmeClasses })])).toThrow("saved Conventional or Arabic");
  });
  it("leaves missing scanned placements unchanged", () => {
    const next = applyLearnerDetails(fixture(), [learnerDetailSchema.parse({ studentId: "learner", programmeClasses: { a: "" } })]);
    expect(next.students[0]?.programmeClasses).toEqual({ h: "h1", c: "c1" });
  });
  it("keeps Arabic off report labels when all three placements are saved", () => {
    const db = fixture();
    expect(getStudentProgrammeLabels(db.settings, db.classes, { programmeClasses: { h: "h1", c: "c1", a: "a2" } })).toEqual([{ label: "Halqah", name: "Hafs" }, { label: "Class", name: "Basic 1" }]);
  });
  it("does not enable Halqah placement for other schools by default", () => {
    const db = fixture(); db.settings.halqahPlacementEnabled = false;
    const learner = db.students[0]; if (!learner) throw new Error("Missing student");
    expect(canEditLearnerPlacement(db, teacher, learner)).toBe(false);
    expect(() => applyLearnerDetails(db, [learnerDetailSchema.parse({ studentId: "learner", programmeClasses: { a: "a1" } })])).toThrow();
  });
});