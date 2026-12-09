/**
 * Admin accounts: email + password sign-in, owner / staff roles, one-time links.
 *
 * - Passwords are stored as PBKDF2-SHA256 hashes (never in plain text).
 * - The session cookie is "<userId>.<expiry>.<signature>"; the signature covers the user's
 *   password hash, so changing a password signs that user out everywhere.
 * - The site cannot send email, so invites and password resets are links that an owner copies
 *   and sends (WhatsApp, email). Only a SHA-256 of each link's token is stored.
 * - The first owner is created from a "setup" link made with: node scripts/admin-link.mjs
 */
import { HttpError, json, readJson, enc, b64url, hmac, safeEqual, getCookie, cookieHeader, SESSION_COOKIE, REMEMBER_DAYS, SHORT_HOURS } from "./lib.js";

const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_MAX_FAILURES = 8;
const PBKDF2_ITERATIONS = 100000; // the most Workers allows
const MIN_PASSWORD = 10;
const ROLES = ["owner", "staff"];
const LINK_HOURS = { setup: 72, invite: 7 * 24, reset: 24 };
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;

/* ------------------------------------------------------------- primitives */

function fromB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64url(salt)}$${b64url(await pbkdf2(password, salt, PBKDF2_ITERATIONS))}`;
}

async function verifyPassword(password, stored) {
  const [scheme, iterations, salt, hash] = String(stored || "").split("$");
  if (scheme !== "pbkdf2" || !hash) {
    await pbkdf2(password, new Uint8Array(16), PBKDF2_ITERATIONS); // same work as a real check
    return false;
  }
  return safeEqual(b64url(await pbkdf2(password, fromB64url(salt), Number(iterations))), hash);
}

async function sha256(text) {
  return b64url(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const newId = () => "u_" + b64url(crypto.getRandomValues(new Uint8Array(9))).replace(/[-_]/g, "x");
const now = () => Math.floor(Date.now() / 1000);

function normEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, "Enter a valid email address.");
  return email;
}

function cleanName(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 80);
}

function checkPassword(password) {
  password = String(password || "");
  if (password.length < MIN_PASSWORD) throw new HttpError(400, `Use at least ${MIN_PASSWORD} characters for the password.`);
  if (password.length > 200) throw new HttpError(400, "That password is too long.");
  return password;
}

function publicUser(u) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, active: !!u.active, created_at: u.created_at, last_login: u.last_login };
}

/* ---------------------------------------------------------------- sessions */

async function signingKey(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  const read = () => env.DB.prepare("SELECT value FROM secrets WHERE name = 'session_key'").first();
  let row = await read();
  if (!row) {
    await env.DB.prepare("INSERT OR IGNORE INTO secrets (name, value) VALUES ('session_key', ?)").bind(randomToken() + randomToken()).run();
    row = await read();
  }
  return row.value;
}

async function signature(env, userId, exp, passwordHash) {
  return hmac(await signingKey(env), `${userId}.${exp}.${passwordHash}`);
}

/**
 * remember = true: signed in on this device for REMEMBER_DAYS.
 * remember = false: a browser-session cookie, and the server stops accepting it after SHORT_HOURS.
 * exp can be passed to keep an existing session's end time (e.g. after a password change).
 */
async function sessionCookie(env, user, url, remember, exp) {
  exp = exp || now() + (remember ? REMEMBER_DAYS * 86400 : SHORT_HOURS * 3600);
  const token = `${user.id}.${exp}.${await signature(env, user.id, exp, user.password_hash)}`;
  return cookieHeader(token, remember ? exp - now() : null, url.protocol === "https:");
}

/** The current session's end time and whether it was a "keep me signed in" one. */
function currentSession(request) {
  const exp = Number(String(getCookie(request, SESSION_COOKIE) || "").split(".")[1]) || 0;
  return { exp: exp > now() ? exp : 0, remember: exp - now() > SHORT_HOURS * 3600 };
}

/** The signed-in, active user for this request, or null. */
export async function currentUser(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const [id, exp, sig] = token.split(".");
  if (!id || !sig || !/^\d+$/.test(exp || "") || Number(exp) < now()) return null;
  const user = await env.DB.prepare("SELECT * FROM users WHERE id = ? AND active = 1").bind(id).first();
  if (!user || !user.password_hash) return null;
  return (await safeEqual(sig, await signature(env, id, exp, user.password_hash))) ? user : null;
}

/** Throws unless signed in (and an owner, when ownerOnly). Mutations must come from the admin page. */
export async function requireUser(request, env, ownerOnly = false) {
  const user = await currentUser(request, env);
  if (!user) throw new HttpError(401, "Please sign in again.");
  if (request.method !== "GET" && request.headers.get("x-m4h-admin") !== "1") throw new HttpError(403, "Forbidden.");
  if (ownerOnly && user.role !== "owner") throw new HttpError(403, "Only an owner can do this.");
  return user;
}

/* ---------------------------------------------------------- one-time links */

async function createLink(env, url, kind, fields = {}) {
  const token = randomToken();
  const t = now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM user_tokens WHERE expires_at < ?").bind(t),
    kind === "invite"
      ? env.DB.prepare("DELETE FROM user_tokens WHERE kind = 'invite' AND email = ?").bind(fields.email || "")
      : env.DB.prepare("DELETE FROM user_tokens WHERE kind = 'reset' AND user_id = ?").bind(fields.user_id || ""),
    env.DB.prepare(
      "INSERT INTO user_tokens (token_hash, kind, email, name, role, user_id, expires_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(await sha256(token), kind, fields.email || "", fields.name || "", fields.role || "staff", fields.user_id || "",
      t + LINK_HOURS[kind] * 3600, fields.created_by || ""),
  ]);
  return { link: `${url.origin}/admin/#token=${token}`, expires_at: t + LINK_HOURS[kind] * 3600 };
}

