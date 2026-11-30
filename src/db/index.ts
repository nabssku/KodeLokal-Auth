import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const FALLBACK_BUILD_URL =
  "postgresql://placeholder:placeholder@localhost:5432/placeholder";

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(
    url && !url.includes("placeholder") && !url.includes("ep-example"),
  );
}

const connectionString = process.env.DATABASE_URL || FALLBACK_BUILD_URL;

const globalForDb = globalThis as unknown as {
  neonPool?: Pool;
};

const pool =
  globalForDb.neonPool ?? new Pool({ connectionString });

if (process.env.NODE_ENV !== "production") {
  globalForDb.neonPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;
