import "dotenv/config";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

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

function makeValues(rows: readonly (readonly unknown[])[]): {
  placeholders: string[];
  values: unknown[];
} {
  const values: unknown[] = [];
  const placeholders = rows.map((row, rowIndex) => {
    const offset = rowIndex * row.length;
    values.push(...row);
    return `(${row.map((_, columnIndex) => `$${offset + columnIndex + 1}`).join(", ")})`;
  });

  return { placeholders, values };
}

function resolveDatasetPath(filename: string): string {
  const candidates = [
    fileURLToPath(new URL(`../../../../data/challenge/twiggy_genie_v1/${filename}`, import.meta.url)),
    resolve(process.cwd(), "data/challenge/twiggy_genie_v1", filename),
    resolve(process.cwd(), "../../data/challenge/twiggy_genie_v1", filename),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  return found ?? candidates[0];
}

async function readDataset<T>(filename: string): Promise<T[]> {
  return JSON.parse(await readFile(resolveDatasetPath(filename), "utf8")) as T[];
}

async function seedDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to seed the challenge dataset");
  }

  const restaurants = await readDataset<RestaurantRecord>("restaurants.json");
  const dishes = await readDataset<DishRecord>("dishes.json");
  if (restaurants.length !== 120 || dishes.length !== 3000) {
    throw new Error(
      `Unexpected challenge dataset size: ${restaurants.length} restaurants, ${dishes.length} dishes`,
    );
  }

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    const schema = await readFile(
      new URL("./schema.sql", import.meta.url),
      "utf8",
    );
    await client.query("BEGIN");
    await client.query(schema);

    const restaurantRows = restaurants.map((restaurant) => [
      restaurant.id,
      restaurant.name,
      restaurant.city,
      restaurant.cuisine,
      restaurant.description,
      restaurant.lat,
      restaurant.lng,
      restaurant.rating,
      restaurant.open_hours,
      restaurant.is_open,
      restaurant.price_band,
    ]);
    const restaurantValues = makeValues(restaurantRows);
    await client.query(
      `INSERT INTO restaurants (
        id, name, city, cuisine, description, latitude, longitude, rating,
        open_hours, is_open, price_band
      ) VALUES ${restaurantValues.placeholders.join(", ")}
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        city = EXCLUDED.city,
        cuisine = EXCLUDED.cuisine,
        description = EXCLUDED.description,
        latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        rating = EXCLUDED.rating,
        open_hours = EXCLUDED.open_hours,
        is_open = EXCLUDED.is_open,
        price_band = EXCLUDED.price_band`,
      restaurantValues.values,
    );

    for (let start = 0; start < dishes.length; start += 300) {
      const dishRows = dishes.slice(start, start + 300).map((dish) => [
        dish.id,
        dish.restaurant_id,
        dish.name,
        dish.veg_type,
        dish.jain_friendly,
        dish.spice_level,
        dish.allergens,
        dish.price,
        dish.prep_minutes,
        dish.rating,
      ]);
      const dishValues = makeValues(dishRows);
      await client.query(
        `INSERT INTO dishes (
          id, restaurant_id, name, veg_type, jain_friendly, spice_level,
          allergens, price, prep_minutes, rating
        ) VALUES ${dishValues.placeholders.join(", ")}
        ON CONFLICT (id) DO UPDATE SET
          restaurant_id = EXCLUDED.restaurant_id,
          name = EXCLUDED.name,
          veg_type = EXCLUDED.veg_type,
          jain_friendly = EXCLUDED.jain_friendly,
          spice_level = EXCLUDED.spice_level,
          allergens = EXCLUDED.allergens,
          price = EXCLUDED.price,
          prep_minutes = EXCLUDED.prep_minutes,
          rating = EXCLUDED.rating`,
        dishValues.values,
      );
    }

    await client.query("COMMIT");
    console.info(
      `Seeded ${restaurants.length} restaurants and ${dishes.length} dishes from the challenge dataset.`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seedDatabase().catch((error: unknown) => {
  console.error("Challenge dataset seeding failed", error);
  process.exitCode = 1;
});
