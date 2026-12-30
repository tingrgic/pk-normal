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
};
