# UDML: A Deterministic Specification Language and Methodology for Full-Stack Business Applications

**Author:** George Leon (Othos, Karpathos, Greece)  
**Email:** georgiosleon@gmail..com  
**Phone:** +++306974454707  
**Date:** 2026-12-09  
**Status:** Draft research paper / formal specification (v0.1)  
**Project context:** Leon Bookings / Karpathos (`leonbookinsKarpathos`)

---

## Abstract

Business applications are commonly specified informally (tickets, mockups, chat messages), causing ambiguity between domain intent, UI behavior, API contracts, and persistence. This paper proposes **UDML (Unified Domain/UI Mapping Language)**, a lightweight YAML/JSON-first language and methodology for deterministic, traceable generation of business software. UDML maps domain entities/rules, UI components/states/interactions, API operations (REST/SOAP bindings), SQL persistence, UML structure/state behavior, and event-driven subsystem communication.

We define a formal model for UDML specifications, a deterministic generation function, a conformance relation, and a mathematical checking procedure. We distinguish **backend determinism** (achievable with OpenAPI/JSON Schema/SQL/rules/security/error specs) from **frontend determinism** (which additionally requires layout, state machines, interaction semantics, view-model mapping, validation timing, i18n keys, accessibility, and complex-component contracts). A worked example uses the Leon Bookings project and includes machine-checked consistency results over the saved UDML artifacts.

---

## 1. Problem

Given an informal change request (e.g., “change tax rule”, “add booking field”, “operators can mark room dirty”), teams must manually align:
- business rules,
- UI/UX behavior,
- API contracts,
- database schema,
- tests and approvals.

This creates drift and nondeterminism: the same request can produce different implementations.

### 1.1 Research question

Can we define a **small, practical, mathematically checkable** language/methodology such that a business-app request can be transformed into a deterministic full-stack implementation specification (or an explicitly bounded scaffold), with traceable evidence?

---

## 2. UDML overview (language + methodology + framework)

UDML is three things:

1. **Language**: a typed, structured specification language (YAML/JSON form) for domain/UI/API/DB/behavior/events.
2. **Methodology**: forward and reverse processes (spec-first generation and code-to-spec extraction).
3. **Framework**: artifact set, ID conventions, governance, validation, and generation pipeline.

### 2.1 Design goals

- **Lightweight**: YAML/JSON, small core vocabulary.
- **Composable**: reuse standards where they fit (JSON Schema, JSON Forms, OpenAPI, WSDL/SOAP, SQL, UML).
- **Deterministic**: same inputs + same generator version => same outputs.
- **Traceable**: every rule/field/action maps across layers.
- **Reversible**: extract spec from existing code.
- **Governed**: external/legal/tax rules require source, effective date, simulation, approval.

### 2.2 Standards mapping (reuse, not replace)

| UDML concern | Existing standard |
|---|---|
| Data types/validation | JSON Schema |
| Form UI schema | JSON Forms (`schema` + `uischema`) |
| REST API | OpenAPI 3.x |
| SOAP API | WSDL 1.1/2.0, SOAP 1.1/1.2 |
| Persistence | SQL DDL/migrations |
| Structure/behavior | UML class diagrams / state machines |
| IDs/scenarios | BSpec-style IDs (`RUL/SCN/UI/API/DB/EVT/...`) |

---

## 3. Formal model

### 3.1 UDML specification

Let a UDML specification be a tuple

\[
S = (M, D, R, U, A, P, B, E, X)
\]

where:

- \(M\): metadata (system, version, standards, scope)
- \(D\): domain model (entities, fields, types, constraints, computed fields)
- \(R\): rule set (validation/invariants/calculations/authorization/workflow rules)
- \(U\): UI model (screens, components, layout, bindings, permissions)
- \(A\): API model (REST resources/operations; optional SOAP bindings)
- \(P\): persistence model (SQL tables/columns/keys/indexes/migrations)
- \(B\): behavior model (UML class/state machines + data-field actions)
- \(E\): event model (subsystems, producers, consumers, payloads)
- \(X\): traceability links and tests/scenarios

