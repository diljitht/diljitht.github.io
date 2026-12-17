# Learn area Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline). Steps use checkbox syntax.

**Goal:** Add Grover and Shor examples, and a Learn area with nine lessons, live figures and an animated page for each example.

**Architecture:** Hash-based view switch (Editor | Learn) with the editor kept mounted; lessons are typed data rendered by a small block renderer; a `Figure` component steps a circuit using the existing `stateAt`, `diracText/diracLatex`, `typeset` and `QSphere`.

**Tech Stack:** React 19, TypeScript, Vitest, Playwright, MathJax (already bundled). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-qclearn-learn-area-design.md`

## Global Constraints
- Branch `learn-area`; commit per task, messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- No page scroll at 1366×768 and 1920×1080; the Learn view scrolls inside its container.
- Editor stays mounted (circuit, results, layout kept) while Learn is open.
- Palette gates only: h x y z s t rx ry rz cx cz swap ccx measure reset barrier; 8 wires max.
- Every state in a figure is computed by the simulator; lessons contain no hand-typed state values except in prose that a test also checks.
- Prose is plain text (never HTML); nothing plays by itself.
- Each task ends with `npm test` and `npm run typecheck` green.

## Review Focus
- Every example and figure circuit is valid (opens through `parse(serialize(doc))`, ≤ 8 wires, no overlapping gates) and produces the stated result in the simulator.
- Bad hash values (`#learn/nope`, `#learn/`, `#<script>`) show the lesson list, never crash or inject HTML.
- Switching Editor ↔ Learn keeps the circuit, run results and panel layout; Back/Forward follow the hash.
- Figures with a measure stop at it and say why; Play stops at the last step; steps are reachable by keyboard.
- Lesson LaTeX is balanced, and MathJax failure falls back to readable text.
- Page never scrolls at the two resolutions with a long lesson open.

---

### Task 1: Grover and Shor examples
**Files:** Modify `apps/web/src/examples.ts`; Test `apps/web/src/examples.test.ts` (new).
**Interfaces:** Produces `EXAMPLES` entries with `id: string` (`superposition`, `entangled-pair`, `ghz`, `interference`, `teleportation`, `grover-2`, `grover-3`, `shor-15`), `name`, `about`, `doc`.
- [ ] Step 1: Write failing tests: ids unique; `teleportation`: probabilities summed over states whose leftmost bit (qubit 2) is 1 are ≈ 0 and the other qubits are uniform (each of the four patterns of qubits 0 and 1 has 25%); each `doc` survives `parse(serialize(doc))`; `grover-2` run via `execute(doc, 4096)` gives only `'11'`-pattern (probabilities `{'11': 1}` within 1e-9 when auto-measured); `grover-3` probability of `'101'` ≈ 0.9453 (±0.001); `shor-15` after running: the counts' three rightmost bits are only `000`, `010`, `100`, `110`, each ≈ 25% (±5% of 8192 shots), and the four leftmost bits are `0000`; each doc has ≤ 8 wires.
- [ ] Step 2: Run `npx vitest run src/examples.test.ts` in `apps/web`. Expected: FAIL.
- [ ] Step 3: Implement. Add `sequence(qubits, ops)` that places each op `[name, wires, params?]` in the first column after the last gate overlapping its wire span; helpers `cswap(c, a, b)` = cx(b,a) ccx(c,a,b) cx(b,a) and `cp(θ, c, t)` = rz(θ/2) on c, cx, rz(−θ/2) on t, cx, rz(θ/2) on t. Teleportation (3 wires): H(q0), T(q0); H(q1), CX(q1,q2); CX(q0,q1), H(q0); CX(q1,q2), CZ(q0,q2); undo on q2: RZ(−π/4) then H; measure q2. Grover-2: H H, CZ, H H X X CZ X X H H, measures. Grover-3 (marks |101⟩, q0=1 q1=0 q2=1): H all, then twice [oracle: X q1, CCZ, X q1; diffusion: H all, X all, CCZ, X all, H all], measures; CCZ = H(target) CCX H(target). Shor-15 (a=2): X on q3; H on q0..q2; controlled-×2 from q0 on q3..q6 (swap(q5,q6) swap(q4,q5) swap(q3,q4), each as cswap); controlled-×4 from q1 (swap(q3,q5) swap(q4,q6) as cswaps); control q2 does nothing (a⁴ ≡ 1); inverse QFT on q0..q2 (swap q0,q2; then for j=0..2: cp(−π/2^(j−k)) for k<j; H(qj)); measure q0..q2. Adjust the inverse-QFT ordering until the test passes.
- [ ] Step 4: Run the test and `npm test`. Expected: PASS.
- [ ] Step 5: Commit `feat(web): Grover and Shor examples`.

