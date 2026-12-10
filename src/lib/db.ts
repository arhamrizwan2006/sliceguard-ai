import { Pool } from "pg";

declare global {
  var __hagglelabPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }

  const newPool = new Pool({
    connectionString,
    // Small per-instance cap: every serverless instance gets its own pool,
    // and Neon's pooler already multiplexes connections.
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 25_000,
  });

  // Neon closes idle connections. Without this handler, an error on an idle
  // client is an unhandled 'error' event and can crash the process.
  newPool.on("error", (err) => {
    console.error("Unexpected error on idle PostgreSQL client:", err);
  });

  return newPool;
}

export const pool: Pool = globalThis.__hagglelabPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalThis.__hagglelabPool = pool;
}
