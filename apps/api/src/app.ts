import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { createEvalToken, requireBearer } from "./auth.js";
import { getRestaurant, getRestaurantMenu, searchRestaurants } from "./catalogue.js";

const app = express();
const allowedOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

app.disable("x-powered-by");
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok", service: "twiggy-genie-api" });
});

app.post("/api/eval/token", (request, response) => {
  const body = request.body && typeof request.body === "object" ? request.body : {};
  const profile =
    body.profile && typeof body.profile === "object"
      ? body.profile
      : body;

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
    const restaurant = await getRestaurant(request.params.id);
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
    const restaurant = await getRestaurant(request.params.id);
    if (!restaurant) {
      response.status(404).json({ error: "Restaurant not found" });
      return;
    }
    response.status(200).json({
      restaurant_id: request.params.id,
      items: await getRestaurantMenu(request.params.id, request.query),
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

app.use((_request, response) => {
  response.status(404).json({ error: "Not found" });
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error("Unhandled API error", error);
  response.status(500).json({ error: "Internal server error" });
};

app.use(errorHandler);

export { app };
