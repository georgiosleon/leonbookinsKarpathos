(*
UDML Verified Core - Coq theorem skeletons.
NOTE: Not checked in this environment (Coq not installed).
This file states the target formalization/proof obligations.
*)

From Coq Require Import Arith Bool List Lia.
Import ListNotations.

Inductive Status := Active | Paid | Cancelled.

Record Booking := {
  id : nat;
  roomId : nat;
  startDay : nat;
  endDay : nat;
  status : Status;
  charge : Z;
  received : Z;
  commission : Z;
  rentalTaxPerNight : Z
}.

Definition valid (b:Booking) : Prop := startDay b < endDay b.

Definition bookable (s:Status) : bool :=
  match s with Active | Paid => true | Cancelled => false end.

Definition overlap (a b:Booking) : Prop :=
  startDay a < endDay b /\ startDay b < endDay a.

Definition conflict (a b:Booking) : Prop :=
  roomId a = roomId b /\ id a <> id b /\ bookable (status a) = true /\ bookable (status b) = true /\ overlap a b.

Definition no_conflict (bs:list Booking) (b:Booking) : Prop :=
  forall x, In x bs -> id x = id b \/ ~ conflict x b.

Definition inv_no_conflicts (bs:list Booking) : Prop :=
  forall x y, In x bs -> In y bs -> id x = id y \/ ~ conflict x y.

Definition nights (b:Booking) : nat := endDay b - startDay b.
Definition rentalTax (b:Booking) : Z := (rentalTaxPerNight b * Z.of_nat (nights b))%Z.
Definition balance (b:Booking) : Z := (charge b - (received b + commission b + rentalTax b))%Z.

Theorem overlap_symm : forall a b, overlap a b <-> overlap b a.
Proof.
  intros a b; split; intros [H1 H2]; split; assumption.
Qed.

Theorem balance_correct : forall b,
  balance b = (charge b - (received b + commission b + rentalTaxPerNight b * Z.of_nat (endDay b - startDay b)))%Z.
Proof.
  intros; unfold balance, rentalTax, nights; reflexivity.
Qed.

(* Main target theorem (to be proven in a real Coq project):
Theorem generate_correct : forall S, WellFormed S -> Refines (SemTarget (Generate S)) (SemSpec S).
*)