### Task 2: Learn infrastructure and figures
**Files:** Create `apps/web/src/learn.ts` (hash hook + lesson types), `components/MiniCircuit.tsx`, `components/Figure.tsx`, `components/Prose.tsx`, `components/Learn.tsx`; Modify `App.tsx`, `styles.css`, `math.ts` (inline option); Tests `learn.test.ts`, `figure.test.tsx`.
**Interfaces:** Produces `type Block = {p:string}|{h:string}|{math:string}|{list:string[]}|{figure:{doc:Doc;caption:string}}`; `type Lesson = {id;title;summary;blocks:Block[]}`; `useView(): {view:'editor'|'learn'; lessonId:string|null; go(view,lessonId?)}` reading/writing `location.hash`; `<Figure doc caption onOpen/>`; `<Learn lessons examples onOpen/>`.
- [ ] Step 1: Failing tests: `parseHash('#learn/x')`→{view:'learn',lessonId:'x'}; `''`, `'#'`, `'#learn/'`, `'#<script>'`→ editor or learn with null; Figure: step 0 shows `|00⟩` text, final step of a Bell pair shows `0.707|00⟩ + 0.707|11⟩`, slider has aria-label, Play advances with fake timers and stops at the end, a doc with a measure stops at it and shows the note, Open in editor calls `onOpen(doc)`; Prose splits `$a$` into maths and leaves other text as text nodes (no HTML injection from `<b>`).
- [ ] Step 2: Run, expect FAIL. Step 3: Implement; top bar gets Editor | Learn buttons (`aria-pressed`); editor panels get `hidden` when view is learn (stay mounted); Learn view = lesson list (lessons then examples) + content, scrolling inside. Step 4: `npm test`, typecheck, PASS. Step 5: Commit.

### Task 3: Lessons and example pages
**Files:** Create `apps/web/src/lessons/{index,qubit,superposition,gates,measurement,two-qubits,entanglement,interference,three-qubits,algorithms}.ts`; Modify `Learn.tsx`, `App.tsx` (Examples message link "Watch how it works"); Test `lessons.test.ts`.
- [ ] Step 1: Failing tests: nine lessons with unique ids and non-empty summaries; each lesson except the first has ≥ 1 figure; every figure doc is valid and has ≤ 8 wires; `$` count in each prose block is even and braces balance in every LaTeX string; canonical claims from the simulator: H|0⟩ = |+⟩, H·Z·H equals X on |0⟩ (state |1⟩), Bell state amplitudes 1/√2; each of the seven examples has a Learn page; choosing an example shows a link to its page.
- [ ] Step 2: Run, expect FAIL. Step 3: Write the content (plain language, linear algebra assumed: kets as vectors, gates as unitary matrices, tensor product, Born rule, phase; Grover and Shor lesson explains the circuits shown). Step 4: PASS. Step 5: Commit.

### Task 4: e2e, README, final checks
- [ ] Add `e2e/learn.spec.ts`: Learn opens from the top bar, a lesson's figure Play reaches the last step, Open in editor switches back with the circuit loaded, no page scroll at 1366×768 and 1920×1080 with the longest lesson open, hash links work after reload, `#learn/nope` shows the list. README gets a "Learn" section. Run `npm test`, `npm run typecheck`, `npm run bench -w qclearn`, `npm run e2e -w qclearn-web`; then whole-branch review, then finishing-a-development-branch.
