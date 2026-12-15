// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { broadsheetIssues, toValidatedBroadsheetScores } from "@/services/halqahBroadsheetIntake";
import type { HalqahBroadsheetIntake } from "@/types/halqahBroadsheet";
const dir = "docs/broadsheets/2026-2027-first-term/qaloon-males/";
const batch: HalqahBroadsheetIntake = JSON.parse(readFileSync(dir + "broadsheet.json", "utf8"));
const byName = (name: string) => batch.students.find((s) => s.fullName === name)!;
const mark = (name: string, subjectId: string) =>
  batch.scoreRecords.find((r) => r.studentId === byName(name).id && r.subjectId === subjectId)!
    .scores;

describe("Qaloon males First Term 2026/2027 intake", () => {
  it("packages exactly the 24 current learners, six subjects and scoped replacement identity", () => {
    expect(batch.halqah.name).toBe("Al-Imam Qaloon 'an Nafi' (Males)");
    expect(batch.teacherName).toBe("Abdullahi Muhammad Rabi'u");
    expect(batch.session).toBe("2026/2027");
    expect(batch.term).toBe("First Term");
    expect(batch.students).toHaveLength(24);
    expect(batch.scoreRecords).toHaveLength(144);
    expect(batch.subjects).toHaveLength(6);
    expect(new Set(batch.students.map((s) => s.id)).size).toBe(24);
    expect(new Set(batch.scoreRecords.map((r) => r.id)).size).toBe(144);
    expect(batch.students[0]?.fullName).toBe("Abdullahi Yakub");
    expect(batch.students[23]?.fullName).toBe("Abubakar Nasir Abubakar");
    expect(batch.replacement).toEqual({
      mode: "replace-only-this-halqah-roster",
      transferHalqahId: "mks-2026-males-qaloon",
      matchOldLearnersByName: false,
      preserveOtherHalaqat: true,
      requiresReviewedExistingClassId: true,
    });
    expect(batch.students.every((s) => s.id.startsWith("mks-fresh-2026-qaloon-"))).toBe(true);
    expect(
      execFileSync(process.execPath, ["scripts/compile-qaloon-broadsheet.mjs", "--check"], {
        encoding: "utf8",
      }),
    ).toContain(
      "24 learners, 144 nullable score records, 223 null marks, 0 blocking source issues",
    );
  });
  it("keeps all 432 source cells, exact learner names, class labels and absence summaries on the same row", () => {
    const source = readFileSync(dir + "source.tsv", "utf8")
      .trimEnd()
      .split("\n")
      .slice(1);
    expect(source).toHaveLength(24);
    let nulls = 0,
      numeric = 0;
    source.forEach((line, i) => {
      const [name, className, absent, ...triples] = line.split("\t");
      const student = batch.students[i]!;
      expect(student.fullName).toBe(name);
      expect(
        batch.conventionalClasses.find(
          (c) => c.id === student.programmeClasses["prog-1793617344714"],
        )?.name,
      ).toBe(className);
      expect(batch.attendanceSummaries[i]).toEqual({
        studentId: student.id,
        session: "2026/2027",
        term: "First Term",
        daysAbsent: Number(absent),
      });
      expect(triples).toHaveLength(6);
      triples.forEach((triple, j) => {
        const record = batch.scoreRecords[i * 6 + j]!;
        expect(record.studentId).toBe(student.id);
        expect(record.subjectId).toBe(batch.subjects[j]?.id);
        expect(record.classId).toBe(student.programmeClasses[record.programmeId]);
        expect(record.session).toBe("2026/2027");
        expect(record.term).toBe("First Term");
        expect(Object.keys(record.scores)).toEqual(["ca1", "ca2", "exam"]);
        triple.split(",").forEach((cell, k) => {
          expect(record.scores[(["ca1", "ca2", "exam"] as const)[k]!]).toBe(
            cell === "null" ? null : Number(cell),
          );
          if (cell === "null") nulls++;
          else numeric++;
        });
      });
    });
    expect(nulls).toBe(223);
    expect(numeric).toBe(209);
  });
  it("preserves all 216 missing conventional marks and the seven missing religious marks without shifting rows", () => {
    const conventional = batch.scoreRecords.filter((r) => r.programmeId === "prog-1793617344714");
    expect(conventional).toHaveLength(72);
    conventional.forEach((r) => expect(r.scores).toEqual({ ca1: null, ca2: null, exam: null }));
    expect(mark("Abdulkarim Muktar", "sub-mks-1")).toEqual({ ca1: null, ca2: 15.5, exam: 37 });
    expect(mark("Abdullahi Sani Abdulqadir", "sub-mks-2")).toEqual({
      ca1: null,
      ca2: null,
      exam: null,
    });
    expect(mark("Muhammad Nasir Abubakar", "sub-mks-2")).toEqual({ ca1: 18, ca2: 18, exam: 52 });
    expect(mark("Abubakar Nasir Abubakar", "sub-mks-2")).toEqual({
      ca1: null,
      ca2: null,
      exam: null,
    });
    expect(mark("Abdullahi Yakub", "sub-mks-2").exam).toBe(45.5);
    expect(mark("Abdullahi Muhammad Sani", "sub-mks-2").exam).toBe(58);
    expect(mark("Muhammad Nasir Abubakar", "sub-mks-1").ca2).toBe(18.5);
  });
  it("retains Basic 5 and Basic 4 exactly without guessing arms or daily attendance", () => {
    const counts = Object.fromEntries(
      batch.conventionalClasses.map((c) => [
        c.name,
        batch.students.filter((s) => s.programmeClasses[c.programmeId] === c.id).length,
      ]),
    );
    expect(counts).toEqual({
      "JSS 3": 2,
      "JSS 2": 2,
      "JSS 1": 4,
      "Basic 5": 13,
      "Basic 4": 1,
      "Basic 4D": 2,
    });
    expect(batch.attendanceSummaries).toHaveLength(24);
    expect(batch.attendanceSummaries.every((a) => a.daysAbsent === 0)).toBe(true);
    expect(Object.hasOwn(batch, "attendance")).toBe(false);
    expect(
      batch.students.every(
        (s) => s.parentPhone === "" && s.bloodGroup === "" && s.admissionDate === "",
      ),
    ).toBe(true);
  });
  it("has no out-of-range source marks but still requires real workspace IDs before import", () => {
    expect(broadsheetIssues(batch)).toEqual([]);
    expect(batch.validation.issues).toEqual([]);
    expect(batch.validation.status).toBe("ready-for-id-mapping");
    expect(batch.validation.importReady).toBe(false);
    expect(() => toValidatedBroadsheetScores(batch, { classIds: {}, subjectIds: {} })).toThrow(
      "actual saved",
    );
    const converted = toValidatedBroadsheetScores(batch, {
      classIds: Object.fromEntries(
        [batch.halqah, ...batch.conventionalClasses].map((c) => [c.id, `test-saved-${c.id}`]),
      ),
      subjectIds: Object.fromEntries(batch.subjects.map((s) => [s.id, `test-saved-${s.id}`])),
    });
    expect(converted).toHaveLength(144);
    expect(
      converted.find(
        (r) =>
          r.studentId === byName("Abdulkarim Muktar").id && r.subjectId === "test-saved-sub-mks-1",
      )?.scores,
    ).toEqual({ ca2: 15.5, exam: 37 });
    expect(
      converted
        .filter((r) => r.programmeId === "prog-1793617344714")
        .every((r) => Object.keys(r.scores).length === 0),
    ).toBe(true);
    expect(mark("Abdulkarim Muktar", "sub-mks-1").ca1).toBeNull();
  });
  it("does not alter or mix in the prior Warsh cohort or its unresolved source issues", () => {
    const warsh: HalqahBroadsheetIntake = JSON.parse(
      readFileSync("docs/broadsheets/2026-2027-first-term/warsh-males/broadsheet.json", "utf8"),
    );
    expect(batch.students.some((s) => warsh.students.some((w) => w.id === s.id))).toBe(false);
    expect(warsh.validation.status).toBe("blocked-needs-correction");
    expect(warsh.validation.issues).toHaveLength(2);
    expect(
      execFileSync(process.execPath, ["scripts/compile-warsh-broadsheet.mjs", "--check"], {
        encoding: "utf8",
      }),
    ).toContain("2 blocking source issues");
  });
});
