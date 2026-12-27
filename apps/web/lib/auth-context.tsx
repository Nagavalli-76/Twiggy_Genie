"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError, api } from "./api";
import type { CartView, EvalMeResponse, EvalProfile } from "./types";

const TOKEN_STORAGE_KEY = "twiggy_genie_eval_token";

const EMPTY_CART: CartView = {
  restaurant_id: null,
  restaurant_name: null,
  items: [],
  subtotal: 0,
  total: 0,
};

interface AuthContextValue {
  token: string | null;
  user: EvalMeResponse | null;
  cart: CartView;
  authLoading: boolean;
  cartLoading: boolean;
  cartError: string | null;
  signIn: (profile: EvalProfile) => Promise<void>;
  signOut: () => void;
  refreshCart: () => Promise<void>;
  setCart: (cart: CartView) => void;
  clearCartError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<EvalMeResponse | null>(null);
  const [cart, setCart] = useState<CartView>(EMPTY_CART);
  const [authLoading, setAuthLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  const loadSession = useCallback(async (storedToken: string) => {
    try {
      const me = await api.getMe(storedToken);
      setToken(storedToken);
      setUser(me);
      setCartLoading(true);
      try {
        const cartData = await api.getCart(storedToken);
        setCart(cartData);
        setCartError(null);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
          setCart(EMPTY_CART);
        } else {
          setCart(EMPTY_CART);
          setCartError(
            err instanceof Error ? err.message : "Unable to load cart from backend",
          );
        }
      } finally {
        setCartLoading(false);
      }
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
      setCart(EMPTY_CART);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? localStorage.getItem(TOKEN_STORAGE_KEY)
        : null;
    if (!saved) {
      setAuthLoading(false);
      return;
    }
    void loadSession(saved);
  }, [loadSession]);

  const signIn = useCallback(
    async (profile: EvalProfile) => {
      setAuthLoading(true);
      try {
        const { token: newToken } = await api.createEvalToken(profile);
        localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
        await loadSession(newToken);
      } catch (err) {
        setAuthLoading(false);
        throw err;
      }
    },
    [loadSession],
  );

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setCart(EMPTY_CART);
    setCartError(null);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!token) {
      setCart(EMPTY_CART);
      return;
    }
    setCartLoading(true);
    try {
      const nextCart = await api.getCart(token);
      setCart(nextCart);
      setCartError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        signOut();
      } else {
        setCartError(
          err instanceof Error ? err.message : "Unable to refresh cart",
        );
      }
    } finally {
      setCartLoading(false);
    }
  }, [token, signOut]);

  const clearCartError = useCallback(() => setCartError(null), []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        cart,
        authLoading,
        cartLoading,
        cartError,
        signIn,
        signOut,
        refreshCart,
        setCart,
        clearCartError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
