import json, itertools, datetime, hashlib
from dataclasses import dataclass, asdict
from pathlib import Path

@dataclass(frozen=True)
class Booking:
    id: int
    roomId: int
    start: int
    end: int
    status: str  # active|paid|cancelled
    charge: int
    received: int
    commission: int
    rentalTaxPerNight: int

BOOKABLE = {"active", "paid"}

def valid(b: Booking) -> bool:
    return b.start < b.end

def overlap(a: Booking, b: Booking) -> bool:
    return a.start < b.end and b.start < a.end

def conflict(a: Booking, b: Booking) -> bool:
    return (
        a.roomId == b.roomId and a.id != b.id and
        a.status in BOOKABLE and b.status in BOOKABLE and
        overlap(a, b)
    )

def no_conflict(bookings, b: Booking) -> bool:
    return all((x.id == b.id) or (not conflict(x, b)) for x in bookings)

def inv_no_conflicts(bookings) -> bool:
    bs = list(bookings)
    for i in range(len(bs)):
        for j in range(i+1, len(bs)):
            if conflict(bs[i], bs[j]):
                return False
    return True

def nights(b: Booking) -> int:
    return max(0, b.end - b.start)

def rental_tax(b: Booking) -> int:
    return b.rentalTaxPerNight * nights(b)

def balance(b: Booking) -> int:
    # Balance excludes rental tax (rental subtotal is charge - rental_tax).
    return b.charge - (b.received + b.commission)

# Reference "generated" API behavior (spec-derived)

def api_create(bookings, b: Booking):
    if not valid(b):
        return False, "INVALID", bookings
    if not no_conflict(bookings, b):
        return False, "CONFLICT", bookings
    return True, "OK", list(bookings) + [b]

def api_update(bookings, b: Booking):
    if not valid(b):
        return False, "INVALID", bookings
    others = [x for x in bookings if x.id != b.id]
    if not no_conflict(others, b):
        return False, "CONFLICT", others
    replaced = False
    out = []
    for x in bookings:
        if x.id == b.id:
            out.append(b); replaced = True
        else:
            out.append(x)
    if not replaced:
        out.append(b)
    return True, "OK", out

# A tiny "generator" for deterministic output artifact from spec object

def generate(spec):
    # deterministic canonical JSON + hash manifest
    canonical = json.dumps(spec, sort_keys=True, separators=(",", ":"))
    return {
        "artifact": "udml-core-reference-backend",
        "spec_hash": hashlib.sha256(canonical.encode()).hexdigest(),
        "operations": ["create_booking", "update_booking"],
        "invariants": ["no_overlap_active_paid_same_room", "valid_date_range", "balance_formula"],
        "canonical_spec": canonical,
    }

# Bounded exhaustive domain

def all_bookings():
    # small finite domain for exhaustive checking
    ids = [1, 2]
    rooms = [1, 2]
    ranges = [(1,2),(1,3),(2,3),(2,4),(3,4)]  # valid only
    statuses = ["active", "paid", "cancelled"]
    money = [(100,0,0,2), (100,20,10,2)]  # (charge,received,commission,rate)
    out = []
    for id_, room, (s,e), st, (charge, rec, com, rate) in itertools.product(ids, rooms, ranges, statuses, money):
        out.append(Booking(id_, room, s, e, st, charge, rec, com, rate))
    return out

