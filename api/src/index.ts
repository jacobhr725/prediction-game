/**
 * Worker entrypoint: HTTP fetch handler (Hono) + scheduled() cron handler.
 * The cron recomputes player values nightly; it is NOT publicly routed.
 */

import { Hono } from "hono";
import { cors } from "hono/cors";
import type { HonoEnv, Env } from "./env.js";
import { api } from "./routes/index.js";
import { recomputeClaimedValues } from "./valuation.js";

const app = new Hono<HonoEnv>();
app.use("*", cors());
app.route("/", api);

app.onError((err, c) => {
  console.error("unhandled", err);
  return c.json({ error: { code: "internal", message: "internal error" } }, 500);
});

export default {
  fetch: app.fetch,

  // Nightly value recompute for CLAIMED players only. Real stats once the season starts;
  // until then the fake adapter feeds deterministic synthetic averages so the loop runs.
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      recomputeClaimedValues(env).then((r) =>
        console.log(`cron recompute: updated=${r.updated} milestones=${r.milestones}`),
      ),
    );
  },
};
