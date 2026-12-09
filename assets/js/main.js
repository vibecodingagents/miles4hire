/* Miles4Hire — site behaviour (no dependencies). */
(function () {
  "use strict";

  var CARS = window.M4H_CARS || [];
  var ORDER = window.M4H_FLEET_ORDER || CARS.map(function (c) { return c.id; });
  var CONTACT = window.M4H_CONTACT || {};
  var DURATIONS = [
    { key: "12h", short: "12H", label: "12 Hours", tiny: "12 HR" },
    { key: "24h", short: "24H", label: "24 Hours", tiny: "24 HR" },
    { key: "5d", short: "5 Days", label: "5 Days", tiny: "5 DAY" },
    { key: "10d", short: "10 Days", label: "10 Days", tiny: "10 DAY" }
  ];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var byId = function (id) { return CARS.filter(function (c) { return c.id === id; })[0]; };
  var ordered = function () { return ORDER.map(byId).filter(Boolean); };
  var inr = function (n) { return "₹" + Number(n).toLocaleString("en-IN"); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); };

  var ICON = {
    arrow: '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    seats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.5c2 .2 3.4 1.6 4 4"/></svg>',
    fuel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M3 20h12M4 10h10M14 9l3 2v6.5a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };

  var badgeClass = function (b) {
    if (!b) return "";
    if (b === "Popular") return "badge badge--orange";
    if (b === "Adventure") return "badge badge--navy";
    return "badge";
  };
  var media = function (car, extra) {
    return '<div class="car-card__media"><img src="assets/img/cars/' + car.id + '.webp" alt="' + esc(car.name) + ' self-drive rental in Bangalore" loading="lazy" decoding="async" width="480" height="270">' + (extra || "") + "</div>";
  };
  var bookBtn = function (car, label, extraClass) {
    return '<button type="button" class="btn btn--gold btn--block ' + (extraClass || "") + '" data-book="' + car.id + '">' + label + " " + ICON.arrow + "</button>";
  };
  var dotSpecs = function (car) {
    return '<div class="specs"><span>' + car.seats + ' Seats</span><i class="dot"></i><span>' + esc(car.fuel) + '</span><i class="dot"></i><span>' + esc(car.transmission) + "</span></div>";
  };
  var iconSpecs = function (car) {
    return '<div class="specs specs--icons"><span>' + ICON.seats + car.seats + " seats</span><span>" + ICON.fuel + esc(car.fuel) + "</span><span>" + ICON.gear + esc(car.transmission) + "</span></div>";
  };

  /* Home card: 2x2 price box */
  function homeCard(car) {
    var p = car.prices;
    return '<article class="car-card reveal" data-category="' + car.category + '">' +
      media(car, '<span class="tag">' + car.category + "</span>") +
      '<div class="car-card__body"><h3 class="car-card__name">' + esc(car.name) + "</h3>" + dotSpecs(car) +
      '<div class="price-box">' +
      "<div><small>12 Hours</small><strong>" + inr(p[0]) + "</strong></div>" +
      '<div class="is-hl"><small>24 Hours</small><strong>' + inr(p[1]) + "</strong></div>" +
      "<div><small>5 Days</small><strong>" + inr(p[2]) + "</strong></div>" +
      "<div><small>10 Days</small><strong>" + inr(p[3]) + "</strong></div>" +
      "</div>" + bookBtn(car, "Book Now") + "</div></article>";
  }

  /* Fleet card: badge + category tag + 4-cell strip */
  function fleetCard(car) {
    var p = car.prices;
    var badge = car.badge ? '<span class="' + badgeClass(car.badge) + '">' + car.badge + "</span>" : "";
    var cells = DURATIONS.map(function (d, i) {
      return '<div class="' + (i === 1 ? "is-hl" : "") + '"><strong>' + inr(p[i]) + "</strong><small>" + d.short + "</small></div>";
    }).join("");
    return '<article class="car-card car-card--fleet reveal" data-id="' + car.id + '" data-category="' + car.category + '">' +
      media(car, badge + '<span class="tag tag--right">' + car.category + "</span>") +
      '<div class="car-card__body"><h3 class="car-card__name">' + esc(car.name) + "</h3>" + iconSpecs(car) +
      '<div class="price-strip">' + cells + "</div>" + bookBtn(car, "Book Now") + "</div></article>";
  }

  /* Pricing card: big price follows the selected duration */
  function pricingCard(car, dIndex) {
    var p = car.prices;
    var cells = DURATIONS.map(function (d, i) {
      return "<div><small>" + d.tiny + "</small><strong>" + inr(p[i]) + "</strong></div>";
    }).join("");
    return '<article class="car-card car-card--pricing reveal" data-category="' + car.category + '">' +
      media(car, '<span class="tag">' + car.category + "</span>") +
      '<div class="car-card__body"><div class="car-card__head"><h3 class="car-card__name">' + esc(car.name) + '</h3>' +
      '<div class="big-price"><strong>' + inr(p[dIndex]) + "</strong><small>" + DURATIONS[dIndex].label + "</small></div></div>" +
      dotSpecs(car) + '<div class="price-strip">' + cells + "</div>" + bookBtn(car, "Book This Car") + "</div></article>";
  }

  /* ---------- Render: home ---------- */
  var homeGrid = $("#home-cars");
  if (homeGrid) homeGrid.innerHTML = CARS.map(homeCard).join("");

  /* ---------- Render: fleet ---------- */
  var picksGrid = $("#fleet-picks");
  var fleetGrid = $("#fleet-cars");
  if (picksGrid) {
    picksGrid.innerHTML = ["thar", "xuv700", "innova-crysta"].map(byId).filter(Boolean).map(fleetCard).join("");
  }
  if (fleetGrid) {
    fleetGrid.innerHTML = ordered().map(fleetCard).join("");
    var state = { cat: "All", trans: "", fuel: "", seats: "" };
    var params = new URLSearchParams(location.search);
    if (params.get("type")) state.cat = params.get("type");

    var applyFleet = function () {
      var shown = 0;
      $$(".car-card", fleetGrid).forEach(function (el) {
        var car = byId(el.getAttribute("data-id"));
        var ok = (state.cat === "All" || car.category === state.cat) &&
          (!state.trans || car.transmission.indexOf(state.trans) > -1 || (state.trans === "Automatic" && car.transmission.indexOf("Auto") > -1)) &&
          (!state.fuel || car.fuel.indexOf(state.fuel) > -1) &&
          (!state.seats || car.seats >= Number(state.seats));
        el.hidden = !ok;
        if (ok) shown++;
      });
      $("#fleet-count").textContent = shown;
      $("#fleet-empty").style.display = shown ? "none" : "block";
      $$(".cat-tab").forEach(function (t) {
        var on = t.getAttribute("data-cat") === state.cat;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      var n = [state.trans, state.fuel, state.seats].filter(Boolean).length;
      var cnt = $("#filter-count");
      cnt.textContent = n; cnt.hidden = !n;
    };
    $$(".cat-tab").forEach(function (t) {
      t.addEventListener("click", function () { state.cat = t.getAttribute("data-cat"); applyFleet(); });
    });
    $("#filters-toggle").addEventListener("click", function () {
      var panel = $("#filter-panel");
      var open = panel.classList.toggle("is-open");
      this.setAttribute("aria-expanded", open ? "true" : "false");
    });
    ["trans", "fuel", "seats"].forEach(function (k) {
      $("#f-" + k).addEventListener("change", function () { state[k] = this.value; applyFleet(); });
    });
    $("#f-reset").addEventListener("click", function () {
      state.trans = state.fuel = state.seats = "";
      ["trans", "fuel", "seats"].forEach(function (k) { $("#f-" + k).value = ""; });
      applyFleet();
    });
    applyFleet();
  }

  /* ---------- Render: pricing ---------- */
  var priceGrid = $("#pricing-cars");
  if (priceGrid) {
    var pState = { d: 1, cat: "All" };
    var renderPricing = function () {
      priceGrid.innerHTML = ordered().filter(function (c) { return pState.cat === "All" || c.category === pState.cat; })
        .map(function (c) { return pricingCard(c, pState.d); }).join("");
      revealAll(priceGrid);
    };
    $$(".duration-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        pState.d = Number(b.getAttribute("data-d"));
        $$(".duration-tab").forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        renderPricing();
      });
    });
    $$(".chip").forEach(function (b) {
      b.addEventListener("click", function () {
        pState.cat = b.getAttribute("data-cat");
        $$(".chip").forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        renderPricing();
      });
    });
    renderPricing();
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
  function stored(k) { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function store(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  function updateQuote() {
    var car = byId($("#b-car").value);
    var d = Number($("#b-duration").value);
    $("#b-price").textContent = car ? inr(car.prices[d]) : "—";
  }
  function openBooking(carId) {
    if (!modal) return;
    var sel = $("#b-car");
    if (!sel.options.length) {
      sel.innerHTML = ordered().map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + " · " + c.category + "</option>"; }).join("");
    }
    if (carId && byId(carId)) sel.value = carId;
    var s = stored("m4h-start");
    if (s) $("#b-start").value = s;
    var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    $("#b-start").min = today.toISOString().slice(0, 10);
    updateQuote();
    lastFocus = document.activeElement;
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    setTimeout(function () { sel.focus(); }, 30);
  }
  function closeBooking() {
    if (!modal) return;
    modal.classList.remove("is-open");
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-book]");
    if (b) { e.preventDefault(); openBooking(b.getAttribute("data-book")); }
    if (e.target.closest("[data-close]")) closeBooking();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modal && modal.classList.contains("is-open")) closeBooking();
  });
  if (modal) {
    $("#b-car").addEventListener("change", updateQuote);
    $("#b-duration").addEventListener("change", updateQuote);
    $("#book-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!this.reportValidity()) return;
      var car = byId($("#b-car").value);
      var d = Number($("#b-duration").value);
      var msg = [
        "Hi Miles4Hire, I'd like to book a car.",
        "Car: " + car.name + " (" + car.category + ")",
        "Duration: " + DURATIONS[d].label + " — " + inr(car.prices[d]),
        "Pick-up date: " + $("#b-start").value + " at " + $("#b-time").value,
        "Pick-up: " + $("#b-pickup").value,
        "Name: " + $("#b-name").value.trim(),
        "Phone: " + $("#b-phone").value.trim()
      ].join("\n");
      window.open("https://wa.me/" + CONTACT.whatsapp + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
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
      location.href = "fleet.html";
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
      var via = e.submitter && e.submitter.getAttribute("data-via");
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
  }
  revealAll(document);
  /* Safety net: never leave content hidden (e.g. in previews where scrolling isn't observed). */
  setTimeout(function () {
    $$(".reveal:not(.is-visible)").forEach(function (el) { el.classList.add("is-visible"); });
  }, 2500);

  var yr = $("#year");
  if (yr) yr.textContent = new Date().getFullYear();
})();
