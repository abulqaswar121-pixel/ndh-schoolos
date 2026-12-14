import { describe, expect, it } from "vitest";
import { createSeedDatabase } from "@/data/seedMarkazAcademy";
import {
  getClassTeacherIds,
  isStaffAssignedToClass,
  withClassTeachers,
} from "@/services/classTeacherAssignments";
import {
  canMarkAttendanceForClass,
  evaluateScoreWritePermission,
  getAuthorizedSnapshot,
} from "@/services/accessControl";
import { canEditLearnerPlacement, hasHalqahAssignment } from "@/services/learnerPlacements";
import { mergePortalChanges } from "@/services/portalPolicy";
import { sameOfflineScope } from "@/services/offlineSchoolStore";
import type { ActivePortalSession, StaffMember, Student } from "@/types/school";

const portal = (staffId: string): ActivePortalSession => ({
  isAuthenticated: true,
  role: "muallim",
  staffId,
  displayName: "Teacher",
  subtitle: "",
});
function fixture() {
  const db = createSeedDatabase();
  db.settings.multiProgrammeEnabled = true;
  db.settings.enableQuranModule = true;
  db.settings.halqahPlacementEnabled = true;
  db.settings.programmes = [
    { id: "h", name: "Halqah", groupLabel: "Halqah" },
    { id: "c", name: "Conventional", groupLabel: "Class" },
  ];
  db.classes = [
    {
      id: "h1",
      name: "First Halqah",
      programmeId: "h",
      levelOrder: 1,
      teacherIds: ["one", "two"],
      formTeacherId: "one",
    },
    { id: "h2", name: "Other Halqah", programmeId: "h", levelOrder: 2 },
    { id: "c1", name: "Basic 1", programmeId: "c", levelOrder: 1 },
    { id: "c2", name: "Basic 2", programmeId: "c", levelOrder: 2 },
  ];
  const salary = {
    baseSalary: 0,
    teachingAllowance: 0,
    overtime: 0,
    transport: 0,
    absenceFines: 0,
    pension: 0,
    salaryAdvanceRepayment: 0,
  };
  db.staff = ["one", "two", "outside"].map((id): StaffMember => ({
    id,
    staffCode: id,
    fullName: id,
    role: "Mu'allim",
    systemRole: "muallim",
    status: "Active",
    assignedClassIds: [],
    assignedSubjectIds: [],
    phone: "",
    email: "",
    bankName: "",
    accountNumber: "",
    joinedDate: "2026-09-01",
    salary,
  }));
  const learner: Student = {
    id: "learner",
    admissionId: "L1",
    fullName: "Learner",
    gender: "Male",
    dateOfBirth: "",
    bloodGroup: "O+",
    healthNotes: "",
    homeAddress: "",
    status: "Active",
    admissionDate: "2026-09-01",
    guardianName: "Parent",
    guardianRelationship: "Father",
    parentPhone: "",
    parentEmail: "",
    programmeClasses: { h: "h1", c: "c1" },
  };
  db.students = [learner, { ...learner, id: "hidden", programmeClasses: { h: "h2", c: "c2" } }];
  db.subjects = [{ id: "quran", name: "Quran", code: "Q", programmeId: "h" }];
  db.termLocks = [];
  return db;
}

