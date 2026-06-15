import type { Context } from "hono";

export interface Env {
  DB: D1Database;
  CLERK_SECRET_KEY: string;
  ADMIN_TOKEN: string;
  STATS_SOURCE: "fake" | "balldontlie";
  BALLDONTLIE_API_KEY?: string;
}

/** Variables attached to the Hono context by middleware. */
export interface Vars {
  userId: string; // authenticated Clerk user id
  userClaims: { handle?: string };
}

export type AppContext = Context<{ Bindings: Env; Variables: Vars }>;
export type HonoEnv = { Bindings: Env; Variables: Vars };
