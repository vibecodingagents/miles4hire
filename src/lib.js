/** Shared helpers for the Miles4Hire worker. */

export const SESSION_COOKIE = "m4h_admin";
export const REMEMBER_DAYS = 90;   // "Keep me signed in" ticked
export const SHORT_HOURS = 12;     // not ticked: until the browser closes, at most this long

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

export async function readJson(request) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "Expected JSON.");
  try { return await request.json(); } catch { throw new HttpError(400, "Invalid JSON."); }
}

export const enc = new TextEncoder();

export function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hmac(secret, message) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

/** Constant-time string comparison (compares HMACs so lengths never leak). */
export async function safeEqual(a, b) {
  const k = "m4h-compare";
  const [x, y] = await Promise.all([hmac(k, String(a)), hmac(k, String(b))]);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export function getCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

/** maxAge null = a browser-session cookie (gone when the browser closes). */
export function cookieHeader(value, maxAge, secure) {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict` + (maxAge === null ? "" : `; Max-Age=${maxAge}`) + (secure ? "; Secure" : "");
}
