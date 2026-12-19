# UDML Verified Core (proof-oriented starter)

This folder starts the "full theorem-prover proof" path for UDML.

## Contents
- `core-spec.md` - restricted formal spec, semantics, theorem targets, TCB.
- `reference_model.py` - executable reference semantics + bounded exhaustive mechanized checks.
- `proof-report.json` - generated report.
- `theorems.lean` - Lean 4 theorem skeletons (not machine-checked here; Lean not installed).
- `theorems.v` - Coq theorem skeletons (not machine-checked here; Coq not installed).

## What this proves now
- Bounded exhaustive mechanized checks for restricted UDML core (overlap/conflict, create/update invariant preservation, balance formula, transition validity, reference generator conformance, determinism).
- Not a full kernel-checked Coq/Isabelle/Lean proof of all possible generated Spring/React/SQLite programs.

## Run
```bash
python3 udml-standalone/research/formal/verified-core/reference_model.py
```
