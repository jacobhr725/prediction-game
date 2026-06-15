/**
 * Entry gate. Routes by auth state, and for signed-in users without a handle, sends them
 * through onboarding first. Everything below lives in (tabs) or (auth).
 */
import { useAuth } from "../src/auth/provider";
import { Redirect } from "expo-router";
import { Loading } from "../src/components/ui";

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <Loading />;
  // Local placeholder mode: there is no real session, but the API accepts the dev identity,
  // so we proceed into the app. With real Clerk keys this redirects to (auth) when signed out.
  if (!isSignedIn) return <Redirect href="/(auth)/sign-in" />;
  return <Redirect href="/(tabs)/board" />;
}
