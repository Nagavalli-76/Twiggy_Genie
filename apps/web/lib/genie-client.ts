import { ApiError, getApiBaseUrl } from "./api";
import {
  ALLERGENS,
  CITIES,
  CUISINES,
  type CartView,
  type Dish,
  type EvalProfile,
  type OrderPreviewResponse,
  type OrderRecord,
  type RecommendationItem,
  type Restaurant,
} from "./types";

export interface McpToolCallResult<T = unknown> {
  tool: string;
  args: Record<string, unknown>;
  structuredContent: T;
  isError: boolean;
}

/**
 * Calls the backend Streamable HTTP MCP endpoint (/mcp) with a Bearer token.
 * Parses either application/json or text/event-stream responses returned by
 * @modelcontextprotocol/sdk's StreamableHTTPServerTransport.
 */
export async function callMcpTool<T = unknown>(
  token: string,
  toolName: string,
  args: Record<string, unknown>,
): Promise<McpToolCallResult<T>> {
  const response = await fetch(`${getApiBaseUrl()}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: {
        name: toolName,
        arguments: args,
      },
    }),
  });

  if (response.status === 401) {
    throw new ApiError("Authentication required to run Genie MCP tools.", 401);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const rawText = await response.text();

  let rpcPayload: {
    result?: {
      isError?: boolean;
      structuredContent?: T;
      content?: Array<{ type: string; text?: string }>;
    };
    error?: { message?: string };
  } | null = null;

  if (contentType.includes("text/event-stream")) {
    const dataLines = rawText
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    for (let i = dataLines.length - 1; i >= 0; i -= 1) {
      try {
        const parsed = JSON.parse(dataLines[i]);
        if (parsed && (parsed.result || parsed.error)) {
          rpcPayload = parsed;
          break;
        }
      } catch {
        // continue scanning SSE frames
      }
    }
  } else if (rawText) {
    try {
      rpcPayload = JSON.parse(rawText);
    } catch {
      rpcPayload = null;
    }
  }

  if (!response.ok) {
    const errMsg =
      rpcPayload?.error?.message ??
      `MCP request failed with status ${response.status}`;
    throw new ApiError(errMsg, response.status);
  }

  if (rpcPayload?.error) {
    throw new ApiError(rpcPayload.error.message ?? "MCP tool error", 400);
  }

  const result = rpcPayload?.result;
  if (!result) {
    throw new ApiError("Invalid MCP response from server", 502);
  }

  let structured = result.structuredContent;
  if (structured === undefined && result.content?.[0]?.text) {
    try {
      structured = JSON.parse(result.content[0].text) as T;
    } catch {
      structured = { message: result.content[0].text } as T;
    }
  }

  return {
    tool: toolName,
    args,
    structuredContent: structured as T,
    isError: Boolean(result.isError),
  };
}

export interface GenieStructuredIntent {
  tool:
    | "search_restaurants"
    | "get_restaurant_details"
    | "get_menu"
    | "get_recommendations"
    | "manage_cart"
    | "place_order"
    | "track_order"
    | "cancel_order";
  args: Record<string, unknown>;
  summaryLabel: string;
}

/**
 * Clean integration boundary for Genie natural-language routing.
 * Currently no external LLM provider is configured in the backend (AI_API_KEY
 * is reserved/unused). This deterministic parser maps user prompts to real
 * MCP tool calls so every response is backed by live backend data.
 */
export function parsePromptToMcpIntent(
  prompt: string,
  profile?: EvalProfile,
): GenieStructuredIntent {
  const text = prompt.trim();
  const lower = text.toLowerCase();

  // Order tracking or cancellation by UUID
  const uuidMatch = text.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i,
  );
  if (uuidMatch && (lower.includes("cancel") || lower.includes("abort"))) {
    return {
      tool: "cancel_order",
      args: { order_id: uuidMatch[0] },
      summaryLabel: `Cancelling order ${uuidMatch[0].slice(0, 8)}...`,
    };
  }
  if (uuidMatch && (lower.includes("track") || lower.includes("status") || lower.includes("order"))) {
    return {
      tool: "track_order",
      args: { order_id: uuidMatch[0] },
      summaryLabel: `Tracking order ${uuidMatch[0].slice(0, 8)}...`,
    };
  }

  // Cart view
  if (lower.includes("cart") && (lower.includes("view") || lower.includes("show") || lower.includes("what"))) {
    return {
      tool: "manage_cart",
      args: { action: "view" },
      summaryLabel: "Checking your shopping cart",
    };
  }

  // Checkout / place order preview (always starts without preview_id so confirmation is required)
  if (lower.includes("checkout") || lower.includes("place order") || lower.includes("order preview")) {
    return {
      tool: "place_order",
      args: { idempotency_key: `genie-${Date.now()}` },
      summaryLabel: "Preparing your order preview for confirmation",
    };
  }

  // Restaurant ID lookup
  const restIdMatch = text.match(/\b(R\d{3})\b/i);
  if (restIdMatch) {
    const restaurantId = restIdMatch[1].toUpperCase();
    if (lower.includes("menu") || lower.includes("dish") || lower.includes("food")) {
      return {
        tool: "get_menu",
        args: { restaurant_id: restaurantId },
        summaryLabel: `Fetching menu for ${restaurantId}`,
      };
    }
    return {
      tool: "get_restaurant_details",
      args: { restaurant_id: restaurantId },
      summaryLabel: `Fetching details for ${restaurantId}`,
    };
  }

  // Extract city, cuisine, diet, allergens, price
  const matchedCity =
    CITIES.find((c) => lower.includes(c.toLowerCase())) ??
    profile?.city ??
    "Bengaluru";

  const matchedCuisine = CUISINES.find((c) =>
    lower.includes(c.toLowerCase()),
  );

  let diet: "veg" | "jain" | "nonveg" | undefined;
  if (lower.includes("jain")) diet = "jain";
  else if (lower.includes("non-veg") || lower.includes("nonveg") || lower.includes("chicken") || lower.includes("meat") || lower.includes("seafood"))
    diet = "nonveg";
  else if (lower.includes("veg") || lower.includes("vegetarian")) diet = "veg";
  else if (profile?.diet === "veg" || profile?.diet === "jain" || profile?.diet === "nonveg") {
    diet = profile.diet;
  }

  const excludedAllergens = ALLERGENS.filter(
    (a) =>
      lower.includes(`no ${a.replace("_", " ")}`) ||
      lower.includes(`without ${a.replace("_", " ")}`) ||
      lower.includes(`no ${a}`) ||
      lower.includes(`without ${a}`) ||
      lower.includes(`${a} free`) ||
      lower.includes(`${a}-free`),
  );
  const mergedAllergens = Array.from(
    new Set([...(profile?.allergens ?? []), ...excludedAllergens]),
  );

  const priceMatch = lower.match(/(?:under|below|max|₹|rs\.?)\s*(\d{2,4})/);
  const maxPrice = priceMatch ? Number.parseInt(priceMatch[1], 10) : undefined;
  const affordable =
    lower.includes("affordable") ||
    lower.includes("cheap") ||
    lower.includes("budget");

  // Decide between get_recommendations (dish-centric) and search_restaurants
  const wantsDishRecommendations =
    lower.includes("dish") ||
    lower.includes("meal") ||
    lower.includes("protein") ||
    lower.includes("recommend") ||
    lower.includes("eat") ||
    lower.includes("without") ||
    Boolean(diet && !matchedCuisine && !lower.includes("restaurant"));

  if (wantsDishRecommendations && !matchedCuisine) {
    return {
      tool: "get_recommendations",
      args: {
        city: matchedCity,
        ...(diet ? { diet } : {}),
        ...(mergedAllergens.length ? { allergens: mergedAllergens } : {}),
        ...(maxPrice ? { max_price: maxPrice } : affordable ? { max_price: 300 } : {}),
      },
      summaryLabel: `Finding top dishes in ${matchedCity}`,
    };
  }

  return {
    tool: "search_restaurants",
    args: {
      city: matchedCity,
      ...(matchedCuisine ? { cuisine: matchedCuisine } : {}),
      open: true,
      ...(affordable ? { price_band: 2 } : {}),
      limit: 8,
    },
    summaryLabel: `Searching open restaurants in ${matchedCity}`,
  };
}

export type GenieToolResponsePayload =
  | { kind: "restaurants"; items: Restaurant[]; total: number }
  | { kind: "restaurant"; restaurant: Restaurant }
  | { kind: "menu"; restaurant_id: string; restaurant_name?: string; items: Dish[] }
  | { kind: "recommendations"; items: RecommendationItem[] }
  | { kind: "cart"; cart: CartView }
  | { kind: "order_preview"; preview: OrderPreviewResponse & { idempotency_key: string; next_step?: string } }
  | { kind: "order"; order: OrderRecord }
  | { kind: "error"; error: string };
