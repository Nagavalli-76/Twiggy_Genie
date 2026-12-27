import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import type { AddressInfo } from "node:net";
import { app } from "./app.js";

interface Restaurant {
  id: string;
}

interface Dish {
  id: string;
  restaurant_id: string;
}

interface Intent {
  id: number;
  profile: {
    city: string;
    diet: string;
    allergens: string[];
  };
  text: string;
  expect: Record<string, unknown>;
}

const dataPath = resolve(
  process.cwd(),
  "../../data/challenge/twiggy_genie_v1",
);

async function load<T>(filename: string): Promise<T[]> {
  return JSON.parse(
    await readFile(resolve(dataPath, filename), "utf8"),
  ) as T[];
}

test("challenge source retains all required records and original IDs", async () => {
  const [restaurants, dishes, intents] = await Promise.all([
    load<Restaurant>("restaurants.json"),
    load<Dish>("dishes.json"),
    load<Intent>("intents.json"),
  ]);

  assert.equal(restaurants.length, 120);
  assert.equal(dishes.length, 3000);
  assert.equal(intents.length, 40);
  assert.deepEqual(
    restaurants.map(({ id }) => id),
    Array.from({ length: 120 }, (_, index) => `R${String(index + 1).padStart(3, "0")}`),
  );
  assert.deepEqual(
    dishes.map(({ id }) => id),
    Array.from({ length: 3000 }, (_, index) => `D${String(index + 1).padStart(4, "0")}`),
  );

  const restaurantIds = new Set(restaurants.map(({ id }) => id));
  assert.ok(dishes.every(({ restaurant_id }) => restaurantIds.has(restaurant_id)));
  for (const restaurant of restaurants) {
    assert.equal(
      dishes.filter(({ restaurant_id }) => restaurant_id === restaurant.id).length,
      25,
      `${restaurant.id} should retain its 25 source dishes`,
    );
  }
  assert.deepEqual(
    intents.map(({ id }) => id),
    Array.from({ length: 40 }, (_, index) => index + 1),
  );
});

test("evaluation token and catalogue endpoints work together", async () => {
  const server = app.listen(0);
  await new Promise<void>((resolveStarted) => server.once("listening", resolveStarted));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthResponse = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthResponse.status, 200);
    assert.deepEqual(await healthResponse.json(), {
      status: "ok",
      service: "twiggy-genie-api",
    });

    const tokenResponse = await fetch(`${baseUrl}/api/eval/token`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        profile: {
          diet: "veg",
          allergens: ["peanut"],
          city: "Bengaluru",
        },
      }),
    });
    assert.equal(tokenResponse.status, 200);
    const { token } = await tokenResponse.json() as { token: string };
    assert.equal(typeof token, "string");

    const meResponse = await fetch(`${baseUrl}/api/eval/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(meResponse.status, 200);
    const me = await meResponse.json() as { profile: { city: string } };
    assert.equal(me.profile.city, "Bengaluru");

    const searchResponse = await fetch(
      `${baseUrl}/api/restaurants?city=Bengaluru&open=true&limit=5`,
    );
    assert.equal(searchResponse.status, 200);
    const search = await searchResponse.json() as {
      items: Restaurant[];
      total: number;
    };
    assert.ok(search.total > 0);
    assert.ok(search.items.every(({ id }) => id.startsWith("R")));

    const detailResponse = await fetch(`${baseUrl}/api/restaurants/R001`);
    assert.equal(detailResponse.status, 200);
    assert.equal((await detailResponse.json() as Restaurant).id, "R001");

    const menuResponse = await fetch(
      `${baseUrl}/api/restaurants/R001/menu?diet=veg&allergens=peanut`,
    );
    assert.equal(menuResponse.status, 200);
    const menu = await menuResponse.json() as {
      restaurant_id: string;
      items: Dish[];
    };
    assert.equal(menu.restaurant_id, "R001");
  } finally {
    await new Promise<void>((resolveClosed, rejectClosed) => {
      server.close((error) => error ? rejectClosed(error) : resolveClosed());
    });
  }
});
