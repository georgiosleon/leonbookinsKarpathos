import test from 'node:test';
import assert from 'node:assert/strict';
import { extractBookingFromText } from '../src/bookingAutofill.js';

test('extracts Airbnb guest confirmation (English)', () => {
  const text = `Your reservation is confirmed
Check-in: Friday, July 10, 2026
3:00 PM – 8:00 PM
Check-out: Tuesday, July 14, 2026
11:00 AM
Guests: 2 adults
Confirmation code: HM9X4K2P8L
Amount paid: €485.00`;
  const r = extractBookingFromText(text);
  assert.equal(r.fields.startDate.value, '10/07/2026');
  assert.equal(r.fields.endDate.value, '14/07/2026');
  assert.equal(r.fields.name, undefined); // host is not guest
  assert.equal(r.fields.numOfGuests.value, '2');
  assert.equal(r.fields.platformReservationId.value, 'HM9X4K2P8L');
  assert.equal(r.fields.charge.value, '485.00');
});

test('extracts Airbnb host notification with low-confidence name and payout', () => {
  const text = `New booking confirmed!
Alex booked your place for 4 nights.
Check-in: Friday, July 10, 2026
Check-out: Tuesday, July 14, 2026
Guests: 2 adults
Confirmation code: HM9X4K2P8L
Total payout (EUR): €455.90`;
  const r = extractBookingFromText(text);
  assert.equal(r.fields.name.value, 'Alex');
  assert.equal(r.fields.name.confidence, 'low');
  assert.equal(r.fields.startDate.value, '10/07/2026');
  assert.equal(r.fields.endDate.value, '14/07/2026');
  assert.equal(r.fields.charge.value, '455.90');
  assert.equal(r.fields.charge.confidence, 'low');
});

test('extracts Booking.com hotel confirmation', () => {
  const text = `Confirmation number: 4829.104.938
Check-in: Monday, July 20, 2026 (from 2:00 PM)
Check-out: Friday, July 24, 2026 (until 12:00 PM)
Guest name: Alex Mercer
Occupancy: 2 adults
Total price: €532.00`;
  const r = extractBookingFromText(text);
  assert.equal(r.fields.name.value, 'Alex Mercer');
  assert.equal(r.fields.name.confidence, 'high');
  assert.equal(r.fields.startDate.value, '20/07/2026');
  assert.equal(r.fields.endDate.value, '24/07/2026');
  assert.equal(r.fields.numOfGuests.value, '2');
  assert.equal(r.fields.platformReservationId.value, '4829.104.938');
  assert.equal(r.fields.charge.value, '532.00');
});

test('prefers total reservation cost over share paid and uses guest list as low-confidence name', () => {
  const text = `Check-in: Thursday, September 10, 2026
Check-out: Sunday, September 13, 2026
Guests: 4 adults (Alex, Sam, Jordan, Taylor)
Confirmation code: HM5B8N2V6C
Total reservation cost: €540.00
Your share paid: €135.00`;
  const r = extractBookingFromText(text);
  assert.equal(r.fields.name.value, 'Alex');
  assert.equal(r.fields.name.confidence, 'low');
  assert.equal(r.fields.charge.value, '540.00');
  assert.equal(r.fields.charge.confidence, 'high');
});