async function findLink(env, token) {
  if (!/^[\w-]{20,100}$/.test(String(token || ""))) return null;
  const row = await env.DB.prepare("SELECT * FROM user_tokens WHERE token_hash = ?").bind(await sha256(token)).first();
  return row && row.expires_at >= now() ? row : null;
}

const LINK_GONE = "This link has expired or was already used. Ask an owner for a new one.";

/* ------------------------------------------------------------------- guards */

async function activeOwnerCount(env, exceptId = "") {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND active = 1 AND id != ?").bind(exceptId).first();
  return row.n;
}

async function emailTaken(env, email, exceptId = "") {
  return !!(await env.DB.prepare("SELECT 1 FROM users WHERE email = ? AND id != ?").bind(email, exceptId).first());
}

/* ---------------------------------------------------------------- handlers */

async function login(request, env, url) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const t = now();
  const attempt = await env.DB.prepare("SELECT failures, window_start FROM login_attempts WHERE ip = ?").bind(ip).first();
  if (attempt && t - attempt.window_start < LOGIN_WINDOW_SECONDS && attempt.failures >= LOGIN_MAX_FAILURES) {
    throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  }
  const body = await readJson(request);
  const email = String(body.email || "").trim().toLowerCase();
  const user = email ? await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first() : null;
  const ok = await verifyPassword(String(body.password || ""), user && user.active ? user.password_hash : "");
  if (!ok) {
    await env.DB.prepare(
      `INSERT INTO login_attempts (ip, failures, window_start) VALUES (?, 1, ?)
       ON CONFLICT(ip) DO UPDATE SET failures = CASE WHEN ? - window_start < ? THEN failures + 1 ELSE 1 END,
                                     window_start = CASE WHEN ? - window_start < ? THEN window_start ELSE ? END`
    ).bind(ip, t, t, LOGIN_WINDOW_SECONDS, t, LOGIN_WINDOW_SECONDS, t).run();
    throw new HttpError(401, user && !user.active ? "This account is switched off. Ask an owner." : "Wrong email or password.");
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM login_attempts WHERE ip = ?").bind(ip),
    env.DB.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").bind(user.id),
  ]);
  return json({ ok: true, user: publicUser(user) }, 200, { "set-cookie": await sessionCookie(env, user, url, body.remember === true) });
}

