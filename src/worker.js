/**
 * Miles4Hire — Cloudflare Worker
 *
 * Serves the website (static files in /public) and a small JSON API:
 *
 *   Public
 *     GET  /api/cars                  visible cars, in display order
 *     GET  /api/settings              option lists + WhatsApp number
 *     GET  /api/offers[?code=X]       live offers (+ the offer for a promo code, if valid)
 *     POST /api/track                 analytics beacon { m: metric, i: item, s: campaign source }
 *     GET  /img/<key>                 car photos uploaded from the admin panel (R2)
 *     GET  /cars/<id>                 a landing page for every car (rendered from templates/car.html)
 *     GET  /sitemap.xml, /robots.txt
 *
 *   Admin (email + password accounts, signed HttpOnly cookie) — see src/auth.js
 *     POST /api/admin/login           { email, password }
 *     POST /api/admin/logout
 *     GET  /api/admin/me
 *     GET  /api/admin/token?t=        what a one-time link is for
 *     POST /api/admin/accept          use a setup / invite / reset link
 *     PUT  /api/admin/account         change own name, email, password
 *     /api/admin/users...             owners: invite, edit, reset, remove users
 *     GET  /api/admin/cars            all cars, including hidden ones
 *     POST /api/admin/cars            add a car
 *     PUT  /api/admin/cars/:id        edit a car
 *     DELETE /api/admin/cars/:id      remove a car (and its uploaded photo)
 *     POST /api/admin/cars/reorder    { ids: [...] }
 *     POST /api/admin/upload          multipart "file" -> { url }
 *     PUT  /api/admin/settings        option lists + WhatsApp number
 *     GET  /api/admin/stats?days=30&source=   analytics, optionally for one campaign
 *     GET/POST /api/admin/offers, PUT/DELETE /api/admin/offers/:id   offers & promo codes
 *
 * Bindings (wrangler.jsonc): DB (D1), IMAGES (R2), ASSETS (static files)
 *   Without an ASSETS binding (wrangler.r2.jsonc), the site files are served from IMAGES under site/.
 * Secrets: SESSION_SECRET (optional; otherwise a random key is kept in the secrets table)
 */

import { HttpError, json, readJson } from "./lib.js";
import { handleAuthApi, requireUser } from "./auth.js";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const SETTING_KEYS = ["categories", "fuels", "transmissions", "badges", "whatsapp"];
const TRACK_METRICS = new Set(["session", "pageview", "car_view", "book_open", "book_send", "whatsapp", "call", "contact_send", "offer_used", "owner_lead"]);
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch/i;
const PRIMARY_HOST = "miles4hire.in";
const SITE = "https://" + PRIMARY_HOST; // the one address search engines should index
const STATIC_PAGES = ["/", "/fleet", "/pricing", "/offers", "/about", "/contact", "/list-your-car"];
const DURATION_LABELS = ["12 Hours", "24 Hours", "5 Days", "10 Days"];

async function route(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    // One address for the site: http -> https, www and workers.dev -> https://miles4hire.in
    const host = url.hostname;
    // (workers.dev keeps serving the site too, as a fallback address)
    const toPrimary = host === "www." + PRIMARY_HOST;
    if (!env.LOCAL_DEV && ((url.protocol === "http:" && host !== "localhost" && host !== "127.0.0.1") || toPrimary)) {
      const target = new URL(url);
      target.protocol = "https:";
      if (toPrimary) target.hostname = PRIMARY_HOST;
      target.port = "";
      return Response.redirect(target.toString(), request.method === "GET" || request.method === "HEAD" ? 301 : 308);
    }
    try {
      if (path.startsWith("/api/")) return await handleApi(request, env, url, ctx);
      if (path.startsWith("/img/")) return await serveImage(request, env, url);
      if (path === "/sitemap.xml") return await sitemap(env, url);
      if (path === "/robots.txt") return robots(url);
      if (path.startsWith("/templates/")) return notFound(env, url);
      const carPath = path.match(/^\/cars\/([^/]{1,80})\/?$/);
      if (carPath) return await carPage(request, env, url, carPath[1]);
      if (path === "/cars" || path === "/cars/") return Response.redirect(new URL("/fleet", url).toString(), 302);
      return await staticPage(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error("Unhandled error", err && err.stack ? err.stack : err);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
}

export default {
  async fetch(request, env, ctx) {
    const res = await route(request, env, ctx);
    // The workers.dev address is only a fallback: keep it out of search results.
    if (new URL(request.url).hostname.endsWith(".workers.dev")) {
      const out = new Response(res.body, res);
      out.headers.set("x-robots-tag", "noindex");
      return out;
    }
    return res;
  },
};

/* ----------------------------------------------------------------- settings */

async function getSettings(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const out = { categories: [], fuels: [], transmissions: [], badges: [], whatsapp: "" };
  for (const row of results) {
    try { out[row.key] = JSON.parse(row.value); } catch { /* ignore bad row */ }
  }
  return out;
}

function cleanList(value, label) {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} must be a list.`);
  const seen = new Set();
  const list = [];
  for (const item of value) {
    const v = String(item ?? "").trim().replace(/\s+/g, " ");
    if (!v) continue;
    if (v.length > 30) throw new HttpError(400, `"${v.slice(0, 30)}…" is too long (30 characters max).`);
    const k = v.toLowerCase();
    if (!seen.has(k)) { seen.add(k); list.push(v); }
  }
  if (list.length > 30) throw new HttpError(400, `${label}: 30 items max.`);
  return list;
}

/* --------------------------------------------------------------------- cars */

function rowToCar(r) {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    seats: r.seats,
    fuel: r.fuel,
    transmission: r.transmission,
    prices: [r.price_12h, r.price_24h, r.price_5d, r.price_10d, r.price_30d || 0], // 30 days: 0 = on request
    badge: r.badge || "",
    pick: !!r.is_pick,
    image: r.image || "",
    active: !!r.active,
    sort: r.sort_order,
    seo: { title: r.seo_title || "", description: r.seo_description || "", alt: r.image_alt || "" },
  };
}

function slugify(name) {
  return String(name).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40) || "car";
}

function int(value, label, min, max) {
  const n = Number(String(value ?? "").replace(/[,\s₹]/g, ""));
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} must be a whole number between ${min} and ${max.toLocaleString("en-IN")}.`);
  return n;
}

