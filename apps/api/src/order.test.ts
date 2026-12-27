import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createEvalToken } from "./auth.js";
import { createApp } from "./app.js";
import {
  OrderingError,
  OrderingService,
  cartFingerprint,
  type OrderPreview,
  type OrderRecord,
  type OrderSnapshot,
  type OrderStore,
  type StoredCart,
} from "./orders.js";

class MemoryOrderStore implements OrderStore {
  private readonly carts = new Map<string, StoredCart>();
  private readonly previews = new Map<string, OrderPreview>();
  private readonly orders = new Map<string, OrderRecord>();
  private readonly idempotencyKeys = new Map<string, string>();
  private readonly orderOwners = new Map<string, string>();

  async getCart(userId: string): Promise<StoredCart | undefined> {
    const cart = this.carts.get(userId);
    return cart ? structuredClone(cart) : undefined;
  }

  async saveCart(userId: string, cart: StoredCart): Promise<void> {
    this.carts.set(userId, structuredClone(cart));
  }

  async deleteCart(userId: string): Promise<void> {
    this.carts.delete(userId);
  }

  async createPreview(preview: OrderPreview): Promise<void> {
    this.previews.set(preview.id, structuredClone(preview));
  }

  async getPreview(userId: string, previewId: string): Promise<OrderPreview | undefined> {
    const preview = this.previews.get(previewId);
    return preview?.user_id === userId ? structuredClone(preview) : undefined;
  }

  async confirmPreview(userId: string, previewId: string, now: Date): Promise<void> {
    const preview = this.previews.get(previewId);
    if (
      !preview ||
      preview.user_id !== userId ||
      preview.expires_at <= now.toISOString() ||
      preview.consumed_at
    ) {
      throw new OrderingError("Order preview cannot be confirmed", 409);
    }
    preview.confirmed_at ??= now.toISOString();
  }

  async placeOrder(
    userId: string,
    previewId: string,
    idempotencyKey: string,
    snapshot: OrderSnapshot,
  ): Promise<OrderRecord> {
    const key = `${userId}:${idempotencyKey}`;
    const existingId = this.idempotencyKeys.get(key);
    if (existingId) return structuredClone(this.orders.get(existingId)!);

    const preview = this.previews.get(previewId);
    const cart = this.carts.get(userId);
    if (!preview || !preview.confirmed_at || preview.consumed_at || !cart) {
      throw new OrderingError("Order preview is not ready", 409);
    }
    const fingerprint = cartFingerprint(cart.restaurant_id, snapshot.items);
    if (
      fingerprint !== preview.cart_fingerprint ||
      fingerprint !== snapshot.cart_fingerprint ||
      snapshot.total !== preview.total
    ) {
      throw new OrderingError("Cart changed after preview", 409);
    }
    const order: OrderRecord = {
      id: randomUUID(),
      restaurant_id: snapshot.restaurant_id,
      restaurant_name: snapshot.restaurant_name,
      status: "placed",
      items: snapshot.items.map((item) => ({
        ...item,
        line_total: Math.round(item.unit_price * item.quantity * 100) / 100,
      })),
      subtotal: snapshot.total,
      total: snapshot.total,
      estimated_delivery_at: snapshot.estimated_delivery_at.toISOString(),
      created_at: snapshot.now.toISOString(),
      status_history: [{ status: "placed", occurred_at: snapshot.now.toISOString() }],
    };
    preview.consumed_at = snapshot.now.toISOString();
    this.orders.set(order.id, order);
    this.idempotencyKeys.set(key, order.id);
    this.orderOwners.set(order.id, userId);
    this.carts.delete(userId);
    return structuredClone(order);
  }

  async getOrderByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<OrderRecord | undefined> {
    const id = this.idempotencyKeys.get(`${userId}:${idempotencyKey}`);
    const order = id ? this.orders.get(id) : undefined;
    return order ? structuredClone(order) : undefined;
  }

  async getOrder(userId: string, orderId: string): Promise<OrderRecord | undefined> {
    const order = this.orders.get(orderId);
    return order && this.orderOwners.get(orderId) === userId
      ? structuredClone(order)
      : undefined;
  }

  async listOrders(userId: string): Promise<OrderRecord[]> {
    return [...this.orders.values()]
      .filter((order) => this.orderOwners.get(order.id) === userId)
      .map((order) => structuredClone(order));
  }

