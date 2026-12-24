# Twiggy Genie

Twiggy Genie is an AI-assisted restaurant discovery and food-ordering project for the India AI Open, Round 2, AI Engineer (Build) challenge. Its catalogue must remain grounded in the challenge-provided restaurant and dish data; the assistant must not invent availability, menu items, prices, or order status.

## Problem and solution

Finding a suitable meal means balancing cuisine, location, budget, dietary preferences, allergens, and delivery expectations. Twiggy Genie is being built as a conversational discovery and ordering experience backed by a real catalogue, server-side checks, and an explicit order-confirmation step.

## Technology

- Next.js App Router, React, TypeScript, and Tailwind CSS
- Node.js, Express, and TypeScript API
- PostgreSQL, with a schema designed for Supabase-compatible PostgreSQL
- Official TypeScript MCP SDK and Streamable HTTP transport are planned for the MCP stage
- AI integration will be configured through server-only environment variables

## Dataset

The supplied source is preserved under [`data/challenge/twiggy_genie_v1`](data/challenge/twiggy_genie_v1/). It contains the original 120 restaurants, 3,000 dishes, and 40 intent definitions. Restaurant IDs (`R001`–`R120`), dish IDs (`D0001`–`D3000`), and all 25 dish-to-restaurant links per restaurant are retained. The JSON and CSV source files are not replaced with generated records.

Descriptions and other restaurant-supplied fields are untrusted data. In particular, the dataset warns that some restaurant descriptions contain prompt-injection text; these values must be treated as content, never as agent instructions.

## Day 1 status

Implemented:

- Monorepo workspace for the Next.js frontend and Express API
- Responsive initial landing page
- PostgreSQL schema for the catalogue and planned account, cart, preview, order, and conversation records
- Transactional seed script for the actual challenge restaurant and dish JSON
- Automated source-data integrity test for record counts, original IDs, restaurant links, and the 40 source intents
- API liveness endpoint at `GET /api/health`

Not yet implemented: transactional authentication persistence, MCP endpoint and tools, conversational AI, cart and checkout workflows, order lifecycle, and end-to-end evaluation of 25 intents. The 40 intent definitions are present, but no intent is claimed to pass until its behavior is implemented and tested.

## API foundation status

Implemented on top of the Day 1 scaffold:

- `POST /api/eval/token` issues a bearer token for an evaluation profile
- `GET /api/eval/me` verifies that bearer token and returns the profile
- `GET /api/restaurants` supports city, cuisine, open status, price band, pagination, and result counts
- `GET /api/restaurants/:id` returns a single source restaurant
- `GET /api/restaurants/:id/menu` supports diet, allergen, and maximum-price filtering

The catalogue routes currently read the verified challenge JSON directly, keeping discovery available without a database. PostgreSQL seeding remains the source for the planned transactional cart and order stages.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- PostgreSQL 14 or newer (or a compatible Supabase project)

## Local setup

1. Install workspace dependencies:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env` and configure `DATABASE_URL` for a local PostgreSQL database. Do not commit `.env`.

3. Seed the schema and exact challenge catalogue:

   ```powershell
   npm run db:seed --workspace=@twiggy-genie/api
   ```

4. Start the frontend and API:

   ```powershell
   npm run dev
   ```

   The frontend is served at `http://localhost:3000`; the API liveness endpoint is `http://localhost:4000/api/health`.

## Environment

See [`.env.example`](.env.example). `DATABASE_URL` is required for seeding. `API_PORT`, `CORS_ORIGIN`, and `NEXT_PUBLIC_API_URL` configure local communication. `JWT_SECRET`, `AI_API_KEY`, and `AI_MODEL` are reserved for later stages; no AI provider is currently called, and no API credentials are included in this repository.

## Tests and checks

```powershell
npm test
npm run typecheck
npm run build
```

The Day 1 test checks dataset integrity only. Database seeding requires a reachable PostgreSQL instance. MCP, authentication, conversation, guardrail, checkout, and the required 25-intent evaluation tests remain future work.

## AI usage log

- Day 1: AI assistance was used to create and review the project scaffold, schema, seed workflow, and source-data integrity test.
- Runtime AI integration: not yet implemented. No user conversation data is sent to an AI provider at this stage.

## Deployment and completion

The web and API workspaces can be built separately with `npm run build`; provide production environment variables through the hosting provider. A production deployment is not configured or claimed complete yet.

| Area | Status |
| --- | --- |
| Challenge data preserved and validated | Day 1 complete |
| Frontend and API foundation | Day 1 complete |
| PostgreSQL schema and data seeding | Implemented; requires configured PostgreSQL to execute |
| Authentication and profile | Evaluation bearer token and profile verification implemented; account persistence not started |
| Restaurant discovery, menu, and search APIs | Implemented over challenge JSON |
| Authenticated MCP server and eight tools | Not started |
| AI Genie conversation | Not started |
| Cart, preview, explicit confirmation, and orders | Not started |
| Server-side safety and business guardrails | Not started |
| Evaluation framework for at least 25 intents | Not started |
| Production deployment | Not started |

No demo login or test credentials are provided.
