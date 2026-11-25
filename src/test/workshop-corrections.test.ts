import { describe, expect, it } from "vitest";
import { createSeedDatabase } from "@/data/seedMarkazAcademy";
import { getAllowedNavSections, getAuthorizedSnapshot, canMarkAttendanceForClass } from "@/services/accessControl";
import { mergePortalChanges } from "@/services/portalPolicy";
import { applyLearnerDetails, learnerDetailSchema } from "@/services/learnerDetails";
import { installedSchoolDestination, schoolManifest, schoolEntryId } from "@/services/schoolApp";
import type { ActivePortalSession, StaffMember, Student } from "@/types/school";

function fixture() {
  const db = createSeedDatabase();
  db.settings.multiProgrammeEnabled = true;
  db.settings.programmes = [{ id: "h", name: "Halqah", groupLabel: "Halqah" }, { id: "c", name: "Conventional", groupLabel: "Class" }];
  db.classes = [{ id: "halqah", name: "Hafs", programmeId: "h", levelOrder: 1 }, { id: "class", name: "Basic 1", programmeId: "c", levelOrder: 1 }, { id: "other", name: "Basic 2", programmeId: "c", levelOrder: 2 }];
  db.subjects = [{ id: "math", name: "Math", programmeId: "h" }] as typeof db.subjects;
  db.staff = [{ id: "teacher", systemRole: "subject_teacher", assignedClassIds: ["class", "halqah"], assignedSubjectIds: ["math"], status: "Active", fullName: "Teacher" }] as StaffMember[];
  const base: Student = { id: "learner", admissionId: "MKS/2026/001", fullName: "CORRECT NAME", programmeClasses: { h: "halqah", c: "class" }, parentPhone: "08012345678", guardianName: "Parent", gender: "Male", dateOfBirth: "", bloodGroup: "O+", healthNotes: "", homeAddress: "", status: "Active", admissionDate: "2026-09-01", guardianRelationship: "Father", parentEmail: "", manualFeeWaiver: 500 };
  db.students = [base, { ...base, id: "outside", admissionId: "MKS/2026/002", fullName: "OTHER", programmeClasses: { h: "halqah", c: "other" } }];
  db.attendance = [{ id: "day", classId: "class", programmeId: "c", studentId: "learner", date: "2026-11-24", status: "Present", session: "2026/2027", term: "First Term" }];
  return db;
}
const teacher: ActivePortalSession = { isAuthenticated: true, role: "subject_teacher", staffId: "teacher", displayName: "Teacher", subtitle: "" };
describe("workshop school entry", () => {
  it("keeps the school UUID start address and narrows the installed app to that school", () => {
    const manifest = schoolManifest({ schoolId: "markaz-uuid", name: "Markazussalaf" });
    expect(manifest.start_url).toBe("/s/markaz-uuid"); expect(manifest.scope).toBe("/s/markaz-uuid");
  });
  it("returns installed school apps to their school from home, login and workspace", () => {
    for (const path of ["/", "/app", "/login", "/platform"]) expect(installedSchoolDestination(path, true, "markaz-uuid")).toBe("markaz-uuid");
    expect(installedSchoolDestination("/s/markaz", true, "markaz-uuid")).toBeNull();
    expect(installedSchoolDestination("/", false, "markaz-uuid")).toBeNull();
  });
  it("restores the school selected in a short link rather than the first account", () => { expect(schoolEntryId("/s/markaz")).toBe("markaz"); expect(schoolEntryId("/app")).toBeNull(); });
});
describe("subject teacher classes and attendance", () => {
  it("includes class attendance in the subject teacher portal", () => { expect(getAllowedNavSections("subject_teacher", true)).toContain("attendance"); });
  it("shows only academic classes and their learners, not a shared Halqah", () => {
    const scope = getAuthorizedSnapshot(fixture(), teacher);
    expect(scope.classes.map(c => c.id)).toEqual(["class"]); expect(scope.students.map(s => s.id)).toEqual(["learner"]);
    expect(scope.attendance.map(a => a.id)).toEqual(["day"]);
  });
  it("resolves already assigned legacy academic subjects to the teacher's class programme", () => { expect(getAuthorizedSnapshot(fixture(), teacher).subjects[0]?.programmeId).toBe("c"); expect(fixture().subjects[0]?.programmeId).toBe("h"); });
  it("allows assigned class attendance but denies Halqah and unassigned classes", () => {
    const db = fixture(); expect(canMarkAttendanceForClass(db, teacher, "class")).toBe(true); expect(canMarkAttendanceForClass(db, teacher, "halqah")).toBe(false); expect(canMarkAttendanceForClass(db, teacher, "other")).toBe(false);
  });
  it("accepts attendance on the server and rejects forged class placement", () => {
    const db = fixture(); const next = getAuthorizedSnapshot(db, teacher);
    const day = next.attendance[0]; if (!day) throw new Error("Missing fixture attendance");
    next.attendance = [{ ...day, status: "Absent" }]; expect(mergePortalChanges(db, next, teacher).attendance[0]?.status).toBe("Absent");
    next.attendance = [{ ...day, classId: "halqah", programmeId: "h" }]; expect(() => mergePortalChanges(db, next, teacher)).toThrow();
  });
});
describe("reviewed learner detail import", () => {
  it("updates correct names in capitals and parent contact without moving classes or fees", () => {
    const db = fixture(); const next = applyLearnerDetails(db, [learnerDetailSchema.parse({ studentId: "learner", fullName: "correct learner", parentPhone: "08099990000" })]);
    expect(next.students[0]?.fullName).toBe("CORRECT LEARNER"); expect(next.students[0]?.parentPhone).toBe("08099990000"); expect(next.students[0]?.programmeClasses).toEqual({ h: "halqah", c: "class" }); expect(next.students[0]?.manualFeeWaiver).toBe(500);
  });
  it("leaves unreadable cells unchanged and rejects duplicate or unknown learners", () => {
    const db = fixture(); const row = learnerDetailSchema.parse({ studentId: "learner" }); expect(applyLearnerDetails(db, [row]).students[0]?.parentPhone).toBe("08012345678");
    expect(() => applyLearnerDetails(db, [row, row])).toThrow("more than once"); expect(() => applyLearnerDetails(db, [{ ...row, studentId: "unknown" }])).toThrow("not found");
  });
  it("lets class teachers update details but rejects changed fees, classes and removed learners", () => {
    const db = fixture(); const ct = { ...teacher, role: "class_teacher" as const }; const scope = getAuthorizedSnapshot(db, ct);
    const next = applyLearnerDetails(scope, [learnerDetailSchema.parse({ studentId: "learner", guardianName: "Confirmed parent" })]);
    expect(mergePortalChanges(db, next, ct).students.find(s => s.id === "learner")?.guardianName).toBe("Confirmed parent");
    const student = next.students[0]; if (!student) throw new Error("Missing learner");
    next.students[0] = { ...student, manualFeeWaiver: 999 }; expect(() => mergePortalChanges(db, next, ct)).toThrow("not placements or fees");
    next.students = []; expect(() => mergePortalChanges(db, next, ct)).toThrow("cannot add or remove");
  });
});