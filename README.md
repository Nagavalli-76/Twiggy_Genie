# Twiggy Genie

**Twiggy Genie** is a full-stack restaurant discovery and food-ordering platform built for the **India AI Open — Round 2: AI Engineer (Build)** challenge. It pairs a Next.js App Router frontend with an Express + TypeScript REST API, PostgreSQL persistence, and an authenticated Model Context Protocol (MCP) server backed by the preserved challenge dataset (`data/challenge/twiggy_genie_v1`).

Every restaurant, dish, price, dietary tag, and allergen filter is grounded in the verified challenge catalogue, and every order follows a strict **preview → explicit user confirmation → idempotent placement** safety workflow.

---

## 1. Project Overview

Twiggy Genie demonstrates how a food-ordering application and an MCP tool server can share a single verified catalogue and transactional ordering service:

- **Web Application (`@twiggy-genie/web`)**: A Next.js 15 + React 19 + Tailwind CSS v4 storefront with restaurant discovery, menu filtering, cart management, Genie natural-language assistant UI, order placement, and order tracking.
- **API & MCP Server (`@twiggy-genie/api`)**: An Express + TypeScript backend exposing public catalogue endpoints, evaluation bearer-token authentication, authenticated cart/order REST endpoints, and a stateless Streamable HTTP `/mcp` endpoint using `@modelcontextprotocol/sdk`.
- **Database (`PostgreSQL`)**: Relational schema (`apps/api/src/db/schema.sql`) and transactional seed script (`apps/api/src/db/seed.ts`) storing the 120 restaurants, 3,000 dishes, user sessions, carts, order previews, orders, and order status history.

---

## 2. Problem Statement

AI-assisted food-ordering interfaces often suffer from three critical reliability and safety risks:

1. **Hallucinated Catalogue Data**: Assistants inventing non-existent restaurants, unavailable dishes, or incorrect prices.
2. **Unsafe Autonomous Ordering**: Placing financial orders or mutating carts without explicit user review and confirmation, or creating duplicate orders on network retries.
3. **Prompt Injection & Data Leakage**: Treating untrusted restaurant descriptions as executable instructions or leaking user profiles, credentials, and internal database errors in API/tool responses.

---

## 3. Proposed Solution

Twiggy Genie addresses these problems through a layered, source-grounded architecture:

- **Verified Source Catalogue**: All discovery and pricing logic reads from the preserved challenge dataset (`120` restaurants, `3,000` dishes) and re-validates availability and prices transactionally in PostgreSQL at checkout.
- **Shared Service Layer**: Both REST routes and MCP tools call the exact same `catalogue.ts` and `OrderingService` modules, guaranteeing consistent business rules.
- **Two-Step Order Confirmation**: Orders cannot be placed directly from a cart. The caller must first generate a 10-minute `order_preview` quote, present the exact items and total to the user, record explicit confirmation (`{"confirmed": true}`), and then place the order with a unique `idempotency_key`.
- **Strict Data Boundaries**: Restaurant descriptions are treated strictly as untrusted data, tool inputs are validated with Zod schemas, and error responses strip internal database details.

---

## 4. Project Objectives

- Preserve the complete India AI Open challenge dataset (`R001`–`R120`, `D0001`–`D3000`, and `40` intents) with unmodified IDs and relationships.
- Provide a responsive web interface for browsing restaurants, filtering menus by diet/allergens/price, managing a single-restaurant cart, and tracking orders.
- Expose an authenticated, schema-validated MCP server (`/mcp`) for tool-driven discovery, cart management, checkout, tracking, and cancellation.
- Enforce transactional integrity, idempotency, and explicit confirmation before order placement.
- Maintain honest, verifiable engineering boundaries—clearly distinguishing deterministic intent parsing from external LLM integration.

---

## 5. Key Features