async function acceptLink(request, env, url) {
  const body = await readJson(request);
  const link = await findLink(env, body.token);
  if (!link) throw new HttpError(400, LINK_GONE);
  const password = checkPassword(body.password);
  const name = cleanName(body.name);
  const hash = await hashPassword(password);

  let user;
  if (link.kind === "reset") {
    user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(link.user_id).first();
    if (!user) throw new HttpError(400, LINK_GONE);
  } else {
    const email = link.kind === "invite" ? link.email : normEmail(body.email);
    if (!name) throw new HttpError(400, "Enter your name.");
    user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
    if (user && link.kind === "invite") throw new HttpError(409, "There is already an account for this email. Sign in instead.");
    if (!user) user = { id: newId(), email };
  }

  // use the link up first, so it can only work once
  const used = await env.DB.prepare("DELETE FROM user_tokens WHERE token_hash = ? AND expires_at >= ? RETURNING kind")
    .bind(link.token_hash, now()).first();
  if (!used) throw new HttpError(400, LINK_GONE);

  if (link.kind === "reset") {
    await env.DB.prepare("UPDATE users SET password_hash = ?, last_login = datetime('now') WHERE id = ?").bind(hash, user.id).run();
  } else if (link.kind === "setup" && user.password_hash !== undefined) {
    // setup link for an existing email: recovery — make it an active owner with the new password
    await env.DB.prepare("UPDATE users SET password_hash = ?, name = ?, role = 'owner', active = 1, last_login = datetime('now') WHERE id = ?")
      .bind(hash, name, user.id).run();
  } else {
    const role = link.kind === "setup" ? "owner" : (ROLES.includes(link.role) ? link.role : "staff");
    await env.DB.prepare("INSERT INTO users (id, email, name, role, password_hash, last_login) VALUES (?, ?, ?, ?, ?, datetime('now'))")
      .bind(user.id, user.email, name, role, hash).run();
  }
  user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
  return json({ ok: true, user: publicUser(user) }, 200, { "set-cookie": await sessionCookie(env, user, url, body.remember === true) });
}

async function updateAccount(request, env, url, me) {
  const body = await readJson(request);
  if (!(await verifyPassword(String(body.current_password || ""), me.password_hash))) {
    throw new HttpError(400, "Your current password is not right.");
  }
  const name = cleanName(body.name) || me.name;
  const email = body.email ? normEmail(body.email) : me.email;
  if (email !== me.email && (await emailTaken(env, email, me.id))) throw new HttpError(409, "Another account already uses this email.");
  const hash = body.new_password ? await hashPassword(checkPassword(body.new_password)) : me.password_hash;
  await env.DB.prepare("UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?").bind(name, email, hash, me.id).run();
  const user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first();
  // a new password changes the session signature: hand out a fresh cookie with the same end time
  const session = currentSession(request);
  return json({ ok: true, user: publicUser(user) }, 200, { "set-cookie": await sessionCookie(env, user, url, session.remember, session.exp) });
}

async function listUsers(env, me) {
  const [{ results: users }, { results: links }] = await Promise.all([
    env.DB.prepare("SELECT * FROM users ORDER BY role = 'owner' DESC, created_at").all(),
    env.DB.prepare("SELECT token_hash, email, name, role, expires_at FROM user_tokens WHERE kind = 'invite' AND expires_at >= ? ORDER BY created_at DESC").bind(now()).all(),
  ]);
  return json({
    me: me.id,
    users: users.map(publicUser),
    invites: links.map((l) => ({ id: l.token_hash, email: l.email, name: l.name, role: l.role, expires_at: l.expires_at })),
  });
}

async function inviteUser(request, env, url, me) {
  const body = await readJson(request);
  const email = normEmail(body.email);
  const role = ROLES.includes(body.role) ? body.role : "staff";
  if (await emailTaken(env, email)) throw new HttpError(409, "There is already an account for this email.");
  const link = await createLink(env, url, "invite", { email, name: cleanName(body.name), role, created_by: me.id });
  return json({ ...link, email });
}

