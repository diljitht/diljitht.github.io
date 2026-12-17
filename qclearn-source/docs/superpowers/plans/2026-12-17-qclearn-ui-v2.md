# QCLearn interface v2 Implementation Plan

**Goal:** Rebuild the website layout as one-screen resizable, detachable panels in the new look.
**Architecture:** `layout.ts` holds pure sizing rules and persistence; `Panel` and `Splitter` components use them; `App.tsx` composes panels; existing feature components are reused inside panels.
**Tech Stack:** React 19, Vite, Vitest + Testing Library, Playwright.
**Spec:** docs/superpowers/specs/2026-12-17-qclearn-ui-v2-design.md

## Global Constraints
- No page scroll at 1366×768 and 1920×1080; no new runtime dependencies; every existing behaviour and test intent stays.
- Panel minimum widths (one item): Gates 84, Circuit 300, State 250, Results 200, Tools 250.

## Review Focus
- Dragging any splitter to an extreme never makes panels overlap or exceed the window.
- Detach, drag and dock keep the panel's state (probe, results, form inputs).
- Corrupt or old layout data in local storage falls back to defaults.
- Keyboard users can reach every control and the splitters (arrow keys) and the detach buttons.
- Circuit with 1000 columns and 8 wires still scrolls inside its panel and keeps drag and drop working.

### Task 1: Layout rules
`layout.ts` (clamp widths/heights given window size and minimums, defaults, load/save with validation) + tests.
### Task 2: Panel and Splitter
`components/Panel.tsx` (header, actions, detach/dock, drag, `float` state), `components/Splitter.tsx` (pointer and arrow-key resize) + tests.
### Task 3: Compose the app
`App.tsx` regrouped: top bar, Gates, Circuit (toolbar), State, Results, Tools tabs; Export at the bottom of Code; restyle (`styles.css`); update existing tests for tabs/regions.
### Task 4: End-to-end, docs, review, finish
Playwright layout flow, README, full checks, whole-branch review, finish.
