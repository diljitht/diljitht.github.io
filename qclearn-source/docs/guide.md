# QCLearn user guide

QCLearn is a quantum circuit editor and a short course in one page. You build a circuit by placing gates on wires, run it on a simulator in your browser, and look at the state it makes. Nothing you build leaves your browser.

- [A first circuit](#a-first-circuit)
- [The screen](#the-screen)
- [Placing and editing gates](#placing-and-editing-gates)
- [Wires](#wires)
- [Running and reading results](#running-and-reading-results)
- [Looking at the state](#looking-at-the-state)
- [Examples, saving and opening](#examples-saving-and-opening)
- [The Learn view](#the-learn-view)
- [Arranging the panels](#arranging-the-panels)
- [Keyboard](#keyboard)
- [Messages you may see](#messages-you-may-see)
- [Limits](#limits)
- [Reading bit strings](#reading-bit-strings)

Other pages: [gate reference](gates.md), [examples](examples.md), [the qclearn library](library.md).

## A first circuit

This builds a Bell pair, two qubits that always agree.

1. In the **Gates** panel, drag **H** onto the first wire (q0) in the **Circuit** panel. You can also click **H** and then click a spot on the wire.
2. Drag **CX** so that it sits to the right of the H and spans q0 and q1. The dot is the control (q0) and the plus is the target (q1).
3. Press **Run**.

The **Results** panel then shows counts for `00` and `11` only, each about half of the shots, and under *State probabilities* exactly 50.0% each. You never see `01` or `10`: measuring one qubit settles the other.

To see why, press **Show state** in the **State** panel and move the mark over the gaps between columns. Before the CX the state is `(|00⟩ + |01⟩)/√2`, and after it `(|00⟩ + |11⟩)/√2`. The first is what H made from `|00⟩`; the second is what CX did to it. The numbers for this circuit are on the [examples](examples.md#entangled-pair) page.

## The screen

The editor has six panels and a top bar.

| Panel | What it is for |
| --- | --- |
| **Gates** | The gates you can place: H, X, Y, Z, S, T, RX, RY, RZ, CX, CZ, SWAP, CCX, measure, reset and barrier. |
| **Circuit** | The wires and the circuit. Undo, Redo, Shots and Run are in its title bar; each wire has a **×** beside its name, and the last wire has a **+**. |
| **State** | The state at any point on the wires, as a sum of basis states and as a Q-sphere. |
| **Results** | Counts from the last run and the exact probabilities. |
| **Gate** | What the selected gate (or the gate you picked in Gates) does, and its settings. |
| **Python** | The circuit as Qiskit code, below the Gate panel, with an **Export** button under the code. |

The top bar has the **Editor / Learn** switch, the **Examples** menu, **Open** and **Save**, a **Light / Dark** switch and **Reset layout**. A footer at the bottom of the window shows the number of wires and gates.

## Placing and editing gates

**Placing.** Drag a gate from **Gates** onto a wire, or click the gate once (it stays highlighted) and click a cell in the circuit. A gate goes in the cell you drop it on; if that cell is taken, it goes in the first free column to the right. Two gates that touch the same wire cannot share a column. A gate that spans several wires (CX, CZ, SWAP, CCX) also blocks every wire between its ends in that column.

Press **Escape** to put the gate down (stop placing).

**Selecting.** Click a gate in the circuit. The **Gate** panel then shows its name, what it does and its settings:

- **Wire / Control / Target.** For gates on several wires, pick which wires they use. CX has a *Control* and a *Target*; CCX has *Control 1*, *Control 2* and *Target*; CZ and SWAP have two wires (CZ is symmetric, so the order does not matter).
- **Angle.** RX, RY and RZ have one angle. You type it as a plain number of π: `0.5` is π/2, `1` is π, `-0.25` is −π/4. Press Enter or click away to apply it. Text such as `pi/2` is not accepted; the panel says *Type a number, such as 0.5 for a quarter turn.*
- **Delete gate.** Removes it. (The **Delete** or **Backspace** key does the same.)

**Moving.** Drag a gate sideways or to another wire to move it. To reconnect only one end of a CX, CZ, SWAP or CCX, drag that end straight up or down within its column.

**Measure, reset, barrier.**

- *Measure* reads the qubit as 0 or 1 and sends the result down a double line to a [classical wire](#wires). The first measure you place makes the first classical wire (c0) for you; each later one takes the first classical wire nobody writes to yet, adding one if needed. Select a measure and use **Store result in** in the Gate panel to send it to a different classical wire.
- *Reset* puts the qubit back to 0.
- *Barrier* is a divider across all wires. It does not change the state.

What each gate does to each basis state is in the [gate reference](gates.md).

## Wires

The wires start short and grow: each one ends two columns after the last gate, so there is always an empty column to drop the next gate into. A new circuit has two qubit wires, q0 at the top. The **+** beside the last wire's name adds one more below it, up to eight; at eight wires it is greyed out. The **×** beside a wire's name removes it, and is greyed out for q0, which cannot be removed: **every gate on that wire is removed with it**, the wires below move up, and barriers just lose that wire. Use **Undo** to bring a wire back.

**Classical wires** (c0, c1, …) are drawn below the qubit wires as double lines. A qubit wire carries a quantum state; a classical wire holds one ordinary bit, 0 or 1, which a measure writes into. Gates cannot be placed on a classical wire. The **+** beside the last classical wire adds another (up to eight, then greyed out), though a measure adds its own when it needs one. The × button beside a classical wire removes it (greyed out for c0, which cannot be removed) **and every measure that wrote to it**; the ones below move up. Several measures may write to the same classical wire, and the later one wins.

## Running and reading results

Set **Shots** (1 to 100,000, default 1024) and press **Run**. While it runs the button reads **Cancel**. A long circuit with many measurements in the middle can take a while.

The **Results** panel shows:

1. A reminder of which bit is which. With no measure gates: *In each result the rightmost bit is q0.* With measure gates: *In the counts the rightmost bit is c0, the first classical wire. In the state probabilities it is q0.*
2. A note, *No measure gates, so every qubit was measured at the end*, when you drew no measure. In that case there is one bit per qubit. With measure gates, the counts have **one bit for each classical wire, with c0 on the right**, holding what the measures wrote there (a classical wire nobody wrote to stays 0). So one measure of q2 into c0 gives counts of just `0` and `1`.
3. **Counts**, a bar for each outcome you saw. The counts are random: run again and they change a little. With N shots an outcome of probability p turns up about N·p times, give or take about √(N·p·(1−p)).
4. **State probabilities**, the exact chance of each outcome, computed from the state rather than sampled, so they do not change between runs.

State probabilities are left out when the circuit has a *reset*, or a gate on a qubit after it was measured, because then the result depends on chance. The panel says so. At most 64 outcomes are drawn, the most frequent ones.

If you change the circuit after a run, the Results panel says *The circuit changed. Run again to see results.*

## Python code

The **Python** panel shows your circuit as a complete Qiskit script and follows every edit. **Export** saves exactly that text as `circuit.py`.

- Install Qiskit with `pip install qiskit` and run `python circuit.py`. The script uses Qiskit's built-in `BasicSimulator`, so nothing else is needed.
- The number of shots is the one in the Circuit panel.
- With no measure gates the script ends with `qc.measure_all()`, as the editor does, and the rightmost bit is q0. With measure gates the rightmost bit is c0, the first classical wire.
- Angles are written as fractions of `pi` when they are one (for example `pi / 4`), and otherwise as the exact number.

## Looking at the state

In the **State** panel press **Show state**. A mark appears between the columns of the circuit. Click another gap to move it, or focus it and use the left and right arrow keys. **Escape** (while the mark is focused) or **Hide state** removes it.

The panel shows the state at the mark:

- **As a sum.** For example `(|00⟩ + |11⟩)/√2`; the plain-text line below is the same state in simpler text with numbers rounded to three places. When there are more than 8 terms the smallest are hidden and the panel says how many.
- **On a Q-sphere.** Each basis state with any chance is a dot. Its **height** is the number of 1s in its label, so `|0…0⟩` is at the top and `|1…1⟩` at the bottom. Its **size** grows with its probability. Its **colour** is its phase: the hue angle equals the phase angle, so phase 0 is red and phase π is cyan. Hover a dot for its exact label, probability and phase.

Two things to know:

- The mark cannot go past the first measure or reset, because the state after a measurement depends on the result. The panel says so.
- The state is exact and global phase is not shown: it can never be observed.

## Examples, saving and opening

- **Examples** loads a ready-made circuit in place of the current one (use Undo to go back): superposition, an entangled pair, GHZ, interference, teleportation, Grover on 2 and 3 qubits, and Shor for 15. After you pick one, a **Watch how it works** button opens its page in the Learn view. All of them, with the numbers they produce, are on the [examples](examples.md) page.
- **Save** downloads the circuit as `circuit.qclearn.json`. **Open** loads such a file. Files over 1 MB or not made by QCLearn are refused with *That file isn't a valid QCLearn circuit.*
- The circuit you are working on is also kept in your browser, so a refresh does not lose it. If what was saved cannot be read, it is kept under another name instead of being overwritten.

## The Learn view

Press **Learn** in the top bar. It has nine lessons on how a quantum computer works, written with the maths, and a page for each example circuit. Each figure steps through a circuit and shows the exact state after each column, as a sum and on the Q-sphere. **Open in editor** loads a figure so you can change it. A lesson has its own address (for example `#learn/entanglement`), so you can link to it and the Back button works.

The lessons in order: a qubit and Dirac notation; superposition, probability and phase; gates are unitary matrices; measurement and reset; two qubits and controlled gates; entanglement; interference and phase kickback; three qubits and the Toffoli gate; teleportation, Grover and Shor.

## Arranging the panels

The whole editor fits one window with no page scroll.

- Drag the bars between panels, or focus a bar and press the arrow keys, to resize. Each panel keeps a minimum width and panels never overlap.
- The ⧉ button in a panel's title bar detaches it as a floating window you can move and resize; ⇲ puts it back. **Reset layout** restores the defaults.
- Gates is short at first, so State and Results run along the bottom of the window from its left edge. Drag the bar above State down past its smallest size to make Gates as tall as the window; drag the grip at the bottom of Gates upward to shorten it again. **Reset layout** restores the short Gates.
- Tiles keep their size. A circuit longer than its panel scrolls sideways, and a wider panel shows more of it.
- The layout and the Light / Dark choice are remembered in your browser.

## Keyboard

| Keys | What they do |
| --- | --- |
| Ctrl+Z (⌘Z) | Undo |
| Ctrl+Shift+Z or Ctrl+Y (⌘ on a Mac) | Redo |
| Delete or Backspace | Delete the selected gate |
| Escape | Stop placing a gate and deselect |
| Arrow keys in the circuit grid | Move between cells |
| Left / Right arrows on the state mark | Move the mark one gap |
| Arrow keys on a panel divider | Resize the panels |

The shortcuts do nothing while you are typing in a field (Shots, an angle) or while the Learn view is open.

## Messages you may see

| Message | What it means |
| --- | --- |
| `There is no room for that gate.` | The circuit is full where you tried to put it. |
| `A circuit holds at most 1000 gates.` | You reached the limit. |
| `Press Run to simulate this circuit.` | Nothing has been run yet. |
| `The circuit changed. Run again to see results.` | The results are for an older version of the circuit. |
| `State probabilities aren't shown for circuits that reset a qubit.` | A reset makes the outcome depend on chance. |
| `State probabilities aren't shown when a gate follows a measure.` | A gate acts on a qubit after it was measured. |
| `That file isn't a valid QCLearn circuit.` | **Open** was given something else, or a file that is too large or damaged. |

A gate that needs more wires than the circuit has says *needs N wires. Add a wire first.*

## Limits

| What | Limit |
| --- | --- |
| Wires | 8 |
| Classical wires | 8 |
| Gates in a circuit | 1,000 |
| Shots | 1 to 100,000 |
| File size to open | 1 MB |

Each extra qubit doubles the work, which is why the limit is 8.

## Reading bit strings

Wherever QCLearn writes a bit string for qubits (probabilities, states such as `|010⟩`, and counts of a circuit with no measure gates), **the rightmost bit is q0**, the top wire. In the counts of a circuit with measure gates, the bits are the classical wires and **the rightmost bit is c0**. So `|01⟩` means q0 = 1 and q1 = 0. This is Qiskit's convention. For three wires, `101` means q2 = 1, q1 = 0, q0 = 1.

Not affiliated with or endorsed by IBM.
