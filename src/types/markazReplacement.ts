import type {
  ClassGroup,
  SchoolProgramme,
  ScoreComponentConfig,
  ScoreRecord,
  Student,
  Subject,
} from "./school";

/** Private transfer package; NOT a full school snapshot and never a production seed. */
export interface MarkazReplacementPackage {
  format: "ndh-markaz-roster-replacement-v1";
  session: "2026/2027";
  term: "First Term";
  programmes: SchoolProgramme[];
  halqahNames: string[];
  halaqat: ClassGroup[];
  conventionalClasses: ClassGroup[];
  subjects: Subject[];
  gradingComponents: ScoreComponentConfig[];
  teacherAssignments: { classId: string; staffName: string }[];
  students: Student[];
  scores: ScoreRecord[];
}

export interface MarkazReplacementMap {
  /** Both must match the private export; no school is chosen by a name guess. */
  schoolName: string;
  schoolCode: string;
  /** Every incoming Halqah ID must map to an existing prog-main ID, or explicit null to create. */
  halqahClassIds: Record<string, string | null>;
  /** Only empty, unreferenced non-Halqah entries can be removed by the offline tool. */
  removeEmptyHalqahClassIds?: string[];
  /** Exact, administrator-supplied titles for other existing groups (e.g. females); no invented titles. */
  otherHalqahTitles?: Record<string, string>;
}
