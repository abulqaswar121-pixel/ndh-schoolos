import { describe, expect, it } from "vitest";
import { computeStudentAttendanceSummary } from "@/services/calculations";

const base = { studentId: "s1", session: "2026/2027", term: "First Term", configuredDaysOpened: 60 };

describe("paper-register term absences", () => {
  it("uses the register total when no daily attendance was marked", () => {
    const sum = computeStudentAttendanceSummary({
      ...base,
      attendance: [],
      student: { termAbsences: { "2026/2027__First Term": 12 } },
    });
    expect(sum.daysAbsent).toBe(12);
    expect(sum.daysPresent).toBe(48);
    expect(sum.ratePercent).toBe(80);
  });

  it("prefers daily attendance once it exists for the term", () => {
    const sum = computeStudentAttendanceSummary({
      ...base,
      attendance: [
        {
          id: "a1",
          date: "2026-11-02",
          session: "2026/2027",
          term: "First Term",
          programmeId: "prog-main",
          classId: "c1",
          studentId: "s1",
          status: "Absent",
        },
      ],
      student: { termAbsences: { "2026/2027__First Term": 12 } },
    });
    expect(sum.daysAbsent).toBe(1);
  });

  it("ignores a register total from another term", () => {
    const sum = computeStudentAttendanceSummary({
      ...base,
      attendance: [],
      student: { termAbsences: { "2025/2026__First Term": 12 } },
    });
    expect(sum.daysAbsent).toBe(0);
  });
});