### 3.2 Domain model

\[
D = (Ent, Field, Type, Key, Req, EnumV, Comp)
\]

- \(Ent\): finite set of entity names
- \(Field(e)\): fields of entity \(e\)
- \(Type(e,f)\): type of field \(f\in Field(e)\)
- \(Key(e) \subseteq Field(e)\): primary key fields
- \(Req(e,f) \in \{true,false\}\)
- \(EnumV(e,f)\): enum values when `enum`
- \(Comp(e,f)\): optional computation expression

### 3.3 Rules

\[
R = \{r_1,...,r_n\},\quad r_i=(id, kind, scope, expr, severity, source, effective)
\]

Kinds include `validation`, `invariant`, `calculation`, `authorization`, `workflow`, `external-tax-rule`.

A rule evaluation function is

\[
\llbracket r \rrbracket : \Sigma \to \{true,false,unknown\}
\]

where \(\Sigma\) is application state.

### 3.4 UI model

\[
U = (Scr, Cmp, L, Bind, PermU, UIState, UIAct)
\]

- \(Scr\): screens
- \(Cmp(s)\): component instances in screen \(s\)
- \(L(s)\): layout tree
- \(Bind(c)\): component binding to view-model/domain field
- \(PermU(s)\): view/edit roles
- \(UIState(s)\): UI states and transitions
- \(UIAct(s)\): interaction handlers/events

### 3.5 API model

For REST:

\[
A_{REST} = \{op_1,...,op_k\},\quad op=(id, method, path, reqSchema, resSchema, errSchema, roles, ruleRefs)
\]

For SOAP binding of same canonical operation:

\[
A_{SOAP} = \{b(op) \mid op \in A_{canonical}\}
\]

### 3.6 Persistence model

\[
P = (Tbl, Col, PK, FK, Idx, Mig)
\]

with mapping function \(\mu : Field(e) \to Col(t)\) for entity-to-table persistence.

### 3.7 Traceability

\[
X \subseteq IDs \times IDs
\]

must connect `RUL/SCN <-> UI <-> API <-> DB <-> TEST` (and optionally `EVT/SUB`).

---

## 4. Deterministic generation

### 4.1 Generation function

Let \(G\) be a generator with version \(v_g\), templates \(T\), and fixed standard catalogs \(C\) (component catalog, theme tokens, API client conventions). Deterministic generation is:

\[
O = G(S, v_g, T, C)
\]

Determinism requirement:

\[
(S, v_g, T, C) = (S', v_g', T', C') \implies G(S,v_g,T,C)=G(S',v_g',T',C')
\]

(byte-identical or semantically identical under a declared normal form).

### 4.2 Conformance

A generated system implementation \(I\) conforms to spec \(S\) (written \(I \models S\)) iff all mandatory constraints hold:

\[
I \models S \iff V_{struct}(S)=true \land V_{map}(S)=true \land V_{rules}(I,S)=true \land V_{api}(I,S)=true \land V_{ui}(I,S)=true \land V_{db}(I,S)=true
\]

### 4.3 What can be deterministic now

With current UDML project instance \(S_0\) (Leon Bookings), generation is deterministic for **scaffolds**:

\[
G_{scaffold}(S_0) \to \{OpenAPI\ skeleton, SQL\ skeleton, JSON\ Forms\ skeleton, code\ stubs\}
\]

But not full parity app because required FE/BE detail functions are partial.

---

## 5. Backend vs Frontend determinism

### 5.1 Backend 100% condition

Backend generation is 100% deterministic when:

\[
S_{BE}^{full} = S \cup S_{OpenAPI} \cup S_{JSONSchema} \cup S_{SQLMig} \cup S_{Security} \cup S_{Errors} \cup S_{Config} \cup S_{Tests}
\]

and all rule/endpoint/security tests pass.

### 5.2 Frontend 100% condition (key result)

API mapping is necessary but not sufficient. Let

\[
S_{FE}^{mapped} = S_{UIcomponents} \cup S_{Theme} \cup S_{APIMapping}
\]

Then in general:

