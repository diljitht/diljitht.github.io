# QCLearn Learn area (part 2 of 2)

## Intent
QCLearn is a beginner's introduction to quantum computing. Part 1 removed the advanced features. Part 2 adds
a **Learn** area inside the website: written lessons with the maths, and live figures that step through a
circuit showing the exact state (Dirac notation and Q-sphere) after every gate. The owner decided the
audience **already knows linear algebra**, so lessons teach only the quantum basics a circuit designer needs.

## Goals
- A "Learn" view in the site, beside the editor, with a list of lessons and one lesson shown at a time.
- Lessons are text with LaTeX maths (inline and display) and figures; each figure has "Open in editor".
- A figure is a small circuit with a step slider and Play/Pause; at each step it shows the circuit with the
  current column marked, the Dirac sum (MathJax, plain-text fallback) and the Q-sphere. All values are
  **computed by the simulator**, never typed in.
- **New examples (owner request):** *Grover search, 2 qubits* (finds |11⟩ with probability 1), *Grover search, 3 qubits* (marks |101⟩, two rounds, about 94.5%), *Quantum teleportation* (qubit 0 holds a state with a phase, made by H then T; a Bell pair on qubits 1 and 2; Alice's CX and H; the corrections as controlled gates, CX from qubit 1 and CZ from qubit 0 onto qubit 2, which is the deferred-measurement form because the site has no classically controlled gates; undoing the preparation on qubit 2 and measuring it always reads 0, proving the state arrived), and *Shor: factoring 15* (a = 2: 3 counting qubits + 4 work qubits = 7 wires; the counting register reads 000, 010, 100 or 110 with equal probability, which gives the period 4 and the factors 3 and 5). Built only from the kept gates: controlled-swaps are a CX, a CCX and a CX; controlled phases are RZ and CX; the final counting-register measures are included so Run shows counts. Tests assert these results from the simulator.
- Each of the seven Examples also gets a figure page ("Watch how it works"), reachable from the Examples menu message and from the Learn list.
- Lessons (assumes linear algebra): 1 A qubit and Dirac notation; 2 Superposition, the Born rule, the Q-sphere and phase; 3 Gates as unitary matrices (H X Y Z S T, rotations) and composing them; 4 Measurement and reset; 5 Two qubits: tensor product, CX CZ SWAP; 6 Entanglement (Bell, GHZ); 7 Interference and phase; 8 Three qubits: Toffoli, reading counts; 9 Protocols and algorithms: quantum teleportation, Grover's search and Shor's factoring (the circuits below, step by step).

## Non-goals / anti-goals
- No quizzes, progress tracking, accounts, translations, or AI model (a later, separate decision; if added it must be tiny and CPU-only).
- No new runtime dependencies; no router library; works offline (MathJax already bundled).
- Do not teach linear algebra itself, and do not add back any advanced feature.
- No hand-typed state values in lessons: every state shown is computed.

## Constraints
- The editor keeps its one-screen layout; the Learn view scrolls inside its own container, the page does not scroll.
- The editor stays mounted while Learn is open, so the circuit, results and layout are not lost.
- Figures only follow circuits with no measure or reset before the end; a figure containing one stops at it and says why (existing `stateAt` behaviour).
- Reduced motion: nothing plays by itself; Play is a button.
- Keyboard: slider, Play/Pause, lesson list and Open in editor are all reachable and labelled.

## Approaches
1. Learn area inside the site with live figures. **(chosen by the owner)**
2. Side drawer next to the editor. Rejected: the layout is already tight at 1366×768.
3. Separate static documentation site. Rejected: no animation, formulas could drift from the simulator.

## Design
- **Navigation:** the top bar gets a two-button switch, Editor and Learn. The address hash records the view (`#learn/<lesson-id>`), so a lesson can be linked and the Back button works. No router library: a small hook reads and writes `location.hash`.
- **Lesson format:** typed data in `apps/web/src/lessons/*.ts`. A lesson is `{ id, title, summary, blocks }`; a block is `{ p: string }` (prose; `$…$` is inline maths), `{ math: string }` (display LaTeX), `{ h: string }` (sub-heading), `{ figure: { doc: Doc; caption: string; start?: number } }`, or `{ list: string[] }`. Prose is plain text, never HTML.
- **Figure:** `components/Figure.tsx` takes a `Doc`, draws `MiniCircuit` (SVG: wires, gates, ports, current-column marker), the Dirac sum through `typeset` with `diracText` as fallback, and the existing `QSphere`; controls are a range input (step 0..columns), Play/Pause (advances every 900 ms, stops at the end) and Open in editor (loads the doc into the editor and switches view).
- **Examples:** `EXAMPLES` gains an `id`; the Learn list has an "Examples" group with one figure page each (the existing `about` text plus the figure). Picking an Example in the top bar keeps loading it as today and adds a "Watch how it works" link to the status message.
- **Maths accuracy:** tests check that every figure doc is valid (parses through `parse(serialize(doc))`, within 8 wires, no measure before the final column), every lesson has at least one figure except the intro, LaTeX in prose has balanced `$` and braces, and a few canonical states are asserted from the simulator (H gives |+⟩, H·Z·H = X, Bell state).

## Left to the builder
Visual styling of lessons and figures within the existing tokens; exact wording (written by me, reviewed by the owner for tone); the MiniCircuit geometry; how figures for lessons with more than one column group split the circuit.

## Calls I made (owner to check)
Hash-based navigation instead of a router library; lesson content as TypeScript data instead of Markdown files (no build step, typed, testable); Play advances every 900 ms; nine lessons plus seven example pages.