describe("multiple class and Halqah teachers", () => {
  it("reads legacy single-teacher snapshots and writes synchronized unique arrays", () => {
    const group = { id: "g", name: "Group", programmeId: "h", levelOrder: 1, formTeacherId: "one" };
    expect(getClassTeacherIds(group)).toEqual(["one"]);
    expect(withClassTeachers(group, ["two", "one", "two"]).teacherIds).toEqual(["two", "one"]);
    expect(withClassTeachers(group, ["two"]).formTeacherId).toBe("two");
    expect(getClassTeacherIds({ teacherIds: [], formTeacherId: "legacy" })).toEqual(["legacy"]);
    expect(getClassTeacherIds({ teacherIds: ["one"], formTeacherId: "two" })).toEqual([
      "one",
      "two",
    ]);
    expect(withClassTeachers(group, []).formTeacherId).toBeUndefined();
    expect(getClassTeacherIds({})).toEqual([]);
  });
  it("grants access through the legacy primary OR the teacher array, then clears the alias on removal", () => {
    const db = fixture();
    db.classes[0]!.teacherIds = ["two"];
    db.classes[0]!.formTeacherId = "one";
    for (const id of ["one", "two"]) {
      expect(getAuthorizedSnapshot(db, portal(id)).students.map((s) => s.id)).toEqual(["learner"]);
      expect(canMarkAttendanceForClass(db, portal(id), "h1")).toBe(true);
    }
    db.classes[0] = withClassTeachers(db.classes[0]!, ["two"]);
    expect(getAuthorizedSnapshot(db, portal("one")).students).toEqual([]);
  });
  it.each(["one", "two"])(
    "gives %s the assigned Halqah, attendance, scores and permitted learner placements",
    (id) => {
      const db = fixture();
      const session = portal(id);
      const scoped = getAuthorizedSnapshot(db, session);
      expect(scoped.students.map((s) => s.id)).toEqual(["learner"]);
      expect(scoped.classes.map((c) => c.id)).toContain("h1");
      expect(scoped.classes.map((c) => c.id)).not.toContain("h2");
      expect(scoped.payroll).toEqual([]);
      expect(scoped.payments).toEqual([]);
      expect(canMarkAttendanceForClass(db, session, "h1")).toBe(true);
      expect(canMarkAttendanceForClass(db, session, "h2")).toBe(false);
      expect(hasHalqahAssignment(db, session)).toBe(true);
      expect(canEditLearnerPlacement(db, session, db.students[0]!)).toBe(true);
      expect(canEditLearnerPlacement(db, session, db.students[1]!)).toBe(false);
      const request = {
        classId: "h1",
        subjectId: "quran",
        studentId: "learner",
        session: "2026/2027",
        term: "First Term",
      };
      expect(evaluateScoreWritePermission(db, session, request).mode).toBe("direct");
      db.termLocks = [
        {
          id: "lock",
          session: request.session,
          term: request.term,
          isLocked: false,
          isPublished: true,
        },
      ];
      expect(evaluateScoreWritePermission(db, session, request).mode).toBe("queued_for_approval");
      db.termLocks[0]!.isLocked = true;
      expect(evaluateScoreWritePermission(db, session, request).allowed).toBe(false);
    },
  );
  it("retains both legacy class-side and independent staff-side assignment paths", () => {
    const db = fixture();
    delete db.classes[0]!.teacherIds;
    expect(getAuthorizedSnapshot(db, portal("one")).students).toHaveLength(1);
    expect(canMarkAttendanceForClass(db, portal("one"), "h1")).toBe(true);
    db.staff[1]!.assignedClassIds = ["h1"];
    expect(isStaffAssignedToClass(db.classes[0]!, db.staff[1])).toBe(true);
    expect(getAuthorizedSnapshot(db, portal("two")).students).toHaveLength(1);
  });
  it("also handles ordinary class teachers without enabling Halqah placement", () => {
    const db = fixture();
    db.settings.halqahPlacementEnabled = false;
    db.settings.enableQuranModule = false;
    db.classes[2] = withClassTeachers(db.classes[2]!, ["one", "two"]);
    const session = { ...portal("two"), role: "class_teacher" as const };
    expect(getAuthorizedSnapshot(db, session).students.map((s) => s.id)).toEqual(["learner"]);
    expect(canMarkAttendanceForClass(db, session, "c1")).toBe(true);
    expect(hasHalqahAssignment(db, session)).toBe(false);
  });
  it("enforces the same assignment on server merges and denies self-assignment", () => {
    const db = fixture();
    const session = portal("two");
    const next = getAuthorizedSnapshot(db, session);
    next.attendance = [
      {
        id: "day",
        programmeId: "h",
        classId: "h1",
        studentId: "learner",
        date: "2026-10-01",
        status: "Present",
        session: "2026/2027",
        term: "First Term",
      },
    ];
    expect(mergePortalChanges(db, next, session).attendance[0]?.status).toBe("Present");
    next.scores = [
      {
        id: "score",
        programmeId: "h",
        classId: "h1",
        studentId: "learner",
        subjectId: "quran",
        session: "2026/2027",
        term: "First Term",
        scores: { ca1: 12, ca2: 14, exam: 45 },
      },
    ];
    next.students[0] = { ...next.students[0]!, programmeClasses: { h: "h1", c: "c2" } };
    const merged = mergePortalChanges(db, next, session);
    expect(merged.scores[0]?.scores).toEqual({ ca1: 12, ca2: 14, exam: 45 });
    expect(merged.students.find((s) => s.id === "learner")?.programmeClasses).toEqual({
      h: "h1",
      c: "c2",
    });
    expect(merged.students.find((s) => s.id === "hidden")?.programmeClasses).toEqual({
      h: "h2",
      c: "c2",
    });
    next.classes[0] = withClassTeachers(next.classes[0]!, ["outside"]);
    expect(() => mergePortalChanges(db, next, session)).toThrow("cannot change");
    expect(getAuthorizedSnapshot(db, portal("outside")).students).toEqual([]);
    expect(getAuthorizedSnapshot(db, portal("missing")).students).toEqual([]);
  });
  it("revokes class-array access and invalidates offline scope on assignment changes", () => {
    const before = fixture();
    const after = structuredClone(before);
    after.classes[0] = withClassTeachers(after.classes[0]!, ["one"]);
    expect(sameOfflineScope(portal("two"), portal("two"), before, after)).toBe(false);
    expect(getAuthorizedSnapshot(after, portal("two")).students).toEqual([]);
    expect(canMarkAttendanceForClass(after, portal("two"), "h1")).toBe(false);
    expect(
      evaluateScoreWritePermission(after, portal("two"), {
        classId: "h1",
        subjectId: "quran",
        session: "2026/2027",
        term: "First Term",
      }).allowed,
    ).toBe(false);
  });
});