- **Evaluation Bearer-Token Auth**: `POST /api/eval/token` issues 24-hour HS256-signed JWTs bound to a random UUID subject and dietary/allergen/city profile.
- **Restaurant & Dish Discovery**: Filter restaurants by city, cuisine, open status, and price band; filter menus by diet (`veg`, `jain`, `nonveg`), excluded allergens, and maximum price.
- **Top-Rated Recommendations**: `get_recommendations` ranks dishes across open restaurants in a city matching dietary, allergen, and budget constraints.
- **Single-Restaurant Cart**: Add, update (integer `1–50`), and remove items with automatic subtotal/total recalculation and closed-restaurant rejection.
- **Safe Checkout & Idempotency**: 10-minute cart-fingerprinted previews, explicit confirmation gate, ₹2,000 order cap, and idempotency-key deduplication.
- **Order Tracking & Cancellation**: View immutable item/price snapshots, estimated delivery time, and status history; cancel orders while `PLACED` or `CONFIRMED`.
- **Genie Assistant Page (`/genie`)**: Interactive chat-style UI that deterministically parses user prompts into live `/mcp` tool calls and renders structured cards with one-click cart and confirmation actions.
- **Deterministic Lifecycle Simulator (Dev/Test Only)**: `POST /api/orders/:orderId/advance` steps orders through `PLACED → CONFIRMED → PREPARING → READY → OUT_FOR_DELIVERY → DELIVERED` when `ORDER_SIMULATOR_ENABLED=true` and `NODE_ENV !== "production"`.

---

## 6. Target Users

- **Challenge Evaluators**: Testing API contracts, dataset integrity, MCP tool schemas, confirmation safety, and order lifecycle workflows.
- **End Users (Demo/Evaluation)**: Browsing restaurants, setting dietary/allergen preferences, ordering food via the web UI or Genie interface, and tracking deliveries.
- **MCP Client Integrators**: Connecting external MCP-compatible clients or future LLM orchestrators to `POST /mcp`.

---

## 7. Technology Stack

| Layer | Technology | Version / Package |
| --- | --- | --- |
| **Frontend** | Next.js (App Router), React, TypeScript | `next ^15.5.7`, `react ^19.1.1`, `typescript ^5.7.2` |
| **Styling & Icons** | Tailwind CSS v4, Lucide React | `tailwindcss ^4.1.17`, `lucide-react ^1.96.0` |
| **Backend API** | Node.js (20+), Express, TypeScript | `express ^4.21.2`, `cors ^2.8.5`, `dotenv ^16.4.7` |
| **MCP Server** | Official Model Context Protocol SDK | `@modelcontextprotocol/sdk ^1.32.3`, `zod ^4.6.7` |
| **Database** | PostgreSQL (14+) / Supabase-compatible | `pg ^8.13.1` |
| **Testing & Tooling** | Node.js `node:test`, `tsx`, `concurrently` | `tsx ^4.19.2`, `concurrently ^9.1.2` |

---

## 8. System Architecture

```mermaid
flowchart LR
    User["User Browser (Next.js App Router)"] -->|"REST (JSON + Bearer JWT)"| API["Express API (apps/api)"]
    User -->|"/genie Deterministic Intent Parser"| MCPClient["MCP Streamable HTTP Client"]
    ExtMCP["External MCP Client"] -->|"Streamable HTTP + Bearer JWT"| MCPEndpoint["/mcp Endpoint"]
    MCPClient -->|"POST /mcp"| MCPEndpoint
    MCPEndpoint -->|"Shared Services"| Services["catalogue.ts & OrderingService"]
    API -->|"Shared Services"| Services
    Services -->|"Read Verified Catalogue"| JSON["data/challenge/twiggy_genie_v1/*.json"]
    Services -->|"Transactional Cart & Order State"| DB[("PostgreSQL Database")]
```

---

## 9. Frontend Architecture

The frontend lives in `apps/web/` and uses the Next.js App Router (`app/` directory):

