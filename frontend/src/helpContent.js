export const pageHelp = {
  bookings: {
    title: 'Help: Bookings',
    items: [
      '📝 Fill required fields: Guest name, From/To, Room, Guests, and Agency (then add optional details as needed).',
      '💾 SAVE creates or updates the booking. ↺ RESET clears the form (you’ll be asked if there are unsaved changes).',
      '📅 Click a booking on the timeline to load it into the form. The selected date range is highlighted on the timeline.',
      '🧮 Financials: Gross total = guest charge. Balance = Gross total − Payments received. Net = Gross total − Pass-throughs − Booking costs. Fee suggestions come from configured rules (pass-through/cost/expense) — review the “Why” math, then Add/Apply; recalculate if inputs change.',
      '🔎 Use Search to jump to bookings by guest name, phone, or email. Use Next to move through matches.',
      '🟦 The highlighted range on the timeline shows the selected From/To dates. 🔴 The red line marks today.',
      '⌨️ Shortcuts: Alt+A = new/reset booking, Alt+S = save form, Alt+F = focus search, ←/→ = move timeline 30 days (double press = 60 days).',
    ],
    flowchart: `st=>start: Booking
in=>operation: Enter asset/dates/gross/guests|input
calc=>operation: Get fee suggestions|math
review=>operation: Review Why (math)|input
apply=>operation: Apply to cost/pass-through/expense|output
save=>operation: Save booking
e=>end: Reports use saved lines
st->in->calc->review->apply->save->e`,
    mathExamples: [
      { label: 'Balance', tex: String.raw`balance = gross - payments` },
      { label: 'Net', tex: String.raw`net = gross - pass\_throughs - booking\_costs` },
    ],
  },
  dashboard: {
    title: 'Help: Dashboard',
    items: [
      '🗓️ See today’s arrivals, departures, and stayovers at a glance for quick daily operations.',
      '🧹 Update room housekeeping status (Clean/Dirty) so arrivals are ready.',
      '⚠️ Review alerts: overdue balances and missing contact details.',
      '✅ Use “Mark departed rooms dirty” after check-outs to prepare for the next guests.',
      '📌 Open a booking from the dashboard lists when you need full details or edits.',
    ],
  },
  reports: {
    title: 'Help: Reports',
    items: [
      '📊 Bookings report: choose dates/filters, then review totals or export PDF.',
      '💶 Profit report: defaults to the current month; change period and Refresh.',
      '🏛️ Compliance: pick a month for AADE/climate-fee reports and export PDFs.',
      '📥 Use export buttons to download files for accountant handoff.',
    ],
  },
  options: {
    title: 'Help: Options',
    items: [
      '⚙️ Use this page to configure the system (no code needed). Tabs: Assets, Fee rules, Categories, Asset attribute fields, Booking fields.',
      '🏨 Assets: create/edit assets (rooms/boats/bikes), active status, notes, and attribute values. Fields shown are driven by Asset attribute definitions.',
      '🧩 Asset attribute fields: define asset properties (global or per asset type). These are inputs/conditions (e.g. climate_fee_type, vat_applicable), not money.',
      '🏷️ Categories: define money classification codes (COST / PASS-THROUGH / EXPENSE). Categories label money lines and rule outputs; they are not calculation conditions.',
      '🧮 Fee rules: define calculation/suggestion rules. Simple math language: WHEN scope + conditions + season/validity THEN formula CALC value × base/units => OUTPUT line kind + category.',
      '📐 Rule formulas: FIXED (money) or PERCENT_GROSS / PERCENT_NET (value = % 0..100). Units: per night, flat, per guest, per guest per night. Use the live Math preview/Test result before saving.',
      '⚠️ Advanced: Conditions are simple AND rows (all must match). Exclusive group + Priority picks one winner per group; Valid from/to limits rule dates. Recalculate suggestions when booking inputs change.',
      '📝 Audit: admin config changes (and booking create/update/delete) are recorded in logs/audit.log.',
    ],
    flowchart: `st=>start: Admin config
attr=>operation: Define Asset Attribute|input
cat=>operation: Define Category (money)|input
rule=>operation: Define Fee Rule|input
when=>operation: WHEN scope + conditions + season/validity|input
calc=>operation: CALC formula|math
out=>operation: OUTPUT line kind + category|output
e=>end: Ready for bookings
st->attr->cat->rule->when->calc->out->e`,
    mathExamples: [
      { label: 'Fixed per night', tex: String.raw`24.00 = 8.00 \times 3\ nights` },
      { label: 'Per guest per night', tex: String.raw`18.00 = 3.00 \times 3\ nights \times 2\ guests` },
      { label: 'Percent of gross', tex: String.raw`150.00 = 15\% \times 1000.00` },
      { label: 'Percent of net', tex: String.raw`120.00 = 15\% \times (1000.00 - 200.00)` },
    ],
  },
  expenses: {
    title: 'Help: Expenses',
    items: [
      '💸 Add an expense with Property, Date, Category, and Amount.',
      '🔗 Linked booking: choose a booking matching the selected date/property (no ID copy/paste needed).',
      '🏠 Select a property to filter the expenses table; use “Show all” to clear.',
      '✏️ Use Edit/Delete in the table to manage existing expenses.',
    ],
  },
  users: {
    title: 'Help: Users',
    items: [
      '👤 Create users and assign a role (Admin/Operator/Guest).',
      '🔑 Reset passwords or activate/deactivate accounts as needed.',
      '⚠️ Keep at least one active admin account available.',
    ],
  },
};
