import { createHash, randomUUID } from "node:crypto";
import { getRestaurant, getRestaurantMenu, type DishRecord } from "./catalogue.js";

const MAX_QUANTITY = 50;
const MAX_ORDER_TOTAL = 2000;
const PREVIEW_TTL_MS = 10 * 60 * 1000;
const DELIVERY_TRAVEL_MINUTES = 20;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number] | "cancelled";

interface CartLine {
  dish_id: string;
  quantity: number;
}

interface StoredCart {
  restaurant_id: string;
  items: CartLine[];
}

interface PricedCartLine extends CartLine {
  name: string;
  unit_price: number;
}

interface CartView {
  restaurant_id: string | null;
  restaurant_name: string | null;
  items: Array<PricedCartLine & { line_total: number }>;
  subtotal: number;
  total: number;
}

interface OrderPreview {
  id: string;
  user_id: string;
  restaurant_id: string;
  cart_fingerprint: string;
  total: number;
  expires_at: string;
  confirmed_at: string | null;
  consumed_at: string | null;
}

interface OrderItem extends PricedCartLine {
  line_total: number;
}

interface OrderStatusEvent {
  status: OrderStatus;
  occurred_at: string;
}

interface OrderRecord {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  total: number;
  estimated_delivery_at: string;
  created_at: string;
  status_history: OrderStatusEvent[];
}

interface OrderSnapshot {
  restaurant_id: string;
  restaurant_name: string;
  items: PricedCartLine[];
  total: number;
  cart_fingerprint: string;
  now: Date;
  estimated_delivery_at: Date;
}

interface OrderStore {
  getCart(userId: string): Promise<StoredCart | undefined>;
  saveCart(userId: string, cart: StoredCart): Promise<void>;
  deleteCart(userId: string): Promise<void>;
  createPreview(preview: OrderPreview): Promise<void>;
  getPreview(userId: string, previewId: string): Promise<OrderPreview | undefined>;
  confirmPreview(userId: string, previewId: string, now: Date): Promise<void>;
  placeOrder(
    userId: string,
    previewId: string,
    idempotencyKey: string,
    snapshot: OrderSnapshot,
  ): Promise<OrderRecord>;
  getOrderByIdempotencyKey(userId: string, idempotencyKey: string): Promise<OrderRecord | undefined>;
  getOrder(userId: string, orderId: string): Promise<OrderRecord | undefined>;
  listOrders(userId: string): Promise<OrderRecord[]>;
  cancelOrder(userId: string, orderId: string, now: Date): Promise<OrderRecord>;
  advanceOrder(userId: string, orderId: string, now: Date): Promise<OrderRecord>;
}

class OrderingError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "OrderingError";
  }
}

function invalid(message: string): never {
  throw new OrderingError(message, 400);
}

function missing(message: string): never {
  throw new OrderingError(message, 404);
}

function conflict(message: string): never {
  throw new OrderingError(message, 409);
}

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function cartFingerprint(restaurantId: string, items: readonly PricedCartLine[]): string {
  const stableItems = [...items]
    .sort((left, right) => left.dish_id.localeCompare(right.dish_id))
    .map(({ dish_id, quantity, unit_price }) => [dish_id, quantity, money(unit_price)]);
  return createHash("sha256")
    .update(JSON.stringify([restaurantId, stableItems]))
    .digest("hex");
}

function validateQuantity(quantity: unknown): asserts quantity is number {
  if (
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_QUANTITY
  ) {
    invalid(`quantity must be an integer between 1 and ${MAX_QUANTITY}`);
  }
}

function validateUuid(value: string, name: string): void {
  if (!UUID_PATTERN.test(value)) invalid(`${name} must be a valid UUID`);
}

function roundLines(items: readonly PricedCartLine[]): OrderItem[] {
  return items.map((item) => ({
    ...item,
    unit_price: money(item.unit_price),
    line_total: money(item.unit_price * item.quantity),
  }));
}

