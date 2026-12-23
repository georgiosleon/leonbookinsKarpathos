export const pageHelp = {
  bookings: {
    title: 'Help: Bookings',
    items: [
      '📝 Fill required fields: Guest name, From/To, Room, Guests, and Agency (then add optional details as needed).',
      '💾 SAVE creates or updates the booking. ↺ RESET clears the form (you’ll be asked if there are unsaved changes).',
      '📅 Click a booking on the timeline to load it into the form. The selected date range is highlighted on the timeline.',
      '🧮 Financials: Gross total = guest charge incl. pass-throughs. Balance = Gross total − Payments received. Net = Gross total − Pass-throughs − Booking costs. Auto-calc climate fee adds a pass-through line; add the fee to Gross total if not already included.',
      '🔎 Use Search to jump to bookings by guest name, phone, or email. Use Next to move through matches.',
      '🟦 The highlighted range on the timeline shows the selected From/To dates. 🔴 The red line marks today.',
      '⌨️ Shortcuts: Alt+A = new/reset booking, Alt+S = save form, Alt+F = focus search, ←/→ = move timeline 30 days (double press = 60 days).',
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
      '⚙️ Use this page to manage the lists used by bookings and expenses.',
      '🏨 Rooms: add/edit rooms, prices/fees, housekeeping, and active status.',
      '🤝 Agencies / 👥 Guest counts: manage booking sources and guest options.',
      '🏷️ Customer types and 🧾 Expense categories: manage selectable categories.',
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
