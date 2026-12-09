import { useAuth } from "../store/auth";
import { DEMO_BUSINESS_ID } from "../data/seed";
import type { Business } from "../types";

/**
 * Active-business helpers.
 *
 * Every API call carries its `businessId` (lib/http.ts) and the server
 * scopes all data itself — nothing business-related lives in localStorage
 * anymore. Demo content is gated on the canonical demo business id (the
 * record only exists when the API booted with SEED_DEMO=1), so every
 * business you create starts empty with neutral defaults derived from its
 * own name.
 */

/** True only for the canonical demo business (absent on a fresh store). */
export function isDemoBusiness(): boolean {
  return useAuth.getState().activeBusinessId === DEMO_BUSINESS_ID;
}

/** The active business record, or null while none is selected. */
export function activeBusiness(): Business | null {
  const { businesses, activeBusinessId } = useAuth.getState();
  return businesses.find((b) => b.id === activeBusinessId) ?? null;
}

/** Active business display name (neutral fallback when none is selected). */
export function businessName(): string {
  return activeBusiness()?.name ?? "My Business";
}

/** URL/domain-safe slug of the active business name (e.g. "Sunny Café" → "sunny-cafe"). */
export function businessSlug(): string {
  return (
    businessName()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "my-business"
  );
}