function text(value, label, max, required = true) {
  const v = String(value ?? "").trim().replace(/\s+/g, " ");
  if (required && !v) throw new HttpError(400, `${label} is required.`);
  if (v.length > max) throw new HttpError(400, `${label} is too long (${max} characters max).`);
  return v;
}

function validateCar(input) {
  const prices = Array.isArray(input.prices) ? input.prices : [];
  const image = text(input.image, "Photo", 300, false);
  if (image && !/^\/(img|assets\/img)\/[\w./-]+$/.test(image)) throw new HttpError(400, "Photo must be uploaded from the admin panel.");
  return {
    name: text(input.name, "Car name", 60),
    category: text(input.category, "Category", 30),
    seats: int(input.seats, "Seats", 1, 20),
    fuel: text(input.fuel, "Fuel", 30),
    transmission: text(input.transmission, "Transmission", 30),
    price_12h: int(prices[0], "12-hour price", 0, 10000000),
    price_24h: int(prices[1], "24-hour price", 0, 10000000),
    price_5d: int(prices[2], "5-day price", 0, 10000000),
    price_10d: int(prices[3], "10-day price", 0, 10000000),
    price_30d: String(prices[4] ?? "").trim() === "" ? 0 : int(prices[4], "30-day price", 0, 10000000),
    badge: text(input.badge, "Badge", 30, false),
    is_pick: input.pick ? 1 : 0,
    image,
    active: input.active === false ? 0 : 1,
    seo_title: text(input.seo_title, "SEO title", 70, false),
    seo_description: text(input.seo_description, "Meta description", 170, false),
    image_alt: text(input.image_alt, "Photo alt text", 125, false),
    slug: input.slug ? slugify(text(input.slug, "Page address", 60, false)).slice(0, 60) : "",
  };
}

/** The automatic Google title and description for a car page (the admin shows the same text as placeholders). */
function carSeoDefaults(car) {
  return {
    title: `${car.name} Self-Drive Rental Bangalore — ${inr(car.prices[1])}/day`,
    description: `Rent the ${car.name} (${car.category}, ${car.seats} seats, ${car.fuel}, ${car.transmission}) for self-drive in Bangalore. ` +
      `12 hours ${inr(car.prices[0])} · 24 hours ${inr(car.prices[1])} · 5 days ${inr(car.prices[2])} · 10 days ${inr(car.prices[3])}` +
      (car.prices[4] ? ` · 30 days ${inr(car.prices[4])}` : " · monthly and custom plans") + ". GST inclusive. Book on WhatsApp.",
    alt: `${car.name} self-drive rental in Bangalore`,
  };
}

async function listCars(env, includeHidden) {
  const sql = "SELECT * FROM cars " + (includeHidden ? "" : "WHERE active = 1 ") + "ORDER BY sort_order, name";
  const { results } = await env.DB.prepare(sql).all();
  return results.map(rowToCar);
}

async function getCar(env, id) {
  const row = await env.DB.prepare("SELECT * FROM cars WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Car not found.");
  return row;
}

async function deleteUploadedImage(env, image) {
  if (image && image.startsWith("/img/")) {
    try { await env.IMAGES.delete(image.slice(5)); } catch (e) { console.warn("Could not delete image", image, e); }
  }
}

