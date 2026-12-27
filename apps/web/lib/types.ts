export type DietOption = "veg" | "jain" | "nonveg";

export interface EvalProfile {
  diet: string;
  allergens: string[];
  city: string;
  budget?: number;
}

export interface EvalMeResponse {
  id: string;
  profile: EvalProfile;
}

export interface Restaurant {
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

export interface RestaurantSearchResponse {
  items: Restaurant[];
  total: number;
}

export interface Dish {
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

export interface RestaurantMenuResponse {
  restaurant_id: string;
  items: Dish[];
}

export interface CartItem {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface CartView {
  restaurant_id: string | null;
  restaurant_name: string | null;
  items: CartItem[];
  subtotal: number;
  total: number;
}

export interface OrderPreviewResponse {
  preview_id: string;
  expires_at: string;
  restaurant: {
    id: string;
    name: string;
  };
  items: CartItem[];
  subtotal: number;
  total: number;
  confirmation_required: true;
}

export interface ConfirmPreviewResponse {
  preview_id: string;
  confirmed: true;
  expires_at: string;
}

export type OrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export interface OrderStatusEvent {
  status: OrderStatus;
  occurred_at: string;
}

export interface OrderRecord {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  status: OrderStatus;
  items: CartItem[];
  subtotal: number;
  total: number;
  estimated_delivery_at: string;
  created_at: string;
  status_history: OrderStatusEvent[];
}

export interface RecommendationItem {
  restaurant: Restaurant;
  dish: Dish;
}

export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;

export const CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Seafood",
  "Desserts",
] as const;

export const ALLERGENS = [
  "peanut",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
] as const;
