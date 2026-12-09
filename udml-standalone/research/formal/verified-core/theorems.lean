/-
UDML Verified Core - Lean 4 theorem skeletons.
NOTE: Not checked in this environment (Lean not installed).
This file states the target formalization/proof obligations.
-/

namespace UDMLCore

inductive Status where
  | active | paid | cancelled
deriving DecidableEq, Repr

structure Booking where
  id : Nat
  roomId : Nat
  startDay : Nat
  endDay : Nat
  status : Status
  charge : Int
  received : Int
  commission : Int
  rentalTaxPerNight : Int
deriving DecidableEq, Repr

def valid (b : Booking) : Prop := b.startDay < b.endDay

def bookable (s : Status) : Bool :=
  match s with
  | .active | .paid => true
  | .cancelled => false

def overlap (a b : Booking) : Prop :=
  a.startDay < b.endDay ∧ b.startDay < a.endDay

def conflict (a b : Booking) : Prop :=
  a.roomId = b.roomId ∧ a.id ≠ b.id ∧ bookable a.status = true ∧ bookable b.status = true ∧ overlap a b

def noConflict (bs : List Booking) (b : Booking) : Prop :=
  ∀ x ∈ bs, x.id = b.id ∨ ¬ conflict x b

def invNoConflicts (bs : List Booking) : Prop :=
  ∀ x ∈ bs, ∀ y ∈ bs, x.id = y.id ∨ ¬ conflict x y

def nights (b : Booking) : Nat := b.endDay - b.startDay
def rentalTax (b : Booking) : Int := b.rentalTaxPerNight * Int.ofNat (nights b)
def balance (b : Booking) : Int := b.charge - (b.received + b.commission + rentalTax b)

-- Reference generator/check (spec-level)
def acceptCreate (bs : List Booking) (b : Booking) : Prop :=
  valid b ∧ noConflict bs b

-- Target theorems (to be proven in a real Lean project)

theorem balance_correct (b : Booking) :
  balance b = b.charge - (b.received + b.commission + b.rentalTaxPerNight * Int.ofNat (b.endDay - b.startDay)) := by
  rfl

theorem overlap_symm (a b : Booking) : overlap a b ↔ overlap b a := by
  constructor <;> intro h <;> exact ⟨h.2, h.1⟩

-- Placeholder theorem statement for main refinement goal.
-- theorem generate_correct (S : UDMLSpec) : WellFormed S -> Refines (SemTarget (Generate S)) (SemSpec S) := by
--   sorry

end UDMLCore
