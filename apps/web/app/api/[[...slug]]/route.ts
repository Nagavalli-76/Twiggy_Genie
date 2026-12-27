import { NextRequest, NextResponse } from "next/server";
import { getDefaultOrderingService } from "@twiggy-genie/api/app";
import { createEvalToken, verifyEvalToken, type EvalProfile } from "@twiggy-genie/api/auth";
import { getRestaurant, getRestaurantMenu, searchRestaurants } from "@twiggy-genie/api/catalogue";
import { publicOrder } from "@twiggy-genie/api/mcp";
import { OrderingError } from "@twiggy-genie/api/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new OrderingError(`${name} is required`, 400);
  }
  return value.trim();
}

function requiredQuantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new OrderingError("quantity must be an integer between 1 and 50", 400);
  }
  return value;
}

function authenticate(request: NextRequest): { id: string; profile: EvalProfile } | NextResponse {
  const match = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "");
  if (!match) {
    return NextResponse.json({ error: "Bearer token required" }, { status: 401 });
  }
  const payload = verifyEvalToken(match[1]);
  if (!payload) {
    return NextResponse.json({ error: "Invalid or expired bearer token" }, { status: 401 });
  }
  return { id: payload.sub, profile: payload.profile };
}

async function readJsonBody(request: NextRequest): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : {};
  } catch {
    throw new OrderingError("Invalid request body", 400);
  }
}

function queryObject(request: NextRequest): Record<string, string> {
  const query: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return query;
}

async function handleRequest(
  request: NextRequest,
  context: { params: Promise<{ slug?: string[] }> },
): Promise<NextResponse> {
  try {
    const { slug = [] } = await context.params;
    const method = request.method.toUpperCase();
    const ordering = getDefaultOrderingService();

    // GET /api/health
    if (method === "GET" && slug.length === 1 && slug[0] === "health") {
      return NextResponse.json({ status: "ok", service: "twiggy-genie-api" });
    }

    // POST /api/eval/token
    if (method === "POST" && slug.length === 2 && slug[0] === "eval" && slug[1] === "token") {
      const body = await readJsonBody(request);
      const profile = isRecord(body.profile) ? body.profile : body;
      if (
        typeof profile.diet !== "string" ||
        !Array.isArray(profile.allergens) ||
        typeof profile.city !== "string"
      ) {
        return NextResponse.json(
          { error: "profile must include diet, allergens, and city" },
          { status: 400 },
        );
      }
      return NextResponse.json({ token: createEvalToken(profile) });
    }

    // GET /api/eval/me
    if (method === "GET" && slug.length === 2 && slug[0] === "eval" && slug[1] === "me") {
      const auth = authenticate(request);
      if (auth instanceof NextResponse) return auth;
      return NextResponse.json({ id: auth.id, profile: auth.profile });
    }

    // GET /api/restaurants
    if (method === "GET" && slug.length === 1 && slug[0] === "restaurants") {
      return NextResponse.json(await searchRestaurants(queryObject(request)));
    }

    // GET /api/restaurants/:id
    if (method === "GET" && slug.length === 2 && slug[0] === "restaurants") {
      const restaurantId = requiredString(slug[1], "restaurant_id");
      const restaurant = await getRestaurant(restaurantId);
      if (!restaurant) {
        return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
      }
      return NextResponse.json(restaurant);
    }

    // GET /api/restaurants/:id/menu
    if (method === "GET" && slug.length === 3 && slug[0] === "restaurants" && slug[2] === "menu") {
      const restaurantId = requiredString(slug[1], "restaurant_id");
      const restaurant = await getRestaurant(restaurantId);
      if (!restaurant) {
        return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
      }
      return NextResponse.json({
        restaurant_id: restaurantId,
        items: await getRestaurantMenu(restaurantId, queryObject(request)),
      });
    }

    // Cart routes (Bearer)
    if (slug[0] === "cart") {
      const auth = authenticate(request);
      if (auth instanceof NextResponse) return auth;

      if (method === "GET" && slug.length === 1) {
        return NextResponse.json(await ordering.getCart(auth.id));
      }
      if (method === "POST" && slug.length === 2 && slug[1] === "items") {
        const body = await readJsonBody(request);
        const cart = await ordering.addItem(
          auth.id,
          requiredString(body.restaurant_id, "restaurant_id"),
          requiredString(body.dish_id, "dish_id"),
          requiredQuantity(body.quantity),
        );
        return NextResponse.json(cart);
      }
      if (method === "PATCH" && slug.length === 3 && slug[1] === "items") {
        const body = await readJsonBody(request);
        return NextResponse.json(
          await ordering.updateItem(
            auth.id,
            requiredString(slug[2], "dish_id"),
            requiredQuantity(body.quantity),
          ),
        );
      }
      if (method === "DELETE" && slug.length === 3 && slug[1] === "items") {
        return NextResponse.json(
          await ordering.removeItem(auth.id, requiredString(slug[2], "dish_id")),
        );
      }
    }

    // Order routes (Bearer)
    if (slug[0] === "orders") {
      const auth = authenticate(request);
      if (auth instanceof NextResponse) return auth;

      if (method === "POST" && slug.length === 2 && slug[1] === "previews") {
        return NextResponse.json(await ordering.createPreview(auth.id), { status: 201 });
      }
      if (
        method === "POST" &&
        slug.length === 4 &&
        slug[1] === "previews" &&
        slug[3] === "confirm"
      ) {
        const body = await readJsonBody(request);
        return NextResponse.json(
          await ordering.confirmPreview(
            auth.id,
            requiredString(slug[2], "preview_id"),
            body.confirmed,
          ),
        );
      }
      if (method === "POST" && slug.length === 1) {
        const body = await readJsonBody(request);
        const order = await ordering.placeOrder(
          auth.id,
          requiredString(body.preview_id, "preview_id"),
          requiredString(body.idempotency_key, "idempotency_key"),
        );
        return NextResponse.json(publicOrder(order), { status: 201 });
      }
      if (method === "GET" && slug.length === 1) {
        const orders = await ordering.listOrders(auth.id);
        return NextResponse.json(orders.map(publicOrder));
      }
      if (method === "POST" && slug.length === 3 && slug[2] === "cancel") {
        return NextResponse.json(
          publicOrder(await ordering.cancelOrder(auth.id, requiredString(slug[1], "order_id"))),
        );
      }
      if (method === "POST" && slug.length === 3 && slug[2] === "advance") {
        const simulatorEnabled = process.env.ORDER_SIMULATOR_ENABLED === "true";
        if (!simulatorEnabled || process.env.NODE_ENV === "production") {
          return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        return NextResponse.json(
          publicOrder(await ordering.advanceOrder(auth.id, requiredString(slug[1], "order_id"))),
        );
      }
      if (method === "GET" && slug.length === 3 && slug[2] === "track") {
        return NextResponse.json(
          publicOrder(await ordering.getOrder(auth.id, requiredString(slug[1], "order_id"))),
        );
      }
      if (method === "GET" && slug.length === 2) {
        return NextResponse.json(
          publicOrder(await ordering.getOrder(auth.id, requiredString(slug[1], "order_id"))),
        );
      }
    }

    return NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (error) {
    if (error instanceof OrderingError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error("Unhandled API route error", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export {
  handleRequest as DELETE,
  handleRequest as GET,
  handleRequest as PATCH,
  handleRequest as POST,
};
