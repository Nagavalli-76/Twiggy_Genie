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
    <div className="mx-auto max-w-lg rounded-3xl border border-white/[0.08] bg-[#242424] p-6 sm:p-8 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F07832]/30 bg-[#1E1E1E] text-[#F07832]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div>
          <h2 className="font-serif-luxury text-xl font-semibold text-white">
            {title}
          </h2>
          <p className="text-xs text-[#E8D8BD]/80">
            Powered by signed Bearer token authentication
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[#B8B8B8]">
        {description}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="auth-city"
              className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
            >
              Preferred City
            </label>
            <select
              id="auth-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1E1E1E] px-3.5 py-2.5 text-sm font-medium text-white focus:border-[#F07832] focus:outline-none"
            >
              {CITIES.map((c) => (
                <option key={c} value={c} className="bg-[#1E1E1E] text-white">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="auth-diet"
              className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
            >
              Dietary Preference
            </label>
            <select
              id="auth-diet"
              value={diet}
              onChange={(e) => setDiet(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#1E1E1E] px-3.5 py-2.5 text-sm font-medium text-white focus:border-[#F07832] focus:outline-none"
            >
              <option value="veg" className="bg-[#1E1E1E] text-white">
                Vegetarian
              </option>
              <option value="jain" className="bg-[#1E1E1E] text-white">
                Jain Friendly
              </option>
              <option value="nonveg" className="bg-[#1E1E1E] text-white">
                Non-Vegetarian
              </option>
              <option value="all" className="bg-[#1E1E1E] text-white">
                No Preference
              </option>
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]">
            Allergens to Avoid
          </span>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {ALLERGENS.map((item) => {
              const selected = allergens.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAllergen(item)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? "border-[#F07832] bg-[#F07832]/15 text-[#F07832]"
                      : "border-white/10 bg-[#1E1E1E] text-[#B8B8B8] hover:border-[#E8D8BD]/40 hover:text-white"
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
            className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F07832] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#D96522] disabled:opacity-60"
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
