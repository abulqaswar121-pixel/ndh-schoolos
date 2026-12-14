// @vitest-environment node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSeedDatabase } from "@/data/seedMarkazAcademy";
import {
  prepareMarkazRosterReplacement,
  validateMarkazReplacement,
} from "@/services/markazRosterReplacement";
import { buildBackupEnvelope, parseAndValidateBackupJson } from "@/services/backupExportService";
import type { MarkazReplacementMap } from "@/types/markazReplacement";
import type { StaffMember, Student } from "@/types/school";

const dir = "docs/integrations/markazus-salaf-2026-replacement/";
const input: unknown = JSON.parse(readFileSync(dir + "workspace-replacement.json", "utf8"));
const p = validateMarkazReplacement(input);
function fixture() {
  const db = createSeedDatabase();
  db.settings.name = "Replacement Test School";
  db.settings.code = "TEST-ONLY";
  db.settings.programmes = [...p.programmes.map((c) => ({ ...c })), { id: "other", name: "Other" }];
  db.settings.programmes.find((c) => c.id === "prog-arabic")!.includeInReports = true;
  db.classes = p.halaqat.map((c, index) => ({
    ...c,
    id: `old-${index}`,
    name: `Old title ${index}`,
    teacherIds: ["existing"],
  }));
  db.classes.push(
    {
      id: "female",
      name: "Halqah Al-Imam Hafs 'an 'Asim (Females)",
      programmeId: "prog-main",
      levelOrder: 5,
    },
    { id: "nursery", name: "Nursery 1", programmeId: "prog-main", levelOrder: 6 },
    { id: "conventional", name: "Basic 4D", programmeId: "prog-1793617344714", levelOrder: 1 },
    { id: "arabic", name: "Existing Arabic Fasl", programmeId: "prog-arabic", levelOrder: 1 },
  );
  const learner = (id: string, classId: string): Student => ({
    id,
    admissionId: id,
    fullName: `Outdated ${id}`,
    gender: "Male",
    programmeClasses: { "prog-main": classId },
    dateOfBirth: "",
    bloodGroup: "",
    healthNotes: "",
    homeAddress: "",
    status: "Active",
    admissionDate: "",
    guardianName: "",
    guardianRelationship: "",
    parentPhone: "",
    parentEmail: "",
  });
  db.students = [0, 1, 2, 3].map((i) => learner(`old-student-${i}`, `old-${i}`));
  db.students.push({
    ...learner("unrelated", "female"),
    fullName: p.students[0]!.fullName,
    gender: "Female",
    programmeClasses: { "prog-main": "female", "prog-arabic": "arabic" },
  });
  db.staff = [
    {
      id: "anwar",
      fullName: "Muhammad Anwar Umar",
      systemRole: "muallim",
      staffCategory: "teaching",
      status: "Active",
      assignedClassIds: [],
      assignedSubjectIds: [],
      salary: {
        baseSalary: 0,
        teachingAllowance: 0,
        overtime: 0,
        transport: 0,
        absenceFines: 0,
        pension: 0,
        salaryAdvanceRepayment: 0,
      },
      staffCode: "TEST",
      role: "Mu'allim",
      phone: "",
      email: "",
      bankName: "",
      accountNumber: "",
      joinedDate: "",
    } satisfies StaffMember,
  ];
  db.scores = [{ ...p.scores[0]!, id: "old-score", studentId: "old-student-0", classId: "old-0" }];
  db.attendance = [
    {
      id: "old-attendance",
      studentId: "old-student-0",
      classId: "old-0",
      programmeId: "prog-main",
      date: "2026-09-01",
      session: "2026/2027",
      term: "First Term",
      status: "Present",
    },
  ];
  db.termLocks = [];
  const map: MarkazReplacementMap = {
    schoolName: db.settings.name,
    schoolCode: db.settings.code,
    halqahClassIds: Object.fromEntries(p.halaqat.map((c, i) => [c.id, `old-${i}`])),
    removeEmptyHalqahClassIds: ["nursery"],
  };
  return { db, map };
}

