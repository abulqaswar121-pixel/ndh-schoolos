/** Portable row format. Omitted marks are blank, not zero; no student IDs are inferred. */
export interface HalqahImportRecord {
  halqahName: string;
  fullName: string;
  conventionalClass?: string;
  scores: {
    quran?: { ca1?: number; ca2?: number; exam?: number };
    arabiyyah?: { ca1?: number; ca2?: number; exam?: number };
    tahdhib?: { ca1?: number; ca2?: number; exam?: number };
  };
}

export const HALQAH_IMPORT_SUBJECT_IDS = {
  quran: "sub-mks-1",
  arabiyyah: "sub-mks-2",
  tahdhib: "sub-mks-3",
} as const;

export const HALQAH_IMPORT_MAXIMA = { ca1: 20, ca2: 20, exam: 60 } as const;
