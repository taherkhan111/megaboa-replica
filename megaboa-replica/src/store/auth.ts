import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Business, Session } from "../types";
import {
  apiCreateBusiness,
  apiGetBusinesses,
  apiLogin,
  apiLogout,
  apiPatchBusiness,
  apiSendMagicLink,
  apiValidateSession,
  apiVerifyMagicLink,
} from "../lib/coreApi";
import { ApiError } from "../lib/http";

interface AuthState {
  session: Session | null;
  businesses: Business[];
  activeBusinessId: string | null;
  login: (email: string, password: string) => Promise<void>;
  sendMagicLink: (email: string) => Promise<void>;
  completeMagicLink: (email: string) => Promise<void>;
  /** Re-validates the bearer session against the API and refreshes the business list. */
  syncSession: () => Promise<void>;
  refreshBusinesses: () => Promise<void>;
  addBusiness: (
    name: string,
    googleAccount: string,
    locations: string[],
    category?: string,
  ) => Promise<string>;
  updateBusiness: (id: string, patch: Partial<Business>) => Promise<void>;
  selectBusiness: (id: string) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      businesses: [],
      activeBusinessId: null,

      login: async (email, password) => {
        const { token, email: normalized } = await apiLogin(email, password);
        set({ session: { email: normalized, token } });
        await get().refreshBusinesses();
      },

      sendMagicLink: async (email) => {
        await apiSendMagicLink(email);
      },

      completeMagicLink: async (email) => {
        const { token, email: normalized } = await apiVerifyMagicLink(email);
        set({ session: { email: normalized, token } });
        await get().refreshBusinesses();
      },

      syncSession: async () => {
        const { session } = get();
        if (!session) return;
        if (!session.token) {
          // Pre-API session from before the HTTP migration — sign out.
          set({ session: null, activeBusinessId: null });
          return;
        }
        try {
          const { email } = await apiValidateSession();
          set({ session: { email, token: session.token } });
          await get().refreshBusinesses();
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            // Token rejected by the server — clear it; guards redirect to /login.
            set({ session: null, activeBusinessId: null });
          } else {
            // Server unreachable — keep the session, retry on next mount.
            console.warn("Session validation skipped (server unreachable):", err);
          }
        }
      },

      refreshBusinesses: async () => {
        try {
          const businesses = await apiGetBusinesses();
          set({ businesses: businesses ?? [] }); // never null — guards RequireBusiness
        } catch (err) {
          console.warn("Could not refresh businesses:", err);
        }
      },

      addBusiness: async (name, googleAccount, locations, category) => {
        const business = await apiCreateBusiness({ name, category, googleAccount, locations });
        set({ businesses: [...get().businesses, business] });
        return business.id;
      },

      updateBusiness: async (id, patch) => {
        try {
          const updated = await apiPatchBusiness(id, patch);
          set({ businesses: get().businesses.map((b) => (b.id === id ? updated : b)) });
        } catch (err) {
          // API unreachable — keep the UI usable with a local-only update.
          console.warn("Business patch failed, applying locally:", err);
          set({ businesses: get().businesses.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
        }
      },

      selectBusiness: (id) => set({ activeBusinessId: id }),

      logout: () => {
        void apiLogout().catch(() => {
          /* server may already be gone — local sign-out is what matters */
        });
        set({ session: null, activeBusinessId: null });
      },
    }),
    { name: "mb.auth" },
  ),
);

export function useActiveBusiness(): Business | null {
  const { businesses, activeBusinessId } = useAuth();
  return businesses.find((b) => b.id === activeBusinessId) ?? businesses[0] ?? null;
}
