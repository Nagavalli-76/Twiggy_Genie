import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { createEvalToken, requireBearer } from "./auth.js";
import { getRestaurant, getRestaurantMenu, searchRestaurants } from "./catalogue.js";
import { createMcpServer, publicOrder } from "./mcp.js";
import { MemoryOrderStore } from "./memory-store.js";
import { PostgresOrderStore } from "./order-store.js";
import { OrderingError, OrderingService } from "./orders.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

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

function parseCorsOrigins(rawOrigin: string | undefined): string | string[] {
  const origins = (rawOrigin ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  if (origins.length === 0) return "http://localhost:3000";
  return origins.length === 1 ? origins[0] : origins;
}

const globalForOrdering = globalThis as typeof globalThis & {
  __twiggyGenieOrdering?: OrderingService;
};

function getDefaultOrderingService(): OrderingService {
  if (!globalForOrdering.__twiggyGenieOrdering) {
    const store = process.env.DATABASE_URL
      ? new PostgresOrderStore(process.env.DATABASE_URL)
      : new MemoryOrderStore();
    globalForOrdering.__twiggyGenieOrdering = new OrderingService(store);
  }
  return globalForOrdering.__twiggyGenieOrdering;
}

function createApp(
  ordering = getDefaultOrderingService(),
  orderSimulatorEnabled = process.env.ORDER_SIMULATOR_ENABLED === "true",
) {
  const app = express();
  const allowedOrigin = parseCorsOrigins(process.env.CORS_ORIGIN);

  app.disable("x-powered-by");
  app.use(cors({ origin: allowedOrigin }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_request, response) => {
    response.status(200).json({ status: "ok", service: "twiggy-genie-api" });
  });

  app.post("/api/eval/token", (request, response) => {
    const body = isRecord(request.body) ? request.body : {};
    const profile = isRecord(body.profile) ? body.profile : body;

    if (
      typeof profile.diet !== "string" ||
      !Array.isArray(profile.allergens) ||
      typeof profile.city !== "string"
    ) {
      response.status(400).json({
        error: "profile must include diet, allergens, and city",
      });
      return;
    }

    response.status(200).json({ token: createEvalToken(profile) });
  });

  app.get("/api/restaurants", async (request, response, next) => {
    try {
      response.status(200).json(await searchRestaurants(request.query));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/restaurants/:id", async (request, response, next) => {
    try {
      const restaurantId = requiredString(request.params.id, "restaurant_id");
      const restaurant = await getRestaurant(restaurantId);
      if (!restaurant) {
        response.status(404).json({ error: "Restaurant not found" });
        return;
      }
      response.status(200).json(restaurant);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/restaurants/:id/menu", async (request, response, next) => {
    try {
      const restaurantId = requiredString(request.params.id, "restaurant_id");
      const restaurant = await getRestaurant(restaurantId);
      if (!restaurant) {
        response.status(404).json({ error: "Restaurant not found" });
        return;
      }
      response.status(200).json({
        restaurant_id: restaurantId,
        items: await getRestaurantMenu(restaurantId, request.query),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/eval/me", requireBearer, (request, response) => {
    response.status(200).json({
      id: request.evalUser?.id,
      profile: request.evalUser?.profile,
    });
  });

  app.get("/api/cart", requireBearer, async (request, response, next) => {
    try {
      response.status(200).json(await ordering.getCart(request.evalUser!.id));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/cart/items", requireBearer, async (request, response, next) => {
    try {
      const body = isRecord(request.body) ? request.body : {};
      const cart = await ordering.addItem(
        request.evalUser!.id,
        requiredString(body.restaurant_id, "restaurant_id"),
        requiredString(body.dish_id, "dish_id"),
        requiredQuantity(body.quantity),
      );
      response.status(200).json(cart);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/cart/items/:dishId", requireBearer, async (request, response, next) => {
    try {
      const body = isRecord(request.body) ? request.body : {};
      response.status(200).json(
        await ordering.updateItem(
          request.evalUser!.id,
          requiredString(request.params.dishId, "dish_id"),
          requiredQuantity(body.quantity),
        ),
      );
    } catch (error) {
      next(error);
    }
  });

  app.delete("/api/cart/items/:dishId", requireBearer, async (request, response, next) => {
    try {
      response.status(200).json(
        await ordering.removeItem(
          request.evalUser!.id,
          requiredString(request.params.dishId, "dish_id"),
        ),
      );
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/orders/previews", requireBearer, async (request, response, next) => {
    try {
      response.status(201).json(await ordering.createPreview(request.evalUser!.id));
    } catch (error) {
      next(error);
    }
  });

  app.post(
    "/api/orders/previews/:previewId/confirm",
    requireBearer,
    async (request, response, next) => {
      try {
        const body = isRecord(request.body) ? request.body : {};
        response.status(200).json(
          await ordering.confirmPreview(
            request.evalUser!.id,
            requiredString(request.params.previewId, "preview_id"),
            body.confirmed,
          ),
        );
      } catch (error) {
        next(error);
      }
    },
  );

  app.post("/api/orders", requireBearer, async (request, response, next) => {
    try {
      const body = isRecord(request.body) ? request.body : {};
      const order = await ordering.placeOrder(
        request.evalUser!.id,
        requiredString(body.preview_id, "preview_id"),
        requiredString(body.idempotency_key, "idempotency_key"),
      );
      response.status(201).json(publicOrder(order));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/orders", requireBearer, async (request, response, next) => {
    try {
      const orders = await ordering.listOrders(request.evalUser!.id);
      response.status(200).json(orders.map(publicOrder));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/orders/:orderId/cancel", requireBearer, async (request, response, next) => {
    try {
      response.status(200).json(
        publicOrder(await ordering.cancelOrder(
          request.evalUser!.id,
          requiredString(request.params.orderId, "order_id"),
        )),
      );
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/orders/:orderId/advance", requireBearer, async (request, response, next) => {
    if (!orderSimulatorEnabled || process.env.NODE_ENV === "production") {
      response.status(404).json({ error: "Not found" });
      return;
    }
    try {
      response.status(200).json(
        publicOrder(await ordering.advanceOrder(
          request.evalUser!.id,
          requiredString(request.params.orderId, "order_id"),
        )),
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/orders/:orderId/track", requireBearer, async (request, response, next) => {
    try {
      response.status(200).json(
        publicOrder(await ordering.getOrder(
          request.evalUser!.id,
          requiredString(request.params.orderId, "order_id"),
        )),
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/orders/:orderId", requireBearer, async (request, response, next) => {
    try {
      response.status(200).json(
        publicOrder(await ordering.getOrder(
          request.evalUser!.id,
          requiredString(request.params.orderId, "order_id"),
        )),
      );
    } catch (error) {
      next(error);
    }
  });

  app.all("/mcp", requireBearer, async (request, response, next) => {
    try {
      const server = createMcpServer(ordering, request.evalUser!.id);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
      await server.close();
    } catch (error) {
      next(error);
    }
  });

  app.use((_request, response) => {
    response.status(404).json({ error: "Not found" });
  });

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    if (error instanceof OrderingError) {
      response.status(error.statusCode).json({ error: error.message });
      return;
    }
    if (isRecord(error) && typeof error.status === "number" && error.status >= 400 && error.status < 500) {
      response.status(error.status).json({
        error: error.status === 413 ? "Request body too large" : "Invalid request body",
      });
      return;
    }
    console.error("Unhandled API error", error);
    response.status(500).json({ error: "Internal server error" });
  };

  app.use(errorHandler);
  return app;
}

const app = createApp();

export { app, createApp, getDefaultOrderingService };
