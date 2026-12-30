/** The part of Cloudflare this Worker uses. The real bindings and the local stand-in (local.mjs) both fit it. */
export type Statement = {
  bind: (...values: (string | number | null)[]) => Statement;
  first: <T>() => Promise<T | null>;
  all: <T>() => Promise<{ results: T[] }>;
  run: () => Promise<{ meta: { changes: number } }>;
};
export type Database = { prepare: (sql: string) => Statement; batch: (statements: Statement[]) => Promise<{ meta: { changes: number } }[]> };
export type Env = {
  DB: Database;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  /** Set in Cloudflare by the club, never in the code. */
  ADMIN_PASSWORD?: string;
  /** The secret half of the Turnstile key. Without it no offer is taken. */
  TURNSTILE_SECRET?: string;
  /** Cloudflare's own limiter, ahead of the database. The limits in the database hold without it too. */
  RATE?: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
};
