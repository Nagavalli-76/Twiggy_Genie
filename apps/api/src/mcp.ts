import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  getRecommendations,
  getRestaurant,
  getRestaurantMenu,
  searchRestaurants,
} from "./catalogue.js";
import { OrderingError, OrderingService, type OrderRecord } from "./orders.js";

const searchSchema = z.object({
  city: z.string().trim().min(1).max(80).optional(),
  cuisine: z.string().trim().min(1).max(80).optional(),
  open: z.boolean().optional(),
  price_band: z.number().int().min(1).max(4).optional(),
  limit: z.number().int().min(1).max(120).optional(),
  offset: z.number().int().min(0).max(10_000).optional(),
});

const detailSchema = z.object({
  restaurant_id: z.string().regex(/^R\d{3}$/),
});

const menuSchema = z.object({
  restaurant_id: z.string().regex(/^R\d{3}$/),
  diet: z.enum(["veg", "jain", "nonveg"]).optional(),
  allergens: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  max_price: z.number().finite().positive().max(2000).optional(),
});

const recommendationsSchema = z.object({
  city: z.string().trim().min(1).max(80),
  diet: z.enum(["veg", "jain", "nonveg"]).optional(),
  allergens: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  max_price: z.number().finite().positive().max(2000).optional(),
});

const manageCartSchema = z.object({
  action: z.enum(["add", "update", "remove", "view"]),
  restaurant_id: z.string().regex(/^R\d{3}$/).optional(),
  dish_id: z.string().regex(/^D\d{4}$/).optional(),
  quantity: z.number().int().min(1).max(50).optional(),
});

const placeOrderSchema = z.object({
  preview_id: z.string().uuid().optional(),
  idempotency_key: z.string().min(8).max(128),
  confirmed: z.boolean().optional().default(false),
});

const orderIdSchema = z.object({
  order_id: z.string().uuid(),
});

function publicOrder(order: OrderRecord) {
  return {
    ...order,
    status: order.status.toUpperCase(),
    status_history: order.status_history.map((event) => ({
      ...event,
      status: event.status.toUpperCase(),
    })),
  };
}

function asToolResult(value: unknown, message?: string) {
  const structuredContent =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? value as Record<string, unknown>
      : { result: value };
  return {
    content: [{ type: "text" as const, text: message ?? JSON.stringify(value) }],
    structuredContent,
  };
}

async function safelyRun(work: () => Promise<unknown>) {
  try {
    return asToolResult(await work());
  } catch (error) {
    const message =
      error instanceof OrderingError
        ? error.message
        : "The request could not be completed";
    if (!(error instanceof OrderingError)) console.error("MCP tool failed", error);
    return {
      ...asToolResult({ error: message }),
      isError: true,
    };
  }
}

