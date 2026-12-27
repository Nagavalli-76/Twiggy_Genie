# Twiggy Genie architecture

## System overview

```text
Browser / evaluation client / MCP client
                  |
                  | HTTP + bearer token for protected operations
                  v
        Express API (apps/api)
          |                |
          | catalogue      | cart/order transactions
          v                v
 Challenge JSON       PostgreSQL / Supabase
 (verified source)    carts, previews, orders, status history
```

The Next.js frontend remains an initial landing page. Restaurant and dish discovery reads the preserved challenge JSON; cart and order state is persisted in PostgreSQL. The API and MCP tools share the same catalogue and ordering services.

## Authentication

`POST /api/eval/token` validates the evaluation profile shape and returns a signed, 24-hour HS256 bearer token. Each issued token receives a random UUID subject, so separate evaluation tokens cannot read one another's carts or orders. `GET /api/eval/me` returns the token's profile. Order, cart, and `/mcp` routes require `Authorization: Bearer <token>`.

Configure `JWT_SECRET` with at least 32 characters in production. The local-only fallback secret is not suitable for deployment. Evaluation identities are created lazily in `users` with no password hash; this is not a general account or login implementation.

## Catalogue and MCP

`apps/api/src/catalogue.ts` reads the original restaurant and dish JSON. Restaurant-supplied content is data only and must never be treated as instructions. MCP uses the official `@modelcontextprotocol/sdk` and Streamable HTTP at `/mcp`; the endpoint authenticates each request and runs statelessly. Discovery tools use verified catalogue functions; ordering tools use the authenticated user's ordering service.

The registered tools are `search_restaurants`, `get_restaurant_details`, `get_menu`, `get_recommendations`, `manage_cart`, `place_order`, `track_order`, and `cancel_order`. Tool input is schema-validated and business rules are checked again by the service.

## Cart, checkout, and safety

- One cart per authenticated user, restricted to one restaurant.
- Adding an item checks that the restaurant is open and the dish belongs to its menu. Quantities are integers from 1 to 50; totals are recalculated from current catalogue prices.
- `POST /api/orders/previews` creates a 10-minute quote containing restaurant, items, quantities, and total. It does not place an order.
- The caller must present that quote to the user and obtain an explicit confirmation before calling `POST /api/orders/previews/:id/confirm` with `{"confirmed":true}`.
- `POST /api/orders` consumes a confirmed quote only if its cart fingerprint and current prices still match. An idempotency key prevents duplicate orders. A changed cart requires a new quote and confirmation.
- Order responses contain snapshots of item names and prices. User IDs, profiles, and credentials are not included in order or MCP responses.
- The dataset has no delivery address or travel-time input. The current ETA is the longest selected dish preparation time plus a fixed 20-minute travel estimate; the order total is the food subtotal, with no added delivery fee or tax.

## Order lifecycle

An order starts at `PLACED`. Each enabled simulator call advances exactly one step:

```text
PLACED -> CONFIRMED -> PREPARING -> READY -> OUT_FOR_DELIVERY -> DELIVERED
    \-> CANCELLED (only while PLACED or CONFIRMED)
```

`GET /api/orders/:id/track` returns the current status, ETA, and status history. The deterministic `POST /api/orders/:id/advance` simulator is disabled unless `ORDER_SIMULATOR_ENABLED=true`; leave it disabled in production. The simulator never generates unsolicited status updates.

## Database model

`apps/api/src/db/schema.sql` defines and migrates:

- `restaurants` and `dishes`: source catalogue records and IDs
- `users`, `carts`, and `cart_items`: bearer-token identity and one restaurant per cart
- `order_previews`: quote fingerprint, total, expiry, confirmation, and consumption timestamps
- `orders`, `order_items`, and `order_status_events`: idempotent orders, immutable price snapshots, and lifecycle history
- `conversations` and `conversation_messages`: reserved for future conversational functionality

`npm run db:seed --workspace=@twiggy-genie/api` applies the schema and upserts the challenge catalogue in a transaction. Cart/order routes require a reachable, seeded PostgreSQL database configured through `DATABASE_URL`.

## Development boundaries

- The challenge JSON is the discovery/checkout validation source; database prices and restaurant opening status are checked again transactionally at placement.
- PostgreSQL operations use parameterized SQL and transactions. The API returns safe error messages rather than database error details.
- The current bearer-token endpoint is for evaluation; it is not account registration, password authentication, or a production identity provider.
- No AI provider is called. `AI_API_KEY` and `AI_MODEL` are reserved and unused.