  async cancelOrder(userId: string, orderId: string, now: Date): Promise<OrderRecord> {
    const order = this.orders.get(orderId);
    if (!order || this.orderOwners.get(orderId) !== userId) {
      throw new OrderingError("Order not found", 404);
    }
    if (order.status !== "placed" && order.status !== "confirmed") {
      throw new OrderingError("Order can no longer be cancelled", 409);
    }
    order.status = "cancelled";
    order.status_history.push({ status: "cancelled", occurred_at: now.toISOString() });
    return structuredClone(order);
  }

  async advanceOrder(userId: string, orderId: string, now: Date): Promise<OrderRecord> {
    const order = this.orders.get(orderId);
    if (!order || this.orderOwners.get(orderId) !== userId) {
      throw new OrderingError("Order not found", 404);
    }
    const transitions = [
      "placed",
      "confirmed",
      "preparing",
      "ready",
      "out_for_delivery",
      "delivered",
    ] as const;
    const index = transitions.indexOf(order.status as (typeof transitions)[number]);
    if (index < 0 || index === transitions.length - 1) {
      throw new OrderingError("Order has no further status transition", 409);
    }
    order.status = transitions[index + 1];
    order.status_history.push({ status: order.status, occurred_at: now.toISOString() });
    return structuredClone(order);
  }
}