function createMcpServer(ordering: OrderingService, userId: string): McpServer {
  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  server.registerTool(
    "search_restaurants",
    {
      title: "Search restaurants",
      description: "Search the verified Twiggy Genie restaurant catalogue.",
      inputSchema: searchSchema,
      annotations: { readOnlyHint: true },
    },
    (input) => safelyRun(async () => {
      const query = {
        ...input,
        open: input.open ? "true" : undefined,
        price_band: input.price_band?.toString(),
        limit: (input.open === false ? 120 : input.limit)?.toString(),
        offset: (input.open === false ? 0 : input.offset)?.toString(),
      };
      const result = await searchRestaurants(query);
      if (input.open !== false) return result;
      const closed = result.items.filter((restaurant) => !restaurant.is_open);
      const offset = input.offset ?? 0;
      const limit = input.limit ?? 20;
      return { items: closed.slice(offset, offset + limit), total: closed.length };
    }),
  );

  server.registerTool(
    "get_restaurant_details",
    {
      title: "Get restaurant details",
      description: "Return one restaurant from the verified catalogue.",
      inputSchema: detailSchema,
      annotations: { readOnlyHint: true },
    },
    (input) => safelyRun(async () => {
      const restaurant = await getRestaurant(input.restaurant_id);
      if (!restaurant) throw new OrderingError("Restaurant not found", 404);
      return restaurant;
    }),
  );

  server.registerTool(
    "get_menu",
    {
      title: "Get menu",
      description: "Return a restaurant menu, optionally filtered by diet, allergens, or price.",
      inputSchema: menuSchema,
      annotations: { readOnlyHint: true },
    },
    (input) => safelyRun(async () => {
      const restaurant = await getRestaurant(input.restaurant_id);
      if (!restaurant) throw new OrderingError("Restaurant not found", 404);
      const items = await getRestaurantMenu(input.restaurant_id, {
        diet: input.diet,
        allergens: input.allergens?.join(","),
        max_price: input.max_price?.toString(),
      });
      return { restaurant_id: restaurant.id, restaurant_name: restaurant.name, items };
    }),
  );

  server.registerTool(
    "get_recommendations",
    {
      title: "Get recommendations",
      description: "Recommend highly rated catalogue dishes matching the supplied preferences.",
      inputSchema: recommendationsSchema,
      annotations: { readOnlyHint: true },
    },
    (input) => safelyRun(() => getRecommendations({
      city: input.city,
      diet: input.diet,
      allergens: input.allergens?.join(","),
      max_price: input.max_price?.toString(),
    })),
  );

  server.registerTool(
    "manage_cart",
    {
      title: "Manage shopping cart",
      description: "View, add, update, or remove items in the authenticated user's cart.",
      inputSchema: manageCartSchema,
    },
    (input) => safelyRun(async () => {
      const parsed = manageCartSchema.parse(input);
      if (parsed.action === "view") return ordering.getCart(userId);
      if (!parsed.dish_id) throw new OrderingError("dish_id is required for this cart action", 400);
      if (parsed.action === "add") {
        if (!parsed.restaurant_id) {
          throw new OrderingError("restaurant_id is required when adding a cart item", 400);
        }
        if (parsed.quantity === undefined) {
          throw new OrderingError("quantity is required when adding a cart item", 400);
        }
        return ordering.addItem(userId, parsed.restaurant_id, parsed.dish_id, parsed.quantity);
      }
      if (parsed.action === "update") {
        if (parsed.quantity === undefined) {
          throw new OrderingError("quantity is required when updating a cart item", 400);
        }
        return ordering.updateItem(userId, parsed.dish_id, parsed.quantity);
      }
      return ordering.removeItem(userId, parsed.dish_id);
    }),
  );

  server.registerTool(
    "place_order",
    {
      title: "Place an order",
      description:
        "First call without preview_id to show the full quote. Place only on a later call with that preview_id and confirmed=true after explicit user approval.",
      inputSchema: placeOrderSchema,
    },
    (input) => safelyRun(async () => {
      const parsed = placeOrderSchema.parse(input);
      if (!parsed.preview_id) {
        const preview = await ordering.createPreview(userId);
        return {
          ...preview,
          idempotency_key: parsed.idempotency_key,
          next_step: "Show this restaurant, item list, quantities, and total to the user; ask for explicit confirmation before calling again.",
          order_placed: false,
        };
      }
      if (!parsed.confirmed) {
        throw new OrderingError("Explicit user confirmation is required before placing the order", 409);
      }
      await ordering.confirmPreview(userId, parsed.preview_id, true);
      const order = await ordering.placeOrder(
        userId,
        parsed.preview_id,
        parsed.idempotency_key,
      );
      return publicOrder(order);
    }),
  );

  server.registerTool(
    "track_order",
    {
      title: "Track order",
      description: "Return the authenticated user's order status, estimate, and status history.",
      inputSchema: orderIdSchema,
      annotations: { readOnlyHint: true },
    },
    (input) => safelyRun(async () => publicOrder(await ordering.getOrder(userId, input.order_id))),
  );

  server.registerTool(
    "cancel_order",
    {
      title: "Cancel order",
      description: "Cancel an order only while it is placed or confirmed.",
      inputSchema: orderIdSchema,
    },
    (input) => safelyRun(async () => publicOrder(await ordering.cancelOrder(userId, input.order_id))),
  );

  return server;
}

export { createMcpServer, publicOrder };
