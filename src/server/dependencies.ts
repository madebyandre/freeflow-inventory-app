import type { AuthConfig } from "./auth.js";
import type { Clock } from "./clock.js";
import type { Database } from "./db/client.js";

/** Everything the app needs from the outside world, passed in by whoever builds it. */
export interface AppDependencies {
  db: Database;
  clock: Clock;
  auth: AuthConfig;
}
