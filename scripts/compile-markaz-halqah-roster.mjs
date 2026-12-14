// Offline packaging only. No network, database writes, learner replacement or inferred matches.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("../docs/integrations/markazus-salaf-2026-first-term/", import.meta.url);
const names = {
  Qunbul: "Halqah Al-Imam Qunbul An Ibn Kathir",
  "As-Susi": "Halqah Al-Imam As-Susi An Abi Amr",
  Hisham: "Halqah Al-Imam Hisham An Ibn Amir",
  "Al-Bazzi": "Halqah Al-Imam Al-Bazzi An Ibn Kathir",
};
const expectedCounts = { Qunbul: 24, "As-Susi": 22, Hisham: 25, "Al-Bazzi": 15 };
const counts = Object.fromEntries(Object.keys(names).map((k) => [k, 0]));
const keys = new Set();
const lines = readFileSync(new URL("roster-source.tsv", root), "utf8")
  .trimEnd()
  .split(/\r?\n/u)
  .slice(1);
const rows = lines.map((line, index) => {
  const cells = line.split("\t");
  if (cells.length !== 6) throw new Error(`Expected six cells on source line ${index + 2}`);
  const [group, fullName, conventionalClass, ...subjects] = cells;
  if (!Object.hasOwn(names, group) || !fullName.trim())
    throw new Error(`Invalid learner on source line ${index + 2}`);
  counts[group]++;
  const key = `${group}\t${fullName}\t${conventionalClass}`;
  if (keys.has(key)) throw new Error(`Duplicate learner row: ${fullName}`);
  keys.add(key);
  const scores = {};
  ["quran", "arabiyyah", "tahdhib"].forEach((subject, subjectIndex) => {
    const marks = subjects[subjectIndex].split(",");
    if (marks.length !== 3) throw new Error(`Expected three marks: ${fullName}, ${subject}`);
    scores[subject] = {};
    ["ca1", "ca2", "exam"].forEach((field, markIndex) => {
      const raw = marks[markIndex].trim();
      if (raw === "-") return; // Omit the blank cell; do not shift later cells left.
      if (!/^(?:\d+)(?:\.\d+)?$/u.test(raw))
        throw new Error(`Invalid mark: ${fullName}, ${subject}, ${field}`);
      const value = Number(raw);
      if (value < 0 || value > (field === "exam" ? 60 : 20))
        throw new Error(`Out-of-range mark: ${fullName}, ${subject}, ${field}`);
      scores[subject][field] = value; // Explicit zero remains zero.
    });
  });
  return {
    halqahName: names[group],
    fullName,
    ...(conventionalClass ? { conventionalClass } : {}),
    scores,
  };
});
for (const [group, count] of Object.entries(expectedCounts))
  if (counts[group] !== count) throw new Error(`Wrong row count for ${group}`);
const file = new URL("halqah-import.json", root);
const text = JSON.stringify(rows, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== text)
    throw new Error("Stale roster JSON: regenerate from reviewed same-row source.");
} else writeFileSync(file, text);
console.log(
  `Verified ${rows.length} same-row learners across ${Object.keys(names).length} supplied Halaqat: ${JSON.stringify(counts)}. Two requested Halaqat remain unspecified. ${fileURLToPath(file)}`,
);
