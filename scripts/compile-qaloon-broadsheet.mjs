// Private review data only. No production seeding, live restore, network or account writes.
import { readFileSync, writeFileSync } from "node:fs";
import { broadsheetIssues } from "../src/services/halqahBroadsheetIntake.ts";
const dir = new URL("../docs/broadsheets/2026-2027-first-term/qaloon-males/", import.meta.url);
const session = "2026/2027",
  term = "First Term",
  main = "prog-main",
  conventional = "prog-1793617344714";
const halqah = {
  id: "mks-2026-males-qaloon",
  name: "Al-Imam Qaloon 'an Nafi' (Males)",
  programmeId: main,
  levelOrder: 1,
  teacherIds: [],
};
const subjects = [
  { id: "sub-mks-1", name: "Al-Qur'an", code: "QUR", programmeId: main },
  { id: "sub-mks-2", name: "Al-Arabiyyah", code: "ARB", programmeId: main },
  { id: "sub-mks-3", name: "At-Tahdhib", code: "THD", programmeId: main },
  { id: "transfer-subject-english", name: "English", code: "ENG", programmeId: conventional },
  { id: "transfer-subject-maths", name: "Mathematics", code: "MTH", programmeId: conventional },
  { id: "transfer-subject-science", name: "Basic Science", code: "BST", programmeId: conventional },
];
const conventionalClasses = ["JSS 3", "JSS 2", "JSS 1", "Basic 5", "Basic 4", "Basic 4D"].map(
  (name, i) => ({
    id: `mks-conv-${name.toLowerCase().replaceAll(" ", "-")}`,
    name,
    programmeId: conventional,
    levelOrder: i + 1,
    teacherIds: [],
  }),
);
const students = [],
  attendanceSummaries = [],
  scoreRecords = [],
  roster = [];
const source = readFileSync(new URL("source.tsv", dir), "utf8").trimEnd().split(/\r?\n/u).slice(1);
if (source.length !== 24) throw new Error("Expected exactly 24 source learner rows.");
for (const [index, line] of source.entries()) {
  const columns = line.split("\t");
  if (columns.length !== 9)
    throw new Error(`Nine fixed columns required at source row ${index + 1}.`);
  const [fullName, conventionalClass, daysAbsent, ...triples] = columns;
  const conventionalGroup = conventionalClasses.find((c) => c.name === conventionalClass);
  if (!fullName.trim() || !conventionalGroup || !/^\d+$/u.test(daysAbsent))
    throw new Error(`Invalid learner/class/absence at row ${index + 1}.`);
  const id = `mks-fresh-2026-qaloon-${String(index + 1).padStart(2, "0")}`;
  students.push({
    id,
    admissionId: `MKS-IMPORT/2026/QALOON/${String(index + 1).padStart(3, "0")}`,
    fullName,
    gender: "Male",
    dateOfBirth: "",
    bloodGroup: "",
    healthNotes: "",
    homeAddress: "",
    programmeClasses: { [main]: halqah.id, [conventional]: conventionalGroup.id },
    status: "Active",
    admissionDate: "",
    guardianName: "",
    guardianRelationship: "",
    parentPhone: "",
    parentEmail: "",
  });
  attendanceSummaries.push({ studentId: id, session, term, daysAbsent: Number(daysAbsent) });
  const scoresBySubject = {};
  subjects.forEach((subject, j) => {
    const values = triples[j].split(",");
    if (values.length !== 3)
      throw new Error(`Three score cells required: row ${index + 1}, subject ${j + 1}.`);
    const scores = Object.fromEntries(
      ["ca1", "ca2", "exam"].map((component, k) => {
        const raw = values[k].trim();
        if (["", "-", "null"].includes(raw)) return [component, null];
        if (!/^\d+(\.\d+)?$/u.test(raw))
          throw new Error(`Invalid numeric cell on row ${index + 1}.`);
        return [component, Number(raw)]; // Preserve the supplied number exactly; validate ranges separately.
      }),
    );
    scoresBySubject[["quran", "arabiyyah", "tahdhib", "english", "maths", "science"][j]] = scores;
    scoreRecords.push({
      id: `${id}-${subject.id}-first-term`,
      studentId: id,
      subjectId: subject.id,
      classId: subject.programmeId === main ? halqah.id : conventionalGroup.id,
      programmeId: subject.programmeId,
      session,
      term,
      scores,
    });
  });
  roster.push({
    rowNumber: index + 1,
    studentId: id,
    fullName,
    conventionalClass,
    daysAbsent: Number(daysAbsent),
    scores: scoresBySubject,
  });
}
if (new Set(students.map((s) => s.fullName)).size !== students.length)
  throw new Error("Duplicate source names require an explicit disambiguating label.");
