import { isStaffAssignedToClass } from "@/services/classTeacherAssignments";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Printer, ScanLine, Save, Download, Pencil as EditLearnersIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useSchoolOS } from "@/context/SchoolOSContext";
import { exportRowsToCsv } from "@/services/calculations";
import { scanLearnerDetails } from "@/services/learnerDetails.functions";
import { learnerDetailSchema, type LearnerDetailRow } from "@/services/learnerDetails";
import { canEditLearnerPlacement, hasHalqahAssignment, isHalqahProgramme, placementProgrammes } from "@/services/learnerPlacements";

const fields = ["fullName", "gender", "dateOfBirth", "guardianName", "guardianRelationship", "parentPhone", "homeAddress", "healthNotes"] as const;
const labels = ["Correct learner name (CAPITAL LETTERS)", "Gender", "Date of birth (YYYY-MM-DD)", "Parent / guardian name", "Relationship", "Parent phone", "Home address", "Health notes"];
export function LearnerDetailsCollection() {
  const { db, portal, cloudSchool, openPrintPreview, saveLearnerDetails } = useSchoolOS();
  const scan = useServerFn(scanLearnerDetails);
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState(db.classes[0]?.id || "");
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<LearnerDetailRow[]>([]);
  const [busy, setBusy] = useState(false);
  if (!["admin", "class_teacher", "muallim", "secretary"].includes(portal.role)) return null;
  const halqahTeacher = hasHalqahAssignment(db, portal);
  const collectionClasses = halqahTeacher ? db.classes.filter(c => db.settings.programmes.some(p => p.id === c.programmeId && isHalqahProgramme(p)) && db.staff.some(s => s.id === portal.staffId && isStaffAssignedToClass(c, s))) : db.classes;
  const cls = db.classes.find(c => c.id === classId);
  const targets = placementProgrammes(db);
  const roster = cls ? db.students.filter(s => s.programmeClasses[cls.programmeId] === cls.id && s.status === "Active") : [];
  const className = (studentId: string) => {
    const student = db.students.find(s => s.id === studentId);
    return db.settings.programmes.map(p => {
      const name = db.classes.find(c => c.id === student?.programmeClasses[p.id])?.name;
      return name ? `${p.groupLabel || "Class"}: ${name}` : "";
    }).filter(Boolean).join(" • ");
  };
  const headers = ["Admission ID", "Class / Halqah", ...labels];
  const sheetRows = roster.map(s => [s.admissionId, className(s.id), ...fields.map(() => "")]);
  const read = async () => {
    if (!cloudSchool || !cls) return;
    if (!navigator.onLine) { toast.error("Connect to the internet to scan these sheets."); return; }
    setBusy(true);
    try {
      const images = await Promise.all(files.map(file => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unreadable photo."));
        reader.onerror = () => reject(new Error("Could not open photo."));
        reader.readAsDataURL(file);
      })));
      const next = await scan({ data: { schoolId: cloudSchool.id, classId: cls.id, images } });
      setRows(next);
      if (!next.length) toast.error("No admission IDs matched. Check the sheet and class.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Scan failed."); }
    finally { setBusy(false); }
  };
  return <>
    <Button variant="outline" size="sm" onClick={() => { if (!collectionClasses.some(c => c.id === classId)) setClassId(collectionClasses[0]?.id || ""); setOpen(true); }}><ScanLine className="mr-2 size-4" />{halqahTeacher ? "Halqah learner updates" : "Learner collection"}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-5xl max-h-[90dvh] overflow-y-auto">
        <DialogTitle>Learner details — {cls?.name || "Choose class"}</DialogTitle>
        <DialogDescription>Confirm names exactly as they should appear on reports and certificates.</DialogDescription>
        <select aria-label="Collection class" value={classId} disabled={busy} onChange={e => { setClassId(e.target.value); setRows([]); }} className="rounded-md border border-input bg-background p-2 text-foreground">
          {collectionClasses.map(c => <option key={c.id} value={c.id}>{db.settings.programmes.find(p => p.id === c.programmeId)?.groupLabel || "Class"}: {c.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!roster.length || busy} onClick={() => { setOpen(false); openPrintPreview({ type: "table", title: `${db.settings.name} — LEARNER DETAILS COLLECTION`, subtitle: `${cls?.name} • Teacher: __________________ • Date: __________ • Correct names in CAPITAL LETTERS for reports and certificates.`, headers, rows: sheetRows }); }}><Printer className="mr-2 size-4" />Print blank details sheet</Button>
          <Button variant="outline" disabled={!roster.length || busy} onClick={() => exportRowsToCsv(`${cls?.name || "class"}_learner_collection`, headers, sheetRows)}><Download className="mr-2 size-4" />Download sheet</Button>
        </div>
        {portal.role !== "secretary" && <>
          <Button variant="outline" disabled={busy || !roster.length} onClick={() => setRows(roster.map(s => learnerDetailSchema.parse({ ...s, studentId: s.id, programmeClasses: {} })))}><EditLearnersIcon className="mr-2 size-4" />Edit learner details{targets.length ? " & classes" : ""}</Button>
          <Input aria-label="Completed learner sheets" type="file" accept="image/*" multiple disabled={busy} onChange={e => { setFiles(Array.from(e.target.files || []).slice(0, 5)); setRows([]); }} />
          <Button disabled={busy || !files.length || !roster.length} onClick={() => void read()}><ScanLine className="mr-2 size-4" />{busy ? "Please wait…" : "Scan completed sheets"}</Button>
        </>}
        {rows.length > 0 && <>
          <div className="min-w-0 max-w-full overflow-x-auto"><table className="w-full text-xs"><thead><tr><th>Admission / Class</th><th className="min-w-60 p-2 text-left">Current learner name</th>{targets.map(p => <th key={p.id} className="min-w-48 p-2 text-left">{p.name} ({p.groupLabel})</th>)}{labels.map(label => <th key={label} className="min-w-36 p-2 text-left">{label}</th>)}<th /></tr></thead><tbody>
            {rows.map((row, index) => <tr key={`${row.studentId}-${index}`}>
              <td className="min-w-40 p-2">{db.students.find(s => s.id === row.studentId)?.admissionId}<br />{className(row.studentId)}</td>
              <td className="p-2">{db.students.find(s => s.id === row.studentId)?.fullName}</td>
              {targets.map(p => { const student = db.students.find(s => s.id === row.studentId); return <td key={p.id} className="p-1"><select aria-label={`${p.name} row ${index + 1}`} className="w-full rounded-md border border-input bg-background p-2 text-foreground" disabled={busy || !student || !canEditLearnerPlacement(db, portal, student)} value={row.programmeClasses[p.id] || ""} onChange={e => { const value = e.target.value; setRows(old => old.map((r, i) => i === index ? { ...r, programmeClasses: { ...r.programmeClasses, [p.id]: value } } : r)); }}><option value="">Keep current / choose</option>{db.classes.filter(c => c.programmeId === p.id).sort((a,b) => a.levelOrder - b.levelOrder || a.name.localeCompare(b.name)).map(c => <option key={c.id} value={c.id}>{c.name}{c.arabicName ? ` · ${c.arabicName}` : ""}</option>)}</select></td>; })}
              {fields.map(field => <td key={field} className="p-1">{field === "gender" ? <select aria-label={`Gender row ${index + 1}`} value={row.gender} onChange={e => setRows(old => old.map((r, i) => i === index ? { ...r, gender: e.target.value as LearnerDetailRow["gender"] } : r))}><option value="">Unchanged</option><option>Male</option><option>Female</option></select> : <Input aria-label={`${field} row ${index + 1}`} type={field === "dateOfBirth" ? "date" : "text"} value={row[field]} onChange={e => setRows(old => old.map((r, i) => i === index ? { ...r, [field]: e.target.value } : r))} />}</td>)}
              <td><Button variant="ghost" size="icon" title="Remove row" aria-label={`Remove row ${index + 1}`} onClick={() => setRows(old => old.filter((_, i) => i !== index))}>×</Button></td>
            </tr>)}
          </tbody></table></div>
          <Button disabled={busy} onClick={async () => { setBusy(true); try { await saveLearnerDetails(rows); toast.success("Learner updates saved. Halqah and fee records kept unchanged."); setRows([]); setOpen(false); } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed."); } finally { setBusy(false); } }}><Save className="mr-2 size-4" />{busy ? "Saving…" : `Approve & save ${rows.length} learners`}</Button>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}