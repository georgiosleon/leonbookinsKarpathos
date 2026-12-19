# UDML Formal Model and Proof Obligations (v0.1)

This document formalizes UDML as a mathematical object and defines proof obligations.  
Because Coq/Isabelle/Lean/Z3 are not installed in this environment, obligations are discharged by **executable mechanized checks** (`mechanized_checks.py`) over the concrete UDML artifacts. This is a machine-checked consistency proof for the modeled properties, not a full interactive theorem-prover proof of all possible programs.

## 1. Specification object

A UDML specification is:

$$
S = (M, D, R, U, A, P, B, E, X)
$$

- $M$ metadata
- $D$ domain entities/fields/types
- $R$ rules
- $U$ UI screens/components/actions
- $A$ API operations (REST/SOAP bindings)
- $P$ SQL persistence mapping
- $B$ state machines/data actions
- $E$ events/subsystems
- $X$ traceability/scenarios

## 2. Core sets

- $ID_R(S)$ = rule IDs
- $ID_{UI}(S)$ = screen/component IDs
- $ID_{API}(S)$ = API operation IDs
- $ID_{EVT}(S)$ = event IDs
- $ID_{SUB}(S)$ = subsystem IDs

## 3. Axioms / Well-formedness constraints

### A1. ID uniqueness
For each ID namespace $N$:
$$
\forall i,j \in N,\ i\neq j \implies id(i) \neq id(j)
$$

### A2. Rule references resolve
$$
Refs_R(S) \subseteq ID_R(S)
$$

### A3. API references resolve
$$
Refs_{API}(S) \subseteq ID_{API}(S)
$$

### A4. State machine transitions are well-typed
For state machine $sm=(Q,q_0,T)$:
$$
\forall (q,a,g,q') \in T,\ q \in Q \land q' \in Q
$$

### A5. Event endpoints resolve
$$
producer(e) \in ID_{SUB}(S) \land consumers(e) \subseteq ID_{SUB}(S)
$$

### A6. Required rule presence (project safety)
For this project model:
$$
\{RUL-BOOKING-003, RUL-BOOKING-004, RUL-ROOM-001, RUL-USER-001\} \subseteq ID_R(S)
$$

## 4. Domain theorems (model properties)

### T1. Overlap predicate (date intervals)

For bookings $a,b$ with half-open stay intervals $[start,end)$:
$$
Overlap(a,b) := start(a) < end(b) \land start(b) < end(a)
$$

Conflict:
$$
Conflict(a,b) := room(a)=room(b) \land a\neq b \land status(a)\in\{active,paid\} \land status(b)\in\{active,paid\} \land Overlap(a,b)
$$

Safety invariant:
$$
\nexists a,b \in Bookings : Conflict(a,b)
$$

### T2. Balance / rental-subtotal formulas
$$
nights = \max(0, days(end-start))
$$
$$
rentalTax = rentalTaxPerNight * nights
$$
$$
balance = charge - (received + commission)
$$
$$
rentalSubTotal = charge - rentalTax
$$

### T3. Housekeeping state domain
$$
housekeepingStatus \in \{CLEAN, DIRTY, INSPECTED\}
$$

## 5. Generation determinism

Let generator $G$ be a pure function of spec and fixed toolchain:
$$
O = G(S, v_g, T, C)
$$
Determinism:
$$
(S,v_g,T,C)=(S',v_g',T',C') \Rightarrow G(S,v_g,T,C)=G(S',v_g',T',C')
$$

In this environment we check a practical proxy:
- same input YAML + same generator script => same generated output bytes (idempotent regeneration).

## 6. FE determinism completeness theorem (spec completeness)

Let required FE categories be $K = \{layout,state,interactions,viewModel,validation,routes,i18n,a11y,complexContracts,tests\}$.
Define:
$$
complete_{FE}(S) := \bigwedge_{k\in K} present(S,k)
$$

Claim:
$$
complete_{FE}(S) \Rightarrow FE\ generation\ is\ deterministic\ (given\ fixed\ catalog/theme/generator)
$$
Contrapositive used in practice:
$$
\neg complete_{FE}(S) \Rightarrow FE\ generation\ is\ under-specified
$$

## 7. Proof obligations (discharged by mechanized checks)

| ID | Obligation | Method |
|---|---|---|
| P01 | UDML YAML parses | parser check |
| P02 | Rule IDs unique | set/cardinality |
| P03 | Screen IDs unique | set/cardinality |
| P04 | API IDs unique | set/cardinality |
| P05 | Entity rule refs resolve | subset check |
| P06 | Screen/API action refs resolve | subset check |
| P07 | State machine transitions valid | membership check |
| P08 | Event producer/consumers resolve | subset check |
| P09 | Required safety rules present | subset check |
| P10 | Overlap predicate cases hold (boundary) | executable cases |
| P11 | Balance formula cases hold | executable cases |
| P12 | Regeneration deterministic (same bytes) | regenerate+hash compare |
| P13 | FE determinism artifacts present (v0.2 package) | file presence + parse |

## 8. Limitations

- Not a full Coq/Isabelle proof assistant mechanization.
- Checks prove properties of the modeled artifacts and selected semantic cases, not every possible implementation.
- Full end-to-end correctness would require formal semantics for generated code + compiler correctness proof.
