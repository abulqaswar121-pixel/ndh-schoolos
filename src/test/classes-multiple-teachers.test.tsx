import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClassesModule } from "@/components/schoolos/modules/ClassesModule";
import { useSchoolOS } from "@/context/SchoolOSContext";
import { createSeedDatabase } from "@/data/seedMarkazAcademy";
import type { StaffMember } from "@/types/school";

vi.mock("@/context/SchoolOSContext", () => ({ useSchoolOS: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function setup(multiple = false) {
  const db = createSeedDatabase();
  const programmeId = db.settings.programmes[0]!.id;
  db.classes = [
    {
      id: "g",
      name: "Saved Class",
      programmeId,
      levelOrder: 1,
      formTeacherId: "first",
      ...(multiple ? { teacherIds: ["first", "second"] } : {}),
    },
  ];
  db.staff = ["first", "second"].map((id): StaffMember => ({
    id,
    fullName: `${id} teacher`,
    staffCode: id,
    status: "Active",
    systemRole: "class_teacher",
    role: "Class Teacher",
    phone: "",
    email: "",
    bankName: "",
    accountNumber: "",
    joinedDate: "",
    assignedClassIds: [],
    assignedSubjectIds: [],
    salary: {
      baseSalary: 0,
      teachingAllowance: 0,
      overtime: 0,
      transport: 0,
      absenceFines: 0,
      pension: 0,
      salaryAdvanceRepayment: 0,
    },
  }));
  const save = vi.fn();
  vi.mocked(useSchoolOS).mockReturnValue({
    db,
    portal: { role: "admin", isAuthenticated: true, displayName: "Owner", subtitle: "" },
    upsertClassGroup: save,
    deleteClassGroup: vi.fn(),
    openPrintPreview: vi.fn(),
  } as unknown as ReturnType<typeof useSchoolOS>);
  render(<ClassesModule />);
  return { save };
}
describe("ClassesModule multiple-teacher integration", () => {
  it("loads the legacy teacher, adds a second and saves both plus the primary alias", () => {
    const { save } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Edit Saved Class" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("checkbox", { name: "first teacher" })).toBeChecked();
    fireEvent.click(dialog.getByRole("checkbox", { name: "second teacher" }));
    fireEvent.click(dialog.getByRole("button", { name: /^Save / }));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ id: "g", teacherIds: ["first", "second"], formTeacherId: "first" }),
    );
  });
  it("displays and searches the second teacher and can save an explicitly unassigned class", () => {
    const { save } = setup(true);
    expect(screen.getByText("first teacher, second teacher")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Search class or teacher/i), {
      target: { value: "second teacher" },
    });
    expect(within(screen.getByRole("table")).getByText("Saved Class")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit Saved Class" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("checkbox", { name: "first teacher" }));
    fireEvent.click(dialog.getByRole("checkbox", { name: "second teacher" }));
    fireEvent.click(dialog.getByRole("button", { name: /^Save / }));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ teacherIds: [], formTeacherId: undefined }),
    );
  });
});
