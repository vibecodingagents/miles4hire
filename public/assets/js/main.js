/* Miles4Hire — site behaviour (no dependencies).
 *
 * Cars and options come live from the admin panel (/api/cars, /api/settings). The
 * pages already contain the cards (baked in by scripts/build.py from cars.js), so the
 * site still works if the API is slow or unreachable.
 */
(function () {
  "use strict";

  var ROOT = document.body.getAttribute("data-root") || "";   // "/" on /cars/<id> pages
  var LIVE = /^https?:$/.test(location.protocol);
  var CONTACT = window.M4H_CONTACT || { whatsapp: "917022083769", email: "support@miles4hire.com" };
  var DURATIONS = [
    { key: "12h", short: "12H", label: "12 Hours", tiny: "12 HR" },
    { key: "24h", short: "24H", label: "24 Hours", tiny: "24 HR" },
    { key: "5d", short: "5 Days", label: "5 Days", tiny: "5 DAY" },
    { key: "10d", short: "10 Days", label: "10 Days", tiny: "10 DAY" },
    { key: "30d", short: "30 Days", label: "30 Days", tiny: "30 DAY" }
  ];
  var CARD_DURATIONS = DURATIONS.slice(0, 4);   // cards show 4 prices; 30 days lives on the car page, pricing tab and booking form

  /* Price for a custom number of days: the best per-day rate that applies (24h, 5-day, 10-day or 30-day plan). */
  function estimate(car, days) {
    var p = car.prices;
    days = Math.max(1, Math.min(90, Math.round(days) || 1));
    var rate = days >= 30 && p[4] ? p[4] / 30 : days >= 10 ? p[3] / 10 : days >= 5 ? p[2] / 5 : p[1];
    return Math.round((rate * days) / 10) * 10;
  }
  /* Exact plan price, or null when the 30-day price is "on request". */
  function planPrice(car, d) { var v = car.prices[d]; return v ? v : null; }

  /* ---------- Offers (managed in the admin panel) ---------- */
  var OFFERS = [];          // live offers: automatic ones + advertised codes
  var CODE_OFFER = null;    // the offer for the code the visitor entered / arrived with
  var PLAN_DAYS = [0.5, 1, 5, 10, 30];
  function offerApplies(o, car, days) {
    if (!o || !car) return false;
    if (o.scope === "category" && o.target !== car.category) return false;
    if (o.scope === "car" && o.target !== car.id) return false;
    return !o.minDays || days >= o.minDays;
  }
  function offerSaving(o, amount) {
    return o.kind === "flat" ? Math.min(o.value, amount) : Math.round((amount * o.value) / 100);
  }
  function offerHeadline(o) { return o.kind === "flat" ? inr(o.value) + " off" : o.value + "% off"; }
  function offerScope(o) {
    var where = o.scope === "category" ? "on " + o.target + (/s$/i.test(o.target) ? "" : "s") : o.scope === "car" ? "on the " + ((byId(o.target) || {}).name || o.target) : "on all cars";
    return where + (o.minDays ? " for rentals of " + o.minDays + "+ days" : "");
  }
  function offerEnds(o) {
    if (!o.endsOn) return "";
    return "Valid till " + new Date(o.endsOn + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  /* The biggest saving for this car, length and amount: automatic offers plus the code the visitor entered. */
  function bestOffer(car, days, amount) {
    var best = null, bestSave = 0;
    OFFERS.concat(CODE_OFFER ? [CODE_OFFER] : []).forEach(function (o) {
      if ((o.code && o !== CODE_OFFER) || !offerApplies(o, car, days)) return;
      var sv = offerSaving(o, amount);
      if (sv > bestSave) { best = o; bestSave = sv; }
    });
    return best;
  }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var inr = function (n) { return "₹" + Number(n).toLocaleString("en-IN"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); };
  var uniq = function (list) { var seen = {}; return list.filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; }); };
  function stored(k) { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function store(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  /* ---------- Data (built-in list first, then live data from the admin panel) ---------- */
  var CARS = (function () {
    var list = window.M4H_CARS || [];
    var order = window.M4H_FLEET_ORDER || [];
    var rank = function (c) { var i = order.indexOf(c.id); return i < 0 ? 999 : i; };
    return list.slice().sort(function (a, b) { return rank(a) - rank(b); });
  })();
  var SETTINGS = { categories: ["Hatchback", "Sedan", "SUV", "MPV", "MUV"], fuels: ["Petrol", "Diesel", "CNG"], transmissions: ["Manual", "Automatic"] };
  var PAGE_CAR = window.M4H_CAR || null;   // set on /cars/<id> pages
  if (PAGE_CAR && !CARS.some(function (c) { return c.id === PAGE_CAR.id; })) CARS.push(PAGE_CAR);

  var byId = function (id) { return CARS.filter(function (c) { return c.id === id; })[0]; };
  var categories = function () {
    var used = CARS.map(function (c) { return c.category; });
    return uniq(SETTINGS.categories.filter(function (c) { return used.indexOf(c) > -1; }).concat(used));
  };

  /* ---------- Analytics (no cookies, no personal data; campaign-aware) ---------- */
  var PAGE = (location.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/+$/, "") || "/").toLowerCase();

  function detectSource() {
    var p = new URLSearchParams(location.search);
    var s = p.get("utm_source"), c = p.get("utm_campaign");
    if (s) return s + (c ? " / " + c : "");
    if (p.get("gclid") || p.get("gbraid") || p.get("wbraid")) return "google / ads";
    if (p.get("fbclid")) return "facebook / click";
    var ref = "";
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) { /* ignore */ }
    if (!ref || ref === location.hostname.replace(/^www\./, "")) return "direct";
    var known = [[/google\./, "google / organic"], [/bing\.|duckduckgo|yahoo\./, "search / organic"], [/facebook\.|fb\.|messenger/, "facebook / social"],
      [/instagram\./, "instagram / social"], [/whatsapp|wa\.me/, "whatsapp / share"], [/t\.co$|twitter\.|x\.com/, "x / social"],
      [/youtube\.|youtu\.be/, "youtube / social"], [/linkedin\./, "linkedin / social"]];
    for (var i = 0; i < known.length; i++) if (known[i][0].test(ref)) return known[i][1];
    return "referral / " + ref;
  }
  var SOURCE = stored("m4h-src");
  var NEW_VISIT = !SOURCE;
  if (!SOURCE) { SOURCE = detectSource().toLowerCase().slice(0, 60); store("m4h-src", SOURCE); }

  function trackingAllowed() {
    if (!LIVE) return false;
    try { return localStorage.getItem("m4h-cookie") !== "declined"; } catch (e) { return true; }
  }
  function track(metric, item) {
    if (!trackingAllowed()) return;
    var body = JSON.stringify({ m: metric, i: item || "", s: SOURCE });
    try { if (navigator.sendBeacon && navigator.sendBeacon("/api/track", body)) return; } catch (e) { /* fall through */ }
    try { fetch("/api/track", { method: "POST", body: body, keepalive: true, headers: { "content-type": "text/plain" } }); } catch (e) { /* ignore */ }
  }
  var IS_404 = document.body.getAttribute("data-page") === "404";
  if (NEW_VISIT && !IS_404) track("session", PAGE);
  if (!IS_404) track("pageview", PAGE);
  if (PAGE_CAR) track("car_view", PAGE_CAR.id);

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href");
    if (/^https:\/\/wa\.me\//.test(href)) track("whatsapp", PAGE_CAR ? PAGE_CAR.id : PAGE);
    else if (/^tel:/.test(href)) track("call", PAGE_CAR ? PAGE_CAR.id : PAGE);
  });

  /* ---------- Card templates ---------- */
  var ICON = {
    arrow: '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    seats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.5c2 .2 3.4 1.6 4 4"/></svg>',
    fuel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M3 20h12M4 10h10M14 9l3 2v6.5a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };
  var badgeClass = function (b) {
    if (b === "Popular") return "badge badge--orange";
    if (b === "Adventure") return "badge badge--navy";
    return "badge";
  };
  var carUrl = function (car) { return ROOT + "cars/" + encodeURIComponent(car.id); };
  var carImg = function (car) { return car.image || ROOT + "assets/img/cars/" + car.id + ".webp"; };
  var media = function (car, extra) {
    return '<div class="car-card__media"><a href="' + carUrl(car) + '" tabindex="-1" aria-hidden="true"><img src="' + esc(carImg(car)) + '" alt="' + esc(car.name) +
      ' self-drive rental in Bangalore" loading="lazy" decoding="async" width="480" height="270"></a>' + (extra || "") + "</div>";
  };
  var nameLink = function (car) { return '<h3 class="car-card__name"><a href="' + carUrl(car) + '">' + esc(car.name) + "</a></h3>"; };
  var bookBtn = function (car, label) {
    return '<button type="button" class="btn btn--gold btn--block" data-book="' + esc(car.id) + '">' + label + " " + ICON.arrow + "</button>";
  };
  var dotSpecs = function (car) {
    return '<div class="specs"><span>' + esc(car.seats) + ' Seats</span><i class="dot"></i><span>' + esc(car.fuel) + '</span><i class="dot"></i><span>' + esc(car.transmission) + "</span></div>";
  };
  var iconSpecs = function (car) {
    return '<div class="specs specs--icons"><span>' + ICON.seats + esc(car.seats) + " seats</span><span>" + ICON.fuel + esc(car.fuel) + "</span><span>" + ICON.gear + esc(car.transmission) + "</span></div>";
  };
  var tag = function (car, right) { return '<span class="tag' + (right ? " tag--right" : "") + '">' + esc(car.category) + "</span>"; };

  function homeCard(car) {
    var p = car.prices;
    return '<article class="car-card reveal" data-category="' + esc(car.category) + '">' + media(car, tag(car)) +
      '<div class="car-card__body">' + nameLink(car) + dotSpecs(car) +
      '<div class="price-box">' +
      "<div><small>12 Hours</small><strong>" + inr(p[0]) + "</strong></div>" +
      '<div class="is-hl"><small>24 Hours</small><strong>' + inr(p[1]) + "</strong></div>" +
      "<div><small>5 Days</small><strong>" + inr(p[2]) + "</strong></div>" +
      "<div><small>10 Days</small><strong>" + inr(p[3]) + "</strong></div>" +
      "</div>" + bookBtn(car, "Book Now") + "</div></article>";
  }
  function fleetCard(car) {
    var p = car.prices;
    var badge = car.badge ? '<span class="' + badgeClass(car.badge) + '">' + esc(car.badge) + "</span>" : "";
    var cells = CARD_DURATIONS.map(function (d, i) {
      return '<div class="' + (i === 1 ? "is-hl" : "") + '"><strong>' + inr(p[i]) + "</strong><small>" + d.short + "</small></div>";
    }).join("");
    return '<article class="car-card car-card--fleet reveal" data-id="' + esc(car.id) + '" data-category="' + esc(car.category) + '">' +
      media(car, badge + tag(car, true)) +
      '<div class="car-card__body">' + nameLink(car) + iconSpecs(car) +
      '<div class="price-strip">' + cells + "</div>" + bookBtn(car, "Book Now") + "</div></article>";
  }
  function pricingCard(car, d) {
    var p = car.prices;
    var cells = CARD_DURATIONS.map(function (x, i) { return "<div><small>" + x.tiny + "</small><strong>" + inr(p[i]) + "</strong></div>"; }).join("");
    var big = planPrice(car, d) ? inr(p[d]) : "On request";
    var bigLabel = planPrice(car, d) ? DURATIONS[d].label : DURATIONS[d].label + " · about " + inr(estimate(car, 30));
    return '<article class="car-card car-card--pricing reveal" data-category="' + esc(car.category) + '">' + media(car, tag(car)) +
      '<div class="car-card__body"><div class="car-card__head">' + nameLink(car) +
      '<div class="big-price"><strong>' + big + "</strong><small>" + bigLabel + "</small></div></div>" +
      dotSpecs(car) + '<div class="price-strip">' + cells + "</div>" + bookBtn(car, "Book This Car") + "</div></article>";
  }

  /* ---------- Home ---------- */
  var homeGrid = $("#home-cars");
  function renderHome() { if (homeGrid) { homeGrid.innerHTML = CARS.map(homeCard).join(""); revealAll(homeGrid); } }

  /* ---------- Fleet ---------- */
  var picksGrid = $("#fleet-picks");
  var fleetGrid = $("#fleet-cars");
  var fState = { cat: "All", trans: "", fuel: "", seats: "" };
  if (fleetGrid) {
    var qType = new URLSearchParams(location.search).get("type");
    if (qType) fState.cat = qType;
  }
  function matchesFleet(car) {
    var trans = String(car.transmission), fuel = String(car.fuel);
    return (fState.cat === "All" || car.category === fState.cat) &&
      (!fState.trans || trans.indexOf(fState.trans) > -1 || (fState.trans === "Automatic" && /auto/i.test(trans))) &&
      (!fState.fuel || fuel.indexOf(fState.fuel) > -1) &&
      (!fState.seats || Number(car.seats) >= Number(fState.seats));
  }
  function fillSelect(sel, values) {
    var cur = sel.value;
    sel.innerHTML = '<option value="">Any</option>' + values.map(function (v) { return "<option>" + esc(v) + "</option>"; }).join("");
    sel.value = values.indexOf(cur) > -1 ? cur : "";
  }
  function renderFleet() {
    if (picksGrid) {
      var picks = CARS.filter(function (c) { return c.pick; });
      picksGrid.innerHTML = picks.map(fleetCard).join("");
      var picksSection = picksGrid.closest("section");
      if (picksSection) picksSection.hidden = !picks.length;
      revealAll(picksGrid);
    }
    if (!fleetGrid) return;
    var cats = categories();
    if (fState.cat !== "All" && cats.indexOf(fState.cat) < 0) fState.cat = "All";
    $(".cat-tabs").innerHTML = ["All"].concat(cats).map(function (c) {
      return '<button type="button" class="cat-tab" role="tab" data-cat="' + esc(c) + '" aria-selected="false">' + esc(c) + "</button>";
    }).join("");
    var simple = function (list) { return list.filter(function (v) { return v.indexOf("/") < 0; }); };
    fillSelect($("#f-trans"), uniq(simple(SETTINGS.transmissions).concat(["Manual", "Automatic"])));
    fillSelect($("#f-fuel"), simple(SETTINGS.fuels));
    fState.trans = $("#f-trans").value; fState.fuel = $("#f-fuel").value;
    fleetGrid.innerHTML = CARS.map(fleetCard).join("");
    applyFleet();
    revealAll(fleetGrid);
  }
  function applyFleet() {
    var shown = 0;
    $$(".car-card", fleetGrid).forEach(function (el) {
      var car = byId(el.getAttribute("data-id"));
      var ok = !!car && matchesFleet(car);
      el.hidden = !ok;
      if (ok) shown++;
    });
    $("#fleet-count").textContent = shown;
    $("#fleet-empty").style.display = shown ? "none" : "block";
    $$(".cat-tab").forEach(function (t) {
      var on = t.getAttribute("data-cat") === fState.cat;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    var n = [fState.trans, fState.fuel, fState.seats].filter(Boolean).length;
    var cnt = $("#filter-count");
    if (cnt) { cnt.textContent = n; cnt.hidden = !n; }
  }
  if (fleetGrid) {
    document.addEventListener("click", function (e) {
      var t = e.target.closest(".cat-tab");
      if (t) { fState.cat = t.getAttribute("data-cat"); applyFleet(); }
    });
    $("#filters-toggle").addEventListener("click", function () {
      var open = $("#filter-panel").classList.toggle("is-open");
      this.setAttribute("aria-expanded", open ? "true" : "false");
    });
    ["trans", "fuel", "seats"].forEach(function (k) {
      $("#f-" + k).addEventListener("change", function () { fState[k] = this.value; applyFleet(); });
    });
    $("#f-reset").addEventListener("click", function () {
      fState.trans = fState.fuel = fState.seats = "";
      ["trans", "fuel", "seats"].forEach(function (k) { $("#f-" + k).value = ""; });
      applyFleet();
    });
  }

  /* ---------- Pricing ---------- */
  var priceGrid = $("#pricing-cars");
  var pState = { d: 1, cat: "All" };
  function renderPricing() {
    if (!priceGrid) return;
    var cats = categories();
    if (pState.cat !== "All" && cats.indexOf(pState.cat) < 0) pState.cat = "All";
    $(".chip-row").innerHTML = ["All"].concat(cats).map(function (c) {
      var on = c === pState.cat;
      return '<button type="button" class="chip' + (on ? " is-active" : "") + '" data-cat="' + esc(c) + '" aria-pressed="' + on + '">' + esc(c) + "</button>";
    }).join("");
    priceGrid.innerHTML = CARS.filter(function (c) { return pState.cat === "All" || c.category === pState.cat; })
      .map(function (c) { return pricingCard(c, pState.d); }).join("");
    revealAll(priceGrid);
  }
  if (priceGrid) {
    document.addEventListener("click", function (e) {
      var b = e.target.closest(".duration-tab");
      if (b) {
        pState.d = Number(b.getAttribute("data-d"));
        $$(".duration-tab").forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        renderPricing();
      }
      var chip = e.target.closest(".chip");
      if (chip) { pState.cat = chip.getAttribute("data-cat"); renderPricing(); }
    });
  }

  /* ---------- Car page: plan picker + similar cars ---------- */
  var plan = 1;   // 0-4, or "custom"
  var cdInput = $("#cd-days");
  function customDays() { return Math.max(1, Math.min(90, parseInt(cdInput && cdInput.value, 10) || 1)); }
  function updateCustom() {
    if (!cdInput || !PAGE_CAR) return;
    var days = customDays();
    $("#cd-price").textContent = "≈ " + inr(estimate(PAGE_CAR, days)) + " for " + days + (days === 1 ? " day" : " days");
  }
  $$(".plan").forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.getAttribute("data-plan");
      plan = v === "custom" ? "custom" : Number(v);
      $$(".plan").forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      var box = $("#custom-days");
      if (box) box.hidden = plan !== "custom";
      if (plan === "custom") { updateCustom(); cdInput.focus(); }
    });
  });
  if (cdInput) {
    cdInput.addEventListener("input", updateCustom);
    cdInput.addEventListener("change", function () { cdInput.value = customDays(); updateCustom(); });
    $$("[data-step]").forEach(function (b) {
      b.addEventListener("click", function () { cdInput.value = Math.max(1, Math.min(90, customDays() + Number(b.getAttribute("data-step")))); updateCustom(); });
    });
  }
  var similarGrid = $("#similar-cars");
  function renderSimilar() {
    if (!similarGrid || !PAGE_CAR) return;
    var others = CARS.filter(function (c) { return c.id !== PAGE_CAR.id; });
    var same = others.filter(function (c) { return c.category === PAGE_CAR.category; });
    var rest = others.filter(function (c) { return c.category !== PAGE_CAR.category; })
      .sort(function (a, b) { return Math.abs(a.prices[1] - PAGE_CAR.prices[1]) - Math.abs(b.prices[1] - PAGE_CAR.prices[1]); });
    similarGrid.innerHTML = same.concat(rest).slice(0, 3).map(fleetCard).join("");
    revealAll(similarGrid);
  }

  function renderAll() {
    renderHome(); renderFleet(); renderPricing(); renderSimilar();
    var sel = $("#b-car");
    if (sel) sel.innerHTML = "";   // rebuilt from the latest list next time the form opens
    $$('a[href^="https://wa.me/"]').forEach(function (a) {
      a.setAttribute("href", a.getAttribute("href").replace(/^https:\/\/wa\.me\/\d+/, "https://wa.me/" + CONTACT.whatsapp));
    });
  }

  /* ---------- Header: scroll shadow + mobile menu ---------- */
  var header = $(".site-header");
  var onScroll = function () { if (header) header.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var toggle = $(".menu-toggle");
  if (toggle) {
    var setNav = function (open) {
      document.body.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    toggle.addEventListener("click", function () { setNav(!document.body.classList.contains("nav-open")); });
    $$(".mobile-nav a, .mobile-nav button").forEach(function (a) { a.addEventListener("click", function () { setNav(false); }); });
    window.addEventListener("resize", function () { if (window.innerWidth > 960) setNav(false); });
  }

  /* ---------- Toast ---------- */
  var toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add("is-shown");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove("is-shown"); }, 3600);
  }
  $$("[data-signin]").forEach(function (b) {
    b.addEventListener("click", function () { toast("Online accounts are coming soon. Book now and we'll confirm on WhatsApp."); });
  });

  /* ---------- Booking modal (sends a ready-made WhatsApp message) ---------- */
  var modal = $("#book-modal");
  var lastFocus = null;

  function bookingPlan() {
    var v = $("#b-duration").value;
    var custom = v === "custom";
    var days = Math.max(1, Math.min(90, parseInt($("#b-days").value, 10) || 1));
    return { custom: custom, d: custom ? null : Number(v), days: days };
  }
  /* Price for the chosen car + plan, with the best offer applied. */
  function quote(car, pl) {
    var days = pl.custom ? pl.days : PLAN_DAYS[pl.d];
    var label = pl.custom ? pl.days + (pl.days === 1 ? " day" : " days") + " (custom)" : DURATIONS[pl.d].label;
    var exact = pl.custom ? null : planPrice(car, pl.d);
    var base = exact || estimate(car, pl.custom ? pl.days : 30);
    var offer = bestOffer(car, days, base);
    var saving = offer ? offerSaving(offer, base) : 0;
    var total = base - saving;
    return { base: base, total: total, saving: saving, offer: offer, exact: !!exact, label: label, days: days,
      text: (exact ? "" : "≈ ") + inr(total) };
  }
  function updateQuote() {
    var car = byId($("#b-car").value);
    var pl = bookingPlan();
    $("#b-days-wrap").hidden = !pl.custom;
    var q = car ? quote(car, pl) : null;
    var priceEl = $("#b-price");
    priceEl.textContent = q ? q.text : "—";
    if (q && q.saving) {
      var was = document.createElement("s");
      was.textContent = inr(q.base);
      priceEl.insertBefore(was, priceEl.firstChild);
    }
    $("#b-price-label").textContent = q && !q.exact ? "Estimated total — we'll confirm on WhatsApp" : "Estimated total (incl. GST)";
    var msg = $("#b-offer");
    var typed = $("#b-code").value.trim().toUpperCase();
    msg.className = "offer-msg";
    if (q && q.offer) {
      msg.textContent = q.offer.title + ": " + offerHeadline(q.offer) + " — you save " + inr(q.saving) + (q.offer.code ? " (code " + q.offer.code + ")" : " (applied automatically)");
      msg.classList.add("is-ok");
    } else if (typed && CODE_OFFER && CODE_OFFER.code === typed) {
      msg.textContent = "Code " + typed + " is valid " + offerScope(CODE_OFFER) + ", but not for this car or length.";
      msg.classList.add("is-warn");
    } else if (typed && codeChecked === typed) {
      msg.textContent = "Sorry, " + typed + " isn't a valid offer code right now.";
      msg.classList.add("is-warn");
    } else msg.textContent = "";
  }
  function openBooking(carId, duration) {
    if (!modal) return;
    var sel = $("#b-car");
    if (!sel.options.length) {
      sel.innerHTML = CARS.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + " · " + esc(c.category) + "</option>"; }).join("");
    }
    if (carId && byId(carId)) sel.value = carId;
    if (duration === "custom") { $("#b-duration").value = "custom"; $("#b-days").value = customDays(); }
    else if (duration != null) $("#b-duration").value = String(duration);
    var s = stored("m4h-start");
    if (s) $("#b-start").value = s;
    var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    $("#b-start").min = today.toISOString().slice(0, 10);
    updateQuote();
    lastFocus = document.activeElement;
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    setTimeout(function () { sel.focus(); }, 30);
    track("book_open", sel.value);
  }
  function closeBooking() {
    if (!modal) return;
    modal.classList.remove("is-open");
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-book]");
    if (b) { e.preventDefault(); openBooking(b.getAttribute("data-book"), b.hasAttribute("data-use-plan") ? plan : null); }
    if (e.target.closest("[data-close]")) closeBooking();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modal && modal.classList.contains("is-open")) closeBooking();
  });
  if (modal) {
    $("#b-car").addEventListener("change", updateQuote);
    $("#b-duration").addEventListener("change", function () {
      updateQuote();
      if (this.value === "custom") $("#b-days").focus();
    });
    $("#b-days").addEventListener("input", updateQuote);
    $("#book-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!this.reportValidity()) return;
      var car = byId($("#b-car").value);
      var q = quote(car, bookingPlan());
      var lines = [
        "Hi Miles4Hire, I'd like to book a car.",
        "Car: " + car.name + " (" + car.category + ")",
        "Duration: " + q.label + " — " + (q.exact ? inr(q.base) : "approx. " + inr(q.base) + " (please confirm)"),
        "Pick-up date: " + $("#b-start").value + " at " + $("#b-time").value,
        "Pick-up: " + $("#b-pickup").value,
        "Name: " + $("#b-name").value.trim(),
        "Phone: " + $("#b-phone").value.trim()
      ];
      if (q.offer) {
        lines.splice(3, 0, "Offer: " + q.offer.title + (q.offer.code ? " (code " + q.offer.code + ")" : "") + " — save " + inr(q.saving),
          "Price after offer: " + (q.exact ? "" : "approx. ") + inr(q.total));
        track("offer_used", q.offer.id);
      }
      if (SOURCE && SOURCE !== "direct") lines.push("Ref: " + SOURCE);
      track("book_send", car.id);
      window.open("https://wa.me/" + CONTACT.whatsapp + "?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
      closeBooking();
      toast("Opening WhatsApp with your booking details…");
    });
  }

  /* ---------- Home search ---------- */
  var search = $("#hero-search");
  if (search) {
    var start = $("#s-start"), end = $("#s-end");
    var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    start.min = end.min = t.toISOString().slice(0, 10);
    start.addEventListener("change", function () { end.min = start.value; if (end.value && end.value < start.value) end.value = start.value; });
    search.addEventListener("submit", function (e) {
      e.preventDefault();
      if (start.value) store("m4h-start", start.value);
      if (end.value) store("m4h-end", end.value);
      location.href = ROOT + "fleet.html";
    });
  }

  /* ---------- FAQ accordion ---------- */
  $$(".faq-q").forEach(function (q) {
    q.addEventListener("click", function () {
      var item = q.closest(".faq-item");
      var open = !item.classList.contains("is-open");
      item.classList.toggle("is-open", open);
      q.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });

  /* ---------- Contact form (WhatsApp, or email fallback) ---------- */
  var cform = $("#contact-form");
  if (cform) {
    cform.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!cform.reportValidity()) return;
      var f = function (id) { return $("#" + id).value.trim(); };
      var body = "Name: " + f("c-name") + "\nEmail: " + f("c-email") + "\nPhone: " + (f("c-phone") || "-") + "\nTopic: " + f("c-topic") + "\n\n" + f("c-message");
      var via = (e.submitter && e.submitter.getAttribute("data-via")) || "whatsapp";
      track("contact_send", via);
      if (via === "email") {
        location.href = "mailto:" + CONTACT.email + "?subject=" + encodeURIComponent("Miles4Hire enquiry: " + f("c-topic")) + "&body=" + encodeURIComponent(body);
      } else {
        window.open("https://wa.me/" + CONTACT.whatsapp + "?text=" + encodeURIComponent("Hi Miles4Hire!\n" + body), "_blank", "noopener");
      }
      $("#form-success").classList.add("is-shown");
      cform.reset();
    });
  }

  /* ---------- Cookie consent ---------- */
  var cookie = $("#cookie");
  if (cookie) {
    var choice = "";
    try { choice = localStorage.getItem("m4h-cookie") || ""; } catch (e) { /* ignore */ }
    if (!choice) setTimeout(function () { cookie.classList.add("is-shown"); }, 600);
    $$("[data-cookie]", cookie).forEach(function (b) {
      b.addEventListener("click", function () {
        try { localStorage.setItem("m4h-cookie", b.getAttribute("data-cookie")); } catch (e) { /* ignore */ }
        cookie.classList.remove("is-shown");
      });
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -40px 0px", threshold: 0.05 }) : null;
  function revealAll(root) {
    $$(".reveal:not(.is-visible)", root).forEach(function (el) { if (io) io.observe(el); else el.classList.add("is-visible"); });
    /* Safety net: never leave content hidden (e.g. in previews where scrolling isn't observed). */
    setTimeout(function () { $$(".reveal:not(.is-visible)", root).forEach(function (el) { el.classList.add("is-visible"); }); }, 2500);
  }

  /* ---------- Offer code field ---------- */
  var codeChecked = "";
  function checkCode(code, then) {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
    if (!code) { CODE_OFFER = null; codeChecked = ""; store("m4h-offer", ""); if (then) then(); return; }
    if (!LIVE || !window.fetch) { if (then) then(); return; }
    fetch("/api/offers?code=" + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (data) {
      codeChecked = code;
      CODE_OFFER = data.match || null;
      store("m4h-offer", CODE_OFFER ? code : "");
    }).catch(function () { /* offline: ignore */ }).then(function () { if (then) then(); });
  }
  if (modal) {
    var codeInput = $("#b-code");
    $("#b-code-apply").addEventListener("click", function () { checkCode(codeInput.value, updateQuote); });
    codeInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); checkCode(codeInput.value, updateQuote); } });
    codeInput.addEventListener("input", function () { if (!codeInput.value.trim()) { CODE_OFFER = null; codeChecked = ""; updateQuote(); } });
  }

  /* ---------- Offer banner, car-page offers, Offers page ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function renderOfferBar() {
    var bar = $("#offer-bar");
    if (!bar) return;
    var list = OFFERS.filter(function (o) { return o.banner; });
    var dismissed = stored("m4h-bar-closed");
    if (!list.length || dismissed === list.map(function (o) { return o.id; }).join(",")) { bar.hidden = true; return; }
    var o = list[0];
    bar.innerHTML = "";
    var inner = el("div", "container offer-bar__inner");
    var txt = el("p", "offer-bar__text");
    txt.appendChild(el("strong", null, o.title));
    txt.appendChild(document.createTextNode(" · " + offerHeadline(o) + " " + offerScope(o) + (o.code ? " · Use code " : "")));
    if (o.code) txt.appendChild(el("b", "offer-code", o.code));
    var link = el("a", "offer-bar__link", list.length > 1 ? "See all " + list.length + " offers" : "View offer");
    link.href = ROOT + "offers.html";
    var close = el("button", "offer-bar__close", "×");
    close.type = "button"; close.setAttribute("aria-label", "Hide offers banner");
    close.addEventListener("click", function () { store("m4h-bar-closed", list.map(function (x) { return x.id; }).join(",")); bar.hidden = true; });
    inner.appendChild(txt); inner.appendChild(link); inner.appendChild(close);
    bar.appendChild(inner);
    bar.hidden = false;
  }
  function renderCarOffers() {
    var box = $("#car-offers");
    if (!box || !PAGE_CAR) return;
    var list = OFFERS.concat(CODE_OFFER && OFFERS.indexOf(CODE_OFFER) < 0 ? [CODE_OFFER] : []).filter(function (o) {
      return (o.scope === "all" || (o.scope === "category" && o.target === PAGE_CAR.category) || (o.scope === "car" && o.target === PAGE_CAR.id));
    });
    box.innerHTML = "";
    list.forEach(function (o) {
      var row = el("div", "car-offer");
      row.appendChild(el("span", "car-offer__tag", offerHeadline(o)));
      var t = el("div", "car-offer__text");
      t.appendChild(el("strong", null, o.title));
      t.appendChild(el("span", null, (o.details ? o.details + " · " : "") + (o.minDays ? "On rentals of " + o.minDays + "+ days. " : "") + (o.code ? "Code " + o.code + ". " : "Applied automatically. ") + offerEnds(o)));
      row.appendChild(t);
      box.appendChild(row);
    });
    box.hidden = !list.length;
  }
  function renderOffersPage() {
    var grid = $("#offers-list");
    if (!grid) return;
    var list = OFFERS.filter(function (o) { return o.banner || !o.code; });
    grid.innerHTML = "";
    if (!list.length) {
      grid.appendChild(el("p", "offers-empty", "No offers running right now — check back soon, or message us on WhatsApp for the best price on longer rentals."));
      return;
    }
    list.forEach(function (o) {
      var card = el("article", "offer-card");
      card.appendChild(el("div", "offer-card__value", offerHeadline(o).toUpperCase()));
      card.appendChild(el("h2", "offer-card__title", o.title));
      if (o.details) card.appendChild(el("p", "offer-card__details", o.details));
      card.appendChild(el("p", "offer-card__terms", offerScope(o).replace(/^./, function (c) { return c.toUpperCase(); }) + "." + (offerEnds(o) ? " " + offerEnds(o) + "." : "")));
      var foot = el("div", "offer-card__foot");
      if (o.code) {
        var code = el("button", "offer-code offer-code--btn", o.code);
        code.type = "button"; code.title = "Copy code";
        code.addEventListener("click", function () {
          if (navigator.clipboard) navigator.clipboard.writeText(o.code).then(function () { toast("Code " + o.code + " copied."); }, function () {});
        });
        foot.appendChild(code);
      } else foot.appendChild(el("span", "offer-card__auto", "Applied automatically"));
      var book = el("button", "btn btn--gold", "Book with this offer");
      book.type = "button";
      book.setAttribute("data-book", o.scope === "car" ? o.target : "");
      book.setAttribute("data-offer-code", o.code || "");
      foot.appendChild(book);
      card.appendChild(foot);
      grid.appendChild(card);
    });
  }
  function renderOffers() { renderOfferBar(); renderCarOffers(); renderOffersPage(); if (modal && modal.classList.contains("is-open")) updateQuote(); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-offer-code]");
    if (!b || !modal) return;
    var code = b.getAttribute("data-offer-code");
    $("#b-code").value = code;
    if (code) checkCode(code, updateQuote);
  });

  /* ---------- First paint with built-in data, then refresh from the admin panel ---------- */
  renderFleet();
  renderSimilar();
  revealAll(document);

  var startCode = (new URLSearchParams(location.search).get("offer") || stored("m4h-offer") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  if (startCode && modal) $("#b-code").value = startCode;
  if (LIVE && window.fetch) {
    fetch("/api/offers" + (startCode ? "?code=" + encodeURIComponent(startCode) : ""), { headers: { accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        OFFERS = data.offers || [];
        if (startCode) { codeChecked = startCode; CODE_OFFER = data.match || null; store("m4h-offer", CODE_OFFER ? startCode : ""); }
        renderOffers();
      }).catch(function () { var g = $("#offers-empty"); if (g) g.textContent = "Offers couldn't be loaded. Please refresh, or ask us on WhatsApp."; });
    var getJSON = function (u) { return fetch(u, { headers: { accept: "application/json" } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    Promise.all([getJSON("/api/cars"), getJSON("/api/settings")]).then(function (res) {
      var cars = res[0] && res[0].cars, s = res[1] || {};
      if (!cars || !cars.length) return;
      CARS = cars;
      ["categories", "fuels", "transmissions"].forEach(function (k) { if (s[k] && s[k].length) SETTINGS[k] = s[k]; });
      if (s.whatsapp) CONTACT.whatsapp = s.whatsapp;
      if (PAGE_CAR) PAGE_CAR = byId(PAGE_CAR.id) || PAGE_CAR;
      renderAll();
      renderOffers();
    }).catch(function () { /* keep the built-in list */ });
  }

  var yr = $("#year");
  if (yr) yr.textContent = new Date().getFullYear();
})();
