# QCLearn interface v2 — design

Approved by the user on 2026-12-17 from the clickable mockup `docs/mockups/redesign-v4.html` ("This looks okay. Now you can proceed", then "Build the new interface").

## Intent
The page looked plain and sprawled over a scrolling page. Make it one dense screen with logical control placement, in a look drawn from the subject (the phase colour wheel), where every panel can be resized and detached.

## Goals
- Whole interface fits the window; the page never scrolls.
- Panels: Gates, Circuit, State, Results, Tools (tabs: Gate, Noise, Angles, Custom, Expect, Code). Layout: Gates left; Circuit top centre; State and Results side by side under it; Tools right.
- Control placement: Undo, Redo, + Wire, Shots and Run live in the Circuit panel header; Examples, Open, Save, theme and Reset layout in the top bar; Export is at the bottom of the Code tab; each panel has a detach/dock button.
- Resize panels by dragging the bars between them; limits keep each panel at least as wide as one item, so nothing overlaps.
- Detach any panel as a floating window (drag by its title, resize from the corner) and dock it back. Sizes persist in local storage; Reset layout restores the defaults.
- Contents keep their size: tiles do not stretch, rows wrap when there is room for another item, and what does not fit is clipped. The circuit, the code and the results list scroll inside their panels because their contents can be unbounded.
- Look: cool paper, ink, and four phase-wheel hues for gate families and the probe; dark mode with the same hues.

## Non-goals
Changing what the circuit, state, noise or export features do; touch-specific layouts below 900 px wide (the page keeps its minimum sizes and clips); moving panels to other docking slots.

## Anti-goals
Anything that makes a panel overlap another when docked; features hidden behind clicks that were one click before without being reachable at all.

## Approaches considered
1. Restyle in place and keep the stacked page — does not meet the one-screen requirement.
2. A docking library — heavy, and a new dependency for a layout this size.
3. **Chosen:** flex rows and columns with pointer-driven splitters and CSS `position: fixed` floating panels; the same React elements stay mounted when a panel floats, so state is never lost.

## Left to the builder
Exact pixel sizes, the font (system stack unless a bundled font is approved), colours within the stated hues.
