import { z } from "zod";
import { getClassTeacherIds, withClassTeachers } from "./classTeacherAssignments.ts";
import type { SchoolDatabaseSnapshot } from "../types/school.ts";
import type { MarkazReplacementMap, MarkazReplacementPackage } from "../types/markazReplacement.ts";

const MAIN = "prog-main",
  CONVENTIONAL = "prog-1793617344714";
const classSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  programmeId: z.string(),
  levelOrder: z.number(),
  teacherIds: z.array(z.string()),
});
const payloadSchema = z.object({
  format: z.literal("ndh-markaz-roster-replacement-v1"),
  session: z.literal("2026/2027"),
  term: z.literal("First Term"),
  programmes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      groupLabel: z.string().optional(),
      includeInReports: z.boolean().optional(),
    }),
  ),
  halqahNames: z.array(z.string()),
  halaqat: z.array(classSchema).length(4),
  conventionalClasses: z.array(classSchema),
  subjects: z
    .array(
      z.object({ id: z.string(), name: z.string(), code: z.string(), programmeId: z.string() }),
    )
    .length(3),
  gradingComponents: z.array(z.object({ id: z.string(), label: z.string(), maxScore: z.number() })),
  teacherAssignments: z.array(z.object({ classId: z.string(), staffName: z.string() })),
  students: z
    .array(
      z.object({
        id: z.string().min(1),
        admissionId: z.string().min(1),
        fullName: z.string().min(1),
        gender: z.literal("Male"),
        dateOfBirth: z.literal(""),
        bloodGroup: z.literal(""),
        healthNotes: z.literal(""),
        homeAddress: z.literal(""),
        programmeClasses: z.record(z.string()),
        status: z.literal("Active"),
        admissionDate: z.literal(""),
        guardianName: z.literal(""),
        guardianRelationship: z.literal(""),
        parentPhone: z.literal(""),
        parentEmail: z.literal(""),
      }),
    )
    .length(86),
  scores: z
    .array(
      z.object({
        id: z.string().min(1),
        studentId: z.string(),
        subjectId: z.string(),
        classId: z.string(),
        programmeId: z.literal("prog-main"),
        session: z.literal("2026/2027"),
        term: z.literal("First Term"),
        scores: z
          .object({
            ca1: z.number().min(0).max(20).optional(),
            ca2: z.number().min(0).max(20).optional(),
            exam: z.number().min(0).max(60).optional(),
          })
          .strict(),
      }),
    )
    .length(258),
});
const fullTitle = /^Halqah Al-Imam .+ 'an .+ \((Males|Females)\)$/u;
const expectedGroups = [
  ["mks-2026-males-al-bazzi", "Halqah Al-Imam Al-Bazzi 'an Ibn Kathir (Males)", 15],
  ["mks-2026-males-hisham", "Halqah Al-Imam Hisham 'an Ibn 'Amir (Males)", 25],
  ["mks-2026-males-as-susi", "Halqah Al-Imam As-Susi 'an Abi 'Amr (Males)", 22],
  ["mks-2026-males-qunbul", "Halqah Al-Imam Qunbul 'an Ibn Kathir (Males)", 24],
] as const;
function unique(values: string[], label: string) {
  if (new Set(values).size !== values.length) throw new Error(`Duplicate ${label}.`);
}
export function validateMarkazReplacement(input: unknown): MarkazReplacementPackage {
  const p = payloadSchema.parse(input);
  if (
    p.programmes
      .map((c) => c.id)
      .sort()
      .join(",") !== [MAIN, CONVENTIONAL, "prog-arabic"].sort().join(",")
  ) {
    throw new Error("Expected exactly the three supplied programmes.");
  }
  unique(
    p.halaqat.map((c) => c.id),
    "Halqah IDs",
  );
  unique(
    p.students.map((s) => s.id),
    "learner IDs",
  );
  unique(
    p.students.map((s) => s.admissionId),
    "admission IDs",
  );
  unique(
    p.scores.map((s) => s.id),
    "score IDs",
  );
  unique(
    p.scores.map((s) => `${s.studentId}:${s.subjectId}`),
    "learner/subject score rows",
  );
  unique(
    [...p.halaqat, ...p.conventionalClasses].map((c) => c.id),
    "class IDs",
  );
  unique(
    p.conventionalClasses.map((c) => c.name),
    "Conventional class names",
  );
  for (const [id, name, count] of expectedGroups) {
    if (!p.halaqat.some((c) => c.id === id && c.name === name && c.programmeId === MAIN))
      throw new Error("Unexpected Halqah title or programme.");
    if (p.students.filter((s) => s.programmeClasses[MAIN] === id).length !== count)
      throw new Error(`Wrong roster count: ${name}`);
  }
  if (JSON.stringify(p.halqahNames) !== JSON.stringify(p.halaqat.map((c) => c.name)))
    throw new Error("Halqah names list mismatch.");
  if (
    JSON.stringify(p.gradingComponents.map((c) => [c.id, c.maxScore])) !==
    JSON.stringify([
      ["ca1", 20],
      ["ca2", 20],
      ["exam", 60],
    ])
  )
    throw new Error("Unexpected grading scheme.");
  if (
    p.subjects.map((s) => s.id).join(",") !== "sub-mks-1,sub-mks-2,sub-mks-3" ||
    p.subjects.some((s) => s.programmeId !== MAIN)
  )
    throw new Error("Unexpected subjects.");
  for (const c of p.conventionalClasses)
    if (c.programmeId !== CONVENTIONAL) throw new Error("Unexpected Conventional programme.");
  for (const s of p.students) {
    if (Object.keys(s.programmeClasses).some((id) => ![MAIN, CONVENTIONAL].includes(id)))
      throw new Error("No Arabic or other placements can be inferred.");
    const conventional = s.programmeClasses[CONVENTIONAL];
    if (conventional && !p.conventionalClasses.some((c) => c.id === conventional))
      throw new Error("Unknown Conventional placement.");
  }
  for (const r of p.scores) {
    const student = p.students.find((s) => s.id === r.studentId);
    if (
      !student ||
      student.programmeClasses[MAIN] !== r.classId ||
      !p.subjects.some((s) => s.id === r.subjectId)
    )
      throw new Error("Score row is not attached to its learner's Halqah.");
  }
  if (
    p.teacherAssignments.length !== 1 ||
    p.teacherAssignments[0]?.classId !== "mks-2026-males-hisham" ||
    p.teacherAssignments[0]?.staffName !== "Muhammad Anwar Umar"
  )
    throw new Error("Unexpected teacher assignment.");
  return {
    ...p,
    scores: p.scores.map((row) => ({
      ...row,
      scores: Object.fromEntries(
        Object.entries(row.scores).filter(
          (entry): entry is [string, number] => typeof entry[1] === "number",
        ),
      ),
    })),
    programmes: p.programmes.map(({ id, name, groupLabel, includeInReports }) => ({
      id,
      name,
      ...(groupLabel === undefined ? {} : { groupLabel }),
      ...(includeInReports === undefined ? {} : { includeInReports }),
    })),
  };
}

