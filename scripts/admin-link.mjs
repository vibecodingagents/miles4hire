#!/usr/bin/env node
/**
 * Makes a one-time admin setup link (first owner account, or recovery if every owner is locked out).
 *
 *   node scripts/admin-link.mjs                 live site (needs CLOUDFLARE_API_TOKEN/ACCOUNT_ID or `wrangler login`)
 *   node scripts/admin-link.mjs --local         local `wrangler dev` database
 *   node scripts/admin-link.mjs --origin https://miles4hire.in
 *
 * Whoever opens the link enters an email, name and password and becomes an owner. If that email already
 * has an account, it becomes an active owner with the new password. The link works once, for 72 hours.
 * Only a SHA-256 of the token is stored in the database.
 */
import { randomBytes, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const local = args.includes("--local");
const originArg = args.indexOf("--origin");
const origin = originArg >= 0 ? args[originArg + 1] : local ? "http://localhost:8787" : "https://miles4hire.in";

const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("base64url");
const expires = Math.floor(Date.now() / 1000) + 72 * 3600;

execFileSync("npx", [
  "wrangler", "d1", "execute", "miles4hire-db", local ? "--local" : "--remote",
  "--command", `INSERT INTO user_tokens (token_hash, kind, expires_at, created_by) VALUES ('${hash}', 'setup', ${expires}, 'cli')`,
], { stdio: ["ignore", "ignore", "inherit"] });

console.log(`\nSetup link (works once, for 72 hours):\n\n  ${origin}/admin/#token=${token}\n`);
