import type {
  CartView,
  ConfirmPreviewResponse,
  EvalMeResponse,
  EvalProfile,
  OrderPreviewResponse,
  OrderRecord,
  Restaurant,
  RestaurantMenuResponse,
  RestaurantSearchResponse,
} from "./types";

const DEFAULT_API_URL = "";

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  return configured && configured.trim().length > 0
    ? configured.replace(/\/+$/, "")
    : DEFAULT_API_URL;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Unable to reach the Twiggy Genie API. Please ensure the backend server is running.",
      0,
    );
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const api = {
  health: () => request<{ status: string; service: string }>("/api/health"),

  createEvalToken: (profile: EvalProfile) =>
    request<{ token: string }>("/api/eval/token", {
      method: "POST",
      body: { profile },
    }),

  getMe: (token: string) =>
    request<EvalMeResponse>("/api/eval/me", { token }),

  searchRestaurants: (params: {
    city?: string;
    cuisine?: string;
    open?: boolean;
    price_band?: number;
    limit?: number;
    offset?: number;
  } = {}) => {
    const search = new URLSearchParams();
    if (params.city) search.set("city", params.city);
    if (params.cuisine) search.set("cuisine", params.cuisine);
    if (params.open) search.set("open", "true");
    if (params.price_band) search.set("price_band", String(params.price_band));
    if (params.limit) search.set("limit", String(params.limit));
    if (params.offset !== undefined && params.offset > 0) {
      search.set("offset", String(params.offset));
    }
    const qs = search.toString();
    return request<RestaurantSearchResponse>(`/api/restaurants${qs ? `?${qs}` : ""}`);
  },

  getRestaurant: (id: string) =>
    request<Restaurant>(`/api/restaurants/${encodeURIComponent(id)}`),

  getRestaurantMenu: (
    id: string,
    params: {
      diet?: string;
      allergens?: string[];
      max_price?: number;
    } = {},
  ) => {
    const search = new URLSearchParams();
    if (params.diet) search.set("diet", params.diet);
    if (params.allergens && params.allergens.length > 0) {
      search.set("allergens", params.allergens.join(","));
    }
    if (params.max_price && Number.isFinite(params.max_price)) {
      search.set("max_price", String(params.max_price));
    }
    const qs = search.toString();
    return request<RestaurantMenuResponse>(
      `/api/restaurants/${encodeURIComponent(id)}/menu${qs ? `?${qs}` : ""}`,
    );
  },

  getCart: (token: string) => request<CartView>("/api/cart", { token }),

  addCartItem: (
    token: string,
    body: { restaurant_id: string; dish_id: string; quantity: number },
  ) =>
    request<CartView>("/api/cart/items", {
      method: "POST",
      token,
      body,
    }),

  updateCartItem: (token: string, dishId: string, quantity: number) =>
    request<CartView>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: "PATCH",
      token,
      body: { quantity },
    }),

  removeCartItem: (token: string, dishId: string) =>
    request<CartView>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: "DELETE",
      token,
    }),

  createOrderPreview: (token: string) =>
    request<OrderPreviewResponse>("/api/orders/previews", {
      method: "POST",
      token,
    }),

  confirmOrderPreview: (token: string, previewId: string) =>
    request<ConfirmPreviewResponse>(
      `/api/orders/previews/${encodeURIComponent(previewId)}/confirm`,
      {
        method: "POST",
        token,
        body: { confirmed: true },
      },
    ),

  placeOrder: (
    token: string,
    body: { preview_id: string; idempotency_key: string },
  ) =>
    request<OrderRecord>("/api/orders", {
      method: "POST",
      token,
      body,
    }),

  listOrders: (token: string) =>
    request<OrderRecord[]>("/api/orders", { token }),

  getOrder: (token: string, orderId: string) =>
    request<OrderRecord>(`/api/orders/${encodeURIComponent(orderId)}`, { token }),

  trackOrder: (token: string, orderId: string) =>
    request<OrderRecord>(`/api/orders/${encodeURIComponent(orderId)}/track`, {
      token,
    }),

  cancelOrder: (token: string, orderId: string) =>
    request<OrderRecord>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      token,
    }),

  advanceOrder: (token: string, orderId: string) =>
    request<OrderRecord>(`/api/orders/${encodeURIComponent(orderId)}/advance`, {
      method: "POST",
      token,
    }),
};
