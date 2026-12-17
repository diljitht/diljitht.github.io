# QCLearn Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Native).

**Goal:** Probe line + state panel (Dirac/MathJax + Q-sphere), gate ports, 8-qubit website limit.
**Architecture:** Pure functions in `apps/web/src/state.ts` (state at a column, Dirac LaTeX and plain text, Q-sphere points) tested without a browser; thin React components on top; MathJax imported dynamically.
**Spec:** `docs/superpowers/specs/2026-12-16-qclearn-redesign-design.md`

## Global Constraints
- Website limit 8 qubits; library untouched. No new runtime dependency except `mathjax` (lazy).
- State via the library's `Statevector`; exact up to 8 qubits.

## Review Focus
- A probe at column 0 shows |0…0⟩; a probe past the last gate shows the final state.
- Circuits with measure/reset/conditions before the probe never show a wrong state.
- Removing a wire or gate while the probe exists never crashes (probe clamps).
- Files and examples with more than 8 qubits are refused cleanly; older saved circuits in localStorage with >8 fall back to an empty circuit.
- MathJax failing to load leaves a readable plain-text state.

### Task 1: State functions
`state.ts`: `stateAt(doc, column): {state: Complex[]|null, limit: number|null, note: string|null}` (gates in columns < column; clamp at first measure/reset/conditional); `diracLatex(state, qubits)`, `diracText(state, qubits)`; `qsphere(state, qubits): Point[]` (`{bits, x, y, z, radius, hue, probability}`). Tests: Bell, |+⟩ with phase π/4, W state, zeros hidden, >8 terms truncation, qsphere positions (|0…0⟩ top, |1…1⟩ bottom), clamping.
### Task 2: 8-qubit limit
`MAX_WEB_QUBITS = 8` in document.ts used by addWire, files parse, restore; update tests and e2e that used 24 qubits.
### Task 3: Gate ports
Canvas Node draws input/output dashes; tests.
### Task 4: Probe line and panel
`components/Probe` (line + handle in Canvas), `components/StatePanel.tsx` (MathJax lazy, fallback text), `components/QSphere.tsx` (SVG, tilt slider, phase wheel); App wiring; component tests and Playwright (place probe on Bell: panel shows `|00⟩` and `|11⟩`, sphere has 2 dots).
### Task 5: Verify, review, finish
npm test, typecheck, build (check initial JS does not contain MathJax), e2e; one fresh review; merge choice.