class OrderingService {
  constructor(
    private readonly store: OrderStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getCart(userId: string): Promise<CartView> {
    const cart = await this.store.getCart(userId);
    if (!cart || cart.items.length === 0) {
      return {
        restaurant_id: null,
        restaurant_name: null,
        items: [],
        subtotal: 0,
        total: 0,
      };
    }

    const restaurant = await getRestaurant(cart.restaurant_id);
    if (!restaurant) {
      throw new OrderingError("Cart restaurant is no longer available", 409);
    }
    const items = await this.priceCart(cart, false);
    const viewItems = roundLines(items);
    const subtotal = money(viewItems.reduce((sum, item) => sum + item.line_total, 0));
    return {
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.name,
      items: viewItems,
      subtotal,
      total: subtotal,
    };
  }

  async addItem(
    userId: string,
    restaurantId: string,
    dishId: string,
    quantity: number,
  ): Promise<CartView> {
    validateQuantity(quantity);
    const restaurant = await this.availableRestaurant(restaurantId);
    const dish = await this.availableDish(restaurantId, dishId);
    const cart = await this.store.getCart(userId);
    if (cart && cart.restaurant_id !== restaurantId) {
      conflict("A cart can contain items from only one restaurant; remove the current items first");
    }

    const items = cart?.items.map((item) => ({ ...item })) ?? [];
    const existing = items.find((item) => item.dish_id === dishId);
    if (existing) {
      validateQuantity(existing.quantity + quantity);
      existing.quantity += quantity;
    } else {
      items.push({ dish_id: dish.id, quantity });
    }
    await this.store.saveCart(userId, { restaurant_id: restaurant.id, items });
    return this.getCart(userId);
  }

  async updateItem(userId: string, dishId: string, quantity: number): Promise<CartView> {
    validateQuantity(quantity);
    const cart = await this.store.getCart(userId);
    if (!cart) missing("Cart item not found");
    if (!cart.restaurant_id) missing("Cart item not found");
    await this.availableRestaurant(cart.restaurant_id);
    await this.availableDish(cart.restaurant_id, dishId);
    const item = cart.items.find((line) => line.dish_id === dishId);
    if (!item) missing("Cart item not found");
    item.quantity = quantity;
    await this.store.saveCart(userId, cart);
    return this.getCart(userId);
  }

  async removeItem(userId: string, dishId: string): Promise<CartView> {
    const cart = await this.store.getCart(userId);
    if (!cart) missing("Cart item not found");
    if (!cart.restaurant_id) missing("Cart item not found");
    const items = cart.items.filter((line) => line.dish_id !== dishId);
    if (items.length === cart.items.length) missing("Cart item not found");
    if (items.length === 0) {
      await this.store.deleteCart(userId);
    } else {
      await this.store.saveCart(userId, { ...cart, items });
    }
    return this.getCart(userId);
  }

  async createPreview(userId: string): Promise<{
    preview_id: string;
    expires_at: string;
    restaurant: { id: string; name: string };
    items: OrderItem[];
    subtotal: number;
    total: number;
    confirmation_required: true;
  }> {
    const cart = await this.store.getCart(userId);
    if (!cart || cart.items.length === 0) conflict("Cannot preview an empty cart");
    const restaurant = await this.availableRestaurant(cart.restaurant_id);
    const pricedItems = roundLines(await this.priceCart(cart, true));
    const total = money(pricedItems.reduce((sum, item) => sum + item.line_total, 0));
    if (total > MAX_ORDER_TOTAL) conflict(`Order total exceeds ₹${MAX_ORDER_TOTAL}`);

    const now = this.now();
    const preview: OrderPreview = {
      id: randomUUID(),
      user_id: userId,
      restaurant_id: restaurant.id,
      cart_fingerprint: cartFingerprint(restaurant.id, pricedItems),
      total,
      expires_at: new Date(now.getTime() + PREVIEW_TTL_MS).toISOString(),
      confirmed_at: null,
      consumed_at: null,
    };
    await this.store.createPreview(preview);
    return {
      preview_id: preview.id,
      expires_at: preview.expires_at,
      restaurant: { id: restaurant.id, name: restaurant.name },
      items: pricedItems,
      subtotal: total,
      total,
      confirmation_required: true,
    };
  }

  async confirmPreview(userId: string, previewId: string, confirmed: unknown): Promise<{
    preview_id: string;
    confirmed: true;
    expires_at: string;
  }> {
    validateUuid(previewId, "preview_id");
    if (confirmed !== true) invalid("Explicit confirmation is required");
    const preview = await this.store.getPreview(userId, previewId);
    if (!preview) missing("Order preview not found");
    if (preview.expires_at <= this.now().toISOString()) conflict("Order preview has expired");
    if (preview.consumed_at) conflict("Order preview has already been used");
    await this.store.confirmPreview(userId, previewId, this.now());
    return { preview_id: previewId, confirmed: true, expires_at: preview.expires_at };
  }

  async placeOrder(
    userId: string,
    previewId: string,
    idempotencyKey: string,
  ): Promise<OrderRecord> {
    if (typeof previewId !== "string" || !previewId) invalid("preview_id is required");
    validateUuid(previewId, "preview_id");
    if (
      typeof idempotencyKey !== "string" ||
      !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)
    ) {
      invalid("idempotency_key must be 8-128 characters using letters, numbers, '.', '_', ':', or '-'");
    }
    const existing = await this.store.getOrderByIdempotencyKey(userId, idempotencyKey);
    if (existing) return existing;
    const preview = await this.store.getPreview(userId, previewId);
    if (!preview) missing("Order preview not found");
    if (preview.expires_at <= this.now().toISOString()) conflict("Order preview has expired");
    if (!preview.confirmed_at) conflict("Order must be explicitly confirmed before placement");
    if (preview.consumed_at) conflict("Order preview has already been used");

    const cart = await this.store.getCart(userId);
    if (!cart || cart.items.length === 0) conflict("Cart is empty");
    if (cart.restaurant_id !== preview.restaurant_id) conflict("Cart no longer matches the preview");
    const restaurant = await this.availableRestaurant(cart.restaurant_id);
    const items = roundLines(await this.priceCart(cart, true));
    const total = money(items.reduce((sum, item) => sum + item.line_total, 0));
    const fingerprint = cartFingerprint(restaurant.id, items);
    if (fingerprint !== preview.cart_fingerprint || total !== Number(preview.total)) {
      conflict("Cart or prices changed after preview; create a new preview");
    }

    const now = this.now();
    const prepTimes = new Map(
      (await getRestaurantMenu(cart.restaurant_id, {}))
        .map((dish) => [dish.id, dish.prep_minutes]),
    );
    const prepMinutes = Math.max(...items.map((item) => {
      const minutes = prepTimes.get(item.dish_id);
      if (minutes === undefined) conflict(`Menu item ${item.dish_id} is no longer available`);
      return minutes;
    }));
    const estimatedDeliveryAt = new Date(
      now.getTime() + (prepMinutes + DELIVERY_TRAVEL_MINUTES) * 60_000,
    );
    return this.store.placeOrder(userId, previewId, idempotencyKey, {
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.name,
      items,
      total,
      cart_fingerprint: fingerprint,
      now,
      estimated_delivery_at: estimatedDeliveryAt,
    });
  }

