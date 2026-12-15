import { createRef } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

afterEach(cleanup);
describe("independent portal tab menus", () => {
  it("opts into a bounded no-wrap scroller with stable touch targets and a forwarded ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Tabs defaultValue="one">
        <TabsList ref={ref} scrollable aria-label="Results sections" className="flex-wrap">
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="one">First content</TabsContent>
        <TabsContent value="two">Second content</TabsContent>
      </Tabs>,
    );
    const menu = screen.getByRole("tablist", { name: "Results sections" });
    expect(ref.current).toBe(menu);
    expect(menu).toHaveAttribute("data-scrollable", "true");
    expect(menu).toHaveClass(
      "w-full",
      "min-w-0",
      "max-w-full",
      "flex-nowrap",
      "overflow-x-auto",
      "overscroll-x-contain",
      "whitespace-nowrap",
      "touch-pan-x",
      "[&>[role=tab]]:shrink-0",
      "[&>[role=tab]]:min-h-11",
    );
    expect(menu).not.toHaveClass("flex-wrap");
    expect(menu).not.toHaveAttribute("scrollable");
  });
  it("keeps Radix focus/selection and tab panels working", async () => {
    render(
      <Tabs defaultValue="one">
        <TabsList scrollable aria-label="Sections">
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="one">First content</TabsContent>
        <TabsContent value="two">Second content</TabsContent>
      </Tabs>,
    );
    const first = screen.getByRole("tab", { name: "One" });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: "ArrowRight" });
    await waitFor(() => expect(screen.getByRole("tab", { name: "Two" })).toHaveFocus());
    expect(screen.getByRole("tab", { name: "Two" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Second content");
  });
  it("does not change public/login tab layout unless explicitly opted in", () => {
    render(
      <Tabs defaultValue="one">
        <TabsList>
          <TabsTrigger value="one">Login</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    const menu = screen.getByRole("tablist");
    expect(menu).not.toHaveAttribute("data-scrollable");
    expect(menu).toHaveClass("flex-wrap");
    expect(menu).not.toHaveClass("overflow-x-auto");
    expect(readFileSync("src/components/schoolos/LoginPortalScreen.tsx", "utf8")).not.toContain(
      "<TabsList scrollable",
    );
  });
  it.each(["Academics", "Attendance", "Fees", "StaffPayroll", "SetupSettings", "CustomizeDesign"])(
    "enables bounded scrolling in %s without changing its content",
    (module) => {
      const source = readFileSync(`src/components/schoolos/modules/${module}Module.tsx`, "utf8");
      expect(source).toMatch(/<TabsList\s+scrollable/u);
      expect(source).toContain("min-w-0 max-w-full space-y-4");
      expect(source).toContain("aria-label=");
    },
  );
});
