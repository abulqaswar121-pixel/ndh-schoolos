import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ClassTeacherSelector } from "@/components/schoolos/modules/ClassTeacherSelector";

afterEach(cleanup);
function Example() {
  const [teacherIds, setTeacherIds] = useState(["one"]);
  return (
    <>
      <ClassTeacherSelector
        label="Halqah Teachers"
        teacherIds={teacherIds}
        onChange={setTeacherIds}
        staff={[
          { id: "one", fullName: "First Teacher", status: "Active", systemRole: "muallim" },
          { id: "two", fullName: "Second Teacher", status: "Active", systemRole: "class_teacher" },
          {
            id: "inactive",
            fullName: "Inactive Teacher",
            status: "On Leave",
            systemRole: "class_teacher",
          },
          { id: "bursar", fullName: "Bursar", status: "Active", systemRole: "bursar" },
        ]}
      />
      <output data-testid="selected">{teacherIds.join(",")}</output>
    </>
  );
}
describe("ClassTeacherSelector", () => {
  it("selects multiple teachers and can clear them all without promoting other roles", () => {
    render(<Example />);
    expect(screen.getByRole("group", { name: "Halqah Teachers" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Second Teacher" }));
    expect(screen.getByTestId("selected")).toHaveTextContent("one,two");
    fireEvent.click(screen.getByRole("button", { name: "Remove First Teacher" }));
    expect(screen.getByTestId("selected")).toHaveTextContent("two");
    fireEvent.click(screen.getByRole("checkbox", { name: "Second Teacher" }));
    expect(screen.getByTestId("selected")).toBeEmptyDOMElement();
    expect(screen.getByRole("checkbox", { name: /Inactive Teacher/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Bursar/ })).toBeDisabled();
  });
});
