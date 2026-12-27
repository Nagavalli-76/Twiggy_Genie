import { randomUUID } from "node:crypto";
import {
  OrderingError,
  cartFingerprint,
  type OrderPreview,
  type OrderRecord,
  type OrderSnapshot,
  type OrderStatus,
  type OrderStore,
  type StoredCart,
} from "./orders.js";
import { nextOrderStatus } from "./order-store.js";

/**
 * In-memory OrderStore for testing and zero-database hackathon demo deployments.
 * State lives in process memory and resets on server restart or serverless cold starts.
 */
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
    this.orderOwners.set(order.id, userId);
    this.idempotencyKeys.set(key, order.id);
    this.carts.delete(userId);
    return structuredClone(order);
  }

  async getOrderByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<OrderRecord | undefined> {
    const id = this.idempotencyKeys.get(`${userId}:${idempotencyKey}`);
    return id ? structuredClone(this.orders.get(id)) : undefined;
  }

  async getOrder(userId: string, orderId: string): Promise<OrderRecord | undefined> {
    if (this.orderOwners.get(orderId) !== userId) return undefined;
    const order = this.orders.get(orderId);
    return order ? structuredClone(order) : undefined;
  }

  async listOrders(userId: string): Promise<OrderRecord[]> {
    return [...this.orders.values()]
      .filter((order) => this.orderOwners.get(order.id) === userId)
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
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
    const next: OrderStatus | undefined = nextOrderStatus(order.status);
    if (!next) throw new OrderingError("Order has no further status transition", 409);
    order.status = next;
    order.status_history.push({ status: next, occurred_at: now.toISOString() });
    return structuredClone(order);
  }
}

export { MemoryOrderStore };