def main():
    report = {
        "checked_at": datetime.datetime.now().isoformat(),
        "scope": "UDML verified core (restricted). Bounded exhaustive mechanized checks.",
        "ok": True,
        "theorems": [],
        "metrics": {},
    }
    def add(name, ok, details):
        report["theorems"].append({"name": name, "ok": bool(ok), "details": details})
        if not ok:
            report["ok"] = False

    B = all_bookings()
    # candidate initial states: empty, single booking
    states = [[]] + [[b] for b in B]

    # T1/T2-like: acceptCreate iff valid and no_conflict
    t1_ok = True; t1_cases = 0
    for bs in states:
        for b in B:
            t1_cases += 1
            ok, _, _ = api_create(bs, b)
            spec_accept = valid(b) and no_conflict(bs, b)
            if ok != spec_accept:
                t1_ok = False
                add("T1_T2_acceptCreate_iff_spec", False, {"bs":[asdict(x) for x in bs], "b":asdict(b), "ok":ok, "spec_accept":spec_accept})
                break
        if not t1_ok: break
    if t1_ok:
        add("T1_T2_acceptCreate_iff_spec", True, {"cases": t1_cases})

    # T3 invariant preservation for create
    t3_ok = True; t3_cases = 0
    for bs in states:
        if not inv_no_conflicts(bs):
            continue
        for b in B:
            t3_cases += 1
            ok, _, bs2 = api_create(bs, b)
            if ok and not inv_no_conflicts(bs2):
                t3_ok = False
                add("T3_create_preserves_invariant", False, {"bs":[asdict(x) for x in bs], "b":asdict(b), "bs2":[asdict(x) for x in bs2]})
                break
        if not t3_ok: break
    if t3_ok:
        add("T3_create_preserves_invariant", True, {"cases": t3_cases})

    # T3b invariant preservation for update
    t3b_ok = True; t3b_cases = 0
    for bs in states:
        if not inv_no_conflicts(bs):
            continue
        for b in B:
            t3b_cases += 1
            ok, _, bs2 = api_update(bs, b)
            if ok and not inv_no_conflicts(bs2):
                t3b_ok = False
                add("T3b_update_preserves_invariant", False, {"bs":[asdict(x) for x in bs], "b":asdict(b), "bs2":[asdict(x) for x in bs2]})
                break
        if not t3b_ok: break
    if t3b_ok:
        add("T3b_update_preserves_invariant", True, {"cases": t3b_cases})

    # T4 balance correctness
    t4_ok = True
    for b in B:
        expected = b.charge - (b.received + b.commission)
        if balance(b) != expected:
            t4_ok = False
            add("T4_balance_correct", False, {"b":asdict(b), "got":balance(b), "expected":expected})
            break
    if t4_ok:
        add("T4_balance_correct", True, {"cases": len(B)})

    # T5 determinism
    spec = {
        "entity":"Booking",
        "rules":["RUL-BOOKING-003","RUL-BOOKING-004"],
        "ops":["create","update"],
        "status":["active","paid","cancelled"],
    }
    g1 = generate(spec); g2 = generate(spec)
    add("T5_generator_deterministic", g1 == g2, {"same": g1 == g2, "spec_hash": g1["spec_hash"]})

    # T6 bounded conformance: any accepted create sequence of length <=2 from empty keeps invariant and rejects conflicts
    t6_ok = True; seqs=0
    for b1 in B:
        ok1, _, bs1 = api_create([], b1)
        seqs += 1
        if ok1 and not inv_no_conflicts(bs1):
            t6_ok=False; add("T6_bounded_conformance", False, {"seq":[asdict(b1)],"state":[asdict(x) for x in bs1]}); break
        if not ok1:
            # ensure rejection is justified
            if valid(b1) and no_conflict([], b1):
                t6_ok=False; add("T6_bounded_conformance", False, {"seq":[asdict(b1)],"reason":"rejected valid/nonconflicting"}); break
        for b2 in B:
            seqs += 1
            ok2, _, bs2 = api_create(bs1 if ok1 else [], b2)
            state = bs2 if ok2 else (bs1 if ok1 else [])
            if not inv_no_conflicts(state):
                t6_ok=False; add("T6_bounded_conformance", False, {"seq":[asdict(b1),asdict(b2)],"state":[asdict(x) for x in state]}); break
            if ok2:
                pass
            else:
                base = bs1 if ok1 else []
                if valid(b2) and no_conflict(base, b2):
                    t6_ok=False; add("T6_bounded_conformance", False, {"seq":[asdict(b1),asdict(b2)],"reason":"rejected valid/nonconflicting"}); break
        if not t6_ok: break
    if t6_ok:
        add("T6_bounded_conformance", True, {"checked_sequences": seqs, "note":"bounded exhaustive over finite domain; not a universal kernel-checked proof"})

    report["metrics"] = {
        "booking_domain_size": len(B),
        "initial_states": len(states),
        "proof_obligations": len(report["theorems"]),
        "passed": sum(1 for t in report["theorems"] if t["ok"]),
        "failed": sum(1 for t in report["theorems"] if not t["ok"]),
    }

    out = Path(__file__).with_name("proof-report.json")
    out.write_text(json.dumps(report, indent=2))
    print(json.dumps({"ok": report["ok"], "passed": report["metrics"]["passed"], "failed": report["metrics"]["failed"]}, indent=2))
    return 0 if report["ok"] else 1

if __name__ == "__main__":
    raise SystemExit(main())
