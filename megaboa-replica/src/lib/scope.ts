import { useAuth } from "../store/auth";
import type { Business } from "../types";

/**
 * Active-business helpers.
 *
 * Every API call carries its `businessId` (lib/http.ts) and the server
 * scopes all data itself — nothing business-related lives in localStorage
 * anymore. The first business is the demo account whose seeds the server
 * computes; every business added later starts empty with neutral defaults
 * derived from its name.
 */

/** True for the first business ever created — the only one that gets demo seeds. */
export function isDemoBusiness(): boolean {
  const { activeBusinessId, businesses } = useAuth.getState();
  if (!activeBusinessId) return businesses.length === 0;
  return businesses[0]?.id === activeBusinessId;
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