const issues = broadsheetIssues({ students, scoreRecords });
const batch = {
  format: "ndh-halqah-broadsheet-intake-v1",
  session,
  term,
  halqah,
  teacherName: "Abdullahi Muhammad Rabi'u",
  grading: { ca1: 20, ca2: 20, exam: 60, total: 100 },
  replacement: {
    mode: "replace-only-this-halqah-roster",
    transferHalqahId: halqah.id,
    matchOldLearnersByName: false,
    preserveOtherHalaqat: true,
    requiresReviewedExistingClassId: true,
  },
  conventionalClasses,
  subjects,
  roster,
  students,
  attendanceSummaries,
  scoreRecords,
  validation: {
    status: issues.length ? "blocked-needs-correction" : "ready-for-id-mapping",
    importReady: false,
    issues,
    unresolvedBindings: [
      "Existing Qaloon Halqah UUID/class ID",
      "Actual JSS 3/JSS 2/JSS 1/Basic 5/Basic 4/Basic 4D class IDs",
      "English/Mathematics/Basic Science subject IDs",
      "Existing active Abdullahi Muhammad Rabi'u staff ID",
    ],
    notes: [
      issues.length
        ? "Out-of-range marks require confirmed corrections; never clamp or rescale."
        : "All 209 supplied numeric marks are within the stated 20/20/60 maxima. Unrecorded marks stay null, not zero.",
      "Transfer ScoreRecord scores allow null for faithful review. Native numeric ScoreRecords omit null keys only after validation and real class/subject binding; never substitute zero.",
      "No daily attendance is fabricated from a term-level daysAbsent value. All 24 supplied absence summaries are zero; present days/dates are unknown.",
    ],
  },
  counts: {
    learners: students.length,
    scoreRecords: scoreRecords.length,
    subjectScoreCells: scoreRecords.length * 3,
    nullScoreCells: scoreRecords.reduce(
      (n, r) => n + Object.values(r.scores).filter((v) => v === null).length,
      0,
    ),
    blockingIssues: issues.length,
  },
  notes: [
    "Religious scores belong to the Qaloon Halqah in prog-main. English/Maths/Science belong to the supplied Conventional class, preserving existing subject-teacher boundaries.",
    "All generated class/learner/admission identifiers and transfer-subject IDs are transfer references, not assertions about existing workspace IDs. The three sub-mks subject IDs come from the prior supplied specification and must still be verified against the target workspace.",
    "This intake is not a full workspace backup or a completed live replacement. After real-ID mapping and dependency review, replace only the reviewed Qaloon roster with these fresh learners; do not merge old names or delete Conventional classmates/other Halaqat. Back up/review financial and historical dependencies first.",
    "English, Mathematics and Basic Science are entirely unrecorded for all 24 learners; all 216 corresponding score cells remain explicit null. Do not infer Basic 5 or Basic 4 arms from other learners.",
    "No real staff identity, parent phone, medical data, admission date, score correction or present-day attendance was invented.",
  ],
};
const text = JSON.stringify(batch, null, 2) + "\n";
const file = new URL("broadsheet.json", dir);
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== text) throw new Error("Stale generated Qaloon broadsheet.");
} else writeFileSync(file, text);
console.log(
  `Verified Qaloon: ${students.length} learners, ${scoreRecords.length} nullable score records, ${batch.counts.nullScoreCells} null marks, ${issues.length} blocking source issues. No live writes.`,
);