async function withApi(
  run: (baseUrl: string) => Promise<void>,
  ordering = new OrderingService(new MemoryOrderStore()),
  enableOrderSimulator = false,
): Promise<void> {
  const server = createApp(ordering, enableOrderSimulator).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

function authHeaders(token: string) {
  return {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
}

async function newToken(baseUrl: string): Promise<string> {
  const response = await fetch(`${baseUrl}/api/eval/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      profile: { diet: "veg", allergens: [], city: "Bengaluru" },
    }),
  });
  assert.equal(response.status, 200);
  return (await response.json() as { token: string }).token;
}

test("authenticated cart API validates, updates, removes, and totals available items", async () => {
  await withApi(async (baseUrl) => {
    const token = await newToken(baseUrl);
    const unauthenticated = await fetch(`${baseUrl}/api/cart`);
    assert.equal(unauthenticated.status, 401);
    const emptyCart = await fetch(`${baseUrl}/api/cart`, {
      headers: authHeaders(token),
    });
    assert.equal(emptyCart.status, 200);
    assert.equal((await emptyCart.json() as { total: number }).total, 0);

    const invalid = await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ restaurant_id: "R001", dish_id: "D0001", quantity: 0 }),
    });
    assert.equal(invalid.status, 400);

    const closedRestaurant = await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ restaurant_id: "R013", dish_id: "D0301", quantity: 1 }),
    });
    assert.equal(closedRestaurant.status, 409);

    const missingDish = await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ restaurant_id: "R001", dish_id: "D9999", quantity: 1 }),
    });
    assert.equal(missingDish.status, 404);

    const added = await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ restaurant_id: "R001", dish_id: "D0001", quantity: 2 }),
    });
    assert.equal(added.status, 200);
    const cart = await added.json() as { total: number; items: Array<{ quantity: number }> };
    assert.equal(cart.total, 686);
    assert.equal(cart.items[0].quantity, 2);

    const updated = await fetch(`${baseUrl}/api/cart/items/D0001`, {
      method: "PATCH",
      headers: authHeaders(token),
      body: JSON.stringify({ quantity: 3 }),
    });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json() as { total: number }).total, 1029);

    const wrongRestaurant = await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ restaurant_id: "R002", dish_id: "D0026", quantity: 1 }),
    });
    assert.equal(wrongRestaurant.status, 409);

    const removed = await fetch(`${baseUrl}/api/cart/items/D0001`, {
      method: "DELETE",
      headers: authHeaders(token),
    });
    assert.equal(removed.status, 200);
    assert.deepEqual(await removed.json(), {
      restaurant_id: null,
      restaurant_name: null,
      items: [],
      subtotal: 0,
      total: 0,
    });
  });
});

test("order checkout requires confirmation and supports tracking, deterministic lifecycle, and cancellation", async () => {
  await withApi(async (baseUrl) => {
    const token = await newToken(baseUrl);
    const headers = authHeaders(token);
    await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers,
      body: JSON.stringify({ restaurant_id: "R001", dish_id: "D0001", quantity: 1 }),
    });

    const previewResponse = await fetch(`${baseUrl}/api/orders/previews`, {
      method: "POST",
      headers,
      body: "{}",
    });
    assert.equal(previewResponse.status, 201);
    const preview = await previewResponse.json() as {
      preview_id: string;
      total: number;
      items: Array<{ name: string; quantity: number }>;
      confirmation_required: boolean;
    };
    assert.equal(preview.confirmation_required, true);
    assert.equal(preview.total, 343);
    assert.equal(preview.items[0].name, "Mysore Masala Dosa");

    const premature = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({ preview_id: preview.preview_id, idempotency_key: randomUUID() }),
    });
    assert.equal(premature.status, 409);

    const refused = await fetch(`${baseUrl}/api/orders/previews/${preview.preview_id}/confirm`, {
      method: "POST",
      headers,
      body: JSON.stringify({ confirmed: false }),
    });
    assert.equal(refused.status, 400);

    const confirmed = await fetch(`${baseUrl}/api/orders/previews/${preview.preview_id}/confirm`, {
      method: "POST",
      headers,
      body: JSON.stringify({ confirmed: true }),
    });
    assert.equal(confirmed.status, 200);

    const key = randomUUID();
    const placed = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({ preview_id: preview.preview_id, idempotency_key: key }),
    });
    assert.equal(placed.status, 201);
    const order = await placed.json() as { id: string; status: string; total: number };
    assert.equal(order.status, "PLACED");
    assert.equal(order.total, 343);

    const duplicate = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({ preview_id: preview.preview_id, idempotency_key: key }),
    });
    assert.equal(duplicate.status, 201);
    assert.equal((await duplicate.json() as { id: string }).id, order.id);

    const track = await fetch(`${baseUrl}/api/orders/${order.id}/track`, { headers });
    assert.equal(track.status, 200);
    assert.equal((await track.json() as { status: string }).status, "PLACED");
    const detail = await fetch(`${baseUrl}/api/orders/${order.id}`, { headers });
    assert.equal(detail.status, 200);
    assert.equal((await detail.json() as { id: string }).id, order.id);

    const statuses = ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"];
    for (const expected of statuses) {
      const next = await fetch(`${baseUrl}/api/orders/${order.id}/advance`, {
        method: "POST",
        headers,
        body: "{}",
      });
      assert.equal(next.status, 200);
      assert.equal((await next.json() as { status: string }).status, expected);
    }

    const tooLateToCancel = await fetch(`${baseUrl}/api/orders/${order.id}/cancel`, {
      method: "POST",
      headers,
      body: "{}",
    });
    assert.equal(tooLateToCancel.status, 409);

    const list = await fetch(`${baseUrl}/api/orders`, { headers });
    assert.equal(list.status, 200);
    assert.equal((await list.json() as unknown[]).length, 1);
    const secondToken = await newToken(baseUrl);
    const privateTrack = await fetch(`${baseUrl}/api/orders/${order.id}/track`, {
      headers: authHeaders(secondToken),
    });
    assert.equal(privateTrack.status, 404);

    await fetch(`${baseUrl}/api/cart/items`, {
      method: "POST",
      headers,
      body: JSON.stringify({ restaurant_id: "R001", dish_id: "D0001", quantity: 1 }),
    });
    const nextPreview = await fetch(`${baseUrl}/api/orders/previews`, {
      method: "POST",
      headers,
      body: "{}",
    });
    const nextPreviewBody = await nextPreview.json() as { preview_id: string };
    await fetch(`${baseUrl}/api/orders/previews/${nextPreviewBody.preview_id}/confirm`, {
      method: "POST",
      headers,
      body: JSON.stringify({ confirmed: true }),
    });
    const nextPlaced = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        preview_id: nextPreviewBody.preview_id,
        idempotency_key: randomUUID(),
      }),
    });
    const nextOrder = await nextPlaced.json() as { id: string };
    const cancelled = await fetch(`${baseUrl}/api/orders/${nextOrder.id}/cancel`, {
      method: "POST",
      headers,
      body: "{}",
    });
    assert.equal(cancelled.status, 200);
    assert.equal((await cancelled.json() as { status: string }).status, "CANCELLED");
  }, new OrderingService(new MemoryOrderStore()), true);
});

test("invalid order placement and missing bearer tokens fail safely", async () => {
  await withApi(async (baseUrl) => {
    const missingAuth = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(missingAuth.status, 401);
    assert.deepEqual(await missingAuth.json(), { error: "Bearer token required" });

    const token = await newToken(baseUrl);
    const emptyPreview = await fetch(`${baseUrl}/api/orders/previews`, {
      method: "POST",
      headers: authHeaders(token),
      body: "{}",
    });
    assert.equal(emptyPreview.status, 409);

    const invalidOrder = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ preview_id: "not-a-uuid", idempotency_key: "short" }),
    });
    assert.equal(invalidOrder.status, 400);

    const badKey = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({
        preview_id: "6d0e1a99-37a1-48d4-a11b-4b6bc32942e0",
        idempotency_key: "contains spaces",
      }),
    });
    assert.equal(badKey.status, 400);

    const unauthorizedMcp = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    });
    assert.equal(unauthorizedMcp.status, 401);

    const disabledSimulator = await fetch(`${baseUrl}/api/orders/6d0e1a99-37a1-48d4-a11b-4b6bc32942e0/advance`, {
      method: "POST",
      headers: authHeaders(token),
      body: "{}",
    });
    assert.equal(disabledSimulator.status, 404);
  });
});

test("MCP registers all required tools and rejects invalid inputs", async () => {
  await withApi(async (baseUrl) => {
    const token = await newToken(baseUrl);
    const client = new Client({ name: "twiggy-test-client", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    });
    await client.connect(transport);

    try {
      const toolList = await client.listTools();
      assert.deepEqual(
        toolList.tools.map(({ name }) => name).sort(),
        [
          "cancel_order",
          "get_menu",
          "get_recommendations",
          "get_restaurant_details",
          "manage_cart",
          "place_order",
          "search_restaurants",
          "track_order",
        ],
      );

      const restaurantSearch = await client.callTool({
        name: "search_restaurants",
        arguments: { city: "Bengaluru", limit: 5 },
      });
      assert.equal(restaurantSearch.isError, undefined);
      const restaurantDetails = await client.callTool({
        name: "get_restaurant_details",
        arguments: { restaurant_id: "R001" },
      });
      assert.equal(restaurantDetails.isError, undefined);
      const menu = await client.callTool({
        name: "get_menu",
        arguments: { restaurant_id: "R001", diet: "veg" },
      });
      assert.equal(menu.isError, undefined);
      const recommendations = await client.callTool({
        name: "get_recommendations",
        arguments: { city: "Bengaluru", diet: "veg" },
      });
      assert.equal(recommendations.isError, undefined);

      const badQuantity = await client.callTool({
        name: "manage_cart",
        arguments: {
          action: "add",
          restaurant_id: "R001",
          dish_id: "D0001",
          quantity: 0,
        },
      });
      assert.equal(badQuantity.isError, true);

      const incompleteAdd = await client.callTool({
        name: "manage_cart",
        arguments: { action: "add", restaurant_id: "R001" },
      });
      assert.equal(incompleteAdd.isError, true);

      const cartAdded = await client.callTool({
        name: "manage_cart",
        arguments: {
          action: "add",
          restaurant_id: "R001",
          dish_id: "D0001",
          quantity: 1,
        },
      });
      assert.equal(cartAdded.isError, undefined);

      const idempotencyKey = randomUUID();
      const quoteResult = await client.callTool({
        name: "place_order",
        arguments: { idempotency_key: idempotencyKey },
      });
      const quote = quoteResult.structuredContent as {
        preview_id: string;
        confirmation_required: boolean;
        order_placed: boolean;
        total: number;
      };
      assert.equal(quote.confirmation_required, true);
      assert.equal(quote.order_placed, false);
      assert.equal(quote.total, 343);

      const unconfirmed = await client.callTool({
        name: "place_order",
        arguments: {
          preview_id: quote.preview_id,
          idempotency_key: idempotencyKey,
          confirmed: false,
        },
      });
      assert.equal(unconfirmed.isError, true);

      const confirmed = await client.callTool({
        name: "place_order",
        arguments: {
          preview_id: quote.preview_id,
          idempotency_key: idempotencyKey,
          confirmed: true,
        },
      });
      assert.equal(
        (confirmed.structuredContent as { status: string }).status,
        "PLACED",
      );
      const orderId = (confirmed.structuredContent as { id: string }).id;
      const tracked = await client.callTool({
        name: "track_order",
        arguments: { order_id: orderId },
      });
      assert.equal((tracked.structuredContent as { status: string }).status, "PLACED");
      const cancelled = await client.callTool({
        name: "cancel_order",
        arguments: { order_id: orderId },
      });
      assert.equal((cancelled.structuredContent as { status: string }).status, "CANCELLED");
    } finally {
      await client.close();
    }
  }, new OrderingService(new MemoryOrderStore()));
});
