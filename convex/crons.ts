import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();
const maintenance = (internal as typeof internal & {
  maintenance: {
    refreshProductStats: unknown;
    syncFxRates: unknown;
    cleanupExpiredReceiptSessions: unknown;
  };
}).maintenance;

crons.interval(
  "refresh product stats",
  { hours: 24 },
  maintenance.refreshProductStats as never,
  {},
);

crons.interval(
  "sync usd try fx rate",
  { hours: 24 },
  maintenance.syncFxRates as never,
  {},
);

crons.interval(
  "cleanup expired receipt sessions",
  { hours: 24 },
  maintenance.cleanupExpiredReceiptSessions as never,
  {},
);

export default crons;
