# QCLearn website redesign: see the state at every point

Approved in conversation on 2026-12-16.

## Intent
"Simple by default, powerful when needed." A beginner sees the same calm editor as now. Anyone can ask what the quantum state is at any point of the circuit, written in Dirac notation, with a Q-sphere that makes phase visible.

## Goals
- A **probe line**: click the gap between two columns and a vertical line appears across all wires; drag it to move it; Escape or its close button removes it. Nothing new is on screen until the probe is placed.
- A **state panel** for the probe: the state in Dirac notation typeset with MathJax (loaded only when the panel first opens), zero terms hidden, at most 8 terms shown with "and N smaller terms" after that.
- A **Q-sphere** in the panel: one dot per basis state, placed by its number of ones (all-zeros at the top, all-ones at the bottom), sized by probability, coloured by phase, with a phase colour wheel legend. Updates while the probe moves.
- **Gate ports**: every gate tile shows one short dash per input on its left and one per output on its right (a 2-qubit gate: two each side). Measure shows its input only; barrier shows none.
- The website's maximum is **8 qubits** (was 24). Files with more are refused with the existing message. The library still simulates up to 24.

## Non-goals
Noise (stage 3 of the library, and its own website switch afterwards); 3D rotation by dragging the sphere (a fixed viewpoint with a "tilt" slider is enough); showing states for circuits that measure before the probe.

## Anti-goals
A page that looks busier by default; a heavy first load (MathJax must not be in the initial bundle).

## Constraints
- The state at the probe is the exact state after every gate left of the line. If a measure, reset or condition is left of the line, the panel says "The state depends on measurement results, so it is shown only before the first measure" and the probe is clamped there.
- Accessible: the panel is a labelled region; the state also appears as plain text (`0.707|00⟩ + 0.707|11⟩`) for screen readers and before MathJax has loaded or if it fails to load.
- Everything keeps working with no network access to MathJax (fallback to plain text).

## Approaches considered
1. KaTeX instead of MathJax: smaller, but the user asked for MathJax.
2. MathJax loaded eagerly: simplest, but adds ~1 MB to every first visit. Rejected.
3. **MathJax loaded on first panel open (chosen).**
Q-sphere: SVG drawn from a pure function (chosen: testable, no WebGL) versus WebGL (rejected: heavy, hard to test).

## Left to the builder
Exact colours and sizes; the formatting of coefficients (use fractions of √2, √3 etc. when they match within 1e-9, else 3 decimals); the phase-to-colour map (hue = phase angle).
