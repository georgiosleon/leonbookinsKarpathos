const MONTHS = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

function pad2(n) { return String(n).padStart(2, '0'); }

function toDdMmYyyy(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function parseDateToken(token) {
  if (!token) return '';
  const raw = String(token).trim().replace(/\s+/g, ' ');
  let m = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3])) return toDdMmYyyy(d);
  }
  m = raw.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/);
  if (m) {
    const day = Number(m[1]); const month = Number(m[2]); const year = Number(m[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) return toDdMmYyyy(d);
  }
  m = raw.match(/\b([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\b/);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month !== undefined) {
      const day = Number(m[2]); const year = Number(m[3]);
      const d = new Date(year, month, day);
      if (d.getFullYear() === year && d.getMonth() === month && d.getDate() === day) return toDdMmYyyy(d);
    }
  }
  m = raw.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month !== undefined) {
      const day = Number(m[1]); const year = Number(m[3]);
      const d = new Date(year, month, day);
      if (d.getFullYear() === year && d.getMonth() === month && d.getDate() === day) return toDdMmYyyy(d);
    }
  }
  return '';
}

function safeMatch(text, pattern) {
  if (!pattern) return '';
  try {
    const m = String(text).match(new RegExp(pattern, 'im'));
    if (!m) return '';
    return (m[1] ?? m[0] ?? '').trim();
  } catch {
    return '';
  }
}

function firstMatch(text, patterns) {
  for (const p of patterns) {
    const m = text.match(p);
    if (m && m[1]) return m[1].trim();
  }
  return '';
}

function cleanName(value) {
  if (!value) return '';
  let name = String(value).trim().replace(/\s+/g, ' ');
  name = name.replace(/[!.,;:]+$/g, '').trim();
  if (!name) return '';
  if (/@/.test(name)) return '';
  if (/\d/.test(name)) return '';
  if (/\b(booked|reservation|confirmed|check-in|check-out|total|eur|usd)\b/i.test(name)) return '';
  if (/\b(hosted by|entire|villa|studio|loft|apartment|hotel|suite)\b/i.test(name)) return '';
  const words = name.split(' ').filter(Boolean);
  if (words.length === 0 || words.length > 6) return '';
  return name;
}

function parseAmount(value) {
  if (!value) return '';
  const cleaned = String(value).replace(/[^0-9.,]/g, '').replace(/,/g, '');
  if (!cleaned || Number.isNaN(Number(cleaned))) return '';
  return Number(cleaned).toFixed(2);
}

const BUILTIN_RULES = [
  {
    name: 'Built-in English labels',
    sourceHint: 'Built-in',
    namePattern: "\\b(?:Guest name|Primary guest|Booked by|Reservation name)\\s*:\\s*([^\\n\\r]+)",
    checkInPattern: "\\b(?:Check[\\s-]?in|Arrival)\\s*:\\s*(?:[A-Za-z]+,\\s*)?([A-Za-z]+\\s+\\d{1,2},\\s*\\d{4}|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{4}|\\d{4}-\\d{2}-\\d{2})",
    checkOutPattern: "\\b(?:Check[\\s-]?out|Departure)\\s*:\\s*(?:[A-Za-z]+,\\s*)?([A-Za-z]+\\s+\\d{1,2},\\s*\\d{4}|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{4}|\\d{4}-\\d{2}-\\d{2})",
    guestsPattern: "\\b(?:Guests|Occupancy)\\s*:\\s*(\\d+)",
    confirmationPattern: "\\b(?:Confirmation code|Confirmation number|Reservation code)\\s*:\\s*([A-Z0-9.\\-]+)",
    totalPattern: "\\b(?:Total price|Total paid|Total reservation cost|Total\\s*\\(EUR\\)|Amount paid)\\s*:\\s*€?\\s*([0-9][0-9.,]*)",
    emailPattern: "\\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,})\\b",
  },
];

