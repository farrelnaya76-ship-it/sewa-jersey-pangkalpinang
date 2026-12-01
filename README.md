<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/bcbc5f4e-f9af-46ee-b29f-9385286c662f

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Database Migration for Delivery Orders

Before using delivery checkout with an existing MySQL database, run
`backend/sql/migrate_rental_delivery.sql` once. New databases created from
`backend/sql/db_sewa_jersey_futsal.sql` already include the delivery fields.

Delivery is free inside the service-zone polygon. Outside the zone, the fee is
Rp10,000 plus Rp2,000 per kilometer (rounded up), calculated from the nearest
zone boundary using straight-line distance. The nearest active outlet is still
selected for fulfillment, but is not used as the delivery-fee origin.
The polygon follows Pangkalpinang's administrative boundary from OpenStreetMap
relation 11018585; map attribution credits OpenStreetMap contributors (ODbL).

## Database Migration for Jersey Prices

For an existing MySQL database, run `backend/sql/migrate_jersey_price_10000.sql`
once to set all jersey rental prices to Rp10,000 per jersey per day. New
databases created from `backend/sql/db_sewa_jersey_futsal.sql` use the same price.

## Removing the Bukit Intan Branch

For an existing MySQL database, run `backend/sql/migrate_remove_branch_bukit_intan.sql`
once. This deactivates the branch while preserving its historical rental records.
New databases created from `backend/sql/db_sewa_jersey_futsal.sql` include only
the active outlets.

## Updating the Main Store Coordinates

For an existing MySQL database, run `backend/sql/migrate_main_store_coordinates.sql`
once to move Toko Utama to the updated coordinates. New databases created from
`backend/sql/db_sewa_jersey_futsal.sql` use the updated coordinates.

## Rental Availability by Date

For an existing MySQL database, run `backend/sql/migrate_date_based_availability.sql`
once before using date-based availability. It restores active reservations to
the product rental-capacity values; new rentals are then checked against
overlapping rental dates instead of reducing stock globally. Pending, confirmed,
and rented orders reserve capacity for their selected dates until their status
changes or their rental period ends.
