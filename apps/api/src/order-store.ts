import { randomUUID } from "node:crypto";
import pg, { type PoolClient, type Pool as PgPool } from "pg";
import {
  OrderingError,
  cartFingerprint,
  type OrderPreview,
  type OrderRecord,
  type OrderSnapshot,
  type OrderStatus,
  type OrderStatusEvent,
  type OrderStore,
  type PricedCartLine,
  type StoredCart,
} from "./orders.js";

class PostgresOrderStore implements OrderStore {
  private readonly pool: PgPool;
  private readonly configured: boolean;

  constructor(connectionString = process.env.DATABASE_URL) {
    this.configured = Boolean(connectionString);
    this.pool = new pg.Pool(connectionString ? { connectionString } : undefined);
  }

  async getCart(userId: string): Promise<StoredCart | undefined> {
    const pool = this.requireDatabase();
    const result = await pool.query<{
      restaurant_id: string;
      dish_id: string;
      quantity: number;
    }>(
      `SELECT c.restaurant_id, ci.dish_id, ci.quantity
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.id
       WHERE c.user_id = $1
       ORDER BY ci.dish_id`,
      [userId],
    );
    if (result.rows.length === 0) {
      return undefined;
    }
    return {
      restaurant_id: result.rows[0].restaurant_id,
      items: result.rows.map(({ dish_id, quantity }) => ({ dish_id, quantity })),
    };
  }

