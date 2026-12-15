import type { ClassGroup, ScoreRecord, Student, Subject } from "./school";

/** Transfer format only: application ScoreRecord stays numeric with omitted blank keys. */
export interface NullableBroadsheetScoreRecord extends Omit<ScoreRecord, "scores"> {
  scores: { ca1: number | null; ca2: number | null; exam: number | null };
}
export interface BroadsheetIssue {
  studentId: string;
  fullName: string;
  subjectId: string;
  component: "ca1" | "ca2" | "exam";
  suppliedValue: number;
  maximum: number;
  code: "OUT_OF_RANGE";
}
export interface HalqahBroadsheetIntake {
  format: "ndh-halqah-broadsheet-intake-v1";
  session: string;
  term: string;
  halqah: ClassGroup;
  teacherName: string;
  conventionalClasses: ClassGroup[];
  subjects: Subject[];
  students: Student[];
  attendanceSummaries: { studentId: string; session: string; term: string; daysAbsent: number }[];
  scoreRecords: NullableBroadsheetScoreRecord[];
  replacement: {
    mode: "replace-only-this-halqah-roster";
    transferHalqahId: string;
    matchOldLearnersByName: false;
    preserveOtherHalaqat: true;
    requiresReviewedExistingClassId: true;
  };
  validation: {
    status: "ready-for-id-mapping" | "blocked-needs-correction";
    importReady: boolean;
    issues: BroadsheetIssue[];
  };
}