async function editUser(request, env, me, id) {
  const user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  if (!user) throw new HttpError(404, "User not found.");
  const body = await readJson(request);
  const role = body.role === undefined ? user.role : body.role;
  const active = body.active === undefined ? !!user.active : !!body.active;
  if (!ROLES.includes(role)) throw new HttpError(400, "Choose Owner or Staff.");
  if (id === me.id && (!active || role !== "owner")) throw new HttpError(400, "You can't switch off or demote your own account.");
  if (user.role === "owner" && user.active && (role !== "owner" || !active) && (await activeOwnerCount(env, id)) === 0) {
    throw new HttpError(400, "There must always be at least one active owner.");
  }
  const name = body.name === undefined ? user.name : cleanName(body.name);
  await env.DB.prepare("UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?").bind(name, role, active ? 1 : 0, id).run();
  return json({ user: publicUser(await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first()) });
}

async function deleteUser(env, me, id) {
  const user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  if (!user) throw new HttpError(404, "User not found.");
  if (id === me.id) throw new HttpError(400, "You can't remove your own account.");
  if (user.role === "owner" && user.active && (await activeOwnerCount(env, id)) === 0) {
    throw new HttpError(400, "There must always be at least one active owner.");
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM user_tokens WHERE user_id = ?").bind(id),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id),
  ]);
  return json({ ok: true });
}

/**
 * Handles the auth endpoints. Returns a Response, or null when the path is not an auth endpoint
 * (the caller then checks requireUser for the remaining /api/admin/* routes).
 */
export async function handleAuthApi(request, env, url, path, method) {
  // ---- public
  if (path === "/api/admin/login" && method === "POST") return login(request, env, url);
  if (path === "/api/admin/logout" && method === "POST") {
    return json({ ok: true }, 200, { "set-cookie": cookieHeader("", 0, url.protocol === "https:") });
  }
  if (path === "/api/admin/me" && method === "GET") {
    const [user, count] = await Promise.all([currentUser(request, env), env.DB.prepare("SELECT COUNT(*) AS n FROM users").first()]);
    return json({ loggedIn: !!user, user: user ? publicUser(user) : null, setupNeeded: count.n === 0 });
  }
  if (path === "/api/admin/token" && method === "GET") {
    const link = await findLink(env, url.searchParams.get("t"));
    if (!link) throw new HttpError(400, LINK_GONE);
    let email = link.email, name = link.name;
    if (link.kind === "reset") {
      const user = await env.DB.prepare("SELECT email, name FROM users WHERE id = ?").bind(link.user_id).first();
      if (!user) throw new HttpError(400, LINK_GONE);
      ({ email, name } = user);
    }
    return json({ kind: link.kind, email, name, role: link.kind === "setup" ? "owner" : link.role, minPassword: MIN_PASSWORD });
  }
  if (path === "/api/admin/accept" && method === "POST") {
    if (request.headers.get("x-m4h-admin") !== "1") throw new HttpError(403, "Forbidden.");
    return acceptLink(request, env, url);
  }

  // ---- any signed-in user: own account
  if (path === "/api/admin/account" && method === "PUT") {
    return updateAccount(request, env, url, await requireUser(request, env));
  }

  // ---- owners: users
  if (path === "/api/admin/users" || path.startsWith("/api/admin/users/") || path.startsWith("/api/admin/invites/")) {
    const me = await requireUser(request, env, true);
    if (path === "/api/admin/users" && method === "GET") return listUsers(env, me);
    if (path === "/api/admin/users/invite" && method === "POST") return inviteUser(request, env, url, me);
    const reset = path.match(/^\/api\/admin\/users\/([\w-]{1,40})\/reset$/);
    if (reset && method === "POST") {
      const user = await env.DB.prepare("SELECT id, email FROM users WHERE id = ?").bind(reset[1]).first();
      if (!user) throw new HttpError(404, "User not found.");
      return json({ ...(await createLink(env, url, "reset", { user_id: user.id, created_by: me.id })), email: user.email });
    }
    const one = path.match(/^\/api\/admin\/users\/([\w-]{1,40})$/);
    if (one && method === "PUT") return editUser(request, env, me, one[1]);
    if (one && method === "DELETE") return deleteUser(env, me, one[1]);
    const invite = path.match(/^\/api\/admin\/invites\/([\w-]{20,100})$/);
    if (invite && method === "DELETE") {
      await env.DB.prepare("DELETE FROM user_tokens WHERE token_hash = ? AND kind = 'invite'").bind(invite[1]).run();
      return json({ ok: true });
    }
    throw new HttpError(404, "Not found.");
  }
  return null;
}
