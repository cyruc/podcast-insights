// One shared connection pool for the Postgres database.
//
// In this demo the database is Neon, added through the Vercel Marketplace,
// standing in for the customer's existing catalog database. "pg" is the
// standard Postgres driver, so pointing DATABASE_URL at Amazon RDS instead
// needs no code change.

import { Pool } from "pg";

export const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Each function instance keeps only a few connections, so many instances
  // cannot exhaust the database's connection limit.
  max: 3,
});
