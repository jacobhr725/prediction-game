/**
 * Auth seam. With a real Clerk publishable key we mount the real ClerkProvider and proxy
 * its hooks. With the local placeholder key we mount a no-op mock so the app boots and the
 * full flow is exercisable without a Clerk app (the Worker accepts the dev identity).
 *
 * Screens import { AuthGate, useAuth, useSignIn } FROM HERE — never from @clerk/clerk-expo
 * directly — so this is the single swap point. Set extra.clerkPublishableKey in app.json to
 * a real pk_test_/pk_live_ key to flip everything to real Clerk.
 */
import Constants from "expo-constants";
import {
  ClerkProvider,
  ClerkLoaded,
  useAuth as useClerkAuth,
  useSignIn as useClerkSignIn,
} from "@clerk/clerk-expo";
import { tokenCache } from "./tokenCache";

const publishableKey =
  (Constants.expoConfig?.extra?.clerkPublishableKey as string) || "pk_test_placeholder";

/** A real Clerk key is a long pk_test_/pk_live_ token — not our placeholder. */
export const USE_REAL_CLERK =
  /^pk_(test|live)_/.test(publishableKey) &&
  publishableKey !== "pk_test_placeholder" &&
  publishableKey.length > 40;

// ── Public hook surface (stable across renders: USE_REAL_CLERK is a module constant) ──
type AuthShape = {
  isLoaded: boolean;
  isSignedIn: boolean;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

export function useAuth(): AuthShape {
  if (USE_REAL_CLERK) {
    const a = useClerkAuth();
    return {
      isLoaded: a.isLoaded,
      isSignedIn: !!a.isSignedIn,
      getToken: () => a.getToken(),
      signOut: () => a.signOut(),
    };
  }
  return {
    isLoaded: true,
    isSignedIn: false, // no real session — app uses the dev identity (X-Dev-User)
    getToken: async () => null,
    signOut: async () => {},
  };
}

export function useSignIn() {
  if (USE_REAL_CLERK) return useClerkSignIn();
  return { isLoaded: true, signIn: undefined, setActive: undefined } as const;
}

/** Wraps the tree in the correct provider for the active mode. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  if (!USE_REAL_CLERK) return <>{children}</>;
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ClerkLoaded>{children}</ClerkLoaded>
    </ClerkProvider>
  );
}
