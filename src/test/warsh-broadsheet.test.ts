// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { broadsheetIssues, toValidatedBroadsheetScores } from "@/services/halqahBroadsheetIntake";
import type { HalqahBroadsheetIntake } from "@/types/halqahBroadsheet";
const dir = "docs/broadsheets/2026-2027-first-term/warsh-males/";
const batch: HalqahBroadsheetIntake = JSON.parse(readFileSync(dir + "broadsheet.json", "utf8"));

describe("Warsh males First Term 2026/2027 intake", () => {
  it("ships only the 19 fresh supplied learners, 114 score records and 19 term absence summaries", () => {
    expect(batch.halqah.name).toBe("Al-Imam Warsh 'an Nafi' (Males)");
    expect(batch.teacherName).toBe("Nasir Salisu");
    expect(batch.students).toHaveLength(19);
    expect(batch.scoreRecords).toHaveLength(114);
    expect(batch.attendanceSummaries).toHaveLength(19);
    expect(new Set(batch.students.map((s) => s.id)).size).toBe(19);
    expect(
      batch.students.filter(
        (s) => s.programmeClasses["prog-1793617344714"] === "mks-conv-basic-5d",
      ),
    ).toHaveLength(17);
    expect(
      batch.students.filter(
        (s) => s.programmeClasses["prog-1793617344714"] === "mks-conv-basic-5g",
      ),
    ).toHaveLength(2);
    expect(batch.replacement).toEqual({
      mode: "replace-only-this-halqah-roster",
      transferHalqahId: batch.halqah.id,
      matchOldLearnersByName: false,
      preserveOtherHalaqat: true,
      requiresReviewedExistingClassId: true,
    });
    expect(
      execFileSync(process.execPath, ["scripts/compile-warsh-broadsheet.mjs", "--check"], {
        encoding: "utf8",
      }),
    ).toContain("2 blocking source issues");
  });
  it("keeps all 342 score cells, classes and absence values on the exact source learner row", () => {
    const source = readFileSync(dir + "source.tsv", "utf8")
      .trimEnd()
      .split("\n")
      .slice(1);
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
      triples.forEach((triple, j) => {
        const record = batch.scoreRecords[i * 6 + j]!;
        expect(record.studentId).toBe(student.id);
        expect(record.subjectId).toBe(batch.subjects[j]?.id);
        expect(record.classId).toBe(student.programmeClasses[record.programmeId]);
        expect(record.session).toBe("2026/2027");
        expect(record.term).toBe("First Term");
        triple
          .split(",")
          .forEach((cell, k) =>
            expect(record.scores[(["ca1", "ca2", "exam"] as const)[k]!]).toBe(
              cell === "null" ? null : Number(cell),
            ),
          );
      });
    });
  });
  it("preserves both supplied English CA1 25s as blocking issues rather than guessing a correction or widening the scale", () => {
    expect(
      broadsheetIssues(batch).map((i) => [i.fullName, i.component, i.suppliedValue, i.maximum]),
    ).toEqual([
      ["Mukhtar Ibrahim", "ca1", 25, 20],
      ["Anas Ismail", "ca1", 25, 20],
    ]);
    expect(batch.validation.issues).toEqual(broadsheetIssues(batch));
    expect(batch.validation.status).toBe("blocked-needs-correction");
    expect(batch.validation.importReady).toBe(false);
    expect(() => toValidatedBroadsheetScores(batch, { classIds: {}, subjectIds: {} })).toThrow(
      "out-of-range",
    );
  });
  it("retains Khalid's explicit nulls and decimal marks, with no fabricated daily attendance or identity data", () => {
    const khalid = batch.students.find((s) => s.fullName === "Khalid Bashir")!;
    expect(
      batch.scoreRecords.find((r) => r.studentId === khalid.id && r.subjectId === "sub-mks-1")
        ?.scores,
    ).toEqual({ ca1: null, ca2: null, exam: 52 });
    expect(
      batch.scoreRecords.flatMap((r) => Object.values(r.scores)).filter((v) => v === null),
    ).toHaveLength(2);
    expect(batch.scoreRecords[0]?.scores.exam).toBe(55.2);
    expect(batch.scoreRecords[2]?.scores.ca2).toBe(14.6);
    expect(
      batch.students.every(
        (s) => s.admissionDate === "" && s.bloodGroup === "" && s.parentPhone === "",
      ),
    ).toBe(true);
    expect(Object.hasOwn(batch, "attendance")).toBe(false);
  });
  it("requires real bindings after a hypothetical reviewed correction; nulls become absent native keys, not zero", () => {
    // Test fixture ONLY. These replacements are NOT changes to the supplied production intake.
    const fixture = structuredClone(batch);
    fixture.scoreRecords[3]!.scores.ca1 = 20;
    fixture.scoreRecords[8 * 6 + 3]!.scores.ca1 = 20;
    expect(() => toValidatedBroadsheetScores(fixture, { classIds: {}, subjectIds: {} })).toThrow(
      "actual saved",
    );
    const records = toValidatedBroadsheetScores(fixture, {
      classIds: Object.fromEntries(
        [batch.halqah, ...batch.conventionalClasses].map((c) => [c.id, `saved-${c.id}`]),
      ),
      subjectIds: Object.fromEntries(batch.subjects.map((s) => [s.id, `saved-${s.id}`])),
    });
    const khalid = records.find(
      (r) => r.studentId === batch.students[11]?.id && r.subjectId === "saved-sub-mks-1",
    );
    expect(khalid?.scores).toEqual({ exam: 52 });
    expect(records[0]?.classId).toBe(`saved-${batch.halqah.id}`);
    expect(records[3]?.classId).toBe("saved-mks-conv-basic-5d");
    expect(batch.scoreRecords[3]?.scores.ca1).toBe(25);
  });
});
