// Build private, same-row replacement data. This script never opens a database or network connection.
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../docs/integrations/markazus-salaf-2026-replacement/", import.meta.url);
const groups = [
  ["Al-Bazzi", "al-bazzi", "Halqah Al-Imam Al-Bazzi 'an Ibn Kathir (Males)", 15],
  ["Hisham", "hisham", "Halqah Al-Imam Hisham 'an Ibn 'Amir (Males)", 25],
  ["As-Susi", "as-susi", "Halqah Al-Imam As-Susi 'an Abi 'Amr (Males)", 22],
  ["Qunbul", "qunbul", "Halqah Al-Imam Qunbul 'an Ibn Kathir (Males)", 24],
];
const main = "prog-main",
  conventional = "prog-1793617344714";
const subjects = [
  { id: "sub-mks-1", name: "Al-Qur'an", code: "QUR", programmeId: main },
  { id: "sub-mks-2", name: "Al-Arabiyyah", code: "ARB", programmeId: main },
  { id: "sub-mks-3", name: "At-Tahdhib", code: "THD", programmeId: main },
];
const students = [],
  scores = [],
  sourceRows = [],
  conventionalClasses = [];
const counts = new Map(groups.map(([key]) => [key, 0]));
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const lines = readFileSync(new URL("roster-source.tsv", dir), "utf8")
  .trimEnd()
  .split(/\r?\n/u)
  .slice(1);
for (const [index, line] of lines.entries()) {
  const cells = line.split("\t");
  if (cells.length !== 6) throw new Error(`Source line ${index + 2} needs six cells.`);
  const [key, fullName, conventionalClass, ...triples] = cells;
  const group = groups.find((g) => g[0] === key);
  if (!group || !fullName.trim())
    throw new Error(`Unknown group/name at source line ${index + 2}.`);
  const rowNumber = counts.get(key) + 1;
  counts.set(key, rowNumber);
  const classId = `mks-2026-males-${group[1]}`;
  const studentId = `mks-fresh-2026-${group[1]}-${String(rowNumber).padStart(2, "0")}`;
  const programmeClasses = { [main]: classId };
  if (conventionalClass) {
    const id = `mks-conv-${slug(conventionalClass)}`;
    programmeClasses[conventional] = id;
    if (!conventionalClasses.some((c) => c.id === id))
      conventionalClasses.push({
        id,
        name: conventionalClass,
        programmeId: conventional,
        levelOrder: conventionalClasses.length + 1,
        teacherIds: [],
      });
  }
  students.push({
    id: studentId,
    admissionId: `MKS-IMPORT/2026/${group[1].toUpperCase()}/${String(rowNumber).padStart(3, "0")}`,
    fullName,
    gender: "Male",
    dateOfBirth: "",
    bloodGroup: "",
    healthNotes: "",
    homeAddress: "",
    programmeClasses,
    status: "Active",
    admissionDate: "",
    guardianName: "",
    guardianRelationship: "",
    parentPhone: "",
    parentEmail: "",
  });
  const subjectMarks = {};
  subjects.forEach((subject, subjectIndex) => {
    const cells = triples[subjectIndex].split(",");
    if (cells.length !== 3) throw new Error(`Three marks required at line ${index + 2}.`);
    const marks = {};
    ["ca1", "ca2", "exam"].forEach((field, markIndex) => {
      const raw = cells[markIndex].trim();
      if (raw === "-") return;
      const max = field === "exam" ? 60 : 20;
      if (!/^\d+(\.\d+)?$/u.test(raw) || Number(raw) > max)
        throw new Error(`Invalid mark: line ${index + 2}, ${subject.id}, ${field}`);
      marks[field] = Number(raw);
    });
    subjectMarks[subject.id] = marks;
    scores.push({
      id: `${studentId}-${subject.id}-first-term`,
      studentId,
      subjectId: subject.id,
      classId,
      programmeId: main,
      session: "2026/2027",
      term: "First Term",
      scores: marks,
    });
  });
  sourceRows.push({
    halqahId: classId,
    rowNumber,
    studentId,
    fullName,
    ...(conventionalClass ? { conventionalClass } : {}),
    subjectMarks,
  });
}
for (const [key, , , count] of groups)
  if (counts.get(key) !== count) throw new Error(`Wrong learner count: ${key}`);
const halaqat = groups.map(([, key, name], index) => ({
  id: `mks-2026-males-${key}`,
  name,
  programmeId: main,
  levelOrder: index + 1,
  teacherIds: [],
}));
const data = {
  format: "ndh-markaz-roster-replacement-v1",
  session: "2026/2027",
  term: "First Term",
  replacementPolicy: {
    mode: "replace-target-halqah-rosters",
    mergeOldLearners: false,
    matchOldLearnersByName: false,
    preserveUntargetedHalaqat: true,
    preserveArabicFusul: true,
    requireReviewedClassIdMap: true,
  },
  programmes: [
    { id: main, name: "Halqah Programme", groupLabel: "Halqah" },
    { id: conventional, name: "Conventional Programme", groupLabel: "Class" },
    { id: "prog-arabic", name: "Arabic Fusul", groupLabel: "Fasl", includeInReports: false },
  ],
  halqahNames: halaqat.map((c) => c.name),
  femaleHalqahNames: [],
  missingInput: [
    "Female Halqah titles/rosters were not supplied; leave existing female groups intact. Arabic Fusul data will be supplied later.",
  ],
  halaqat,
  conventionalClasses,
  subjects,
  gradingComponents: [
    { id: "ca1", label: "CA 1", maxScore: 20 },
    { id: "ca2", label: "CA 2", maxScore: 20 },
    { id: "exam", label: "Exam", maxScore: 60 },
  ],
  teacherAssignments: [{ classId: "mks-2026-males-hisham", staffName: "Muhammad Anwar Umar" }],
  students,
  scores,
  sourceRows,
  counts: {
    halaqat: halaqat.length,
    students: students.length,
    scores: scores.length,
    blankMarkCells: 86 * 9 - scores.reduce((n, row) => n + Object.keys(row.scores).length, 0),
  },
  notes: [
    "Generated IDs are import identifiers, not claims about existing school IDs. Map old Halqah IDs explicitly; reuse exact Conventional class names or create missing named classes.",
    "MKS-IMPORT admission IDs are new import identifiers; review before restoring. Unknown bio/contact/date fields remain empty; no guardian, PIN, blood group or admission date is invented.",
    "Blank marks are omitted, including empty score dictionaries for wholly blank subjects. Never turn omitted marks into zero.",
    "This is a scoped replacement package, not a full school backup. Use the offline preparation tool on a reviewed private export before restoring.",
  ],
};
const text = JSON.stringify(data, null, 2) + "\n";
const output = new URL("workspace-replacement.json", dir);
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== text)
    throw new Error("Stale replacement JSON; regenerate and review.");
} else writeFileSync(output, text);
console.log(
  `Verified replacement package: ${halaqat.length} male Halaqat, ${students.length} fresh learners, ${scores.length} ScoreRecords; ${data.counts.blankMarkCells} blank marks omitted.`,
);
