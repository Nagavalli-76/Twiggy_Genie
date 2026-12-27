"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { ALLERGENS, CITIES } from "@/lib/types";

export function AuthGate({
  title = "Sign in to continue",
  description = "Create a Twiggy Genie evaluation session to access your cart, place confirmed orders, and track deliveries.",
}: {
  title?: string;
  description?: string;
}) {
  const { signIn } = useAuth();
  const [city, setCity] = useState<string>("Bengaluru");
  const [diet, setDiet] = useState<string>("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAllergen = (item: string) => {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signIn({ city, diet, allergens });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start session. Check that the API server is running.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#E6E8E2] bg-white p-6 sm:p-8 shadow-[0_6px_24px_rgba(23,61,50,0.06)]">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F0E8] text-[#087F5B]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-[#173D32]">{title}</h2>
          <p className="text-xs text-[#718078]">
            Powered by signed Bearer token authentication
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[#718078]">
        {description}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="auth-city"
              className="block text-xs font-semibold uppercase tracking-wider text-[#718078]"
            >
              Preferred City
            </label>
            <select
              id="auth-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] px-3.5 py-2.5 text-sm font-medium text-[#173D32] focus:border-[#087F5B] focus:bg-white focus:outline-none"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="auth-diet"
              className="block text-xs font-semibold uppercase tracking-wider text-[#718078]"
            >
              Dietary Preference
            </label>
            <select
              id="auth-diet"
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] px-3.5 py-2.5 text-sm font-medium text-[#173D32] focus:border-[#087F5B] focus:bg-white focus:outline-none"
            >
              <option value="veg">Vegetarian</option>
              <option value="jain">Jain Friendly</option>
              <option value="nonveg">Non-Vegetarian</option>
              <option value="all">No Preference</option>
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-[#718078]">
            Allergens to Avoid
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALLERGENS.map((item) => {
              const selected = allergens.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAllergen(item)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? "border-[#087F5B] bg-[#E8F0E8] text-[#087F5B]"
                      : "border-[#E6E8E2] bg-[#F8F7F2] text-[#718078] hover:border-[#087F5B]/40"
                  }`}
                >
                  {selected ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                  {item.replace("_", " ")}
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#087F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#066649] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Starting session...
            </>
          ) : (
            "Start Authenticated Session"
          )}
        </button>
      </form>
    </div>
  );
}
