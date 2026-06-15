import { Redirect } from "expo-router";
import { Loading } from "../src/components/ui";
import { useApi, usePolledResource } from "../src/api/useApi";
import { USE_REAL_CLERK, useAuth } from "../src/auth/provider";

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();
  const api = useApi();
  const me = usePolledResource(() => api.getMe(), [], false);

  if (!isLoaded || me.loading) return <Loading />;
  if (USE_REAL_CLERK && !isSignedIn) return <Redirect href="/(auth)/sign-in" />;

  const handleReady = !!me.data?.user.handle;
  const claimsReady = (me.data?.cards?.length ?? 0) >= 3;

  if (!handleReady || !claimsReady) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(tabs)/board" />;
}
