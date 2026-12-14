import type { StaffMember } from "@/types/school";

interface ClassTeacherSelectorProps {
  staff: Pick<StaffMember, "id" | "fullName" | "status" | "systemRole" | "staffCategory">[];
  teacherIds: string[];
  onChange: (teacherIds: string[]) => void;
  label: string;
}

/** Controlled native checkboxes: keyboard accessible and usable on phone-sized screens. */
export function ClassTeacherSelector({
  staff,
  teacherIds,
  onChange,
  label,
}: ClassTeacherSelectorProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-bold">{label}</legend>
      <p className="text-xs text-slate-500">
        Select all assigned teachers. Uncheck everyone for an unassigned group.
      </p>
      <div className="flex flex-wrap gap-2" aria-label="Selected teachers">
        {[...new Set(teacherIds)].map((id) => (
          <span
            key={id}
            className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-xs font-medium text-[#0a192f]"
          >
            {staff.find((person) => person.id === id)?.fullName ?? `Unavailable staff (${id})`}
            <button
              type="button"
              aria-label={`Remove ${staff.find((person) => person.id === id)?.fullName ?? id}`}
              onClick={() => onChange(teacherIds.filter((selected) => selected !== id))}
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-200 focus-visible:outline-2"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </span>
        ))}
      </div>
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-[#F8FAFC] p-2">
        {staff.length === 0 && <p className="p-2 text-xs text-slate-500">No staff records yet.</p>}
        {staff.map((person) => {
          const checked = teacherIds.includes(person.id);
          const teachingRole =
            ["class_teacher", "muallim"].includes(person.systemRole) &&
            person.staffCategory !== "non_teaching";
          return (
            <label
              key={person.id}
              className="flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-slate-100"
            >
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#0a192f]"
                checked={checked}
                disabled={!checked && (person.status !== "Active" || !teachingRole)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...teacherIds, person.id]
                      : teacherIds.filter((id) => id !== person.id),
                  )
                }
              />
              <span>
                {person.fullName}
                {person.status !== "Active" ? " (Inactive)" : ""}
                {!teachingRole ? " (Requires Class Teacher / Mu’allim role)" : ""}
              </span>
            </label>
          );
        })}
      </div>
      <p className="text-xs text-slate-500">
        Assignments do not change account roles. Set staff to Class Teacher or Mu’allim first.
        Subject Teachers retain their academic-class and subject assignments under Staff.
      </p>
    </fieldset>
  );
}
