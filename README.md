# Inventory and Reservations (Next.js App Router)

Production-style implementation of an inventory reservation flow with concurrency-safe reservation writes, expiry handling, and idempotency support.

## Live URL

Add your deployed URL here after deploying to Vercel:

- APP_URL: https://inventory-reservations-sigma.vercel.app

## github link

  https://github.com/vidyasagar243/inventory-reservations.git

## Stack

- Next.js (App Router) + TypeScript
- Prisma + Managed Postgres (Supabase or Neon)
- Upstash Redis (idempotency response cache and in-flight key lock)
- Zod (request validation)
- Tailwind CSS + shadcn/ui-style reusable components

## Implemented Requirements

- Data model for products, warehouses, stock per product/warehouse, and reservations.
- Stock tracks both total units and currently reserved units.
- Reservation status lifecycle: PENDING, CONFIRMED, RELEASED with expiresAt.
- APIs:
	- GET /api/products
	- GET /api/warehouses
	- POST /api/reservations
	- POST /api/reservations/:id/confirm
	- POST /api/reservations/:id/release
- Frontend pages:
	- Product list with available stock and Reserve action
	- Reservation checkout with live countdown + confirm/cancel actions
- Visible handling of 409 and 410 errors in UI.
- Auto-release of expired reservations.
- Bonus idempotency for reserve and confirm endpoints with Idempotency-Key.

## Architecture Decisions

### Concurrency correctness

The reserve flow is guaranteed by database correctness first:

1. A transaction is opened with SERIALIZABLE isolation.
2. The targeted stock row is locked with SELECT ... FOR UPDATE.
3. Availability is computed from totalUnits - reservedUnits under lock.
4. If enough stock exists, reservedUnits is incremented and reservation is created.
5. If not enough stock, transaction throws 409 and no side effect is persisted.

Because conflicting reservation attempts serialize on the same stock row, two simultaneous requests for the last unit result in exactly one success and one 409.

### Expiry strategy

This implementation uses a hybrid:

- Lazy cleanup on read/write via releaseExpiredReservations() so stale pending reservations are corrected before core operations.
- Scheduled cleanup endpoint /api/cron/release-expired with Vercel Cron (every 2 minutes in vercel.json).

### Idempotency

For reserve and confirm endpoints:

- Client sends Idempotency-Key header.
- Server checks Redis for a cached prior response.
- If absent, server acquires a short Redis lock for that key to prevent duplicate in-flight execution.
- Response (success or error) is cached with TTL and replayed on retries.

## Project Structure

```text
prisma/
	schema.prisma
	seed.ts
src/
	app/
		api/
			products/route.ts
			warehouses/route.ts
			reservations/route.ts
			reservations/[id]/route.ts
			reservations/[id]/confirm/route.ts
			reservations/[id]/release/route.ts
			cron/release-expired/route.ts
		reservations/[id]/page.tsx
		page.tsx
	components/
		products-view.tsx
		reservation-view.tsx
		countdown.tsx
		ui/
	lib/
		prisma.ts
		redis.ts
		env.ts
		expiry.ts
		idempotency.ts
		products.ts
		reservations/service.ts
		validation/reservation.ts
```

## Environment Variables

Copy .env.example to .env and fill values:

```bash
cp .env.example .env
```

Required:

- DATABASE_URL

Recommended:

- DIRECT_URL (for Prisma migrations)
- UPSTASH_REDIS_REST_URL
- UPSTASH_REDIS_REST_TOKEN
- CRON_SECRET

## Prisma Setup

Run in order:

```bash
npm install
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

For production deployment:

```bash
npm run db:deploy
```

## Local Run

```bash
npm run dev
```

Open http://localhost:3000.

## API Contract (Summary)

- POST /api/reservations request body:

```json
{
	"productId": "...",
	"warehouseId": "...",
	"quantity": 1
}
```

- Reserve returns 409 when stock is insufficient.
- Confirm returns 410 when reservation has expired.

## Deployment Notes (Vercel + Supabase/Neon + Upstash)

1. Create hosted Postgres instance (Supabase or Neon).
2. Create Upstash Redis database.
3. Set all environment variables in Vercel project settings.
4. Deploy app from this repo.
5. Run Prisma migration deploy against production DB.
6. Seed production DB once so reviewers have data.
7. Ensure Vercel cron can call /api/cron/release-expired with Authorization: Bearer <CRON_SECRET>.

## Trade-offs and Improvements

- Current idempotency cache stores responses in Redis only. For stronger auditability, persist idempotency records in Postgres too.
- Expiry uses periodic cron plus lazy cleanup; a dedicated worker queue could provide tighter expiry guarantees at very high scale.
- Add integration tests for race scenarios using parallel requests against a real Postgres test instance.
- Add auth and ownership boundaries so reservations are tied to users.

## Assumptions Made

- Confirming a reservation consumes inventory by decrementing totalUnits and reservedUnits.
- Releasing a pending reservation only decrements reservedUnits.
- Confirm endpoint does not allow confirming already released reservations; returns 409 or 410 depending on reason.