\[
S_{FE}^{mapped} \not\Rightarrow deterministic\ UI\ behavior
\]

Frontend becomes deterministic only with:

\[
S_{FE}^{full} = S_{FE}^{mapped} \cup S_{Layout} \cup S_{State} \cup S_{Interactions} \cup S_{ViewModel} \cup S_{Validation} \cup S_{Routes} \cup S_{I18n} \cup S_{A11y} \cup S_{ComplexContracts} \cup S_{GoldenTests}
\]

### 5.3 Missing FE items (practical)

If standard component library + standard theme + API mapping are fixed, the missing FE items are:
1. Screen layout spec
2. UI state machines
3. Interaction/event specs
4. DTO<->VM mapping/formatting
5. Client validation timing + message keys
6. Routing/deeplinks/guards
7. i18n key-complete copy catalog
8. Error/edge-case UX mapping
9. Accessibility/focus rules
10. Complex component contracts (`Timeline`, `CrudTable`)
11. Golden fixtures/visual/E2E acceptance tests

---

## 6. Mathematical checks (consistency and coverage)

### 6.1 Structural checks

1. **ID uniqueness**
\[
\forall x,y \in IDs(S),\ x \neq y \implies id(x) \neq id(y)
\]

2. **Reference integrity**
\[
\forall ref \in Refs(S),\ target(ref) \in Defs(S)
\]

3. **Role validity**
\[
RolesUsed(S) \subseteq RolesDefined(S)
\]

4. **State-machine validity**
- initial state exists
- transition states are declared
- no undefined transition target

### 6.2 Domain-rule checks

For booking overlap rule (simplified):

\[
overlap(a,b) := a.start < b.end \land b.start < a.end
\]

\[
conflict(a,b) := a.roomId=b.roomId \land a.id\neq b.id \land a.status\in\{active,paid\} \land b.status\in\{active,paid\} \land overlap(a,b)
\]

Invariant:

\[
\forall a,b \in Bookings,\ \neg conflict(a,b)
\]

Balance / rental-subtotal calculation:

\[
rentalTax = rentalTaxPerNight \times nights
\]
\[
balance = charge - (received + commission)
\]
\[
rentalSubTotal = charge - rentalTax
\]

### 6.3 FE determinism completeness score

Let required FE categories be \(C_1,...,C_m\) and define indicator \(c_i(S)\in\{0,1\}\).

\[
FE\_Determinism(S)=\frac{1}{m}\sum_{i=1}^{m} c_i(S)
\]

For 100% FE deterministic generation, required:

\[
FE\_Determinism(S)=1
\]

### 6.4 Generation confidence (scaffold vs full app)

A practical confidence estimate:

\[
Conf(S)=w_D C_D + w_A C_A + w_P C_P + w_U C_U + w_T C_T,\quad \sum w_i=1
\]

Where \(C_D,C_A,C_P,C_U,C_T\) are domain/API/persistence/UI/tests coverage ratios.  
For the current Leon Bookings UDML instance (manual assessment from simulations): domain 0.80, API 0.75, SQL 0.70, UI structure 0.65, full-app parity 0.40 (approx.).

---

## 7. Methodology (predictable process)

### 7.1 Forward process (spec -> system)

1. Input change request (goal, actors, rules, source, effective date, acceptance criteria).
2. Update domain/rules/scenarios (`RUL/SCN/WF`).
3. Update UI contract (screens/components/states/interactions).
4. Update API contract (REST/SOAP binding, errors, auth).
5. Update SQL mapping/migrations.
6. Run mathematical/static checks.
7. Generate artifacts/code.
8. Run tests/simulation.
9. Human approval for legal/tax/security/money/data migration.
10. Release with traceability report.

### 7.2 Reverse process (code -> spec)

1. Select flow/screen/action.
2. Trace UI -> API -> service/rule -> DB -> tests.
3. Assign IDs (`RUL/SCN/UI/API/DB/EVT`).
4. Record states/errors/permissions.
5. Mark unknowns as decisions (`DEC-*`).
6. Validate spec against code/tests.