function applyRule(text, rule, fields, warnings) {
  const source = rule.name || rule.sourceHint || 'Rule';
  const trySet = (key, raw, normalizer, confidence = 'high') => {
    if (fields[key]?.value || !raw) return;
    const value = normalizer ? normalizer(raw) : raw;
    if (value) fields[key] = { value, confidence, source };
  };

  trySet('name', cleanName(safeMatch(text, rule.namePattern)), null, 'high');
  trySet('startDate', parseDateToken(safeMatch(text, rule.checkInPattern)), null, 'high');
  trySet('endDate', parseDateToken(safeMatch(text, rule.checkOutPattern)), null, 'high');
  trySet('numOfGuests', safeMatch(text, rule.guestsPattern), (v) => /^\d+$/.test(v) ? String(Number(v)) : '', 'high');
  trySet('platformReservationId', safeMatch(text, rule.confirmationPattern), null, 'high');
  trySet('charge', parseAmount(safeMatch(text, rule.totalPattern)), null, 'high');
  trySet('email', safeMatch(text, rule.emailPattern), (v) => /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(v) ? v : '', 'low');
}

function applyLowConfidenceFallbacks(text, fields) {
  if (!fields.name?.value) {
    const bookedBy = cleanName(firstMatch(text, [/\b([A-Z][A-Za-z'’-]+(?:\s+[A-Z][A-Za-z'’-]+){0,3})\s+booked your place\b/]));
    const greeting = cleanName(firstMatch(text, [/\bGood news,\s*([A-Z][A-Za-z'’-]+(?:\s+[A-Z][A-Za-z'’-]+){0,3})!/]));
    const guestList = cleanName(firstMatch(text, [/\bGuests\s*:\s*\d+\s*[A-Za-z ]*\(([A-Z][A-Za-z'’-]+)(?:,|\))/]));
    const candidate = bookedBy || greeting || guestList;
    if (candidate) fields.name = { value: candidate, confidence: 'low', source: bookedBy ? 'Booked-by text' : (greeting ? 'Greeting' : 'Guest list') };
  }
  if (!fields.charge?.value) {
    const payoutRaw = firstMatch(text, [/\bTotal payout\s*\(EUR\)\s*:\s*€?\s*([0-9][0-9.,]*)/i]);
    const total = parseAmount(payoutRaw);
    if (total) fields.charge = { value: total, confidence: 'low', source: 'Host payout (verify)' };
  }
}

export function extractBookingFromText(input, rules = []) {
  const text = String(input || '').replace(/\r\n/g, '\n');
  const warnings = [];
  const fields = {};

  const activeRules = Array.isArray(rules) ? rules.filter((r) => r && r.enabled !== false) : [];
  for (const rule of activeRules) applyRule(text, rule, fields, warnings);
  for (const rule of BUILTIN_RULES) applyRule(text, rule, fields, warnings);
  applyLowConfidenceFallbacks(text, fields);

  if (!fields.startDate?.value && /\bcheck[\s-]?in\b/i.test(text)) warnings.push('Could not parse check-in date.');
  if (!fields.endDate?.value && /\bcheck[\s-]?out\b/i.test(text)) warnings.push('Could not parse check-out date.');

  return { fields, warnings };
}

export const AUTOFILL_SAMPLE_TEXTS = [
  {
    name: 'Airbnb guest confirmation',
    text: `Your reservation is confirmed
Check-in: Friday, July 10, 2026
3:00 PM – 8:00 PM
Check-out: Tuesday, July 14, 2026
11:00 AM
Guests: 2 adults
Confirmation code: HM9X4K2P8L
Amount paid: €485.00`,
  },
  {
    name: 'Airbnb host notification',
    text: `New booking confirmed!
Alex booked your place for 4 nights.
Check-in: Friday, July 10, 2026
Check-out: Tuesday, July 14, 2026
Guests: 2 adults
Confirmation code: HM9X4K2P8L
Total payout (EUR): €455.90`,
  },
  {
    name: 'Booking.com confirmation',
    text: `Confirmation number: 4829.104.938
Check-in: Monday, July 20, 2026 (from 2:00 PM)
Check-out: Friday, July 24, 2026 (until 12:00 PM)
Guest name: Alex Mercer
Occupancy: 2 adults
Total price: €532.00`,
  },
  {
    name: 'Booking.com prepaid',
    text: `Confirmation number: 3910.847.221
Check-in: Tuesday, August 4, 2026 (3:00 PM – 9:00 PM)
Check-out: Saturday, August 8, 2026 (11:00 AM)
Primary guest: Alex Mercer
Guests: 2 adults
Total paid: €1,140.00`,
  },
];