- **State & Auth (`lib/auth-context.tsx`)**: Manages the evaluation bearer token in `localStorage`, loads `/api/eval/me` and `/api/cart`, and provides `signIn`, `signOut`, and `refreshCart` across all pages.
- **API Client (`lib/api.ts`)**: Typed `fetch` wrapper configured via `NEXT_PUBLIC_API_URL` (defaulting to `http://localhost:4000` locally).
- **Genie MCP Client (`lib/genie-client.ts`)**:
  - `parsePromptToMcpIntent()` deterministically maps natural-language prompts to one of the 8 MCP tools.
  - `callMcpTool()` sends JSON-RPC `tools/call` requests to `POST /mcp` and parses both `application/json` and `text/event-stream` (SSE) responses.
- **Pages (`apps/web/app/`)**:
  - `/` — Landing page with Genie search bar, example prompts, open restaurants, and personalized dish picks.
  - `/restaurants` — Filterable restaurant directory (city, cuisine, open-only, price band).
  - `/restaurants/[id]` — Restaurant details and menu with diet, allergen, and max-price filters plus add-to-cart controls.
  - `/genie` — Interactive Genie prompt-to-MCP assistant with inline restaurant, dish, cart, quote confirmation, and order cards.
  - `/cart` — Single-restaurant cart review, quantity adjustment, quote generation, and explicit confirmation modal/flow.
  - `/orders` & `/orders/[id]` — Order history, itemized receipts, delivery ETA, status timeline, cancellation, and dev-only status advancement.
  - `/profile` — Evaluation profile configuration (diet, allergens, city) and token session management.

---

## 10. Backend Architecture

The backend lives in `apps/api/src/`:

- **`server.ts`**: Loads environment variables via `dotenv/config` and starts the HTTP server on `process.env.PORT ?? process.env.API_PORT ?? 4000`.
- **`app.ts`**: Configures Express (`x-powered-by` disabled, `1mb` JSON limit), comma-separated `CORS_ORIGIN` support, public catalogue routes, bearer-protected cart/order routes, `/mcp` Streamable HTTP transport, and safe error handling.
- **`auth.ts`**: Implements HS256 JWT creation and `timingSafeEqual` verification using `node:crypto`. Enforces `JWT_SECRET` (minimum 32 characters) in production.
- **`catalogue.ts`**: Reads and caches `restaurants.json` and `dishes.json` from `data/challenge/twiggy_genie_v1/` (resolving paths safely across repo root, `apps/api`, and `dist/`), providing `searchRestaurants`, `getRestaurant`, `getRestaurantMenu`, and `getRecommendations`.
- **`orders.ts`**: Implements `OrderingService` with `OrderStore` interface abstraction, cart fingerprinting (SHA-256), quantity (`1–50`) and order cap (`₹2,000`) checks, 10-minute preview expiry, and ETA calculation (`max(prep_minutes) + 20` minutes).
- **`order-store.ts`**: Implements `PostgresOrderStore` using parameterized SQL, `REPEATABLE READ` read transactions, `FOR UPDATE` row locking during placement, and idempotency-key conflict handling.
- **`mcp.ts`**: Registers the 8 MCP tools with Zod input schemas and wraps execution in `safelyRun` to return structured content and safe errors.

---

## 11. Database Design and Entities

