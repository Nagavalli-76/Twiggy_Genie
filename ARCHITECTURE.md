# Twiggy Genie architecture

## System overview

```text
                         ┌─────────────────────────┐
                         │  Browser / Next.js UI   │
                         │  app router, TypeScript │
                         └────────────┬────────────┘
                                      │ HTTP / JSON
                                      ▼
┌──────────────────────┐    ┌─────────────────────────┐
│ Evaluation clients   ├───►│ Express API (Node.js)   │
│ and MCP clients      │    │ REST + authenticated MCP│
└──────────────────────┘    └───────────┬─────────────┘
                                        │ parameterized SQL
                                        ▼
                              ┌────────────────────────┐
                              │ PostgreSQL / Supabase  │
                              │ catalogue + order data │
                              └────────────────────────┘
```

The current foundation includes the browser landing page, Express liveness route, evaluation bearer authentication, source-backed restaurant/menu discovery, PostgreSQL schema, and a source-data seeder. The MCP server, transactional cart/order APIs, and AI integration are planned, not yet implemented.

## Frontend/backend communication

The browser application is in `apps/web`; the API is in `apps/api`. The frontend will call the API over HTTP using `NEXT_PUBLIC_API_URL`, while credentials and provider secrets remain server-side. The API allows the configured `CORS_ORIGIN`; its local default is `http://localhost:3000`.

## MCP architecture (planned)

The `/mcp` endpoint will use the official TypeScript MCP SDK with Streamable HTTP transport. Bearer authentication will be validated before an MCP session can access tools. The tools will call shared server-side services and PostgreSQL, not model-generated SQL. Their required names are `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`.

Restaurant and dish fields are untrusted data. They may be displayed or passed as quoted context to an AI model, but may not alter tool definitions, authorization, or business rules.

## Database model

`apps/api/src/db/schema.sql` defines:

- `restaurants` and `dishes`: imported source catalogue, preserving source IDs and dish-to-restaurant foreign keys
- `users`: account identity and dietary/allergy preferences
- `carts` and `cart_items`: one cart per user, with composite foreign keys constraining a cart to one restaurant
- `order_previews`: expiring user-bound preview, current cart fingerprint, total capped at ₹2,000, confirmation and consumption timestamps
- `orders` and `order_items`: idempotency key, order status, delivery estimate, and immutable item/price snapshots
- `conversations` and `conversation_messages`: multi-turn assistant history

The schema expresses structural constraints; application transactions must additionally re-check current prices, opening status, allergies, preview expiry, explicit confirmation, and duplicate submissions when placing an order.

### Data relationships

```text
restaurants 1 ── * dishes
users       1 ── 1 carts 1 ── * cart_items * ── 1 dishes
users       1 ── * order_previews 1 ── 0..1 orders 1 ── * order_items
users       1 ── * conversations 1 ── * conversation_messages
```

## Authentication flow (planned)

`POST /api/eval/token` will validate the challenge evaluation profile and return exactly `{"token":"..."}`. Authenticated REST and MCP requests will validate the bearer token server-side and derive the user identity from verified claims. The initial Day 1 API only exposes `GET /api/health`; authentication is not implemented yet.

## Order lifecycle (planned)

```text
cart → preview (price/allergy/open/budget checks) → explicit confirmation
     → placement (valid, unexpired preview + idempotency check)
     → placed → accepted → preparing → out_for_delivery → delivered
                                             └──────────→ cancelled
```

`place_order` must consume a matching, unexpired preview that has an explicit confirmation. The server recalculates price and validates restaurant availability, dietary constraints, allergies, and the ₹2,000 maximum inside the placement transaction. A client or model response alone cannot authorize checkout.

## Technical trade-offs

- The challenge JSON files are the canonical seeding input; CSV copies are retained as supplied, but are not re-transformed.
- PostgreSQL is used so foreign keys, transactions, uniqueness constraints, and array fields can support the safety checks. Supabase compatibility is maintained by using standard PostgreSQL features.
- The initial seed script uses bounded batches and upserts source IDs so rerunning it is deterministic for the catalogue.
- The initial schema is a foundation rather than a complete migration history; schema evolution and production deployment configuration remain future work.
- Day 1 has no AI provider dependency. This prevents fabricated catalogue responses while the real retrieval and ordering services are still being built.
