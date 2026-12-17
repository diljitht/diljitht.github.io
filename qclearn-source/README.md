# QCLearn

A beginner's introduction to quantum computing. Build circuits by dragging gates onto wires, run
them in the browser, and see the state (as a sum of basis states and on a Q-sphere) after any gate.
Underneath is `qclearn`, a small dependency-free JavaScript library that simulates circuits and
matches Qiskit's results.

Not affiliated with or endorsed by IBM.

## Documentation

- [User guide](docs/guide.md): the editor, panel by panel, with every message and limit.
- [Gate reference](docs/gates.md): what each gate does to each basis state, with its matrix.
- [Examples](docs/examples.md): the eight example circuits with their code and exact results.
- [The qclearn library](docs/library.md) and [its gate list](docs/qclearn-gates.md).

The numbers in these pages are not typed by hand. `gates.md`, `examples.md` and `qclearn-gates.md` are generated
from the simulator, and `npm test` fails if one is out of date or if a code block in `library.md` prints something
other than what its comment says. After changing a gate or an example, regenerate them with
`UPDATE_DOCS=1 npm test` (on Windows PowerShell: `$env:UPDATE_DOCS=1; npm test`).

## Run it

Needs Node 26.

    npm install
    npm run dev -w qclearn-web        # development server
    npm run build -w qclearn-web      # static site in apps/web/dist

Host `apps/web/dist` on any static file server. The live copy is published at `diljitht.github.io/qclearn/`: run `npm run publish-site -- <path to a clone of diljitht.github.io>`, which builds the site and copies it into that repo's `qclearn/` folder, then commit and push there. There is no backend, and circuits never leave
the visitor's browser.

## Learn

The site has a **Learn** view beside the editor (the Editor / Learn switch in the top bar). It has nine lessons on how a quantum computer works and how to build circuits, with the maths, assuming you already know linear algebra, and a page for each example circuit: teleportation, Grover's search (2 and 3 qubits) and Shor's algorithm for 15, as well as the basic ones. Each figure steps through a circuit and shows the exact state after every column, as a sum of basis states and on the Q-sphere. The numbers come from the same simulator as the editor. "Open in editor" loads any figure so you can change it. Pages have their own address (for example `#learn/entanglement`).

## The interface

The whole editor fits one window with no page scroll. It has six panels: Gates, Circuit, State,
Results, Gate (the details of the selected gate) and Python (the circuit as Qiskit code, with an Export button). Undo, Redo, Shots and Run are in
the Circuit panel's title bar. The gates are H, X, Y, Z, S, T, RX, RY, RZ, CX, CZ, SWAP, CCX, measure,
reset and barrier. A measure sends its result to a classical wire (c0, c1, …) drawn below the qubits; the wires start short and grow as you add gates. Circuits can be saved to a file and opened again; Examples has ready-made ones.

- Drag the bars between panels, or focus one and press the arrow keys, to resize. Each panel keeps
  a minimum width, and panels never overlap.
- The ⧉ button in a panel's title bar detaches it as a floating window you can move and resize;
  ⇲ puts it back. "Reset layout" in the top bar restores the defaults.
- Tiles keep their size. A circuit longer than its panel scrolls sideways, and a wider panel shows more of it.
- The layout and the theme are remembered in the browser.

## Use the library

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(2, 2)
qc.h(0).cx(0, 1).measure([0, 1], [0, 1])
new Simulator().run(qc, { shots: 1024 }).result().get_counts()   // only '00' and '11', about 512 each (random)
```

The package is TypeScript source and is not published to npm yet.

The library has circuits, the standard gates (listed in [docs/qclearn-gates.md](docs/qclearn-gates.md)),
`measure`, `reset` and `barrier`, state vector simulation (`Statevector`) and shot-based simulation
(`Simulator`). It has no runtime dependencies. See [docs/library.md](docs/library.md) for the full guide.

## Limits

- Up to 8 qubits (the same limit as the website); 1 to 100,000 shots.
- State probabilities are shown for up to 8 qubits.
- Counts match Qiskit's distribution, not its individual random draws.
- Measuring in the middle of a large circuit is slow: each distinct run of outcomes is
  simulated separately. The website has a Cancel button.

## Tests

The JavaScript tests compare against gate matrices, states and counts saved from real Qiskit, so
they need no Python:

    npm test
    npm run typecheck
    npm run bench -w qclearn

These need Python 3.15 with Qiskit (`py -3.15 -m venv .venv`, then
`.venv\Scripts\python -m pip install -r tools/requirements.txt`; Windows paths):

    .venv\Scripts\python tools/make_fixtures.py  # regenerate the reference results
    npx playwright install chromium              # once
    npm run e2e -w qclearn-web                    # browser tests

## Licence

Apache-2.0. Gate matrices follow Qiskit's (Apache-2.0).
