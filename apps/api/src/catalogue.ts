import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

interface RestaurantRecord {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface DishRecord {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

let restaurantsPromise: Promise<RestaurantRecord[]> | undefined;
let dishesPromise: Promise<DishRecord[]> | undefined;

async function readJson<T>(filename: string): Promise<T[]> {
  const path = resolve(
    process.cwd(),
    "../../data/challenge/twiggy_genie_v1",
    filename,
  );
  return JSON.parse(await readFile(path, "utf8")) as T[];
}

function getRestaurants(): Promise<RestaurantRecord[]> {
  restaurantsPromise ??= readJson<RestaurantRecord>("restaurants.json");
  return restaurantsPromise;
}

function getDishes(): Promise<DishRecord[]> {
  dishesPromise ??= readJson<DishRecord>("dishes.json");
  return dishesPromise;
}

function positiveInteger(value: unknown, fallback: number, maximum: number): number {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback;
}

async function searchRestaurants(query: Record<string, unknown>): Promise<{
  items: RestaurantRecord[];
  total: number;
}> {
  const city = typeof query.city === "string" ? query.city.trim().toLowerCase() : "";
  const cuisine = typeof query.cuisine === "string" ? query.cuisine.trim().toLowerCase() : "";
  const openOnly = query.open === "true";
  const priceBand =
    typeof query.price_band === "string" ? Number.parseInt(query.price_band, 10) : Number.NaN;
  const limit = positiveInteger(query.limit, 20, 120);
  const offset = typeof query.offset === "string"
    ? Math.max(0, Number.parseInt(query.offset, 10) || 0)
    : 0;

  const matches = (await getRestaurants()).filter((restaurant) =>
    (!city || restaurant.city.toLowerCase() === city) &&
    (!cuisine || restaurant.cuisine.toLowerCase().includes(cuisine)) &&
    (!openOnly || restaurant.is_open) &&
    (!Number.isInteger(priceBand) || restaurant.price_band <= priceBand),
  );

  return {
    items: matches.slice(offset, offset + limit),
    total: matches.length,
  };
}

async function getRestaurant(id: string): Promise<RestaurantRecord | undefined> {
  return (await getRestaurants()).find((restaurant) => restaurant.id === id);
}

async function getRestaurantMenu(
  restaurantId: string,
  query: Record<string, unknown>,
): Promise<DishRecord[]> {
  const diet = typeof query.diet === "string" ? query.diet.trim().toLowerCase() : "";
  const allergens = typeof query.allergens === "string"
    ? query.allergens.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
    : [];
  const maxPrice = typeof query.max_price === "string"
    ? Number.parseFloat(query.max_price)
    : Number.NaN;

  return (await getDishes()).filter((dish) =>
    dish.restaurant_id === restaurantId &&
    (!diet ||
      (diet === "jain" ? dish.jain_friendly : diet === "veg" ? dish.veg_type === "veg" : true)) &&
    (!allergens.length ||
      !dish.allergens.some((allergen) => allergens.includes(allergen.toLowerCase()))) &&
    (!Number.isFinite(maxPrice) || dish.price <= maxPrice),
  );
}

export { getRestaurant, getRestaurantMenu, searchRestaurants };
export type { DishRecord, RestaurantRecord };