  async getOrder(userId: string, orderId: string): Promise<OrderRecord> {
    validateUuid(orderId, "order_id");
    const order = await this.store.getOrder(userId, orderId);
    if (!order) missing("Order not found");
    return order;
  }

  listOrders(userId: string): Promise<OrderRecord[]> {
    return this.store.listOrders(userId);
  }

  async cancelOrder(userId: string, orderId: string): Promise<OrderRecord> {
    validateUuid(orderId, "order_id");
    return this.store.cancelOrder(userId, orderId, this.now());
  }

  async advanceOrder(userId: string, orderId: string): Promise<OrderRecord> {
    validateUuid(orderId, "order_id");
    return this.store.advanceOrder(userId, orderId, this.now());
  }

  private async availableRestaurant(restaurantId: string) {
    const restaurant = await getRestaurant(restaurantId);
    if (!restaurant) missing("Restaurant not found");
    if (!restaurant.is_open) conflict("Restaurant is currently unavailable");
    return restaurant;
  }

  private async availableDish(restaurantId: string, dishId: string): Promise<DishRecord> {
    const dishes = await getRestaurantMenu(restaurantId, {});
    const dish = dishes.find((item) => item.id === dishId);
    if (!dish) missing("Menu item is unavailable at this restaurant");
    return dish;
  }

  private async priceCart(cart: StoredCart, requireOpen: boolean): Promise<PricedCartLine[]> {
    if (requireOpen) await this.availableRestaurant(cart.restaurant_id);
    const dishes = await getRestaurantMenu(cart.restaurant_id, {});
    return cart.items.map((item) => {
      const dish = dishes.find(({ id }) => id === item.dish_id);
      if (!dish) conflict(`Menu item ${item.dish_id} is no longer available`);
      return {
        dish_id: dish.id,
        name: dish.name,
        quantity: item.quantity,
        unit_price: dish.price,
      };
    });
  }

}

export {
  MAX_ORDER_TOTAL,
  MAX_QUANTITY,
  ORDER_STATUSES,
  OrderingError,
  OrderingService,
  cartFingerprint,
  type CartLine,
  type CartView,
  type OrderItem,
  type OrderPreview,
  type OrderRecord,
  type OrderSnapshot,
  type OrderStatus,
  type OrderStatusEvent,
  type OrderStore,
  type PricedCartLine,
  type StoredCart,
};