/* ---------------------------------------------------------------------- API */

async function handleApi(request, env, url, ctx) {
  const path = url.pathname.replace(/\/+$/, "");
  const method = request.method;

  if (path === "/api/track" && method === "POST") return track(request, env, url, ctx);
  if (path === "/api/offers" && method === "GET") return publicOffers(env, url);

  // ---- public
  if (path === "/api/cars" && method === "GET") {
    return json({ cars: await listCars(env, false) }, 200, { "cache-control": "public, max-age=15" });
  }
  if (path === "/api/settings" && method === "GET") {
    return json(await getSettings(env), 200, { "cache-control": "public, max-age=15" });
  }

  // ---- auth (sign in, one-time links, users, own account)
  const authResponse = await handleAuthApi(request, env, url, path, method);
  if (authResponse) return authResponse;

  // ---- admin only below
  if (!path.startsWith("/api/admin/")) throw new HttpError(404, "Not found.");
  await requireUser(request, env);

  // ---- Zoho CRM web form (only the List your car page uses it)
  if (path === "/api/admin/zoho" && method === "PUT") {
    const { code } = await readJson(request);
    const zoho = parseZohoForm(code);
    await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('zoho', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(JSON.stringify(zoho)).run();
    return json({ zoho });
  }
  if (path === "/api/admin/zoho" && method === "DELETE") {
    await env.DB.prepare("DELETE FROM settings WHERE key = 'zoho'").run();
    return json({ ok: true });
  }

  // ---- SEO for the main pages
  if (path === "/api/admin/seo" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT page, title, description, updated_at FROM page_seo").all();
    return json({ pages: results });
  }
  const seoMatch = path.match(/^\/api\/admin\/seo\/([a-z]{1,20})$/);
  if (seoMatch && method === "PUT") {
    if (!Object.values(PAGE_KEYS).includes(seoMatch[1])) throw new HttpError(404, "Unknown page.");
    const input = await readJson(request);
    const title = text(input.title, "SEO title", 70, false);
    const description = text(input.description, "Meta description", 170, false);
    if (!title && !description) {
      await env.DB.prepare("DELETE FROM page_seo WHERE page = ?").bind(seoMatch[1]).run();
    } else {
      await env.DB.prepare(
        `INSERT INTO page_seo (page, title, description, updated_at) VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(page) DO UPDATE SET title = excluded.title, description = excluded.description, updated_at = excluded.updated_at`
      ).bind(seoMatch[1], title, description).run();
    }
    seoCache.rows = null;
    return json({ ok: true, page: seoMatch[1], title, description });
  }

  if (path === "/api/admin/cars" && method === "GET") {
    return json({ cars: await listCars(env, true), settings: await getSettings(env) });
  }

  if (path === "/api/admin/cars" && method === "POST") {
    const car = validateCar(await readJson(request));
    let id = car.slug || slugify(car.name);
    if (car.slug && await env.DB.prepare("SELECT 1 FROM cars WHERE id = ?").bind(id).first()) {
      throw new HttpError(409, `The page address /cars/${id} is already used by another car.`);
    }
    for (let n = 2; await env.DB.prepare("SELECT 1 FROM cars WHERE id = ?").bind(id).first(); n++) id = slugify(car.name) + "-" + n;
    const max = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM cars").first();
    await env.DB.prepare(
      `INSERT INTO cars (id, name, category, seats, fuel, transmission, price_12h, price_24h, price_5d, price_10d, price_30d, badge, is_pick, image, active, sort_order,
       seo_title, seo_description, image_alt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, car.name, car.category, car.seats, car.fuel, car.transmission, car.price_12h, car.price_24h, car.price_5d, car.price_10d, car.price_30d,
      car.badge, car.is_pick, car.image, car.active, (max?.m || 0) + 10, car.seo_title, car.seo_description, car.image_alt).run();
    return json({ car: rowToCar(await getCar(env, id)) }, 201);
  }

  if (path === "/api/admin/cars/reorder" && method === "POST") {
    const { ids } = await readJson(request);
    if (!Array.isArray(ids) || ids.length > 500) throw new HttpError(400, "Invalid order.");
    const stmt = env.DB.prepare("UPDATE cars SET sort_order = ?, updated_at = datetime('now') WHERE id = ?");
    await env.DB.batch(ids.map((id, i) => stmt.bind((i + 1) * 10, String(id))));
    return json({ ok: true });
  }

  const carMatch = path.match(/^\/api\/admin\/cars\/([\w-]{1,60})$/);
  if (carMatch && method === "PUT") {
    const before = await getCar(env, carMatch[1]);
    const car = validateCar(await readJson(request));
    await env.DB.prepare(
      `UPDATE cars SET name = ?, category = ?, seats = ?, fuel = ?, transmission = ?, price_12h = ?, price_24h = ?, price_5d = ?, price_10d = ?, price_30d = ?,
       badge = ?, is_pick = ?, image = ?, active = ?, seo_title = ?, seo_description = ?, image_alt = ?, updated_at = datetime('now') WHERE id = ?`
    ).bind(car.name, car.category, car.seats, car.fuel, car.transmission, car.price_12h, car.price_24h, car.price_5d, car.price_10d, car.price_30d,
      car.badge, car.is_pick, car.image, car.active, car.seo_title, car.seo_description, car.image_alt, before.id).run();
    if (before.image !== car.image) await deleteUploadedImage(env, before.image);
    return json({ car: rowToCar(await getCar(env, before.id)) });
  }
  if (carMatch && method === "DELETE") {
    const before = await getCar(env, carMatch[1]);
    await env.DB.prepare("DELETE FROM cars WHERE id = ?").bind(before.id).run();
    await deleteUploadedImage(env, before.image);
    return json({ ok: true });
  }

  if (path === "/api/admin/upload" && method === "POST") {
    const form = await request.formData().catch(() => { throw new HttpError(400, "Upload a photo file."); });
    const file = form.get("file");
    if (!file || typeof file === "string") throw new HttpError(400, "Upload a photo file.");
    const ext = IMAGE_TYPES[file.type];
    if (!ext) throw new HttpError(400, "Photo must be JPG, PNG, WebP or AVIF.");
    if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(400, "Photo is too large (5 MB max).");
    const key = `cars/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    await env.IMAGES.put(key, file.stream(), { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" } });
    return json({ url: "/img/" + key }, 201);
  }

  if (path === "/api/admin/settings" && method === "PUT") {
    const input = await readJson(request);
    const next = {
      categories: cleanList(input.categories, "Categories"),
      fuels: cleanList(input.fuels, "Fuel types"),
      transmissions: cleanList(input.transmissions, "Transmissions"),
      badges: cleanList(input.badges, "Badges"),
      whatsapp: String(input.whatsapp ?? "").replace(/\D/g, ""),
    };
    if (!next.categories.length) throw new HttpError(400, "Keep at least one category.");
    if (!next.fuels.length) throw new HttpError(400, "Keep at least one fuel type.");
    if (!next.transmissions.length) throw new HttpError(400, "Keep at least one transmission.");
    if (next.whatsapp.length < 10 || next.whatsapp.length > 15) throw new HttpError(400, "WhatsApp number must include the country code, e.g. 917022083769.");
    const stmt = env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
    await env.DB.batch(SETTING_KEYS.map((k) => stmt.bind(k, JSON.stringify(next[k]))));
    return json({ settings: await getSettings(env) });
  }

  if (path === "/api/admin/stats" && method === "GET") return json(await getStats(env, url));

  if (path === "/api/admin/offers" && method === "GET") {
    const [{ results }, used] = await Promise.all([
      env.DB.prepare("SELECT * FROM offers ORDER BY sort_order, created_at").all(),
      env.DB.prepare("SELECT item, SUM(count) AS n FROM stats WHERE metric = 'offer_used' AND day >= ? GROUP BY item").bind(indiaDay(-29)).all(),
    ]);
    const usedMap = {};
    for (const r of used.results) usedMap[r.item] = r.n;
    return json({ offers: results.map(rowToOffer), used30: usedMap, today: indiaDay() });
  }
  if (path === "/api/admin/offers" && method === "POST") {
    const o = validateOffer(await readJson(request));
    await assertCodeFree(env, o.code, "");
    let id = slugify(o.title);
    for (let n = 2; await env.DB.prepare("SELECT 1 FROM offers WHERE id = ?").bind(id).first(); n++) id = slugify(o.title) + "-" + n;
    const max = await env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM offers").first();
    await env.DB.prepare(
      `INSERT INTO offers (id, title, details, code, kind, value, scope, target, min_days, starts_on, ends_on, banner, active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, o.title, o.details, o.code, o.kind, o.value, o.scope, o.target, o.min_days, o.starts_on, o.ends_on, o.banner, o.active, (max?.m || 0) + 10).run();
    return json({ offer: rowToOffer(await env.DB.prepare("SELECT * FROM offers WHERE id = ?").bind(id).first()) }, 201);
  }
  const offerMatch = path.match(/^\/api\/admin\/offers\/([\w-]{1,60})$/);
  if (offerMatch && (method === "PUT" || method === "DELETE")) {
    const before = await env.DB.prepare("SELECT * FROM offers WHERE id = ?").bind(offerMatch[1]).first();
    if (!before) throw new HttpError(404, "Offer not found.");
    if (method === "DELETE") {
      await env.DB.prepare("DELETE FROM offers WHERE id = ?").bind(before.id).run();
      return json({ ok: true });
    }
    const o = validateOffer(await readJson(request));
    await assertCodeFree(env, o.code, before.id);
    await env.DB.prepare(
      `UPDATE offers SET title = ?, details = ?, code = ?, kind = ?, value = ?, scope = ?, target = ?, min_days = ?, starts_on = ?, ends_on = ?,
       banner = ?, active = ?, updated_at = datetime('now') WHERE id = ?`
    ).bind(o.title, o.details, o.code, o.kind, o.value, o.scope, o.target, o.min_days, o.starts_on, o.ends_on, o.banner, o.active, before.id).run();
    return json({ offer: rowToOffer(await env.DB.prepare("SELECT * FROM offers WHERE id = ?").bind(before.id).first()) });
  }

  throw new HttpError(404, "Not found.");
}

/* ------------------------------------------------------------------- images */

async function serveImage(request, env, url) {
  const key = decodeURIComponent(url.pathname.slice(5));
  if (!/^cars\/[\w.-]+$/.test(key)) return new Response("Not found", { status: 404 });
  const object = await env.IMAGES.get(key);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
}

/* ------------------------------------------------------------------- offers */

function rowToOffer(r) {
  return {
    id: r.id, title: r.title, details: r.details, code: r.code, kind: r.kind, value: r.value,
    scope: r.scope, target: r.target, minDays: r.min_days, startsOn: r.starts_on, endsOn: r.ends_on,
    banner: !!r.banner, active: !!r.active,
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validateOffer(input) {
  const kind = input.kind === "flat" ? "flat" : "percent";
  const scope = ["all", "category", "car"].includes(input.scope) ? input.scope : "all";
  const code = String(input.code ?? "").toUpperCase().replace(/\s+/g, "");
  if (code && !/^[A-Z0-9-]{3,20}$/.test(code)) throw new HttpError(400, "Promo code: 3–20 letters, numbers or dashes.");
  const startsOn = String(input.startsOn ?? "").trim(), endsOn = String(input.endsOn ?? "").trim();
  if ((startsOn && !DATE_RE.test(startsOn)) || (endsOn && !DATE_RE.test(endsOn))) throw new HttpError(400, "Dates must be YYYY-MM-DD.");
  if (startsOn && endsOn && endsOn < startsOn) throw new HttpError(400, "The end date is before the start date.");
  const target = scope === "all" ? "" : text(input.target, scope === "car" ? "Car" : "Category", 60);
  return {
    title: text(input.title, "Offer title", 60),
    details: text(input.details, "Description", 160, false),
    code,
    kind,
    value: kind === "percent" ? int(input.value, "Discount %", 1, 90) : int(input.value, "Discount amount", 1, 1000000),
    scope,
    target,
    min_days: String(input.minDays ?? "").trim() === "" ? 0 : int(input.minDays, "Minimum days", 0, 90),
    starts_on: startsOn,
    ends_on: endsOn,
    banner: input.banner === false ? 0 : 1,
    active: input.active === false ? 0 : 1,
  };
}

async function assertCodeFree(env, code, exceptId) {
  if (!code) return;
  const clash = await env.DB.prepare("SELECT title FROM offers WHERE code = ? AND id != ?").bind(code, exceptId).first();
  if (clash) throw new HttpError(400, `The code ${code} is already used by "${clash.title}".`);
}

/** Offers live today. Private promo codes (not in the banner) are only revealed when that exact code is asked for. */
async function publicOffers(env, url) {
  const today = indiaDay();
  const { results } = await env.DB.prepare(
    `SELECT * FROM offers WHERE active = 1 AND (starts_on = '' OR starts_on <= ?) AND (ends_on = '' OR ends_on >= ?) ORDER BY sort_order, created_at`
  ).bind(today, today).all();
  const live = results.map(rowToOffer);
  const wanted = String(url.searchParams.get("code") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  const offers = live.filter((o) => o.banner || !o.code);
  const match = wanted ? live.find((o) => o.code === wanted) || null : null;
  return json({ offers, code: wanted || undefined, match }, 200, { "cache-control": wanted ? "no-store" : "public, max-age=30" });
}

/* ---------------------------------------------------------------- analytics */

/** Today's date (or `offset` days from it) in India time, as YYYY-MM-DD. */
function indiaDay(offset = 0) {
  return new Date(Date.now() + 5.5 * 3600 * 1000 + offset * 86400 * 1000).toISOString().slice(0, 10);
}

function cleanSource(value) {
  const v = String(value ?? "").toLowerCase().replace(/[^a-z0-9 ._/:()+-]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  return v || "direct";
}

async function track(request, env, url, ctx) {
  const done = new Response(null, { status: 204 });
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT_UA.test(ua)) return done;
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return done; // only count beacons from our own pages
  const body = await request.text();
  if (body.length > 1000) return done;
  let data;
  try { data = JSON.parse(body); } catch { return done; }
  const metric = String(data && data.m || "");
  if (!TRACK_METRICS.has(metric)) return done;
  const item = String(data.i ?? "").toLowerCase().replace(/[^\w/.-]/g, "").slice(0, 80);
  const source = cleanSource(data.s);
  ctx.waitUntil(env.DB.prepare(
    `INSERT INTO stats (day, metric, item, source, count) VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(day, metric, item, source) DO UPDATE SET count = count + 1`
  ).bind(indiaDay(), metric, item, source).run().catch((e) => console.warn("track failed", e)));
  return done;
}

async function getStats(env, url) {
  const days = [7, 30, 90, 365].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 30;
  const source = url.searchParams.get("source") ? cleanSource(url.searchParams.get("source")) : "";
  const from = indiaDay(-(days - 1));
  const where = "day >= ?" + (source ? " AND source = ?" : "");
  const binds = source ? [from, source] : [from];
  const all = (sql, b = binds) => env.DB.prepare(sql).bind(...b).all().then((r) => r.results);
  const [totals, daily, sources, cars, pages] = await Promise.all([
    all(`SELECT metric, SUM(count) AS n FROM stats WHERE ${where} GROUP BY metric`),
    all(`SELECT day, metric, SUM(count) AS n FROM stats WHERE ${where} AND metric IN ('session', 'book_send', 'whatsapp', 'call') GROUP BY day, metric ORDER BY day`),
    // Campaign table always lists every source, so you can compare them side by side.
    all(`SELECT source, metric, SUM(count) AS n FROM stats WHERE day >= ? AND metric IN ('session', 'car_view', 'book_open', 'book_send', 'whatsapp', 'call', 'contact_send', 'owner_lead') GROUP BY source, metric`, [from]),
    all(`SELECT item, metric, SUM(count) AS n FROM stats WHERE ${where} AND metric IN ('car_view', 'book_open', 'book_send') GROUP BY item, metric`),
    all(`SELECT item, SUM(count) AS n FROM stats WHERE ${where} AND metric = 'pageview' GROUP BY item ORDER BY n DESC LIMIT 15`),
  ]);
  return { days, from, to: indiaDay(), source, totals, daily, sources, cars, pages };
}

/* --------------------------------------------------------------- car pages */

function h(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function inr(n) {
  return "₹" + Number(n).toLocaleString("en-IN");
}

function badgeClass(badge) {
  if (badge === "Popular") return "badge badge--orange";
  if (badge === "Adventure") return "badge badge--navy";
  return "badge";
}

/** Share image for social previews: the built-in cars have a 1200x630 JPG on cream; uploads use the photo itself. */
function shareImage(car, origin) {
  const m = car.image.match(/^\/assets\/img\/cars\/([\w-]+)\.webp$/);
  return origin + (m ? `/assets/img/og/${m[1]}.jpg` : car.image || "/assets/img/hero-car.jpg");
}

/* ---------------------------------------------------------------- site files from R2 (when there is no ASSETS binding) */

const SITE_PREFIX = "site/";
const MIME = {
  html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8",
  json: "application/json", xml: "application/xml", txt: "text/plain; charset=utf-8",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif",
  svg: "image/svg+xml", ico: "image/x-icon", woff2: "font/woff2",
};

/** One exact site file, for the worker's own use (404 page, car template). */
async function siteFile(env, url, path) {
  if (env.ASSETS) return env.ASSETS.fetch(new Request(new URL(path, url)));
  const obj = await env.IMAGES.get(SITE_PREFIX + path.slice(1));
  return obj ? new Response(obj.body) : new Response("Not found", { status: 404 });
}

/** Serve a public page or file from R2, with the same clean URLs as Workers static assets. */
async function serveSiteFile(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return notFound(env, url); }
  if (path.includes("..") || path.includes("//") || path.includes("\\")) return notFound(env, url);

  // /fleet.html -> /fleet, /index.html -> /, /admin/index.html -> /admin/
  if (path.endsWith(".html")) {
    const clean = path.endsWith("/index.html") ? path.slice(0, -10) : path.slice(0, -5);
    return Response.redirect(new URL(clean + url.search, url).toString(), 301);
  }
  const last = path.slice(path.lastIndexOf("/") + 1);
  let key, obj;
  if (path.endsWith("/")) {
    key = path.slice(1) + "index.html";
  } else if (!last.includes(".")) {
    key = path.slice(1) + ".html";
    if (!(await env.IMAGES.head(SITE_PREFIX + key))) {
      if (await env.IMAGES.head(SITE_PREFIX + path.slice(1) + "/index.html")) {
        return Response.redirect(new URL(path + "/" + url.search, url).toString(), 307);
      }
      return notFound(env, url);
    }
  } else {
    key = path.slice(1);
  }
  obj = await env.IMAGES.get(SITE_PREFIX + key, { onlyIf: request.headers });
  if (!obj) return notFound(env, url);

  const ext = key.slice(key.lastIndexOf(".") + 1).toLowerCase();
  const headers = new Headers({
    "content-type": MIME[ext] || "application/octet-stream",
    etag: obj.httpEtag,
    // pages, scripts and styles are re-checked every time (cheap 304s via ETag); pictures are kept a day
    "cache-control": ["html", "css", "js", "json", "xml", "txt"].includes(ext) ? "public, max-age=0, must-revalidate" : "public, max-age=86400",
    "x-content-type-options": "nosniff",
  });
  if (!("body" in obj)) return new Response(null, { status: 304, headers });
  return new Response(request.method === "HEAD" ? null : obj.body, { headers });
}

/* ------------------------------------------------- Zoho CRM web form */

const ZOHO_HOSTS = /^crm\.zoho\.(in|com|eu|com\.au|jp|com\.cn|sa|ca|uk)$/;

function tagAttrs(tag) {
  const out = {};
  tag.replace(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (m, k, a, b) => { out[k.toLowerCase()] = a ?? b; return m; });
  return out;
}

/**
 * Read the "Source code" of a Zoho CRM web form: where it posts, its hidden keys and the names of
 * its fields. The website's own form on /list-your-car then posts leads to Zoho in the same way.
 */
function parseZohoForm(code) {
  code = String(code ?? "");
  if (!code.trim()) throw new HttpError(400, "Paste the web form's source code from Zoho CRM.");
  if (code.length > 200000) throw new HttpError(400, "That code is too long. Copy only the web form's source code.");
  const formTag = code.match(/<form\b[^>]*>/i);
  if (!formTag) throw new HttpError(400, "No form found in that code. In Zoho, copy the whole \"Source code\" of the web form.");
  let url;
  try { url = new URL(tagAttrs(formTag[0]).action || ""); } catch { url = null; }
  if (!url || url.protocol !== "https:" || !ZOHO_HOSTS.test(url.hostname) || !/^\/crm\/WebTo(Lead|Contact)Form$/.test(url.pathname)) {
    throw new HttpError(400, "That isn't a Zoho CRM web form. Use a Leads web form from Zoho CRM (Setup → Developer Hub → Webforms).");
  }
  const hidden = {}, fields = [];
  let captcha = false;
  for (const m of code.matchAll(/<(input|textarea|select)\b[^>]*>/gi)) {
    const a = tagAttrs(m[0]);
    const name = String(a.name || "").slice(0, 80);
    if (!name) continue;
    const type = String(a.type || "text").toLowerCase();
    if (/captcha|enterdigest/i.test(name)) { captcha = true; continue; }
    // Zoho marks its own keys (xnQsjsdp, xmIwtLD, actionType, returnURL…) as text boxes with display:none
    const invisible = type === "hidden" || /display\s*:\s*none/i.test(a.style || "");
    if (m[1].toLowerCase() === "input" && invisible) hidden[name] = String(a.value ?? "").slice(0, 500);
    else if (!["submit", "reset", "button", "image"].includes(type) && name !== "aG9vbmV5cG90" && !fields.includes(name)) fields.push(name);
  }
  if (!Object.keys(hidden).some((k) => /^xnQsjsdp$|^xmIwtLD$/.test(k))) {
    throw new HttpError(400, "That code is missing Zoho's form keys. Copy the full \"Source code\", not the link or iframe.");
  }
  if (Object.keys(hidden).length > 40 || fields.length > 80) throw new HttpError(400, "That form has too many fields.");
  return { action: url.toString(), host: url.hostname, hidden, fields, captcha, connected_at: new Date().toISOString() };
}

/* ------------------------------------------------- editable page SEO */

const PAGE_KEYS = { "/": "home", "/fleet": "fleet", "/pricing": "pricing", "/offers": "offers", "/about": "about", "/contact": "contact", "/list-your-car": "list" };
let seoCache = { at: 0, rows: null };

async function pageSeo(env, key) {
  try {
    if (!seoCache.rows || Date.now() - seoCache.at > 30000) {
      const { results } = await env.DB.prepare("SELECT page, title, description FROM page_seo").all();
      seoCache = { at: Date.now(), rows: Object.fromEntries(results.map((r) => [r.page, r])) };
    }
  } catch (e) {
    return null; // table not created yet: use the built-in text
  }
  const r = seoCache.rows[key];
  return r && (r.title || r.description) ? r : null;
}

/** A site file; for the main pages, with the title and description set in the admin's SEO tab. */
async function staticPage(request, env, url) {
  const key = request.method === "GET" && PAGE_KEYS[url.pathname];
  const seo = key ? await pageSeo(env, key) : null;
  if (!seo) return env.ASSETS ? env.ASSETS.fetch(request) : serveSiteFile(request, env, url);
  const plain = new Request(request.url, { method: "GET" }); // no If-None-Match: the page text changes with the SEO settings
  const res = env.ASSETS ? await env.ASSETS.fetch(plain) : await serveSiteFile(plain, env, url);
  if (res.status !== 200 || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  const headers = new Headers(res.headers);
  headers.delete("etag");
  headers.set("cache-control", "no-cache");
  const set = (value) => ({ element(el) { el.setAttribute("content", value); } });
  let rw = new HTMLRewriter();
  if (seo.title) {
    rw = rw.on("title", { element(el) { el.setInnerContent(seo.title); } })
      .on('meta[property="og:title"]', set(seo.title)).on('meta[name="twitter:title"]', set(seo.title));
  }
  if (seo.description) {
    rw = rw.on('meta[name="description"]', set(seo.description))
      .on('meta[property="og:description"]', set(seo.description)).on('meta[name="twitter:description"]', set(seo.description));
  }
  return rw.transform(new Response(res.body, { status: 200, headers }));
}

async function notFound(env, url) {
  const res = await siteFile(env, url, "/404.html");
  return new Response(res.ok ? res.body : "Not found", { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
}

async function carPage(request, env, url, rawId) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  let id;
  try { id = decodeURIComponent(rawId); } catch { return notFound(env, url); }
  if (id !== id.toLowerCase()) return Response.redirect(new URL("/cars/" + encodeURIComponent(id.toLowerCase()) + url.search, url).toString(), 301);
  if (!/^[\w-]{1,60}$/.test(id)) return notFound(env, url);

  const [row, settings, tplRes] = await Promise.all([
    env.DB.prepare("SELECT * FROM cars WHERE id = ? AND active = 1").bind(id).first(),
    getSettings(env),
    siteFile(env, url, "/templates/car.html"),
  ]);
  if (!row) return notFound(env, url);
  if (!tplRes.ok) throw new Error("Car page template missing (run: npm run build)");
  const car = rowToCar(row);
  const canonical = SITE + "/cars/" + car.id;
  const offered = car.prices.filter((p) => p > 0);
  const low = Math.min(...offered), high = Math.max(...offered);
  const whatsapp = (settings.whatsapp || "917022083769").replace(/\D/g, "");
  const auto = carSeoDefaults(car);
  const title = car.seo.title || auto.title;
  const desc = car.seo.description || auto.description;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${car.name} — self-drive rental`,
    image: [shareImage(car, SITE)],
    description: desc,
    category: car.category,
    brand: { "@type": "Brand", name: "Miles4Hire" },
    offers: { "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: low, highPrice: high, offerCount: offered.length, availability: "https://schema.org/InStock", url: canonical },
  };
  const tokens = {
    TITLE: h(title),
    DESC: h(desc),
    URL: h(canonical),
    OGIMAGE: h(shareImage(car, SITE)),
    JSONLD: JSON.stringify(ld).replace(/</g, "\\u003c"),
    ID: h(car.id),
    NAME: h(car.name),
    ALT: h(car.seo.alt || auto.alt),
    CATEGORY: h(car.category),
    SEATS: h(car.seats),
    FUEL: h(car.fuel),
    TRANSMISSION: h(car.transmission),
    IMAGE: h(car.image || "/assets/img/hero-car.jpg"),
    BADGE: car.badge ? `<span class="${badgeClass(car.badge)}">${h(car.badge)}</span>` : "",
    P0: inr(car.prices[0]), P1: inr(car.prices[1]), P2: inr(car.prices[2]), P3: inr(car.prices[3]),
    P4: car.prices[4] ? inr(car.prices[4]) : "On request",
    WHATSAPP: h(whatsapp),
    WATEXT: h(encodeURIComponent(`Hi Miles4Hire, I'm interested in the ${car.name}. Is it available?`)),
    CARJSON: JSON.stringify(car).replace(/</g, "\\u003c"),
  };
  const html = (await tplRes.text()).replace(/%%([A-Z0-9]+)%%/g, (m, k) => (k in tokens ? String(tokens[k]) : m));
  return new Response(request.method === "HEAD" ? null : html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" },
  });
}

async function sitemap(env, url) {
  const { results } = await env.DB.prepare("SELECT id, updated_at FROM cars WHERE active = 1 ORDER BY sort_order, name").all();
  const urls = STATIC_PAGES.map((p) => `<url><loc>${h(SITE + p)}</loc></url>`)
    .concat(results.map((r) => `<url><loc>${h(SITE + "/cars/" + r.id)}</loc>${r.updated_at ? `<lastmod>${h(String(r.updated_at).slice(0, 10))}</lastmod>` : ""}</url>`));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}

function robots(url) {
  return new Response(`User-agent: *\nDisallow: /admin/\nDisallow: /api/\nDisallow: /templates/\n\nSitemap: ${SITE}/sitemap.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
