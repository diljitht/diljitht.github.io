# Gates in qclearn

Generated from the library's own gate table by `apps/web/src/docgen.ts`; do not edit by hand.

A circuit method takes the angles first, then the wires, as in Qiskit: `qc.rx(theta, qubit)`, `qc.cp(theta, control, target)`, `qc.ccx(control1, control2, target)`. Gates without a method here can be added with `qc.append(new SomeGate(...), [wires])`; the class is in the last column. The editor offers only the gates in the [gate reference](gates.md).

| Gate | Qubits | Angles | Circuit method | Class |
| --- | --- | --- | --- | --- |
| `id` | 1 | none | `qc.id(...)` | `IGate` |
| `x` | 1 | none | `qc.x(...)` | `XGate` |
| `y` | 1 | none | `qc.y(...)` | `YGate` |
| `z` | 1 | none | `qc.z(...)` | `ZGate` |
| `h` | 1 | none | `qc.h(...)` | `HGate` |
| `s` | 1 | none | `qc.s(...)` | `SGate` |
| `sdg` | 1 | none | `qc.sdg(...)` | `SdgGate` |
| `t` | 1 | none | `qc.t(...)` | `TGate` |
| `tdg` | 1 | none | `qc.tdg(...)` | `TdgGate` |
| `sx` | 1 | none | `qc.sx(...)` | `SXGate` |
| `sxdg` | 1 | none | `qc.sxdg(...)` | `SXdgGate` |
| `rx` | 1 | theta | `qc.rx(...)` | `RXGate` |
| `ry` | 1 | theta | `qc.ry(...)` | `RYGate` |
| `rz` | 1 | phi | `qc.rz(...)` | `RZGate` |
| `p` | 1 | theta | `qc.p(...)` | `PhaseGate` |
| `r` | 1 | theta, phi | `qc.r(...)` | `RGate` |
| `u` | 1 | theta, phi, lam | `qc.u(...)` | `UGate` |
| `u1` | 1 | lam | none | `U1Gate` |
| `u2` | 1 | phi, lam | none | `U2Gate` |
| `u3` | 1 | theta, phi, lam | none | `U3Gate` |
| `cx` | 2 | none | `qc.cx(...)` | `CXGate` |
| `cy` | 2 | none | `qc.cy(...)` | `CYGate` |
| `cz` | 2 | none | `qc.cz(...)` | `CZGate` |
| `ch` | 2 | none | `qc.ch(...)` | `CHGate` |
| `cs` | 2 | none | `qc.cs(...)` | `CSGate` |
| `csdg` | 2 | none | `qc.csdg(...)` | `CSdgGate` |
| `csx` | 2 | none | `qc.csx(...)` | `CSXGate` |
| `swap` | 2 | none | `qc.swap(...)` | `SwapGate` |
| `iswap` | 2 | none | `qc.iswap(...)` | `iSwapGate` |
| `dcx` | 2 | none | `qc.dcx(...)` | `DCXGate` |
| `ecr` | 2 | none | `qc.ecr(...)` | `ECRGate` |
| `cp` | 2 | theta | `qc.cp(...)` | `CPhaseGate` |
| `crx` | 2 | theta | `qc.crx(...)` | `CRXGate` |
| `cry` | 2 | theta | `qc.cry(...)` | `CRYGate` |
| `crz` | 2 | theta | `qc.crz(...)` | `CRZGate` |
| `cu1` | 2 | lam | none | `CU1Gate` |
| `cu3` | 2 | theta, phi, lam | none | `CU3Gate` |
| `cu` | 2 | theta, phi, lam, gamma | `qc.cu(...)` | `CUGate` |
| `rxx` | 2 | theta | `qc.rxx(...)` | `RXXGate` |
| `ryy` | 2 | theta | `qc.ryy(...)` | `RYYGate` |
| `rzz` | 2 | theta | `qc.rzz(...)` | `RZZGate` |
| `rzx` | 2 | theta | `qc.rzx(...)` | `RZXGate` |
| `xx_minus_yy` | 2 | theta, beta | none | `XXMinusYYGate` |
| `xx_plus_yy` | 2 | theta, beta | none | `XXPlusYYGate` |
| `ccx` | 3 | none | `qc.ccx(...)` | `CCXGate` |
| `ccz` | 3 | none | `qc.ccz(...)` | `CCZGate` |
| `cswap` | 3 | none | `qc.cswap(...)` | `CSwapGate` |
| `rccx` | 3 | none | `qc.rccx(...)` | `RCCXGate` |
| `c3sx` | 4 | none | none | `C3SXGate` |
| `rcccx` | 4 | none | `qc.rcccx(...)` | `RC3XGate` |
| `global_phase` | 0 | phase | none | `GlobalPhaseGate` |
