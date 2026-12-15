// Browser QA against the isolated real-component recording SPA, NEVER a live school account.
// Transient tools: npm install --no-save --no-package-lock --legacy-peer-deps @playwright/test @sparticuz/chromium
import { chromium as playwright } from "@playwright/test";
import chromium from "@sparticuz/chromium";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.STUDIO_URL || "http://localhost:8081";
const browser = await playwright.launch({
  executablePath: await chromium.executablePath(),
  args: chromium.args,
  headless: true,
});
const rows = [],
  errors = [],
  blockedOrigins = new Set();
const assert = (value, message) => {
  if (!value) throw new Error(message);
};
const modules = [
  ["Results & Report Cards", "Results sections"],
  ["Attendance", "Attendance sections"],
  ["Fees & Receipts", "Fees sections"],
  ["Staff & Payroll", "Staff sections"],
  ["Settings", "Settings sections"],
  ["Customize & Design", "Design settings sections"],
];
try {
  for (const width of [390, 768, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(base).origin || ["data:", "blob:"].includes(url.protocol))
        return route.continue();
      blockedOrigins.add(url.origin);
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${base}/login`);
    await page.locator("#login-staff-id").fill("owner@example.invalid");
    await page.locator("#login-staff-pin").fill("RecordingOnly!");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.getByRole("heading", { name: /School Dashboard/ }).waitFor();
    await page
      .getByText("Signed in to your cloud account.", { exact: true })
      .waitFor({ state: "hidden" });
    for (const [nav, label] of modules) {
      if (width < 1024)
        await page.getByRole("button", { name: "Open navigation menu", exact: true }).click();
      await page.getByRole("button", { name: nav, exact: true }).click();
      const menu = page.getByRole("tablist", { name: label, exact: true });
      await menu.waitFor();
      await menu.scrollIntoViewIfNeeded();
      const metrics = await menu.evaluate((el) => {
        const css = getComputedStyle(el);
        return {
          clientWidth: el.clientWidth,
          scrollWidth: el.scrollWidth,
          overflowX: css.overflowX,
          flexWrap: css.flexWrap,
          overscrollX: css.overscrollBehaviorX,
          whiteSpace: css.whiteSpace,
          minTouchHeight: Math.min(
            ...[...el.querySelectorAll('[role="tab"]')].map(
              (t) => t.getBoundingClientRect().height,
            ),
          ),
          pageWidth: document.documentElement.scrollWidth,
          viewport: innerWidth,
        };
      });
      assert(
        metrics.overflowX === "auto" &&
          metrics.flexWrap === "nowrap" &&
          metrics.overscrollX === "contain" &&
          metrics.whiteSpace === "nowrap",
        `${label}: wrong computed scroll styles`,
      );
      assert(metrics.minTouchHeight >= 44, `${label}: tiny tap targets`);
      assert(
        metrics.pageWidth <= width + 1,
        `${label}: page overflow at ${width}: ${metrics.pageWidth}`,
      );
      const overflow = metrics.scrollWidth > metrics.clientWidth + 1;
      let touchScroll = null;
      if (overflow) {
        await menu.evaluate((el) => {
          el.scrollLeft = 0;
        });
        const box = await menu.boundingBox();
        const cdp = await context.newCDPSession(page);
        const start = box.x + box.width - 24,
          end = box.x + 24,
          y = box.y + box.height / 2;
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: start, y }],
        });
        for (let n = 1; n <= 8; n++) {
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: start + ((end - start) * n) / 8, y }],
          });
          await page.waitForTimeout(25);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(250);
        touchScroll = await menu.evaluate((el) => el.scrollLeft);
        assert(touchScroll > 0, `${label}: touch swipe did not move the menu`);
        await menu.evaluate((el) => {
          el.scrollLeft = el.scrollWidth;
        });
        await page.mouse.move(box.x + box.width / 2, y);
        await page.mouse.wheel(400, 0);
        await page.waitForTimeout(120);
        assert(
          await page.evaluate(() => window.scrollX === 0),
          `${label}: scrolling escaped to the page`,
        );
      }
      await menu.getByRole("tab").first().focus();
      await page.keyboard.press("End");
      await page.waitForTimeout(150);
      assert(
        await menu
          .getByRole("tab")
          .last()
          .evaluate((el) => el === document.activeElement),
        `${label}: End keyboard navigation failed`,
      );
      rows.push({
        width,
        label,
        ...metrics,
        overflow,
        touchScroll,
        keyboardEnd: true,
        pageScrollX: await page.evaluate(() => window.scrollX),
      });
      console.log(
        "PASS",
        width,
        label,
        metrics.clientWidth,
        metrics.scrollWidth,
        "touch:",
        touchScroll,
      );
    }
    await context.close();
  }
  assert(errors.length === 0, errors.join("\n"));
  await mkdir(".cache/portal-tabs-qa", { recursive: true });
  await writeFile(
    ".cache/portal-tabs-qa/result.json",
    JSON.stringify(
      {
        status: "passed",
        realComponents: true,
        isolatedFictionalDemo: true,
        liveAuthenticationTested: false,
        rows,
        errors,
        blockedOrigins: [...blockedOrigins],
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
}
