import type { ClassGroup, StaffMember } from "@/types/school";

/** New arrays are authoritative (including []); absent arrays use the legacy teacher. */
export function getClassTeacherIds(
  group: Pick<ClassGroup, "teacherIds" | "formTeacherId">,
): string[] {
  return [
    ...new Set(
      (group.teacherIds ?? (group.formTeacherId ? [group.formTeacherId] : [])).filter(Boolean),
    ),
  ];
}

/** Keep the first selected teacher as the legacy primary contact; never grant an extra stale assignment. */
export function withClassTeachers<T extends ClassGroup>(
  group: T,
  teacherIds: string[],
): T & { teacherIds: string[] } {
  const ids = [...new Set(teacherIds.filter(Boolean))];
  return { ...group, teacherIds: ids, formTeacherId: ids[0] };
}

/** Class-side assignments and existing staff-side assignments both remain supported. */
export function isStaffAssignedToClass(
  group: ClassGroup,
  staff: Pick<StaffMember, "id" | "assignedClassIds"> | undefined,
): boolean {
  return Boolean(
    staff &&
    (staff.assignedClassIds.includes(group.id) || getClassTeacherIds(group).includes(staff.id)),
  );
}