describe("fresh Markaz 2026/2027 replacement package", () => {
  it("regenerates deterministic data with exact full male titles, 86 fresh learners and 258 valid ScoreRecords", () => {
    expect(
      execFileSync(process.execPath, ["scripts/compile-markaz-replacement.mjs", "--check"], {
        encoding: "utf8",
      }),
    ).toContain("86 fresh learners, 258 ScoreRecords");
    expect(p.halqahNames).toEqual([
      "Halqah Al-Imam Al-Bazzi 'an Ibn Kathir (Males)",
      "Halqah Al-Imam Hisham 'an Ibn 'Amir (Males)",
      "Halqah Al-Imam As-Susi 'an Abi 'Amr (Males)",
      "Halqah Al-Imam Qunbul 'an Ibn Kathir (Males)",
    ]);
    expect(p.students.filter((s) => s.fullName === "Ahmad Shehu")).toHaveLength(2);
    expect(p.students.filter((s) => s.fullName.startsWith("Aliyu Shehu"))).toHaveLength(2);
    expect(p.students.some((s) => s.fullName === "Aminu (row 2)")).toBe(true);
    expect(p.students.some((s) => s.fullName === "Isma'il (row 13)")).toBe(true);
    expect(
      p.students.every(
        (s) => s.bloodGroup === "" && s.admissionDate === "" && s.parentPhone === "",
      ),
    ).toBe(true);
  });
  it("retains every score on its source name row, including omitted blanks, explicit zeroes and decimals", () => {
    const lines = readFileSync(dir + "roster-source.tsv", "utf8")
      .trimEnd()
      .split("\n")
      .slice(1);
    let blanks = 0;
    lines.forEach((line, i) => {
      const [, name, conventional, ...triples] = line.split("\t");
      const student = p.students[i]!;
      expect(student.fullName).toBe(name);
      expect(
        p.conventionalClasses.find((c) => c.id === student.programmeClasses["prog-1793617344714"])
          ?.name,
      ).toBe(conventional || undefined);
      triples.forEach((triple, j) => {
        const score = p.scores[i * 3 + j]!;
        expect(score.studentId).toBe(student.id);
        expect(score.classId).toBe(student.programmeClasses["prog-main"]);
        triple.split(",").forEach((mark, k) => {
          const field = ["ca1", "ca2", "exam"][k]!;
          expect(score.scores[field]).toBe(mark === "-" ? undefined : Number(mark));
          if (mark === "-") {
            blanks++;
            expect(Object.hasOwn(score.scores, field)).toBe(false);
          }
        });
      });
    });
    expect(blanks).toBe(62);
  });
  it("completely replaces target rosters, preserves unrelated females/Arabic, cleans Nursery and resolves teacher/class IDs", () => {
    const { db, map } = fixture();
    const original = JSON.stringify(db);
    const { snapshot: next, report } = prepareMarkazRosterReplacement(db, input, map);
    expect(JSON.stringify(db)).toBe(original);
    expect(report.removedLearners).toBe(4);
    expect(next.students.some((s) => s.id.startsWith("old-student"))).toBe(false);
    for (const [i, c] of p.halaqat.entries())
      expect(
        next.students
          .filter((s) => s.programmeClasses["prog-main"] === `old-${i}`)
          .map((s) => s.fullName),
      ).toEqual(
        p.students.filter((s) => s.programmeClasses["prog-main"] === c.id).map((s) => s.fullName),
      );
    expect(next.students.find((s) => s.id === "unrelated")).toEqual(
      db.students.find((s) => s.id === "unrelated"),
    );
    expect(next.classes.find((c) => c.id === "female")).toEqual(
      db.classes.find((c) => c.id === "female"),
    );
    expect(next.classes.find((c) => c.id === "arabic")).toEqual(
      db.classes.find((c) => c.id === "arabic"),
    );
    expect(next.settings.programmes.find((c) => c.id === "prog-arabic")).toEqual(
      db.settings.programmes.find((c) => c.id === "prog-arabic"),
    );
    expect(next.classes.some((c) => c.name === "Nursery 1")).toBe(false);
    expect(next.classes.find((c) => c.id === "old-1")?.teacherIds).toEqual(["existing", "anwar"]);
    expect(next.classes.find((c) => c.id === "old-1")?.formTeacherId).toBe("existing");
    expect(next.scores).toHaveLength(258);
    expect(next.attendance).toEqual([]);
    expect(next.students[1]?.programmeClasses["prog-1793617344714"]).toBe("conventional");
    expect(next.settings.currentSession).toBe("2026/2027");
    expect(next.settings.currentTerm).toBe("First Term");
    expect(parseAndValidateBackupJson(JSON.stringify(next)).ok).toBe(true);
  });
  it("does not merge by learner name, and rerunning a reviewed replacement is idempotent", () => {
    const { db, map } = fixture();
    const first = prepareMarkazRosterReplacement(db, input, map).snapshot;
    expect(first.students.filter((s) => s.fullName === p.students[0]!.fullName)).toHaveLength(2);
    expect(
      prepareMarkazRosterReplacement(first, input, { ...map, removeEmptyHalqahClassIds: [] })
        .snapshot,
    ).toEqual(first);
  });
  it("rejects wrong schools, omitted/duplicate ID mappings, and a Nursery with learners", () => {
    const { db, map } = fixture();
    expect(() =>
      prepareMarkazRosterReplacement(db, input, { ...map, schoolCode: "WRONG" }),
    ).toThrow("identity");
    expect(() => prepareMarkazRosterReplacement(db, input, { ...map, halqahClassIds: {} })).toThrow(
      "all four",
    );
    expect(() =>
      prepareMarkazRosterReplacement(db, input, {
        ...map,
        halqahClassIds: Object.fromEntries(p.halaqat.map((c) => [c.id, "old-0"])),
      }),
    ).toThrow("Duplicate");
    db.students[0]!.programmeClasses["prog-main"] = "nursery";
    expect(() => prepareMarkazRosterReplacement(db, input, map)).toThrow("dependent records");
  });
  it("refuses unreviewed financial destruction, published/locked results, missing or ambiguous teacher accounts", () => {
    const { db, map } = fixture();
    db.payments = [
      {
        id: "pay",
        receiptNumber: "TEST",
        studentId: "old-student-0",
        session: "2026/2027",
        term: "First Term",
        invoiceProgrammeId: "combined",
        amount: 100,
        method: "Cash",
        confirmationStatus: "Confirmed",
        reference: "TEST",
        date: "",
        recordedBy: "",
      },
    ];
    expect(() => prepareMarkazRosterReplacement(db, input, map)).toThrow("financial records");
    db.payments = [];
    db.termLocks = [
      { id: "lock", session: "2026/2027", term: "First Term", isLocked: false, isPublished: true },
    ];
    expect(() => prepareMarkazRosterReplacement(db, input, map)).toThrow("locked or published");
    db.termLocks = [];
    const staff = db.staff[0]!;
    db.staff = [];
    expect(() => prepareMarkazRosterReplacement(db, input, map)).toThrow("Muhammad Anwar Umar");
    db.staff = [staff, { ...staff, id: "duplicate" }];
    expect(() => prepareMarkazRosterReplacement(db, input, map)).toThrow("Exactly one");
  });
  it("rejects score-row shifts, invented marks and unclean remaining Halqah names", () => {
    const { db, map } = fixture();
    const shifted = structuredClone(p);
    shifted.scores[0]!.classId = p.halaqat[1]!.id;
    expect(() => validateMarkazReplacement(shifted)).toThrow("attached");
    const invalid = structuredClone(p);
    invalid.scores[0]!.scores["ca1"] = 21;
    expect(() => validateMarkazReplacement(invalid)).toThrow();
    db.classes.find((c) => c.id === "female")!.name = "Abbreviated female group";
    expect(() => prepareMarkazRosterReplacement(db, input, map)).toThrow(
      "female titles cannot be invented",
    );
    expect(
      prepareMarkazRosterReplacement(db, input, {
        ...map,
        otherHalqahTitles: { female: "Halqah Al-Imam Hafs 'an 'Asim (Females)" },
      }).snapshot.classes.find((c) => c.id === "female")?.name,
    ).toContain("(Females)");
  });
  it("offline CLI dry-runs, requires confirmation, writes only a new importable file and verifies export checksums", () => {
    mkdirSync(".cache", { recursive: true });
    const tmp = mkdtempSync(".cache/markaz-replace-test-");
    try {
      const { db, map } = fixture();
      const backup = `${tmp}/backup.json`,
        mapping = `${tmp}/map.json`,
        output = `${tmp}/next.json`;
      const envelope = buildBackupEnvelope(db);
      writeFileSync(backup, JSON.stringify(envelope));
      writeFileSync(mapping, JSON.stringify(map));
      const args = ["scripts/prepare-markaz-replacement.ts", "--backup", backup, "--map", mapping];
      expect(execFileSync(process.execPath, args, { encoding: "utf8" })).toContain("DRY RUN");
      expect(existsSync(output)).toBe(false);
      expect(() =>
        execFileSync(process.execPath, [...args, "--output", output], { stdio: "pipe" }),
      ).toThrow();
      execFileSync(process.execPath, [...args, "--output", output, "--confirm-replacement"], {
        stdio: "pipe",
      });
      expect(parseAndValidateBackupJson(readFileSync(output, "utf8")).ok).toBe(true);
      expect(() =>
        execFileSync(process.execPath, [...args, "--output", output, "--confirm-replacement"], {
          stdio: "pipe",
        }),
      ).toThrow();
      envelope.checksum = "BROKEN";
      writeFileSync(backup, JSON.stringify(envelope));
      expect(() => execFileSync(process.execPath, args, { stdio: "pipe" })).toThrow();
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