### 7.3 Governance for external rules (tax/law)

External rules are never “silent code changes”. They require:
- source reference,
- jurisdiction,
- effective date,
- version/supersedes,
- simulation report,
- human approval,
- audit trail.

---

## 8. Worked example (Leon Bookings)

### 8.1 Input (example)

“Active/paid bookings cannot overlap for the same room. Balance = charge - (received + commission). Rental subtotal = charge - rentalTax. Admin/Operator can edit; Guest read-only. Housekeeping uses CLEAN/DIRTY/INSPECTED.”

### 8.2 UDML artifacts (saved)

- Language/spec: `udml-standalone/UDML-v0.1.md`
- Project instance: `udml-standalone/leonbookinsKarpathos.udml.yaml`
- Gap analysis: `udml-standalone/gap-analysis/missing_gap_analysis.md`
- Deterministic v0.2 FE/BE spec: `udml-standalone/v0.2-deterministic/`
- Simulations: `udml-standalone/simulations/sim-01..04`

### 8.3 Simulation evidence

Machine generation from UDML instance:
- OpenAPI skeleton generated (21 paths, 6 schemas)
- SQL DDL skeleton generated
- JSON Schema + JSON Forms UI skeleton generated
- Spring/React structural stubs generated

Conclusion: deterministic scaffold generation is feasible now; full 1:1 app generation requires the missing deterministic FE/BE specs.

---

## 9. Mathematical check execution (this workspace)

A machine check script was executed over the saved UDML files:

- `udml-standalone/research/checks/math_check.py`
- Result report: `udml-standalone/research/checks/math-check-report.json`

Checks performed:
- YAML parse validity for key UDML artifacts
- unique IDs (rules/screens/components)
- reference checks (rule refs, screen action API refs, known API IDs)
- basic coverage counts (entities/rules/screens/actions/state machines/events)
- FE deterministic artifact presence/parse check (v0.2 package)

This is a structural mathematical consistency check (not a theorem prover proof of full program correctness).

---

## 10. Limitations

- Current UDML v0.1/v0.2 specs are draft and partly manual.
- Full formal semantics for all UI interactions are not yet encoded.
- The check script validates structural consistency, not full behavioral equivalence.
- PDF/layout pixel determinism and runtime-specific browser behavior need golden tests.
- SOAP mapping is specified as a binding variant; runtime SOAP generation is not implemented in this project.

---

## 11. Future work

1. UDML v0.2 JSON Schema + validator (hard fail on invalid refs/types).
2. Full OpenAPI + JSON Schema companion for Leon Bookings.
3. Executable scenario engine (RUL/SCN -> tests).
4. FE generator for JSON Forms + custom Timeline/CrudTable renderers.
5. Deterministic visual regression/golden fixtures.
6. Formal semantics for state/interaction algebra (small-step operational semantics).

---

## 12. Conclusion

UDML provides a practical path from informal business requests to deterministic, traceable software artifacts. The key finding is:

- **Backend 100% determinism** is straightforward once contracts/rules/DB/security/errors are fully specified.
- **Frontend 100% determinism** requires more than API mappings and standard components: layout, state, interactions, view-model mapping, validation, i18n, accessibility, and complex-component contracts must be explicit.

UDML should therefore be used as a lightweight orchestration language that composes existing standards (JSON Schema, JSON Forms, OpenAPI, SQL, UML) and enforces mathematical/structural checks before generation.

---

## References (standards and ecosystems)

- JSON Schema (2020-12): https://json-schema.org/
- JSON Forms: https://jsonforms.io/
- OpenAPI Specification: https://spec.openapis.org/oas/latest.html
- WSDL 1.1 (W3C Note): https://www.w3.org/TR/wsdl
- WSDL 2.0 (W3C): https://www.w3.org/TR/wsdl20/
- SOAP 1.2 (W3C): https://www.w3.org/TR/soap12/
- UML (OMG): https://www.omg.org/spec/UML/
- DMN (OMG): https://www.omg.org/spec/DMN/
- BPMN (OMG): https://www.omg.org/spec/BPMN/
