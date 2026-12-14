// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { HalqahImportRecord } from "@/types/halqahImport";
import { HALQAH_IMPORT_SUBJECT_IDS, HALQAH_IMPORT_MAXIMA } from "@/types/halqahImport";
const root = "docs/integrations/markazus-salaf-2026-first-term/";
const rows: HalqahImportRecord[] = JSON.parse(readFileSync(root + "halqah-import.json", "utf8"));
const row = (name: string, group?: string) =>
  rows.find((r) => r.fullName === name && (!group || r.halqahName.includes(group)))!;

describe("First Term 2026/2027 same-row roster package", () => {
  it("packages only the four supplied Halaqat, without pretending two missing rosters exist", () => {
    expect(rows).toHaveLength(86);
    expect(
      Object.values(
        rows.reduce<Record<string, number>>((counts, r) => {
          counts[r.halqahName] = (counts[r.halqahName] ?? 0) + 1;
          return counts;
        }, {}),
      ),
    ).toEqual([24, 22, 25, 15]);
    expect(
      execFileSync(process.execPath, ["scripts/compile-markaz-halqah-roster.mjs", "--check"], {
        encoding: "utf8",
      }),
    ).toContain("Verified 86 same-row learners");
  });
  it("matches every learner and each mark to its exact source row and column", () => {
    const source = readFileSync(root + "roster-source.tsv", "utf8")
      .trimEnd()
      .split("\n")
      .slice(1);
    source.forEach((line, index) => {
      const [, fullName, conventionalClass, ...scores] = line.split("\t");
      const record = rows[index]!;
      expect(record.fullName).toBe(fullName);
      expect(record.conventionalClass).toBe(conventionalClass || undefined);
      (["quran", "arabiyyah", "tahdhib"] as const).forEach((subject, subjectIndex) => {
        const marks = scores[subjectIndex]!.split(",");
        (["ca1", "ca2", "exam"] as const).forEach((field, i) => {
          const expected = marks[i] === "-" ? undefined : Number(marks[i]);
          expect(record.scores[subject]?.[field]).toBe(expected);
          if (expected !== undefined) {
            expect(expected).toBeGreaterThanOrEqual(0);
            expect(expected).toBeLessThanOrEqual(HALQAH_IMPORT_MAXIMA[field]);
          }
        });
      });
    });
  });
  it("preserves blanks, genuine zeroes, fractional marks and distinct duplicate-name learners", () => {
    expect(row("Fauzan Muhammad").scores.quran).toEqual({ exam: 42 });
    expect(row("Hassan Malam Umar").scores.quran).toEqual({ ca1: 16 });
    expect(row("Rabi'u Sani").scores.tahdhib).toEqual({});
    expect(row("Umar Shaikhu").scores.arabiyyah?.ca1).toBe(0);
    expect(row("Imran Mukhtar").scores.arabiyyah).toEqual({ ca1: 17, ca2: 16.5, exam: 37.5 });
    expect(row("Usman Umar").scores.arabiyyah).toEqual({ ca1: 12, ca2: 16.5, exam: 25.5 });
    expect(row("Aliyu Shehu (1)").scores.quran?.ca1).toBe(16.5);
    expect(row("Aliyu Shehu (2)").scores.quran?.ca1).toBe(11);
    expect(rows.filter((r) => r.fullName === "Ahmad Shehu")).toHaveLength(2);
    expect(row("Ahmad Shehu", "Qunbul").conventionalClass).toBe("Basic 5D");
    expect(row("Ahmad Shehu", "Al-Bazzi").conventionalClass).toBe("Basic 5G");
    expect(HALQAH_IMPORT_SUBJECT_IDS).toEqual({
      quran: "sub-mks-1",
      arabiyyah: "sub-mks-2",
      tahdhib: "sub-mks-3",
    });
  });
});