/** Offline, pure preparation only. Never call automatically during sign-in, seed creation or normal saves. */
export function prepareMarkazRosterReplacement(
  raw: SchoolDatabaseSnapshot,
  input: unknown,
  map: MarkazReplacementMap,
) {
  const p = validateMarkazReplacement(input);
  if (
    !map.schoolName ||
    !map.schoolCode ||
    raw.settings.name !== map.schoolName ||
    raw.settings.code !== map.schoolCode
  )
    throw new Error("School identity does not match the reviewed export/map.");
  if (
    Object.keys(map.halqahClassIds).sort().join() !==
    p.halaqat
      .map((c) => c.id)
      .sort()
      .join()
  )
    throw new Error(
      "Explicitly map all four incoming Halqah IDs (or use null for a genuinely new group).",
    );
  const mappedIds = Object.values(map.halqahClassIds).filter((id): id is string => id !== null);
  unique(mappedIds, "target Halqah mappings");
  unique(
    p.halaqat.map((c) => map.halqahClassIds[c.id] ?? c.id),
    "resolved target class IDs",
  );
  for (const id of mappedIds)
    if (!raw.classes.some((c) => c.id === id && c.programmeId === MAIN))
      throw new Error(`Target ${id} is not an existing prog-main Halqah.`);
  const oldIds = new Set(
    raw.students.filter((s) => mappedIds.includes(s.programmeClasses[MAIN] ?? "")).map((s) => s.id),
  );
  // No implicit account/financial destruction. Resolve these explicitly before preparing a destructive restore.
  if (
    raw.payments.some((r) => oldIds.has(r.studentId)) ||
    raw.feeInvoices?.some((r) => oldIds.has(r.studentId))
  )
    throw new Error(
      "Replacement learners have financial records. Reconcile/archive them explicitly with the school administrator before replacement; this tool will not delete financial history.",
    );
  if (
    raw.termLocks.some(
      (r) => r.session === p.session && r.term === p.term && (r.isLocked || r.isPublished),
    )
  )
    throw new Error(
      "First Term results are locked or published. Review/unlock through the normal administrator workflow first.",
    );
  const otherStudents = raw.students.filter((s) => !oldIds.has(s.id));
  if (
    p.students.some((s) =>
      otherStudents.some((o) => o.id === s.id || o.admissionId === s.admissionId),
    )
  )
    throw new Error("Fresh learner identifiers collide with an untargeted learner.");
  const remove = new Set(map.removeEmptyHalqahClassIds ?? []);
  for (const id of remove) {
    if (!raw.classes.some((c) => c.id === id && c.programmeId === MAIN) || mappedIds.includes(id))
      throw new Error("Cleanup can target only separate prog-main non-Halqah classes.");
    if (
      raw.students.some((s) => Object.values(s.programmeClasses).includes(id)) ||
      raw.scores.some((s) => s.classId === id) ||
      raw.attendance.some((s) => s.classId === id) ||
      raw.feeItems.some((f) => f.applicableClassIds.includes(id)) ||
      raw.teachingGroups?.some((g) => g.classIds.includes(id)) ||
      raw.examPapers?.some((e) => e.classIds.includes(id)) ||
      raw.pendingScoreEdits.some((e) => e.classId === id)
    )
      throw new Error(
        `Cleanup class ${id} has dependent records. Rehome/review them explicitly; refusing an orphaned or widened assignment.`,
      );
  }
  const next = structuredClone(raw);
  next.classes = next.classes.filter((c) => !remove.has(c.id));
  for (const c of next.classes)
    if (c.nextGroupId && remove.has(c.nextGroupId)) c.nextGroupId = null;
  for (const [id, title] of Object.entries(map.otherHalqahTitles ?? {})) {
    const cls = next.classes.find(
      (c) => c.id === id && c.programmeId === MAIN && !mappedIds.includes(id),
    );
    if (!cls || !fullTitle.test(title))
      throw new Error(
        "Other Halqah renames need an existing untargeted prog-main ID and an exact full gender-labelled title.",
      );
    cls.name = title;
  }
  const classMap = new Map<string, string>();
  for (const c of p.halaqat) {
    const oldId = map.halqahClassIds[c.id];
    if (oldId === undefined) throw new Error("Missing Halqah mapping.");
    if (oldId === null && next.classes.some((old) => old.id === c.id || old.name === c.name))
      throw new Error("An existing Halqah needs an explicit ID mapping, not null.");
    const old = next.classes.find((old) => old.id === oldId);
    const fresh = withClassTeachers(
      { ...(old ?? c), name: c.name, programmeId: MAIN },
      old ? getClassTeacherIds(old) : [],
    );
    classMap.set(c.id, fresh.id);
    const existingIndex = next.classes.findIndex((old) => old.id === fresh.id);
    if (existingIndex >= 0) next.classes[existingIndex] = fresh;
    else next.classes.push(fresh);
  }
  for (const c of p.conventionalClasses) {
    const matches = next.classes.filter(
      (old) => old.programmeId === CONVENTIONAL && old.name === c.name,
    );
    if (matches.length > 1) throw new Error(`Ambiguous Conventional class: ${c.name}`);
    const existing = matches[0];
    if (!existing && next.classes.some((old) => old.id === c.id))
      throw new Error("Conventional class ID collision.");
    classMap.set(c.id, existing?.id ?? c.id);
    if (!existing) next.classes.push(c);
  }
  if (next.classes.some((c) => c.programmeId === MAIN && !fullTitle.test(c.name)))
    throw new Error(
      "Unclean prog-main catalogue. Map empty non-Halqah entries for cleanup and provide exact full Riwayah/gender titles for remaining groups; female titles cannot be invented.",
    );
  unique(
    next.classes.filter((c) => c.programmeId === MAIN).map((c) => c.name),
    "final Halqah titles",
  );
  for (const requirement of p.teacherAssignments) {
    const matches = next.staff.filter(
      (s) =>
        s.fullName === requirement.staffName &&
        s.status === "Active" &&
        s.staffCategory !== "non_teaching" &&
        ["class_teacher", "muallim"].includes(s.systemRole),
    );
    if (matches.length !== 1)
      throw new Error(
        `Exactly one active Class Teacher/Mu’allim named ${requirement.staffName} must already exist. No staff record or login is invented.`,
      );
    const index = next.classes.findIndex((c) => c.id === classMap.get(requirement.classId));
    const group = next.classes[index]!;
    next.classes[index] = withClassTeachers(group, [...getClassTeacherIds(group), matches[0]!.id]);
  }
  for (const subject of p.subjects) {
    if (next.subjects.some((old) => old.id === subject.id && old.programmeId !== MAIN))
      throw new Error("Subject ID belongs to another programme.");
    next.subjects = [...next.subjects.filter((old) => old.id !== subject.id), subject];
  }
  next.students = [
    ...otherStudents,
    ...p.students.map((s) => ({
      ...s,
      programmeClasses: Object.fromEntries(
        Object.entries(s.programmeClasses).map(([pid, cid]) => [pid, classMap.get(cid)!]),
      ),
    })),
  ];
  const withoutOld = <T extends { studentId: string }>(records: T[]) =>
    records.filter((r) => !oldIds.has(r.studentId));
  next.scores = [
    ...withoutOld(next.scores),
    ...p.scores.map((r) => ({ ...r, classId: classMap.get(r.classId)! })),
  ];
  unique(
    next.scores.map((r) => r.id),
    "final score IDs",
  );
  next.attendance = withoutOld(next.attendance);
  next.affective = withoutOld(next.affective);
  next.quranRecords = withoutOld(next.quranRecords);
  next.pendingScoreEdits = withoutOld(next.pendingScoreEdits);
  next.teachingGroups = next.teachingGroups?.map((g) => ({
    ...g,
    studentIds: g.studentIds.filter((id) => !oldIds.has(id)),
  }));
  next.staff = next.staff.map((s) => ({
    ...s,
    assignedClassIds: s.assignedClassIds.filter((id) => !remove.has(id)),
  }));
  next.settings = {
    ...next.settings,
    currentSession: p.session,
    currentTerm: p.term,
    multiProgrammeEnabled: true,
    enableQuranModule: true,
    sessions: [...new Set([...next.settings.sessions, p.session])],
    terms: [...new Set([...next.settings.terms, p.term])],
    programmes: [...next.settings.programmes],
    grading: {
      ...next.settings.grading,
      programmeComponents: {
        ...next.settings.grading.programmeComponents,
        [MAIN]: p.gradingComponents,
      },
      classOverrides: { ...next.settings.grading.classOverrides },
    },
  };
  for (const programme of p.programmes) {
    // Existing programme settings, especially Arabic report inclusion, are kept intact.
    if (!next.settings.programmes.some((old) => old.id === programme.id))
      next.settings.programmes.push(programme);
  }
  for (const c of p.halaqat)
    next.settings.grading.classOverrides[classMap.get(c.id)!] = p.gradingComponents;
  return {
    snapshot: next,
    report: {
      removedLearners: oldIds.size,
      insertedLearners: p.students.length,
      insertedScoreRecords: p.scores.length,
      removedAcademicRecords: {
        scores: raw.scores.filter((r) => oldIds.has(r.studentId)).length,
        attendance: raw.attendance.filter((r) => oldIds.has(r.studentId)).length,
        affective: raw.affective.filter((r) => oldIds.has(r.studentId)).length,
        quran: raw.quranRecords.filter((r) => oldIds.has(r.studentId)).length,
        pendingScoreEdits: raw.pendingScoreEdits.filter((r) => oldIds.has(r.studentId)).length,
      },
      preservedOtherLearners: otherStudents.length,
      removedEmptyClassIds: [...remove],
      resolvedClassIds: Object.fromEntries(classMap),
      noLiveWrites: true,
    },
  };
}
