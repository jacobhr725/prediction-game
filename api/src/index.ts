/**
 * Worker entrypoint: HTTP fetch handler (Hono) + scheduled() cron handler.
 * The cron recomputes grades nightly; it is NOT publicly routed.
 */

import { Hono } from "hono";
import { cors } from "hono/cors";
import type { HonoEnv, Env } from "./env.js";
import { api } from "./routes/index.js";
import { recomputeAllGrades } from "./grading.js";

const app = new Hono<HonoEnv>();
app.use("*", cors());
app.route("/", api);

app.onError((err, c) => {
  console.error("unhandled", err);
  return c.json({ error: { code: "internal", message: "internal error" } }, 500);
});

export default {
  fetch: app.fetch,

  // Nightly grade recompute. Real grades only once the season starts; until then the
  // fake stats adapter feeds deterministic synthetic averages so the loop is exercisable.
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      recomputeAllGrades(env).then((r) =>
        console.log(`cron recompute: updated=${r.updated} graded=${r.graded}`),
      ),
    );
  },
};
