# UDML Verified Core Spec (Restricted)

## Goal
Provide a proof-oriented restricted core for UDML so theorem-prover formalization can start.

This is **not** a full proof of all generated Spring/React/SQLite programs. It is a restricted, formally stated core plus executable bounded mechanized checks.

## Restricted scope
- Domain: `Room`, `Booking`
- Booking fields: `id, roomId, start, end, status, charge, received, commission, rentalTaxPerNight`
- Status: `active | paid | cancelled`
- API operations: create booking, update booking
- Rule: no overlap for `active/paid` bookings in same room
- Calculation: `nights=end-start`, `rentalTax=rentalTaxPerNight*nights`, `balance=charge-(received+commission+rentalTax)`
- Persistence: abstract table/model (not SQL engine)
- UI: abstract state machine (not React/DOM)

## Formal model

### Types
- `Day = Nat`
- `Money = Int` (cents)
- `Status = Active | Paid | Cancelled`
- `Booking = {id, roomId, start, end, status, charge, received, commission, rentalTaxPerNight}`

### Predicates
`Valid(b) := b.start < b.end`

`Bookable(s) := s = Active ∨ s = Paid`

`Overlap(a,b) := a.start < b.end ∧ b.start < a.end`

`Conflict(a,b) := a.roomId=b.roomId ∧ a.id≠b.id ∧ Bookable(a.status) ∧ Bookable(b.status) ∧ Overlap(a,b)`

`NoConflict(set, b) := ∀x ∈ set, x.id=b.id ∨ ¬Conflict(x,b)`

### Transition semantics
`Create(bs,b,bs')` iff `Valid(b) ∧ NoConflict(bs,b) ∧ bs' = bs ∪ {b}`

`Update(bs,b,bs')` iff `Valid(b) ∧ NoConflict(bs\\{b.id},b) ∧ bs' = (bs\\{b.id}) ∪ {b}`

## Theorems (target)

### T1 Soundness of conflict check
`AcceptCreate(bs,b) -> Valid(b) ∧ NoConflict(bs,b)`

### T2 Completeness of conflict check (within model)
`Valid(b) ∧ NoConflict(bs,b) -> AcceptCreate(bs,b)`

### T3 Invariant preservation
If `InvNoConflicts(bs)` and `Create(bs,b,bs')`/`Update(bs,b,bs')` then `InvNoConflicts(bs')`

### T4 Balance correctness
`Calc(b).balance = b.charge - (b.received + b.commission + b.rentalTaxPerNight*(b.end-b.start))`

### T5 Generator determinism
`Generate(S)=Generate(S)`

### T6 Refinement/conformance (main target)
`WellFormed(S) -> Refines(SemTarget(Generate(S)), SemSpec(S))`

## Trusted Computing Base (for a real proof)
- Proof assistant kernel (Coq/Isabelle/Lean)
- Spec formalization correctness
- Compiler/runtime (if code extracted)
- Framework/runtime behavior (Spring/React/JVM/Node/SQLite/browser/OS) unless modeled

## Current status in this repo
- Bounded exhaustive mechanized checks are implemented in `reference_model.py`.
- Lean/Coq files contain theorem skeletons, **not kernel-checked proofs** in this environment.
