In this codebase it’s called climate fee (the UI label); in code/DB it’s mostly named climateFee / climate_fee. The “climent fee” you asked about is that same thing.
What it is (business meaning)
- A per-night climate/resilience fee collected from the guest and remitted separately (pass-through).
- It is included in gross charged but excluded from net/balance.
- UI/report wording: “Accommodation subtotal = Total charged − Climate fee”; “Net profit excludes climate fee (pass-through)” (frontend/src/helpContent.js, frontend/src/components/ReportsPage.jsx).
Where the rate comes from
Each room/resource has a climateFeeType (src/main/java/com/leonsoft/models/Room.java):
- APARTMENT_ROOM (default)
- DETACHED_LT_80 (detached house <= 80 sqm)
- DETACHED_GT_80 (detached house > 80 sqm)
Season is determined by the night’s month (ClimateFeeRateService.isHighSeason):
- High season: April–October (month 4..10)
- Low season: November–March
Nightly rates (src/main/java/com/leonsoft/services/ClimateFeeRateService.java):
- APARTMENT_ROOM or DETACHED_LT_80: €8.00/night (high), €2.00/night (low)
- DETACHED_GT_80: €15.00/night (high), €4.00/night (low)
- Unknown/missing type defaults to APARTMENT_ROOM; null date => 0.
How the total is calculated (authoritative backend)
ClimateFeeRateService.totalForStay(climateFeeType, startInclusive, endExclusive):
1. If dates are missing/invalid or end is not after start -> 0.00.
2. Loop day-by-day from start while d < end (checkout day is not charged).
3. For each night, add nightlyRate(type, d).
4. Normalize money to 2 decimals (BookingsUtils.normalizeMoney).
So the fee is per night, per-night-season-aware (a stay crossing seasons is summed day by day).
This is applied on save in BookingsService.saveWithNormalizedValues(...) (src/main/java/com/leonsoft/services/BookingsService.java):
- Recomputes nights from dates.
- Computes climateFee = climateFeeRateService.totalForStay(resource.getClimateFeeType(), start, end).
- Stores it on the booking (booking.climateFee, DB column climate_fee).
- Recomputes balance as: balance = charge - received - commission (climate fee is not subtracted).
Related money formulas (BookingsUtils):
- balance = normalize(charge) - normalize(received) - normalize(commission)
- rentalSubTotal = normalize(charge) - normalize(climateFee) (accommodation subtotal)
Frontend (display-only estimate)
frontend/src/bookingLogic.js mirrors the same rule for live UI preview:
- isHighClimateSeason(isoDate) => Apr-Oct.
- climateFeeNightlyRate(type, isoDate) => same rates.
- estimateRentalTax(startDate, endDate, resource) loops nights and sums; returns 0 for invalid/missing range.
- estimateRentalSubTotal(charge, climateFee) = charge - climateFee.
- estimateBalance(charge, received, commission) = charge - received - commission.
BookingForm.jsx shows the selected room’s climate-fee type, the estimated climate fee, and the accommodation subtotal. The booking payload does not send climateFee/balance/numOfNights (toBookingPayload omits them; confirmed by tests) — the backend recalculates them.
Concrete examples (from tests)
- Mar 8–11 (3 nights), low season, apartment/room: 2 + 2 + 2 = €6
- Aug 1–4 (3 nights), high season, apartment/room: 8 + 8 + 8 = €24
- Mar 8–10 (2 nights), low season, detached > 80 sqm: 4 + 4 = €8
- Season crossing Mar 30–Apr 2 (3 nights), apartment/room: Mar30 low 2 + Mar31 low 2 + Apr1 high 8 = €12
- Balance example: charge 100.50, received 20, commission 5.25 => balance 75.25 (climate fee excluded)
Small implementation note
Room also has a climateFeePerNight field, but the climate-fee calculation is driven by climateFeeType + stay dates (the room form saves climateFeePerNight: 0). The authoritative source for the booking’s climate fee is the backend calculation at save time.
Build · Iceman Free · 59.1s · 82.9 tok/s
and is that the defined way from the EU or Greek gov ?
+2 thoughts, 1 tool
It’s Greek-government defined (national), not an EU-wide fee.
- What it is (law): Greece’s “Climate Crisis Resilience Fee” (τέλος ανθεκτικότητας στην κλιματική κρίση), set by Greek law (introduced as replacement for the stay tax, e.g. Law 5073/2023 art. 30; rates/structure amended by Law 5162/2024 art. 24; codified e.g. in Law 5177/2025 art. 44; AADE decision A.1202/2024).
- How the law defines it: charged per day/night, per room/apartment, borne by the guest, collected/remitted separately. Season split is Apr–Oct (high) and Nov–Mar (low). Rates depend on accommodation category (hotels by stars, furnished rooms/apartments, short-term rentals, villas, etc.). For stays spanning months with different rates, the receipt is issued per month (administrative rule).
How your code aligns with that:
- Matches the Greek structure: per-night × season (Apr–Oct / Nov–Mar) × accommodation type, summed per night (ClimateFeeRateService / frontend estimateRentalTax).
- The configured rates match the short-term rental / similar self-catered categories in the law:
- APARTMENT_ROOM / DETACHED_LT_80 (≤80 sqm): €8 (Apr–Oct) / €2 (Nov–Mar)
- DETACHED_GT_80 (>80 sqm detached): €15 (Apr–Oct) / €4 (Nov–Mar)
- This is not the same as the legal “furnished rooms-apartments” (ενοικιαζόμενα δωμάτια-διαμερίσματα) category, which is €2 / €0.50, nor hotel-star rates. So the calculation is “Greek-law style,” but it’s only correct when the selected room type matches the property’s actual legal category.
Note: this is a code/law mapping summary, not legal/tax advice—confirm the correct category for each property against AADE/your accountant.