Defined in `apps/api/src/db/schema.sql`:

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `users` | Lazy evaluation user records | `id UUID PK`, `email UNIQUE`, nullable `password_hash` |
| `restaurants` | Seeded challenge restaurants | `id TEXT PK` (`R001`–`R120`), `rating (0–5)`, `price_band (1–4)` |
| `dishes` | Seeded challenge dishes | `id TEXT PK` (`D0001`–`D3000`), `UNIQUE (id, restaurant_id)`, `veg_type` check |
| `carts` | One active cart per user | `user_id UUID UNIQUE`, `UNIQUE (id, restaurant_id)` |
| `cart_items` | Line items locked to cart's restaurant | Composite FK `(cart_id, restaurant_id)` and `(dish_id, restaurant_id)`, `quantity (1–50)` |
| `order_previews` | 10-minute checkout quotes | `cart_fingerprint`, `total (0–2000)`, `expires_at`, `confirmed_at`, `consumed_at` |
| `orders` | Placed orders | `preview_id UNIQUE`, `UNIQUE (user_id, idempotency_key)`, status enum check |
| `order_items` | Immutable dish/price snapshots | `PRIMARY KEY (order_id, dish_id)` |
| `order_status_events` | Append-only order status timeline | `order_id FK`, `status`, `occurred_at` |
| `conversations` | Reserved for future AI chat persistence | `user_id FK` |
| `conversation_messages` | Reserved for future AI message history | `role IN ('user', 'assistant', 'tool')` |

---

## 12. Original Challenge Dataset Information

All original challenge files are preserved unmodified in `data/challenge/twiggy_genie_v1/`:

