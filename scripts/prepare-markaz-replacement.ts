// Node 22.18+: offline preparation only. Reads private files, never connects to a live service.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { prepareMarkazRosterReplacement } from "../src/services/markazRosterReplacement.ts";
import type { SchoolDatabaseSnapshot } from "../src/types/school.ts";
import type { MarkazReplacementMap } from "../src/types/markazReplacement.ts";

const args = process.argv.slice(2);
function option(name: string) {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
}
const backupPath = option("--backup"),
  mapPath = option("--map"),
  outputPath = option("--output");
if (!backupPath || !mapPath)
  throw new Error(
    "Usage: node scripts/prepare-markaz-replacement.ts --backup PRIVATE_EXPORT.json --map REVIEWED_MAP.json [--output NEW_REVIEWED_SNAPSHOT.json --confirm-replacement]",
  );
const backup = JSON.parse(readFileSync(backupPath, "utf8"));
if (backup.format && backup.format !== "ndh-schoolos-backup")
  throw new Error("Unsupported backup envelope.");
const raw: SchoolDatabaseSnapshot =
  backup.format === "ndh-schoolos-backup" ? backup.snapshot : backup;
if (!raw?.settings || !Array.isArray(raw.students) || !Array.isArray(raw.classes))
  throw new Error("Expected a complete private NDH SchoolOS export, not the replacement package.");
if (backup.format === "ndh-schoolos-backup") {
  let hash = 0x811c9dc5;
  const text = JSON.stringify(raw);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  if ((hash >>> 0).toString(16).padStart(8, "0").toUpperCase() !== backup.checksum)
    throw new Error(
      "Backup checksum mismatch. Re-export and review before destructive replacement.",
    );
}
const map: MarkazReplacementMap = JSON.parse(readFileSync(mapPath, "utf8"));
const payload = JSON.parse(
  readFileSync(
    new URL(
      "../docs/integrations/markazus-salaf-2026-replacement/workspace-replacement.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const { snapshot, report } = prepareMarkazRosterReplacement(raw, payload, map);
console.log(JSON.stringify(report, null, 2));
if (outputPath) {
  if (!args.includes("--confirm-replacement"))
    throw new Error(
      "Dry-run only. Review the report, retain the original export, then supply --confirm-replacement to WRITE A NEW LOCAL FILE. No live restore is performed.",
    );
  if ([backupPath, mapPath].some((path) => resolve(path) === resolve(outputPath)))
    throw new Error("Never overwrite the input backup or reviewed map.");
  writeFileSync(outputPath, JSON.stringify(snapshot, null, 2) + "\n", { flag: "wx" });
  console.log(
    "Wrote a NEW raw workspace snapshot accepted by the existing Backup/Restore parser. Review it, then restore only as an authorised school administrator. Live workspace unchanged by this script.",
  );
} else console.log("DRY RUN: no file or live data was changed.");