  async saveCart(userId: string, cart: StoredCart): Promise<void> {
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      await this.ensureUser(client, userId);
      const existing = await client.query<{ id: string; restaurant_id: string }>(
        "SELECT id, restaurant_id FROM carts WHERE user_id = $1 FOR UPDATE",
        [userId],
      );
      let cartId: string;
      if (existing.rowCount) {
        if (existing.rows[0].restaurant_id !== cart.restaurant_id) {
          throw new OrderingError("Cart restaurant changed; retry the operation", 409);
        }
        cartId = existing.rows[0].id;
      } else {
        cartId = randomUUID();
        await client.query(
          "INSERT INTO carts (id, user_id, restaurant_id) VALUES ($1, $2, $3)",
          [cartId, userId, cart.restaurant_id],
        );
      }
      await client.query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
      for (const item of cart.items) {
        await client.query(
          `INSERT INTO cart_items (cart_id, restaurant_id, dish_id, quantity)
           VALUES ($1, $2, $3, $4)`,
          [cartId, cart.restaurant_id, item.dish_id, item.quantity],
        );
      }
      await client.query("UPDATE carts SET updated_at = now() WHERE id = $1", [cartId]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteCart(userId: string): Promise<void> {
    await this.requireDatabase().query("DELETE FROM carts WHERE user_id = $1", [userId]);
  }

  async createPreview(preview: OrderPreview): Promise<void> {
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      await this.ensureUser(client, preview.user_id);
      await client.query(
        `INSERT INTO order_previews
          (id, user_id, restaurant_id, cart_fingerprint, total, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          preview.id,
          preview.user_id,
          preview.restaurant_id,
          preview.cart_fingerprint,
          preview.total,
          preview.expires_at,
        ],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getPreview(userId: string, previewId: string): Promise<OrderPreview | undefined> {
    const result = await this.requireDatabase().query<{
      id: string;
      user_id: string;
      restaurant_id: string;
      cart_fingerprint: string;
      total: string;
      expires_at: Date;
      confirmed_at: Date | null;
      consumed_at: Date | null;
    }>(
      `SELECT id, user_id, restaurant_id, cart_fingerprint, total,
              expires_at, confirmed_at, consumed_at
       FROM order_previews WHERE id = $1 AND user_id = $2`,
      [previewId, userId],
    );
    const row = result.rows[0];
    return row
      ? {
          id: row.id,
          user_id: row.user_id,
          restaurant_id: row.restaurant_id,
          cart_fingerprint: row.cart_fingerprint,
          total: Number(row.total),
          expires_at: row.expires_at.toISOString(),
          confirmed_at: row.confirmed_at?.toISOString() ?? null,
          consumed_at: row.consumed_at?.toISOString() ?? null,
        }
      : undefined;
  }

  async confirmPreview(userId: string, previewId: string, now: Date): Promise<void> {
    const result = await this.requireDatabase().query(
      `UPDATE order_previews SET confirmed_at = COALESCE(confirmed_at, $3)
       WHERE id = $1 AND user_id = $2 AND expires_at > $3
         AND consumed_at IS NULL`,
      [previewId, userId, now],
    );
    if (result.rowCount !== 1) {
      throw new OrderingError("Order preview cannot be confirmed; it may be expired or already used", 409);
    }
  }

  async placeOrder(
    userId: string,
    previewId: string,
    idempotencyKey: string,
    snapshot: OrderSnapshot,
  ): Promise<OrderRecord> {
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      await this.ensureUser(client, userId);
      const existing = await client.query<{ id: string }>(
        "SELECT id FROM orders WHERE user_id = $1 AND idempotency_key = $2",
        [userId, idempotencyKey],
      );
      if (existing.rowCount) {
        const order = await this.readOrder(client, userId, existing.rows[0].id);
        if (!order) throw new Error("Idempotent order could not be loaded");
        await client.query("COMMIT");
        return order;
      }

      const previewResult = await client.query<{
        restaurant_id: string;
        cart_fingerprint: string;
        total: string;
        expires_at: Date;
        confirmed_at: Date | null;
        consumed_at: Date | null;
      }>(
        `SELECT restaurant_id, cart_fingerprint, total, expires_at, confirmed_at, consumed_at
         FROM order_previews WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [previewId, userId],
      );
      const preview = previewResult.rows[0];
      if (!preview) throw new OrderingError("Order preview not found", 404);
      if (!preview.confirmed_at) {
        throw new OrderingError("Order must be explicitly confirmed before placement", 409);
      }
      if (preview.expires_at <= snapshot.now) {
        throw new OrderingError("Order preview has expired", 409);
      }
      if (preview.consumed_at) throw new OrderingError("Order preview has already been used", 409);

      const cartResult = await client.query<{
        restaurant_id: string;
        restaurant_name: string;
        is_open: boolean;
        dish_id: string;
        dish_name: string;
        unit_price: string;
        quantity: number;
        prep_minutes: number;
      }>(
        `SELECT c.restaurant_id, r.name AS restaurant_name, r.is_open,
                d.id AS dish_id, d.name AS dish_name, d.price AS unit_price,
                ci.quantity, d.prep_minutes
         FROM carts c
         JOIN restaurants r ON r.id = c.restaurant_id
         JOIN cart_items ci ON ci.cart_id = c.id
         JOIN dishes d ON d.id = ci.dish_id AND d.restaurant_id = c.restaurant_id
         WHERE c.user_id = $1
         ORDER BY d.id
         FOR UPDATE OF c, ci`,
        [userId],
      );
      const rows = cartResult.rows;
      if (rows.length === 0) throw new OrderingError("Cart is empty", 409);
      if (!rows[0].is_open) throw new OrderingError("Restaurant is currently unavailable", 409);
      const dbItems: PricedCartLine[] = rows.map((row) => ({
        dish_id: row.dish_id,
        name: row.dish_name,
        unit_price: Number(row.unit_price),
        quantity: row.quantity,
      }));
      const dbTotal = Math.round(
        dbItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0) * 100,
      ) / 100;
      const dbFingerprint = cartFingerprint(rows[0].restaurant_id, dbItems);
      if (
        preview.restaurant_id !== rows[0].restaurant_id ||
        preview.cart_fingerprint !== dbFingerprint ||
        Number(preview.total) !== dbTotal ||
        snapshot.cart_fingerprint !== dbFingerprint ||
        snapshot.total !== dbTotal
      ) {
        throw new OrderingError("Cart or prices changed after preview; create a new preview", 409);
      }

      const orderId = randomUUID();
      const inserted = await client.query<{ created_at: Date }>(
        `INSERT INTO orders
          (id, user_id, restaurant_id, preview_id, idempotency_key, status, total,
           estimated_delivery_at)
         VALUES ($1, $2, $3, $4, $5, 'placed', $6, $7)
         RETURNING created_at`,
        [
          orderId,
          userId,
          rows[0].restaurant_id,
          previewId,
          idempotencyKey,
          dbTotal,
          snapshot.estimated_delivery_at,
        ],
      );
      for (const item of dbItems) {
        await client.query(
          `INSERT INTO order_items (order_id, dish_id, dish_name, unit_price, quantity)
           VALUES ($1, $2, $3, $4, $5)`,
          [orderId, item.dish_id, item.name, item.unit_price, item.quantity],
        );
      }
      await client.query(
        "INSERT INTO order_status_events (order_id, status, occurred_at) VALUES ($1, 'placed', $2)",
        [orderId, snapshot.now],
      );
      await client.query(
        "UPDATE order_previews SET consumed_at = $2 WHERE id = $1",
        [previewId, snapshot.now],
      );
      await client.query(
        "DELETE FROM carts WHERE user_id = $1",
        [userId],
      );
      const order = await this.readOrder(client, userId, orderId);
      if (!order) throw new Error("Created order could not be loaded");
      order.created_at = inserted.rows[0].created_at.toISOString();
      await client.query("COMMIT");
      return order;
    } catch (error) {
      await client.query("ROLLBACK");
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        const existing = await this.getOrderByIdempotencyKey(userId, idempotencyKey);
        if (existing) return existing;
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrder(userId: string, orderId: string): Promise<OrderRecord | undefined> {
    return this.withReadTransaction((client) => this.readOrder(client, userId, orderId));
  }

  async getOrderByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<OrderRecord | undefined> {
    return this.withReadTransaction(async (client) => {
      const result = await client.query<{ id: string }>(
        "SELECT id FROM orders WHERE user_id = $1 AND idempotency_key = $2",
        [userId, idempotencyKey],
      );
      const orderId = result.rows[0]?.id;
      return orderId ? this.readOrder(client, userId, orderId) : undefined;
    });
  }

  async listOrders(userId: string): Promise<OrderRecord[]> {
    return this.withReadTransaction(async (client) => {
      const result = await client.query<{ id: string }>(
        "SELECT id FROM orders WHERE user_id = $1 ORDER BY created_at DESC",
        [userId],
      );
      const orders: OrderRecord[] = [];
      for (const { id } of result.rows) {
        const order = await this.readOrder(client, userId, id);
        if (order) orders.push(order);
      }
      return orders;
    });
  }

  async cancelOrder(userId: string, orderId: string, now: Date): Promise<OrderRecord> {
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE orders SET status = 'cancelled'
         WHERE id = $1 AND user_id = $2 AND status IN ('placed', 'confirmed')
         RETURNING id`,
        [orderId, userId],
      );
      if (result.rowCount !== 1) {
        const found = await client.query<{ status: string }>(
          "SELECT status FROM orders WHERE id = $1 AND user_id = $2",
          [orderId, userId],
        );
        if (!found.rowCount) throw new OrderingError("Order not found", 404);
        throw new OrderingError("Order can no longer be cancelled", 409);
      }
      await client.query(
        "INSERT INTO order_status_events (order_id, status, occurred_at) VALUES ($1, 'cancelled', $2)",
        [orderId, now],
      );
      const order = await this.readOrder(client, userId, orderId);
      if (!order) throw new Error("Cancelled order could not be loaded");
      await client.query("COMMIT");
      return order;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async advanceOrder(userId: string, orderId: string, now: Date): Promise<OrderRecord> {
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query<{ status: OrderStatus }>(
        "SELECT status FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE",
        [orderId, userId],
      );
      if (!current.rowCount) throw new OrderingError("Order not found", 404);
      const next = nextOrderStatus(current.rows[0].status);
      if (!next) throw new OrderingError("Order has no further status transition", 409);
      await client.query("UPDATE orders SET status = $2 WHERE id = $1", [orderId, next]);
      await client.query(
        "INSERT INTO order_status_events (order_id, status, occurred_at) VALUES ($1, $2, $3)",
        [orderId, next, now],
      );
      const order = await this.readOrder(client, userId, orderId);
      if (!order) throw new Error("Updated order could not be loaded");
      await client.query("COMMIT");
      return order;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private requireDatabase(): PgPool {
    if (!this.configured) {
      throw new OrderingError("Order storage is unavailable; configure DATABASE_URL", 503);
    }
    return this.pool;
  }

  private async connect(): Promise<PoolClient> {
    return this.requireDatabase().connect();
  }

  private async withReadTransaction<T>(
    read: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ, READ ONLY");
      const result = await read(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async ensureUser(client: PoolClient, userId: string): Promise<void> {
    await client.query(
      `INSERT INTO users (id, email, password_hash, display_name)
       VALUES ($1, $2, NULL, 'Twiggy Genie user')
       ON CONFLICT (id) DO NOTHING`,
      [userId, `eval-${userId}@users.twiggy.invalid`],
    );
  }

  private async readOrder(
    executor: PoolClient,
    userId: string,
    orderId: string,
  ): Promise<OrderRecord | undefined> {
    const orderResult = await executor.query<{
      id: string;
      user_id: string;
      restaurant_id: string;
      restaurant_name: string;
      status: OrderStatus;
      total: string;
      estimated_delivery_at: Date;
      created_at: Date;
    }>(
      `SELECT o.id, o.user_id, o.restaurant_id, r.name AS restaurant_name,
              o.status, o.total, o.estimated_delivery_at, o.created_at
       FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
       WHERE o.id = $1 AND o.user_id = $2`,
      [orderId, userId],
    );
    const row = orderResult.rows[0];
    if (!row) return undefined;

    const [itemsResult, historyResult] = await Promise.all([
      executor.query<{
        dish_id: string;
        dish_name: string;
        unit_price: string;
        quantity: number;
      }>(
        `SELECT dish_id, dish_name, unit_price, quantity
         FROM order_items WHERE order_id = $1 ORDER BY dish_id`,
        [orderId],
      ),
      executor.query<{ status: OrderStatus; occurred_at: Date }>(
        `SELECT status, occurred_at FROM order_status_events
         WHERE order_id = $1 ORDER BY id`,
        [orderId],
      ),
    ]);
    const items = itemsResult.rows.map((item) => {
      const unitPrice = Number(item.unit_price);
      return {
        dish_id: item.dish_id,
        name: item.dish_name,
        unit_price: unitPrice,
        quantity: item.quantity,
        line_total: Math.round(unitPrice * item.quantity * 100) / 100,
      };
    });
    return {
      id: row.id,
      restaurant_id: row.restaurant_id,
      restaurant_name: row.restaurant_name,
      status: row.status,
      items,
      subtotal: Number(row.total),
      total: Number(row.total),
      estimated_delivery_at: row.estimated_delivery_at.toISOString(),
      created_at: row.created_at.toISOString(),
      status_history: historyResult.rows.map(
        ({ status, occurred_at }): OrderStatusEvent => ({
          status,
          occurred_at: occurred_at.toISOString(),
        }),
      ),
    };
  }
}

function nextOrderStatus(status: OrderStatus): OrderStatus | undefined {
  if (status === "cancelled") return undefined;
  const index = [
    "placed",
    "confirmed",
    "preparing",
    "ready",
    "out_for_delivery",
    "delivered",
  ].indexOf(status);
  return index >= 0 && index < 5
    ? (["placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered"] as const)[index + 1]
    : undefined;
}

export { PostgresOrderStore, nextOrderStatus };
