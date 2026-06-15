/**
 * Local-development toggles. None of these should be left `true` for a real build.
 *
 * DEV_SKIP_ONBOARDING: skip the auth + onboarding flow entirely and route straight to the
 * app shell, so the UI is workable without a running backend / Clerk. Set to false to
 * restore the real getMe()-driven gate.
 *
 * DEV_USE_MOCK_API: serve every API call from an in-memory mock (src/api/mockClient.ts)
 * instead of fetching the Worker, so screens render realistic data with no backend running.
 * Claims persist in memory for the session. Set to false to hit the real API.
 */
export const DEV_SKIP_ONBOARDING = true;
export const DEV_USE_MOCK_API = true;
