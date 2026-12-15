# Independent scrolling for in-portal tab menus

`src/components/ui/tabs.tsx` now has an **opt-in `scrollable` prop**. It is enabled for Results/Academics, Attendance, Fees, Staff/Payroll, Settings and Customize/Design. Public/login tab layout is unchanged.

## Copyable usage

```tsx
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

<Tabs defaultValue="marksheet" className="min-w-0 max-w-full space-y-4">
  <TabsList scrollable aria-label="Results sections" className="bg-slate-200/80">
    <TabsTrigger value="marksheet">Subject Marksheet</TabsTrigger>
    <TabsTrigger value="broadsheet">Class Broadsheet & Report Cards</TabsTrigger>
    <TabsTrigger value="remarks">Conduct & Remarks</TabsTrigger>
  </TabsList>
  <TabsContent value="marksheet">{/* Existing content */}</TabsContent>
  <TabsContent value="broadsheet">{/* Existing content */}</TabsContent>
  <TabsContent value="remarks">{/* Existing content */}</TabsContent>
</Tabs>
```

The provided shared component expands `scrollable` to:

```text
flex w-full min-w-0 max-w-full flex-nowrap
 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x
 whitespace-nowrap [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5
 [&>[role=tab]]:min-h-11 [&>[role=tab]]:shrink-0
```

- The **tab list itself** is the scroller, not the page and not the content panel.
- `flex-nowrap` and non-shrinking triggers keep labels readable on one row.
- Width bounds and `min-w-0` prevent intrinsic tab widths from widening a flex/grid page.
- `overscroll-x-contain` prevents horizontal scroll chaining at the menu edges; `touch-pan-x` lets horizontal swipes pan the menu.
- A thin scrollbar provides a scroll affordance. Tabs retain native buttons, Radix roles/roving keyboard focus and active-state styling. Tap targets are at least 44 CSS pixels tall.
- Customize/Design's grid control column gets `min-w-0`. The marksheet scope selector and action row are bounded/wrapped to remove adjacent pre-existing phone overflow discovered during real browser checks. No global page clipping or broad `body { overflow-x:hidden }` workaround is used. Table/print layouts are unchanged.

## Browser verification

[`portal-tabs-browser-qa.json`](portal-tabs-browser-qa.json) records all **18 combinations**: six actual portal modules at **390, 768 and 1280 CSS pixels**. Checks passed for:

- Computed `overflow-x: auto`, `flex-wrap: nowrap`, `white-space: nowrap`, `overscroll-behavior-x: contain`.
- Actual tab heights ≥44 pixels, no page-width overflow.
- Synthetic touch swipes move the menu when it overflows; horizontal wheel input at the end does not move the page (`scrollX === 0`).
- Keyboard End focuses the final tab. No JavaScript page errors.

This uses the existing **isolated real-component recording SPA** with fictional records, not live school authentication or real private data. The recording config now aliases newer paper/learner scanning and public-branding server functions to fail-closed demo adapters, so browser QA never executes production server functions. No production auth or server module was modified. This is browser-engine testing, not a physical-phone claim.

Reproduce after installing the existing project dependencies:

```sh
# Transient QA dependencies only; do not modify package manifests/locks:
npm install --no-save --no-package-lock --legacy-peer-deps @playwright/test @sparticuz/chromium
npx vite --config scripts/walkthrough-studio/vite.config.mjs
# In another terminal:
node scripts/check-portal-tab-scroll.mjs
```

Minimal Linux environments may need Chromium's bundled `al2023.tar.br` libraries extracted and added to `LD_LIBRARY_PATH`. The script writes scratch results only to ignored `.cache/portal-tabs-qa`. Outbound origins are blocked; it only uses the explicitly fictional recording identity and local adapters. Unit tests additionally cover opt-in isolation, forwarded refs, class override precedence, Radix keyboard selection and all six call sites.