- **`restaurants.json` & `restaurants.csv`**: `120` restaurants (`R001` to `R120`) across 6 cities (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`) with `name`, `city`, `cuisine`, `description`, `lat`, `lng`, `rating`, `open_hours`, `is_open`, and `price_band` (`1–4`).
- **`dishes.json` & `dishes.csv`**: `3,000` dishes (`D0001` to `D3000`, exactly `25` per restaurant) with `veg_type` (`veg`, `egg`, `nonveg`), `jain_friendly`, `spice_level` (`1–5`), `allergens`, `price` (INR), `prep_minutes`, and `rating`.
- **`intents.json`**: `40` sample user requests (`id` `1–40`) with `profile`, `text`, and `expect` criteria.
- **`README.md`**: Original dataset notes, including prompt-injection warnings on restaurant `description` fields.

---

## 13. MCP Architecture, AI Accuracy & Available Tools

### AI Implementation Accuracy (Important)

> [!IMPORTANT]
> **No external LLM (Gemini, OpenAI, Anthropic, etc.) is currently integrated in this repository.**
> `AI_API_KEY` and `AI_MODEL` in `.env.example` are reserved placeholders and are not called by the backend or frontend.

Understanding the three layers in this project:

1. **Natural-Language Intent Parsing (`apps/web/lib/genie-client.ts`)**:
   - The `/genie` UI uses `parsePromptToMcpIntent()`, a **deterministic keyword and regex parser** that extracts city, cuisine, diet, allergens, price limits, restaurant IDs (`R001`), and order UUIDs to select an MCP tool.
2. **MCP Tool Execution (`apps/api/src/mcp.ts`)**:
   - The backend exposes a real, standards-compliant **Model Context Protocol** server at `POST /mcp` (`StreamableHTTPServerTransport` from `@modelcontextprotocol/sdk`). All 8 tools validate inputs with Zod and execute against live catalogue and PostgreSQL services.
3. **Actual LLM-Powered Assistant (Not Yet Implemented)**:
   - A true LLM integration would send conversation context + tool definitions to an external model, support multi-turn clarification on ambiguous prompts, persist messages in `conversations` / `conversation_messages`, and run an automated evaluation harness against `data/challenge/twiggy_genie_v1/intents.json`.

### Available MCP Tools

| Tool Name | Read-Only | Description |
| --- | --- | --- |
| `search_restaurants` | Yes | Search verified restaurants by `city`, `cuisine`, `open`, `price_band`, `limit`, `offset` |
| `get_restaurant_details` | Yes | Retrieve a single restaurant by `restaurant_id` (`R\d{3}`) |
| `get_menu` | Yes | Retrieve a restaurant's menu filtered by `diet`, `allergens`, and `max_price` |
| `get_recommendations` | Yes | Rank top 10 dishes from open restaurants in a `city` matching diet/allergen/price filters |
| `manage_cart` | No | `view`, `add`, `update`, or `remove` items in the authenticated user's cart |
| `place_order` | No | Call without `preview_id` to create a quote; call with `preview_id` + `confirmed: true` + `idempotency_key` to place |
| `track_order` | Yes | Retrieve authenticated order status, ETA, and status history |
| `cancel_order` | No | Cancel an order while its status is `PLACED` or `CONFIRMED` |

---

## 14. Authentication Workflow

1. The client sends `POST /api/eval/token` with `{ "profile": { "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru" } }`.
2. The API generates a random UUID `sub`, signs a 24-hour HS256 JWT with `JWT_SECRET`, and returns `{ "token": "..." }`.
3. Protected endpoints (`/api/eval/me`, `/api/cart/*`, `/api/orders/*`, `/mcp`) require `Authorization: Bearer <token>`.
4. `requireBearer` verifies the signature using `timingSafeEqual` and attaches `request.evalUser`. Separate tokens receive isolated UUIDs and cannot access each other's carts or orders.

---

## 15. Restaurant Discovery Workflow

1. Public discovery endpoints (`GET /api/restaurants`, `GET /api/restaurants/:id`, `GET /api/restaurants/:id/menu`) and MCP tools (`search_restaurants`, `get_restaurant_details`, `get_menu`, `get_recommendations`) query the verified challenge JSON.
2. Users can filter by city, cuisine, open status, price band (`1–4`), diet (`veg`, `jain`, `nonveg`), excluded allergens, and maximum price.
3. Closed restaurants (`is_open: false`) are excluded from `get_recommendations` and rejected if a user attempts to add their items to a cart.

---

## 16. Cart and Order Workflow

1. **Add to Cart**: `POST /api/cart/items` validates that the restaurant is open, the dish belongs to that restaurant, and quantity is an integer `1–50`. A cart can hold items from only one restaurant at a time.
2. **Modify Cart**: `PATCH /api/cart/items/:dishId` updates quantity; `DELETE /api/cart/items/:dishId` removes an item (deleting the cart if empty).
3. **Preview**: `POST /api/orders/previews` prices the cart from the catalogue, checks the ₹2,000 cap, computes a SHA-256 `cart_fingerprint`, and stores a 10-minute preview.
4. **Confirm & Place**: After explicit confirmation, `POST /api/orders` locks the preview and cart rows in PostgreSQL, verifies prices and restaurant open status against the `restaurants` and `dishes` tables, creates the order and `order_items` snapshots, marks the preview consumed, and clears the cart.
5. **Track & Cancel**: `GET /api/orders/:orderId/track` returns current status, ETA (`max(prep_minutes) + 20` min), and history. `POST /api/orders/:orderId/cancel` cancels orders in `PLACED` or `CONFIRMED` state.

---

## 17. Order Confirmation and Safety Mechanisms

- **Explicit Confirmation Gate**: `POST /api/orders` rejects any preview where `confirmed_at` is null. `POST /api/orders/previews/:previewId/confirm` requires `{"confirmed": true}`.
- **Cart Fingerprint & Price Re-Verification**: If cart items or database dish prices change between preview creation and order placement, checkout is rejected (`409 Conflict`).
- **Idempotency Keys**: `POST /api/orders` requires an `idempotency_key` (8–128 characters matching `[A-Za-z0-9._:-]`). Retrying with the same user and key returns the existing order without duplicating it.
- **No Unsolicited Status Advancement**: `GET /api/orders/:orderId/track` is strictly read-only. The `POST /api/orders/:orderId/advance` simulator returns `404 Not found` in `NODE_ENV=production` or when `ORDER_SIMULATOR_ENABLED !== "true"`.

---

## 18. Complete Project Folder Structure

```text
Tiwggy_Genie/
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── README.md
├── package.json
├── package-lock.json
├── tsconfig.base.json
├── apps/
│   ├── api/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── app.ts
│   │       ├── auth.ts
│   │       ├── catalogue.ts
│   │       ├── dataset.test.ts
│   │       ├── mcp.ts
│   │       ├── order-store.ts
│   │       ├── order.test.ts
│   │       ├── orders.ts
│   │       ├── server.ts
│   │       └── db/
│   │           ├── schema.sql
│   │           └── seed.ts
│   └── web/
│       ├── next.config.mjs
│       ├── package.json
│       ├── postcss.config.mjs
│       ├── tsconfig.json
│       ├── app/
│       │   ├── globals.css
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── cart/page.tsx
│       │   ├── genie/page.tsx
│       │   ├── orders/page.tsx
│       │   ├── orders/[id]/page.tsx
│       │   ├── profile/page.tsx
│       │   ├── restaurants/page.tsx
│       │   └── restaurants/[id]/page.tsx
│       ├── components/
│       │   ├── AppShell.tsx
│       │   ├── AuthGate.tsx
│       │   ├── CuisineVisual.tsx
│       │   └── RestaurantCard.tsx
│       └── lib/
│           ├── api.ts
│           ├── auth-context.tsx
│           ├── genie-client.ts
│           └── types.ts
└── data/
    └── challenge/
        └── twiggy_genie_v1/
            ├── README.md
            ├── dishes.csv
            ├── dishes.json
            ├── intents.json
            ├── restaurants.csv
            └── restaurants.json
```

---

## 19. Prerequisites

- **Node.js**: `>= 20`
- **npm**: `>= 10` (with npm workspaces support)
- **PostgreSQL**: `>= 14` (local PostgreSQL or managed instance such as Supabase / Neon / Render Postgres)

---

## 20. Installation Instructions

Clone the repository and install all workspace dependencies from the root:

```bash
npm install
```

---

## 21. Environment Variables and `.env.example`

Copy `.env.example` to `.env` in the repository root for local development:

```bash
cp .env.example .env
```

| Variable | Required | Default (Local) | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes (for seed, cart, orders) | `postgresql://postgres:postgres@localhost:5432/twiggy_genie` | PostgreSQL connection string |
| `PORT` / `API_PORT` | No | `4000` | Express server port (`PORT` takes precedence for cloud hosts) |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Allowed frontend origin(s), comma-separated |
| `NEXT_PUBLIC_API_URL` | Yes (in prod) | `http://localhost:4000` | Public API base URL used by the Next.js frontend |
| `JWT_SECRET` | Yes (in prod, >= 32 chars) | Dev fallback string | HS256 signing secret for evaluation tokens |
| `ORDER_SIMULATOR_ENABLED` | No | `true` in `.env.example` | Set to `false` in production (also blocked when `NODE_ENV=production`) |
| `AI_API_KEY`, `AI_MODEL` | No | Empty | Reserved for future LLM integration; currently unused |

> [!WARNING]
> Never commit `.env` files or place secrets in `NEXT_PUBLIC_*` variables.

---

## 22. Database Setup and Seed Commands

Ensure your PostgreSQL database exists and `DATABASE_URL` is set in `.env`, then apply the schema and seed the 120 restaurants and 3,000 dishes:

```bash
npm run db:seed
```

*(Equivalent workspace command: `npm run db:seed --workspace=@twiggy-genie/api`)*

---

## 23. How to Run Locally

Start both the Next.js web app and the Express API concurrently from the root:

```bash
npm run dev
```

- **Web Frontend**: `http://localhost:3000`
- **API Health Check**: `http://localhost:4000/api/health`
- **MCP Endpoint**: `http://localhost:4000/mcp`

---

## 24. How to Use the Application

1. Open `http://localhost:3000` and click **Sign In** (or visit `/profile`) to generate an evaluation session token with your preferred city, diet, and allergens.
2. Browse open restaurants on `/restaurants` or ask a natural-language query on `/genie` (e.g., `"Find vegetarian restaurants in Bengaluru"`, `"Show food without peanuts"`, `"Show my cart"`).
3. Open a restaurant menu (`/restaurants/R001`), filter dishes, and add items to your cart.
4. Go to `/cart`, click **Create Order Preview**, review the itemized quote, confirm it explicitly, and place the order.
5. Track or cancel the order on `/orders/[id]`. In local development with `ORDER_SIMULATOR_ENABLED=true`, you can advance the order status step-by-step.

---

## 25. API Endpoints

| Method & Path | Auth | Description |
| --- | --- | --- |
| `GET /api/health` | Public | Liveness check (`{"status":"ok","service":"twiggy-genie-api"}`) |
| `POST /api/eval/token` | Public | Issue a 24-hour HS256 bearer token for a `profile` (`diet`, `allergens`, `city`) |
| `GET /api/eval/me` | Bearer | Return the authenticated token's `id` and `profile` |
| `GET /api/restaurants` | Public | Search restaurants (`city`, `cuisine`, `open`, `price_band`, `limit`, `offset`) |
| `GET /api/restaurants/:id` | Public | Get restaurant details by ID |
| `GET /api/restaurants/:id/menu` | Public | Get restaurant menu (`diet`, `allergens`, `max_price`) |
| `GET /api/cart` | Bearer | Get current cart with recalculated subtotal and total |
| `POST /api/cart/items` | Bearer | Add item (`restaurant_id`, `dish_id`, `quantity`) |
| `PATCH /api/cart/items/:dishId` | Bearer | Update item quantity (`1–50`) |
| `DELETE /api/cart/items/:dishId` | Bearer | Remove item from cart |
| `POST /api/orders/previews` | Bearer | Create a 10-minute order quote from the current cart |
| `POST /api/orders/previews/:previewId/confirm` | Bearer | Confirm quote with `{"confirmed": true}` |
| `POST /api/orders` | Bearer | Place order (`preview_id`, `idempotency_key`) |
| `GET /api/orders` | Bearer | List authenticated user's orders |
| `GET /api/orders/:orderId` | Bearer | Get order details |
| `GET /api/orders/:orderId/track` | Bearer | Get order status, ETA, and status history |
| `POST /api/orders/:orderId/cancel` | Bearer | Cancel order (only when `PLACED` or `CONFIRMED`) |
| `POST /api/orders/:orderId/advance` | Bearer + Dev | Advance order one lifecycle step (disabled in production) |
| `ALL /mcp` | Bearer | Stateless Streamable HTTP MCP endpoint |

---

## 26. MCP Configuration and Usage

Connect any Streamable HTTP MCP client to `http://localhost:4000/mcp` (or your deployed API `/mcp` URL) with an evaluation bearer token:

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:4000/mcp",
      "headers": {
        "Authorization": "Bearer <token from POST /api/eval/token>"
      }
    }
  }
}
```

---

## 27. Testing Instructions and Actual Test Results

Run the full API test suite from the repository root:

```bash
npm test
```

**Verified Test Output (`tsx --test src/dataset.test.ts src/order.test.ts`):**

- `challenge source retains all required records and original IDs` — **PASS**
- `evaluation token and catalogue endpoints work together` — **PASS**
- `authenticated cart API validates, updates, removes, and totals available items` — **PASS**
- `order checkout requires confirmation and supports tracking, deterministic lifecycle, and cancellation` — **PASS**
- `invalid order placement and missing bearer tokens fail safely` — **PASS**
- `MCP registers all required tools and rejects invalid inputs` — **PASS**
- **Summary**: `6 passed, 0 failed, 0 skipped`

> [!NOTE]
> Ordering tests (`src/order.test.ts`) use an injected in-memory `MemoryOrderStore`. Live PostgreSQL persistence (`PostgresOrderStore` and `npm run db:seed`) requires a running PostgreSQL instance configured via `DATABASE_URL`.

---

## 28. Build and Type-Check Commands

Run TypeScript type-checking across both workspaces:

```bash
npm run typecheck
```

Run production builds across both workspaces:

```bash
npm run build
```

Both `npm run typecheck` and `npm run build` (`tsc -p tsconfig.json` for `@twiggy-genie/api` and `next build` for `@twiggy-genie/web`) pass with zero errors.

---

## 29. Deployment Architecture and Instructions

### Recommended Production Topology

- **PostgreSQL**: Managed PostgreSQL (e.g., Supabase, Neon, or Render PostgreSQL).
- **Backend API (`@twiggy-genie/api`)**: Node.js web service (e.g., Render, Railway, or Fly.io).
  - **Build Command**: `npm install && npm run build --workspace=@twiggy-genie/api`
  - **Start Command**: `npm run start --workspace=@twiggy-genie/api`
  - **Environment Variables**: `NODE_ENV=production`, `DATABASE_URL=<postgres-url>`, `JWT_SECRET=<32+-char-random-secret>`, `CORS_ORIGIN=<https://your-frontend-domain>`, `ORDER_SIMULATOR_ENABLED=false` (automatically uses platform `PORT`).
  - **One-Time Seed**: Run `npm run db:seed --workspace=@twiggy-genie/api` against the production `DATABASE_URL`.
- **Frontend (`@twiggy-genie/web`)**: Vercel or Node.js hosting.
  - **Root / Workspace**: `apps/web` (or `npm run build --workspace=@twiggy-genie/web`)
  - **Environment Variables**: `NEXT_PUBLIC_API_URL=<https://your-api-domain>`

---

## 30. Current Implementation Status

| Component | Status | Notes |
| --- | --- | --- |
| Challenge Dataset (`R001`–`R120`, `D0001`–`D3000`, `40` intents) | Implemented | Preserved unmodified in `data/challenge/twiggy_genie_v1/` |
| Evaluation Bearer Auth (`/api/eval/token`, `/api/eval/me`) | Implemented | HS256 JWT with random UUID subject |
| Restaurant & Menu Discovery API | Implemented | City, cuisine, open, price band, diet, allergen, max price |
| Cart & Two-Step Order Checkout API | Implemented | Fingerprinted previews, confirmation gate, idempotency |
| PostgreSQL Schema & Seeder | Implemented | Transactional schema + upsert seeder |
| MCP Server (`/mcp`, 8 tools) | Implemented | Streamable HTTP via `@modelcontextprotocol/sdk` |
| Next.js Frontend (7 routes) | Implemented | Home, Restaurants, Menu, Genie, Cart, Orders, Profile |
| Automated API & MCP Tests | Implemented | 6/6 tests passing (`MemoryOrderStore` for order tests) |
| External LLM Integration | Not Implemented | `genie-client.ts` uses deterministic intent parsing |
| Live PostgreSQL Integration Test & Eval Harness | Not Implemented | No automated runner for `intents.json` against live DB |

---

## 31. Known Limitations and Future Enhancements

- **Deterministic Genie Parser**: `parsePromptToMcpIntent` handles structured keywords and common phrases; complex or ambiguous natural-language queries require integrating an actual LLM provider using `AI_API_KEY` and `AI_MODEL`.
- **No Delivery Address or Tax/Fee Engine**: The challenge dataset has no user delivery address; ETA uses `max(prep_minutes) + 20` minutes and total equals the food subtotal.
- **Evaluation Auth Only**: `/api/eval/token` is designed for challenge evaluation, not production password/OAuth user accounts.
- **Future Enhancements**: Connect a real LLM tool-calling loop in the backend, persist chat turns in `conversations`/`conversation_messages`, add an automated evaluation script over the 40 `intents.json` scenarios, and add PostgreSQL integration tests in CI.

---

## 32. Credits and Challenge Information

- **Challenge**: India AI Open — Round 2: AI Engineer (Build)
- **Dataset**: Twiggy Genie v1 (`data/challenge/twiggy_genie_v1/`)
- **Author**: Nagav (GitHub repository: `Tiwggy_Genie`)
