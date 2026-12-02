# Booking resources

Administrators manage the shared resource catalog from `/?page=resources`.
Resources are the bookable items shown in the planner (current resource type:
`rooms`, presented in the UI as “Resources”).

## Data model

Resources are stored in the `booking_resources` SQLite table:

- `id` - stable generated ID
- `resource_type` - internal type (`rooms`)
- `name` - display name
- `active` - whether the resource can be selected for bookings
- `rental_tax_per_night` - per-night tax amount used in booking calculations
- `notes` - optional admin notes (rich text stored as HTML)

Bookings store the stable resource ID in `bookings.resource_id` (`resourceId`).
Booking API responses include `resourceName` for display.

## Permissions and validation

The resource API is under `/api/v1/resources`.

- Listing: authenticated users (filtered by license-allowed resource types).
- Create/update: `ADMIN` role + CSRF token.
- Validation: name/type required, duplicate names rejected within a type, selected
  resource must exist and be active for booking create/update.

Resources are not deleted through the UI. Existing resources can be edited via
`PUT /api/v1/resources/{id}`, including active flag, rental tax per night, and
notes. Marking a resource inactive leaves its ID and historical bookings intact.
