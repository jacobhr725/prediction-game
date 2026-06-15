/**
 * Clerk token cache backed by expo-secure-store. Placeholder publishable key is fine for
 * local dev — Clerk renders dev sign-in and the Worker accepts the dev identity. Swap the
 * real key in app.json -> extra.clerkPublishableKey (the single documented swap point).
 */
import * as SecureStore from "expo-secure-store";
import type { TokenCache } from "@clerk/clerk-expo";

export const tokenCache: TokenCache = {
  async getToken(key: string) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async saveToken(key: string, value: string) {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // ignore — non-fatal in local dev
    }
  },
};
