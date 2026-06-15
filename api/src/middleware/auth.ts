/**
 * Clerk auth middleware — networkless JWT verification on the Worker (V8 isolate).
 *
 * Local-only escape hatch: when CLERK_SECRET_KEY starts with "placeholder", we accept a
 * dev identity from the `X-Dev-User` header (or default) so the spine is demoable without a
 * real Clerk app. This is the single documented swap point for wiring real keys.
 */

import { verifyToken } from "@clerk/backend";
import type { MiddlewareHandler } from "hono";
import type { HonoEnv } from "../env.js";

const BEARER = /^Bearer\s+(.+)$/i;

export const requireAuth: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const env = c.env;

  // Local placeholder mode: skip real verification.
  if (!env.CLERK_SECRET_KEY || env.CLERK_SECRET_KEY.startsWith("placeholder")) {
    const devUser = c.req.header("X-Dev-User") || "dev_user_1";
    c.set("userId", devUser);
    c.set("userClaims", { handle: c.req.header("X-Dev-Handle") || undefined });
    return next();
  }

  const auth = c.req.header("Authorization") || "";
  const match = BEARER.exec(auth);
  if (!match) {
    return c.json({ error: { code: "unauthorized", message: "missing bearer token" } }, 401);
  }

  try {
    const payload = await verifyToken(match[1]!, { secretKey: env.CLERK_SECRET_KEY });
    c.set("userId", payload.sub);
    c.set("userClaims", { handle: (payload as Record<string, unknown>).handle as string | undefined });
    return next();
  } catch {
    return c.json({ error: { code: "unauthorized", message: "invalid token" } }, 401);
  }
};

/** Admin gate for /admin/* — simple shared-token check (local-only placeholder). */
export const requireAdmin: MiddlewareHandler<HonoEnv> = async (c, next) => {
  const token = c.req.header("X-Admin-Token");
  if (!token || token !== c.env.ADMIN_TOKEN) {
    return c.json({ error: { code: "forbidden", message: "admin token required" } }, 403);
  }
  return next();
};
