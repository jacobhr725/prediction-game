/**
 * Hook providing a ready ApiClient bound to the current Clerk session, plus a tiny
 * polling helper. No realtime in v1 — screens refresh on focus + pull-to-refresh + an
 * optional interval (clarification #7).
 */
import { useAuth } from "../auth/provider";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createApiClient, type ApiClient } from "./client";
import { DEV_USE_MOCK_API } from "../devConfig";
import { mockApiClient } from "./mockClient";

// Local placeholder identity used when no real Clerk session exists.
const DEV_USER = "dev_user_1";

export function useApi(): ApiClient {
  const { getToken, isSignedIn } = useAuth();
  return useMemo(
    () =>
      DEV_USE_MOCK_API
        ? mockApiClient
        : createApiClient(() => getToken(), isSignedIn ? undefined : DEV_USER),
    [getToken, isSignedIn],
  );
}

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const POLL_MS = 60_000;

export function usePolledResource<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
  poll = true,
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    try {
      setError(null);
      const result = await fetcherRef.current();
      setData(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load();
    if (!poll) return;
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, refresh: load };
}
