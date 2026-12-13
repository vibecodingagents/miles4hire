/* Miles4Hire admin panel (no dependencies). Talks to the worker's /api/admin/* endpoints. */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var inr = function (n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); };
  var num = function (n) { return Number(n || 0).toLocaleString("en-IN"); };
  var DUR = ["12 hours", "24 hours", "5 days", "10 days"];

  var state = { cars: [], settings: { categories: [], fuels: [], transmissions: [], badges: [], whatsapp: "" }, editing: null, photo: "", me: null, users: null, link: null };

  /* ---------------- API ---------------- */
  function api(path, opts) {
    opts = opts || {};
    var headers = { "x-m4h-admin": "1" };
    var body = opts.body;
    if (body && !(body instanceof FormData)) { headers["content-type"] = "application/json"; body = JSON.stringify(body); }
    return fetch(path, { method: opts.method || "GET", headers: headers, body: body, credentials: "same-origin" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (r.status === 401 && path !== "/api/admin/login" && path !== "/api/admin/account") { showLogin("Please sign in again."); }
        if (!r.ok) throw new Error(data.error || "Something went wrong (" + r.status + ").");
        return data;
      });
    });
  }

  var toastEl = $("#toast");
  function toast(msg, isError) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("is-error", !!isError);
    toastEl.classList.add("is-shown");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove("is-shown"); }, isError ? 5000 : 2800);
  }

  /* ---------------- Login ---------------- */
  function showLogin(message) {
    $("#app").hidden = true;
    $("#link-screen").hidden = true;
    $("#login").hidden = false;
    $("#login-error").textContent = message || "";
    setTimeout(function () { ($("#login-email").value ? $("#login-pass") : $("#login-email")).focus(); }, 30);
  }
  function setMe(user) {
    state.me = user;
    $("#whoami").textContent = (user.name || user.email) + " · " + (user.role === "owner" ? "Owner" : "Staff");
    $("#whoami").title = user.email;
    $$("[data-owner-only]").forEach(function (el) { el.hidden = user.role !== "owner"; });
  }
  function showApp(user) {
    setMe(user);
    $("#login").hidden = true;
    $("#link-screen").hidden = true;
    $("#app").hidden = false;
    loadCars();
    openTab(location.hash.replace("#", "") || "cars");
  }
  $("#login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = this.querySelector("button");
    btn.disabled = true;
    $("#login-error").textContent = "";
    api("/api/admin/login", { method: "POST", body: { email: $("#login-email").value, password: $("#login-pass").value, remember: $("#login-remember").checked } })
      .then(function (res) { $("#login-pass").value = ""; showApp(res.user); })
      .catch(function (err) { $("#login-error").textContent = err.message; })
      .then(function () { btn.disabled = false; });
  });
  $("#logout").addEventListener("click", function () {
    api("/api/admin/logout", { method: "POST" }).catch(function () {}).then(function () { showLogin("You're logged out."); });
  });

  /* ---------------- Tabs ---------------- */
  var loaded = {};
  function openTab(name) {
    if (!$("#tab-" + name) || (name === "users" && (!state.me || state.me.role !== "owner"))) name = "cars";
    $$(".tab").forEach(function (t) { t.setAttribute("aria-selected", t.getAttribute("data-tab") === name ? "true" : "false"); });
    $$(".panel").forEach(function (p) { p.hidden = p.id !== "tab-" + name; });
    if (history.replaceState) history.replaceState(null, "", "#" + name);
    if (name === "analytics") loadStats();
    if (name === "links") { renderLinks(); loadOffers(); }
    if (name === "offers") loadOffers();
    if (name === "options") { renderOptions(); renderZoho(); }
    if (name === "users") loadUsers();
    if (name === "seo") loadSeo();
    if (name === "account") renderAccount();
    loaded[name] = true;
  }
  $$(".tab").forEach(function (t) { t.addEventListener("click", function () { openTab(t.getAttribute("data-tab")); }); });
  window.addEventListener("hashchange", function () {
    if (tokenFromHash()) return showLinkScreen(tokenFromHash());
    if (!$("#app").hidden) openTab(location.hash.replace("#", ""));
  });
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-goto]");
    if (g) { e.preventDefault(); openTab(g.getAttribute("data-goto")); window.scrollTo(0, 0); }
  });

  /* ---------------- Cars ---------------- */
  function loadCars() {
    return api("/api/admin/cars").then(function (data) {
      state.cars = data.cars;
      state.settings = data.settings;
      renderCars();
      if (!$("#tab-links").hidden) renderLinks();
      if (!$("#tab-options").hidden) renderOptions();
    }).catch(function (err) { if (!$("#app").hidden) toast(err.message, true); });
  }

  function pillClass(badge) {
    if (badge === "Popular") return "pill pill--orange";
    if (badge === "Adventure") return "pill pill--navy";
    return "pill pill--gold";
  }

  function renderCars() {
    var q = $("#car-search").value.trim().toLowerCase();
    var f = $("#car-filter").value;
    var visible = state.cars.filter(function (c) { return c.active; }).length;
    $("#cars-summary").textContent = state.cars.length + " cars · " + visible + " visible on the website";
    var list = state.cars.filter(function (c) {
      if (f === "visible" && !c.active) return false;
      if (f === "hidden" && c.active) return false;
      return !q || (c.name + " " + c.category + " " + c.fuel).toLowerCase().indexOf(q) > -1;
    });
    var filtered = q || f;
    if (!list.length) {
      $("#car-list").innerHTML = '<div class="empty-state">' + (state.cars.length ? "No cars match your search." : "No cars yet — add your first car.") + "</div>";
      return;
    }
    $("#car-list").innerHTML = list.map(function (c) {
      var i = state.cars.indexOf(c);
      var pills = [];
      if (!c.active) pills.push('<span class="pill pill--off">Hidden</span>');
      if (c.badge) pills.push('<span class="' + pillClass(c.badge) + '">' + esc(c.badge) + "</span>");
      if (c.pick) pills.push('<span class="pill">Editor\'s pick</span>');
      return '<div class="car-row' + (c.active ? "" : " is-hidden") + '" data-id="' + esc(c.id) + '">' +
        '<div class="car-row__thumb">' + (c.image ? '<img src="' + esc(c.image) + '" alt="" loading="lazy">' : "") + "</div>" +
        "<div><div class=\"car-row__title\">" + esc(c.name) + "</div>" +
        '<div class="car-row__meta">' + esc(c.category) + " · " + esc(c.seats) + " seats · " + esc(c.fuel) + " · " + esc(c.transmission) +
        (c.active ? ' · <a href="/cars/' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener">View page ↗</a>' : "") + "</div>" +
        (pills.length ? '<div class="pills">' + pills.join("") + "</div>" : "") + "</div>" +
        '<div class="car-row__price">24 hours<strong>' + inr(c.prices[1]) + "</strong></div>" +
        '<div class="car-row__actions">' +
        '<button type="button" class="switch" role="switch" aria-checked="' + (c.active ? "true" : "false") + '" data-act="toggle" title="Visible on website" aria-label="' + esc(c.name) + ' visible on website"></button>' +
        '<button type="button" class="icon-btn" data-act="up" aria-label="Move ' + esc(c.name) + ' up"' + (filtered || i === 0 ? " disabled" : "") + ">↑</button>" +
        '<button type="button" class="icon-btn" data-act="down" aria-label="Move ' + esc(c.name) + ' down"' + (filtered || i === state.cars.length - 1 ? " disabled" : "") + ">↓</button>" +
        '<button type="button" class="btn btn--ghost btn--sm" data-act="edit">Edit</button>' +
        '<button type="button" class="icon-btn icon-btn--danger" data-act="delete" aria-label="Delete ' + esc(c.name) + '" title="Delete">🗑</button>' +
        "</div></div>";
    }).join("");
  }
  $("#car-search").addEventListener("input", renderCars);
  $("#car-filter").addEventListener("change", renderCars);

  $("#car-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    if (!b) return;
    var id = b.closest(".car-row").getAttribute("data-id");
    var car = state.cars.filter(function (c) { return c.id === id; })[0];
    if (!car) return;
    var act = b.getAttribute("data-act");
    if (act === "edit") openEditor(car);
    if (act === "delete") deleteCar(car);
    if (act === "toggle") {
      b.disabled = true;
      saveCar(car.id, Object.assign({}, car, { active: !car.active }))
        .then(function () { toast(car.name + (car.active ? " is now hidden." : " is now visible on the website.")); return loadCars(); })
        .catch(function (err) { toast(err.message, true); b.disabled = false; });
    }
    if (act === "up" || act === "down") {
      var i = state.cars.indexOf(car), j = act === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= state.cars.length) return;
      var ids = state.cars.map(function (c) { return c.id; });
      ids[i] = ids[j]; ids[j] = car.id;
      state.cars.splice(i, 1); state.cars.splice(j, 0, car);
      renderCars();
      api("/api/admin/cars/reorder", { method: "POST", body: { ids: ids } }).catch(function (err) { toast(err.message, true); loadCars(); });
    }
  });

  function saveCar(id, car) {
    var seo = car.seo || {};
    var body = { name: car.name, category: car.category, seats: car.seats, fuel: car.fuel, transmission: car.transmission,
      prices: car.prices, badge: car.badge || "", pick: !!car.pick, image: car.image || "", active: car.active !== false,
      seo_title: seo.title || "", seo_description: seo.description || "", image_alt: seo.alt || "" };
    if (!id && car.slug) body.slug = car.slug;
    return id ? api("/api/admin/cars/" + encodeURIComponent(id), { method: "PUT", body: body })
      : api("/api/admin/cars", { method: "POST", body: body });
  }

  function deleteCar(car) {
    if (!confirm("Delete " + car.name + "?\n\nIts page and photo are removed too. To take it off the website for now, hide it instead.")) return Promise.resolve(false);
    return api("/api/admin/cars/" + encodeURIComponent(car.id), { method: "DELETE" })
      .then(function () { toast(car.name + " deleted."); return loadCars(); })
      .then(function () { return true; })
      .catch(function (err) { toast(err.message, true); return false; });
  }

  /* ---------------- Car editor ---------------- */
  var dialog = $("#car-dialog");
  function options(sel, list, value, blankLabel) {
    var items = list.slice();
    if (value && items.indexOf(value) < 0) items.push(value);   // keep a value that was removed from Options
    sel.innerHTML = (blankLabel != null ? '<option value="">' + esc(blankLabel) + "</option>" : "") +
      items.map(function (v) { return "<option>" + esc(v) + "</option>"; }).join("");
    sel.value = value || (blankLabel != null ? "" : items[0] || "");
  }
  function setPhoto(url) {
    state.photo = url || "";
    $("#photo-preview").innerHTML = url ? '<img src="' + esc(url) + '" alt="Car photo preview">' : "<span>No photo yet</span>";
  }
  function openEditor(car) {
    state.editing = car || null;
    var s = state.settings;
    var c = car || { name: "", category: s.categories[0], seats: 5, fuel: s.fuels[0], transmission: s.transmissions[0], prices: ["", "", "", "", ""], badge: "", pick: false, active: true, image: "" };
    $("#car-dialog-title").textContent = car ? "Edit " + car.name : "Add a car";
    $("#f-name").value = c.name;
    options($("#f-category"), s.categories, c.category);
    $("#f-seats").value = c.seats;
    options($("#f-fuel"), s.fuels, c.fuel);
    options($("#f-transmission"), s.transmissions, c.transmission);
    for (var i = 0; i < 5; i++) $("#f-p" + i).value = c.prices[i] ? c.prices[i] : (i < 4 && c.prices[i] === 0 ? 0 : "");
    options($("#f-badge"), s.badges, c.badge, "No badge");
    $("#f-active").checked = c.active !== false;
    $("#f-pick").checked = !!c.pick;
    $("#car-delete").hidden = !car;
    $("#car-error").textContent = "";
    $("#photo-status").textContent = "";
    $("#car-photo").value = "";
    setPhoto(c.image);
    var seo = c.seo || {};
    $("#f-slug").value = car ? car.id : "";
    $("#f-slug").readOnly = !!car;
    $("#slug-note").textContent = car ? "Fixed once the car is added, so links and campaigns keep working."
      : "Lowercase words and dashes. It can't be changed after the car is added, so links keep working.";
    $("#f-seo-title").value = seo.title || "";
    $("#f-seo-desc").value = seo.description || "";
    $("#f-alt").value = seo.alt || "";
    $("#car-seo").open = false;
    updateCarSeo();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    setTimeout(function () { $("#f-name").focus(); }, 30);
  }
  function closeEditor() { if (dialog.close) dialog.close(); else dialog.removeAttribute("open"); }
  $("#add-car").addEventListener("click", function () { openEditor(null); });
  $$("[data-dialog-close]").forEach(function (b) { b.addEventListener("click", closeEditor); });
  $("#car-delete").addEventListener("click", function () {
    if (!state.editing) return;
    deleteCar(state.editing).then(function (ok) { if (ok) closeEditor(); });
  });

  /* Resize big photos in the browser before uploading (max 1400px wide, WebP when supported). */
  function shrink(file) {
    return new Promise(function (resolve) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) return resolve(file);
      createImageBitmap(file).then(function (bmp) {
        var scale = Math.min(1, 1400 / bmp.width);
        if (scale === 1 && file.size < 900 * 1024) return resolve(file);
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
        canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          if (!blob || blob.size >= file.size) return resolve(file);
          resolve(new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }));
        }, "image/webp", 0.86);
      }).catch(function () { resolve(file); });
    });
  }
  $("#car-photo").addEventListener("change", function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var status = $("#photo-status");
    status.textContent = "Uploading…";
    $("#car-save").disabled = true;
    shrink(file).then(function (f) {
      if (f.size > 5 * 1024 * 1024) throw new Error("That photo is too large (5 MB max).");
      var fd = new FormData();
      fd.append("file", f);
      return api("/api/admin/upload", { method: "POST", body: fd });
    }).then(function (res) {
      setPhoto(res.url);
      status.textContent = "Photo uploaded. Save the car to use it.";
    }).catch(function (err) { status.textContent = err.message; })
      .then(function () { $("#car-save").disabled = false; });
  });

  $("#car-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#car-error");
    err.textContent = "";
    if (!this.reportValidity()) return;
    var prices = [0, 1, 2, 3, 4].map(function (i) { return $("#f-p" + i).value.replace(/[^\d]/g, ""); });
    var car = {
      name: $("#f-name").value.trim(), category: $("#f-category").value, seats: $("#f-seats").value,
      fuel: $("#f-fuel").value, transmission: $("#f-transmission").value, prices: prices, badge: $("#f-badge").value,
      pick: $("#f-pick").checked, active: $("#f-active").checked, image: state.photo,
      slug: state.editing ? "" : slugify($("#f-slug").value),
      seo: { title: $("#f-seo-title").value.trim(), description: $("#f-seo-desc").value.trim(), alt: $("#f-alt").value.trim() }
    };
    var btn = $("#car-save");
    btn.disabled = true;
    saveCar(state.editing && state.editing.id, car).then(function (res) {
      closeEditor();
      toast(state.editing ? "Saved " + res.car.name + "." : res.car.name + " added. Its page: /cars/" + res.car.id);
      return loadCars();
    }).catch(function (e2) { err.textContent = e2.message; })
      .then(function () { btn.disabled = false; });
  });

  /* ---------------- SEO helpers (car editor + SEO tab) ---------------- */
  var SITE = "https://miles4hire.in";
  function rupees(n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); }
  function slugify(v) {
    return String(v || "").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 60);
  }
  /* Same automatic text as the website's car pages (src/worker.js carSeoDefaults). */
  function carSeoDefaults(c) {
    var p = c.prices.map(function (x) { return Number(String(x).replace(/[^\d]/g, "")) || 0; });
    return {
      title: c.name + " Self-Drive Rental Bangalore — " + rupees(p[1]) + "/day",
      description: "Rent the " + c.name + " (" + c.category + ", " + c.seats + " seats, " + c.fuel + ", " + c.transmission + ") for self-drive in Bangalore. " +
        "12 hours " + rupees(p[0]) + " · 24 hours " + rupees(p[1]) + " · 5 days " + rupees(p[2]) + " · 10 days " + rupees(p[3]) +
        (p[4] ? " · 30 days " + rupees(p[4]) : " · monthly and custom plans") + ". GST inclusive. Book on WhatsApp.",
      alt: c.name + " self-drive rental in Bangalore"
    };
  }
  function counter(el, value, good, max) {
    var n = value.length;
    el.textContent = n + " / " + good;
    el.className = "count" + (n > good ? " count--over" : "");
    el.title = n > good ? "Google usually cuts text after about " + good + " characters (" + max + " max here)." : "";
  }
  function serp(title, url, desc) {
    function cut(s, n) { return s.length > n ? s.slice(0, n - 1).trim() + "…" : s; }
    return '<span class="serp__label">Google preview</span>' +
      '<span class="serp__url">' + esc(url.replace(/^https:\/\//, "").replace(/\/$/, "").replace(/\//g, " › ")) + "</span>" +
      '<span class="serp__title">' + esc(cut(title, 60)) + "</span>" +
      '<span class="serp__desc">' + esc(cut(desc, 160)) + "</span>";
  }
  function updateCarSeo() {
    var name = $("#f-name").value.trim() || "Car name";
    var auto = carSeoDefaults({ name: name, category: $("#f-category").value, seats: $("#f-seats").value, fuel: $("#f-fuel").value,
      transmission: $("#f-transmission").value, prices: [0, 1, 2, 3, 4].map(function (i) { return $("#f-p" + i).value; }) });
    var slug = state.editing ? state.editing.id : (slugify($("#f-slug").value) || slugify(name));
    $("#f-seo-title").placeholder = auto.title;
    $("#f-seo-desc").placeholder = auto.description;
    $("#f-alt").placeholder = auto.alt;
    var t = $("#f-seo-title").value.trim() || auto.title, d = $("#f-seo-desc").value.trim() || auto.description;
    counter($("#c-seo-title"), t, 60, 70);
    counter($("#c-seo-desc"), d, 160, 170);
    $("#car-serp").innerHTML = serp(t, SITE + "/cars/" + slug, d);
  }
  ["#f-name", "#f-seats", "#f-p0", "#f-p1", "#f-p2", "#f-p3", "#f-p4", "#f-slug", "#f-seo-title", "#f-seo-desc"].forEach(function (s) {
    $(s).addEventListener("input", updateCarSeo);
  });
  ["#f-category", "#f-fuel", "#f-transmission"].forEach(function (s) { $(s).addEventListener("change", updateCarSeo); });
  $("#f-slug").addEventListener("blur", function () { if (!this.readOnly) { this.value = slugify(this.value); updateCarSeo(); } });

  /* ---------------- SEO tab ---------------- */
  var PAGE_NAMES = { home: "Home", fleet: "Fleet", pricing: "Pricing", offers: "Offers", about: "About", contact: "Contact", list: "List your car" };
  state.seoDefaults = null;
  function loadSeo() {
    var defaults = state.seoDefaults ? Promise.resolve(state.seoDefaults)
      : fetch("/admin/seo-pages.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (d) { state.seoDefaults = d; return d; });
    return Promise.all([defaults, api("/api/admin/seo")]).then(function (res) {
      var saved = {};
      res[1].pages.forEach(function (p) { saved[p.page] = p; });
      $("#seo-list").innerHTML = res[0].map(function (d) {
        var s = saved[d.page] || {};
        return '<form class="card seo-page" data-page="' + esc(d.page) + '" novalidate>' +
          '<div class="seo-page__head"><h2>' + esc(PAGE_NAMES[d.page] || d.page) + ' page</h2>' +
          '<a class="small" href="' + esc(d.path) + '" target="_blank" rel="noopener">' + esc(SITE.replace("https://", "") + d.path) + " ↗</a></div>" +
          '<div class="serp"></div>' +
          '<label>SEO title <span class="count" data-count="title"></span><input name="title" maxlength="70" value="' + esc(s.title || "") + '" placeholder="' + esc(d.title) + '"></label>' +
          '<label>Meta description <span class="count" data-count="description"></span><textarea name="description" maxlength="170" rows="3" placeholder="' + esc(d.description) + '">' + esc(s.description || "") + "</textarea></label>" +
          '<div class="seo-page__foot"><span class="muted small">' + (s.updated_at ? "Edited " + esc(String(s.updated_at).slice(0, 10)) : "Using the built-in text") + "</span>" +
          '<span class="spacer"></span><button type="button" class="btn btn--ghost btn--sm" data-reset' + (s.title || s.description ? "" : " hidden") + ">Use built-in text</button>" +
          '<button type="submit" class="btn btn--gold btn--sm">Save</button></div></form>';
      }).join("");
      $$("#seo-list .seo-page").forEach(function (f) { previewPage(f); });
    }).catch(function (err) { $("#seo-list").innerHTML = '<p class="form-error">' + esc(err.message) + "</p>"; });
  }
  function previewPage(f) {
    var d = state.seoDefaults.filter(function (x) { return x.page === f.getAttribute("data-page"); })[0];
    var t = f.title.value.trim() || d.title, desc = f.description.value.trim() || d.description;
    counter(f.querySelector('[data-count="title"]'), t, 60, 70);
    counter(f.querySelector('[data-count="description"]'), desc, 160, 170);
    f.querySelector(".serp").innerHTML = serp(t, SITE + d.path, desc);
  }
  function saveSeoPage(f, title, description) {
    var btns = f.querySelectorAll("button");
    btns.forEach(function (b) { b.disabled = true; });
    return api("/api/admin/seo/" + encodeURIComponent(f.getAttribute("data-page")), { method: "PUT", body: { title: title, description: description } })
      .then(function () { toast("Saved. Google picks it up the next time it visits the page."); return loadSeo(); })
      .catch(function (err) { toast(err.message, true); btns.forEach(function (b) { b.disabled = false; }); });
  }
  $("#seo-list").addEventListener("input", function (e) { var f = e.target.closest(".seo-page"); if (f) previewPage(f); });
  $("#seo-list").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target;
    saveSeoPage(f, f.title.value.trim(), f.description.value.trim());
  });
  $("#seo-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-reset]");
    if (!b) return;
    var f = b.closest(".seo-page");
    if (confirm("Go back to the built-in title and description for this page?")) saveSeoPage(f, "", "");
  });

  /* ---------------- Zoho CRM form (List your car page) ---------------- */
  var ZOHO_WANTED = [["First Name", /^first[ _]?name$/i], ["Last Name", /^last[ _]?name$/i], ["Mobile", /^(mobile|phone)$/i], ["Company (car model)", /^company$/i],
    ["Email", /^e-?mail$/i], ["City", /city$/i], ["Description", /^description$/i]];
  function renderZoho() {
    var z = state.settings && state.settings.zoho;
    var on = !!(z && z.action);
    $("#zoho-status").textContent = on ? "Connected" : "Not connected";
    $("#zoho-status").className = "pill " + (on ? "pill--on" : "pill--off");
    $("#zoho-disconnect").hidden = !on;
    $("#zoho-connect").textContent = on ? "Replace form" : "Connect form";
    if (!on) { $("#zoho-info").innerHTML = ""; return; }
    var fields = z.fields || [];
    var rows = ZOHO_WANTED.map(function (w) {
      var ok = fields.some(function (f) { return w[1].test(f); });
      return '<li class="' + (ok ? "ok" : "miss") + '">' + (ok ? "✓ " : "✗ ") + esc(w[0]) + "</li>";
    }).join("");
    var missDesc = !fields.some(function (f) { return /^description$/i.test(f); });
    var noLast = !fields.some(function (f) { return /^last[ _]?name$/i.test(f); });
    $("#zoho-info").innerHTML =
      '<p class="small">Connected to <strong>' + esc(z.host) + "</strong> on " + esc(String(z.connected_at || "").slice(0, 10)) + ". Fields the website fills in:</p>" +
      '<ul class="zoho-fields">' + rows + "</ul>" +
      (noLast ? '<p class="form-error">This form has no Last Name field. Zoho needs it for every lead: add it in Zoho and connect the form again.</p>' : "") +
      (missDesc ? '<p class="form-error">No Description field: the car details (model, year, km…) won\'t reach Zoho. Add Description in Zoho and connect again.</p>' : "") +
      (z.captcha ? '<p class="form-error">This form has a captcha switched on, so Zoho will refuse leads from the website. Turn the captcha off in Zoho and connect again.</p>' : "");
  }
  $("#zoho-connect").addEventListener("click", function () {
    var code = $("#zoho-code").value.trim();
    if (!code) { toast("Paste the web form's source code from Zoho first.", true); $("#zoho-code").focus(); return; }
    var btn = this; btn.disabled = true;
    api("/api/admin/zoho", { method: "PUT", body: { code: code } }).then(function (res) {
      state.settings.zoho = res.zoho;
      $("#zoho-code").value = "";
      renderZoho();
      toast("Zoho form connected. Leads from the List your car page now go to Zoho CRM.");
    }).catch(function (err) { toast(err.message, true); }).then(function () { btn.disabled = false; });
  });
  $("#zoho-disconnect").addEventListener("click", function () {
    if (!confirm("Disconnect the Zoho form?\n\nThe List your car page will send details on WhatsApp instead.")) return;
    api("/api/admin/zoho", { method: "DELETE" }).then(function () {
      delete state.settings.zoho; renderZoho(); toast("Zoho form disconnected.");
    }).catch(function (err) { toast(err.message, true); });
  });

  /* ---------------- Offers ---------------- */
  state.offers = []; state.used30 = {}; state.today = "";
  function loadOffers() {
    return api("/api/admin/offers").then(function (data) {
      state.offers = data.offers; state.used30 = data.used30 || {}; state.today = data.today;
      renderOfferList();
      if (!$("#tab-links").hidden) renderLinks();
    }).catch(function (err) { toast(err.message, true); });
  }
  function offerValue(o) { return o.kind === "flat" ? inr(o.value) : o.value + "%"; }
  function offerWhere(o) {
    if (o.scope === "category") return "On " + o.target;
    if (o.scope === "car") { var c = state.cars.filter(function (x) { return x.id === o.target; })[0]; return "On " + (c ? c.name : o.target + " (removed)"); }
    return "All cars";
  }
  function fmtDate(d) { return d ? new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : ""; }
  function offerStatus(o) {
    if (!o.active) return ['<span class="pill pill--off">Off</span>', false];
    if (o.startsOn && o.startsOn > state.today) return ['<span class="pill pill--sched">Starts ' + esc(fmtDate(o.startsOn)) + "</span>", false];
    if (o.endsOn && o.endsOn < state.today) return ['<span class="pill pill--off">Ended ' + esc(fmtDate(o.endsOn)) + "</span>", false];
    return ['<span class="pill pill--live">Live</span>', true];
  }
  function renderOfferList() {
    var box = $("#offer-list");
    if (!state.offers.length) { box.innerHTML = '<div class="empty-state">No offers yet. Create one — e.g. “10% off all SUVs for 5+ days”.</div>'; return; }
    box.innerHTML = state.offers.map(function (o) {
      var st = offerStatus(o);
      var meta = [offerWhere(o)];
      if (o.minDays) meta.push(o.minDays + "+ days");
      if (o.endsOn) meta.push("until " + fmtDate(o.endsOn));
      var used = state.used30[o.id] || 0;
      meta.push(used + (used === 1 ? " booking" : " bookings") + " used it in the last 30 days");
      return '<div class="offer-row' + (st[1] ? "" : " is-off") + '" data-id="' + esc(o.id) + '">' +
        '<div class="offer-row__value">' + esc(offerValue(o)) + "<br><small>off</small></div>" +
        '<div><div class="offer-row__title">' + esc(o.title) + "</div>" +
        '<div class="offer-row__meta">' + esc(meta.join(" · ")) + "</div>" +
        '<div class="pills">' + st[0] + (o.code ? '<span class="code-pill">' + esc(o.code) + "</span>" : '<span class="pill">Automatic</span>') +
        (o.banner ? "" : '<span class="pill">Not in banner</span>') + "</div></div>" +
        '<div class="offer-row__actions">' +
        '<button type="button" class="switch" role="switch" aria-checked="' + (o.active ? "true" : "false") + '" data-oact="toggle" aria-label="' + esc(o.title) + ' on"></button>' +
        '<button type="button" class="btn btn--ghost btn--sm" data-oact="edit">Edit</button>' +
        '<button type="button" class="icon-btn icon-btn--danger" data-oact="delete" aria-label="Delete ' + esc(o.title) + '" title="Delete">🗑</button>' +
        "</div></div>";
    }).join("");
  }
  function offerBody(o) {
    return { title: o.title, details: o.details, code: o.code, kind: o.kind, value: o.value, scope: o.scope, target: o.target,
      minDays: o.minDays, startsOn: o.startsOn, endsOn: o.endsOn, banner: o.banner, active: o.active };
  }
  function deleteOffer(o) {
    if (!confirm("Delete the offer “" + o.title + "”?")) return Promise.resolve(false);
    return api("/api/admin/offers/" + encodeURIComponent(o.id), { method: "DELETE" })
      .then(function () { toast("Offer deleted."); return loadOffers(); }).then(function () { return true; })
      .catch(function (err) { toast(err.message, true); return false; });
  }
  $("#offer-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-oact]");
    if (!b) return;
    var id = b.closest(".offer-row").getAttribute("data-id");
    var o = state.offers.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var act = b.getAttribute("data-oact");
    if (act === "edit") openOfferEditor(o);
    if (act === "delete") deleteOffer(o);
    if (act === "toggle") {
      b.disabled = true;
      var body = offerBody(o); body.active = !o.active;
      api("/api/admin/offers/" + encodeURIComponent(o.id), { method: "PUT", body: body })
        .then(function () { toast(o.title + (o.active ? " switched off." : " switched on.")); return loadOffers(); })
        .catch(function (err) { toast(err.message, true); b.disabled = false; });
    }
  });

  var offerDialog = $("#offer-dialog");
  function syncOfferForm() {
    var kind = $("#o-kind").value, scope = $("#o-scope").value;
    $("#o-value-label").textContent = kind === "flat" ? "Discount amount (₹)" : "Discount %";
    $("#o-value").placeholder = kind === "flat" ? "500" : "10";
    $("#o-target-wrap").hidden = scope === "all";
    var sel = $("#o-target"), cur = sel.value;
    if (scope === "category") {
      $("#o-target-label").textContent = "Category";
      sel.innerHTML = state.settings.categories.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("");
    } else if (scope === "car") {
      $("#o-target-label").textContent = "Car";
      sel.innerHTML = state.cars.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + "</option>"; }).join("");
    }
    if (cur) sel.value = cur;
  }
  $("#o-kind").addEventListener("change", syncOfferForm);
  $("#o-scope").addEventListener("change", syncOfferForm);
  function openOfferEditor(o) {
    state.editingOffer = o || null;
    var x = o || { title: "", details: "", code: "", kind: "percent", value: "", scope: "all", target: "", minDays: 0, startsOn: "", endsOn: "", banner: true, active: true };
    $("#offer-dialog-title").textContent = o ? "Edit offer" : "New offer";
    $("#o-title").value = x.title; $("#o-details").value = x.details;
    $("#o-kind").value = x.kind; $("#o-value").value = x.value;
    $("#o-scope").value = x.scope;
    $("#o-target").innerHTML = "";
    syncOfferForm();
    if (x.target) $("#o-target").value = x.target;
    $("#o-min").value = x.minDays || ""; $("#o-code").value = x.code;
    $("#o-start").value = x.startsOn; $("#o-end").value = x.endsOn;
    $("#o-active").checked = x.active; $("#o-banner").checked = x.banner;
    $("#offer-delete").hidden = !o;
    $("#offer-error").textContent = "";
    if (offerDialog.showModal) offerDialog.showModal(); else offerDialog.setAttribute("open", "");
    setTimeout(function () { $("#o-title").focus(); }, 30);
  }
  function closeOfferEditor() { if (offerDialog.close) offerDialog.close(); else offerDialog.removeAttribute("open"); }
  $("#add-offer").addEventListener("click", function () { openOfferEditor(null); });
  $$("[data-offer-close]").forEach(function (b) { b.addEventListener("click", closeOfferEditor); });
  $("#offer-delete").addEventListener("click", function () {
    if (state.editingOffer) deleteOffer(state.editingOffer).then(function (ok) { if (ok) closeOfferEditor(); });
  });
  $("#offer-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!this.reportValidity()) return;
    var body = {
      title: $("#o-title").value.trim(), details: $("#o-details").value.trim(), code: $("#o-code").value.trim().toUpperCase(),
      kind: $("#o-kind").value, value: $("#o-value").value.replace(/[^\d]/g, ""), scope: $("#o-scope").value,
      target: $("#o-scope").value === "all" ? "" : $("#o-target").value, minDays: $("#o-min").value.replace(/[^\d]/g, ""),
      startsOn: $("#o-start").value, endsOn: $("#o-end").value, banner: $("#o-banner").checked, active: $("#o-active").checked
    };
    var btn = $("#offer-save");
    btn.disabled = true;
    var o = state.editingOffer;
    (o ? api("/api/admin/offers/" + encodeURIComponent(o.id), { method: "PUT", body: body }) : api("/api/admin/offers", { method: "POST", body: body }))
      .then(function () { closeOfferEditor(); toast(o ? "Offer saved." : "Offer created."); return loadOffers(); })
      .catch(function (err) { $("#offer-error").textContent = err.message; })
      .then(function () { btn.disabled = false; });
  });

  /* ---------------- Options ---------------- */
  var LISTS = ["categories", "fuels", "transmissions", "badges"];
  var draft = null;
  function renderOptions() {
    if (!draft) draft = JSON.parse(JSON.stringify(state.settings));
    LISTS.forEach(function (key) {
      var box = $('.chips-edit[data-list="' + key + '"]');
      box.innerHTML = (draft[key] || []).map(function (v, i) {
        return '<span class="chip-item">' + esc(v) + '<button type="button" data-remove="' + i + '" aria-label="Remove ' + esc(v) + '">&times;</button></span>';
      }).join("") + '<span class="chip-add"><input type="text" maxlength="30" placeholder="Add…" aria-label="Add to ' + key + '"><button type="button" class="btn btn--ghost btn--sm" data-add>Add</button></span>';
    });
    $("#opt-whatsapp").value = draft.whatsapp || "";
  }
  $("#tab-options").addEventListener("click", function (e) {
    var box = e.target.closest(".chips-edit");
    if (!box) return;
    var key = box.getAttribute("data-list");
    var rm = e.target.closest("[data-remove]");
    if (rm) { draft[key].splice(Number(rm.getAttribute("data-remove")), 1); renderOptions(); }
    if (e.target.closest("[data-add]")) addChip(box, key);
  });
  $("#tab-options").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.closest(".chip-add")) { e.preventDefault(); var box = e.target.closest(".chips-edit"); addChip(box, box.getAttribute("data-list")); }
  });
  function addChip(box, key) {
    var input = $(".chip-add input", box);
    var v = input.value.trim().replace(/\s+/g, " ");
    if (!v) return;
    var exists = draft[key].some(function (x) { return x.toLowerCase() === v.toLowerCase(); });
    if (!exists) draft[key].push(v);
    renderOptions();
    $('.chips-edit[data-list="' + key + '"] .chip-add input').focus();
  }
  $("#save-options").addEventListener("click", function () {
    var btn = this;
    draft.whatsapp = $("#opt-whatsapp").value.replace(/\D/g, "");
    btn.disabled = true;
    api("/api/admin/settings", { method: "PUT", body: draft }).then(function (res) {
      state.settings = res.settings; draft = null; renderOptions();
      toast("Options saved.");
    }).catch(function (err) { toast(err.message, true); }).then(function () { btn.disabled = false; });
  });

  /* ---------------- Analytics ---------------- */
  var stats = null;
  var SOURCE_LABEL = function (s) { return s === "direct" ? "Direct / no campaign" : s; };
  function loadStats() {
    var body = $("#stats-body");
    body.classList.add("is-loading");
    var q = "?days=" + $("#st-days").value + ($("#st-source").value ? "&source=" + encodeURIComponent($("#st-source").value) : "");
    api("/api/admin/stats" + q).then(function (data) {
      stats = data;
      renderStats();
    }).catch(function (err) { toast(err.message, true); })
      .then(function () { body.classList.remove("is-loading"); });
  }
  $("#st-days").addEventListener("change", loadStats);
  $("#st-source").addEventListener("change", loadStats);

  function totalsMap(rows) { var m = {}; rows.forEach(function (r) { m[r.metric] = (m[r.metric] || 0) + r.n; }); return m; }
  function pct(a, b) { return b ? (Math.round((a / b) * 1000) / 10).toLocaleString("en-IN") + "%" : "—"; }

  function renderStats() {
    var t = totalsMap(stats.totals);
    var leads = (t.book_send || 0) + (t.whatsapp || 0) + (t.call || 0) + (t.contact_send || 0);
    var kpis = [
      ["Visits", num(t.session), num(t.pageview) + " page views", true],
      ["Car page views", num(t.car_view), "people looking at a car"],
      ["Booking requests", num(t.book_send), "sent on WhatsApp", true],
      ["WhatsApp & call clicks", num((t.whatsapp || 0) + (t.call || 0)), num(t.whatsapp) + " WhatsApp · " + num(t.call) + " calls"],
      ["Booking rate", pct(t.book_send || 0, t.session || 0), "requests per visit"],
      ["All enquiries", num(leads), "bookings, chats, calls, messages"],
      ["Car owner leads", num(t.owner_lead), "from the List your car page"]
    ];
    $("#kpis").innerHTML = kpis.map(function (k) {
      return '<div class="kpi' + (k[3] ? " kpi--lead" : "") + '"><small>' + esc(k[0]) + "</small><strong>" + esc(k[1]) + "</strong><span>" + esc(k[2]) + "</span></div>";
    }).join("");

    // Campaign filter options (keep the current choice)
    var cur = $("#st-source").value;
    var srcRows = groupBy(stats.sources, "source");
    var srcNames = Object.keys(srcRows).sort(function (a, b) { return (srcRows[b].session || 0) - (srcRows[a].session || 0); });
    if (cur && srcNames.indexOf(cur) < 0) srcNames.push(cur);
    $("#st-source").innerHTML = '<option value="">All campaigns</option>' + srcNames.map(function (s) { return '<option value="' + esc(s) + '">' + esc(SOURCE_LABEL(s)) + "</option>"; }).join("");
    $("#st-source").value = cur;

    renderCharts();
    renderSourceTable(srcRows, srcNames.filter(function (s) { return srcRows[s]; }));
    renderCarTable();
    renderPageTable();
  }

  function groupBy(rows, key) {
    var out = {};
    rows.forEach(function (r) { var k = r[key]; (out[k] = out[k] || {})[r.metric] = (out[k][r.metric] || 0) + r.n; });
    return out;
  }

  /* Time buckets: daily up to 31 days, weekly for 90 days, monthly for 12 months. */
  function buckets() {
    var days = stats.days, out = [], i, d;
    var start = new Date(stats.from + "T00:00:00Z");
    var dayKeys = [];
    for (i = 0; i < days; i++) { d = new Date(start.getTime() + i * 86400000); dayKeys.push(d.toISOString().slice(0, 10)); }
    var mode = days <= 31 ? "day" : days <= 120 ? "week" : "month";
    var fmt = function (k, opts) { return new Date(k + "T00:00:00Z").toLocaleDateString("en-IN", Object.assign({ timeZone: "UTC" }, opts)); };
    dayKeys.forEach(function (k, idx) {
      var key = mode === "day" ? k : mode === "week" ? dayKeys[idx - (idx % 7)] : k.slice(0, 7);
      var last = out[out.length - 1];
      if (!last || last.key !== key) {
        out.push({ key: key, days: [], label: mode === "day" ? fmt(k, { day: "numeric", month: "short" }) : mode === "week" ? "Week of " + fmt(k, { day: "numeric", month: "short" }) : fmt(k, { month: "short", year: "numeric" }),
          short: mode === "month" ? fmt(k, { month: "short" }) : fmt(k, { day: "numeric", month: "short" }) });
        last = out[out.length - 1];
      }
      last.days.push(k);
    });
    return { mode: mode, list: out };
  }

  function renderCharts() {
    var b = buckets();
    var byDay = {};
    stats.daily.forEach(function (r) { (byDay[r.day] = byDay[r.day] || {})[r.metric] = r.n; });
    var sum = function (bucket, metric) { return bucket.days.reduce(function (a, d) { return a + ((byDay[d] || {})[metric] || 0); }, 0); };
    var visits = b.list.map(function (x) { return sum(x, "session"); });
    var books = b.list.map(function (x) { return sum(x, "book_send"); });
    var per = b.mode === "day" ? "per day" : b.mode === "week" ? "per week" : "per month";
    $("#visits-sub").textContent = "Visits " + per + (stats.source ? " · " + SOURCE_LABEL(stats.source) : "");
    $("#books-sub").textContent = "Booking requests sent on WhatsApp, " + per + (stats.source ? " · " + SOURCE_LABEL(stats.source) : "");
    columnChart($("#chart-visits"), b.list, visits, "var(--chart-visits)", "visits");
    columnChart($("#chart-books"), b.list, books, "var(--chart-books)", "booking requests");

    // Table view of the same numbers
    var wa = b.list.map(function (x) { return sum(x, "whatsapp"); });
    var calls = b.list.map(function (x) { return sum(x, "call"); });
    $("#daily-table").innerHTML = "<table><thead><tr><th>" + (b.mode === "day" ? "Day" : b.mode === "week" ? "Week" : "Month") +
      "</th><th>Visits</th><th>Booking requests</th><th>WhatsApp clicks</th><th>Calls</th></tr></thead><tbody>" +
      b.list.map(function (x, i) { return "<tr><td>" + esc(x.label) + "</td><td>" + num(visits[i]) + "</td><td>" + num(books[i]) + "</td><td>" + num(wa[i]) + "</td><td>" + num(calls[i]) + "</td></tr>"; }).reverse().join("") +
      "</tbody></table>";
  }

  function niceMax(v) {
    if (v <= 4) return 4;
    var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    var m = step * p;
    return m % 4 === 0 || m < 4 ? m : Math.ceil(v / 4) * 4;
  }
  var compact = function (n) { return n >= 10000 ? Math.round(n / 1000) + "K" : num(n); };

  /* Single-series column chart: thin columns, 4px rounded tops, hairline grid, hover/focus tooltip. */
  function columnChart(el, list, values, color, unit) {
    var total = values.reduce(function (a, v) { return a + v; }, 0);
    if (!total) { el.innerHTML = '<div class="chart-empty">No ' + esc(unit) + " in this period yet.</div>"; return; }
    var W = Math.max(280, el.clientWidth), H = el.clientHeight || 220;
    var m = { t: 18, r: 6, b: 26, l: 40 };
    var pw = W - m.l - m.r, ph = H - m.t - m.b;
    var max = niceMax(Math.max.apply(null, values));
    var y = function (v) { return m.t + ph - (v / max) * ph; };
    var band = pw / values.length;
    var bw = Math.max(2, Math.min(24, band - 2));
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(unit) + ' over time">';
    svg += '<g class="grid axis">';
    for (var i = 0; i <= 4; i++) {
      var v = (max / 4) * i, yy = Math.round(y(v)) + 0.5;
      if (i > 0) svg += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + yy + '" y2="' + yy + '"/>';
      svg += '<text x="' + (m.l - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + compact(v) + "</text>";
    }
    svg += "</g>";
    var peak = values.indexOf(Math.max.apply(null, values));
    values.forEach(function (v, idx) {
      var cx = m.l + band * idx + band / 2, x = cx - bw / 2;
      var top = y(v), base = m.t + ph, h = base - top;
      var r = Math.min(4, bw / 2, h);
      var d = h <= 0 ? "" : "M" + x + "," + base + "V" + (top + r) + "Q" + x + "," + top + " " + (x + r) + "," + top + "H" + (x + bw - r) + "Q" + (x + bw) + "," + top + " " + (x + bw) + "," + (top + r) + "V" + base + "Z";
      svg += '<rect class="hit" x="' + (m.l + band * idx) + '" y="' + m.t + '" width="' + band + '" height="' + ph + '" tabindex="0" data-i="' + idx + '" aria-label="' + esc(list[idx].label + ": " + v + " " + unit) + '"/>';
      svg += '<path class="bar" d="' + d + '" fill="' + color + '" pointer-events="none"/>';
      if (idx === peak && v > 0) svg += '<text class="peak" x="' + cx + '" y="' + (top - 6) + '" text-anchor="middle">' + num(v) + "</text>";
    });
    svg += '<line class="baseline" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + (m.t + ph + 0.5) + '" y2="' + (m.t + ph + 0.5) + '"/>';
    // x labels: first, middle, last (never crowded)
    var marks = uniqIdx([0, Math.floor((values.length - 1) / 2), values.length - 1]);
    svg += '<g class="axis">' + marks.map(function (idx, k) {
      var cx = m.l + band * idx + band / 2;
      var anchor = k === 0 && marks.length > 1 ? "start" : k === marks.length - 1 && marks.length > 1 ? "end" : "middle";
      var tx = anchor === "start" ? m.l + band * idx : anchor === "end" ? m.l + band * (idx + 1) : cx;
      return '<text x="' + tx + '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' + esc(list[idx].short) + "</text>";
    }).join("") + "</g></svg>";
    el.innerHTML = svg;
    el._chart = { list: list, values: values, unit: unit, color: color };
  }
  function uniqIdx(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }

  var tip = $("#tooltip");
  function showTip(target) {
    var chart = target.closest(".chart")._chart;
    var i = Number(target.getAttribute("data-i"));
    tip.innerHTML = "";
    var strong = document.createElement("strong");
    strong.textContent = num(chart.values[i]) + " " + chart.unit;
    var line = document.createElement("div");
    var key = document.createElement("span");
    key.className = "key"; key.style.background = chart.color;
    line.appendChild(key);
    line.appendChild(document.createTextNode(chart.list[i].label));
    tip.appendChild(strong); tip.appendChild(line);
    tip.hidden = false;
    var r = target.getBoundingClientRect();
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = Math.min(window.innerWidth - tw - 8, Math.max(8, r.left + r.width / 2 - tw / 2));
    tip.style.left = left + "px";
    tip.style.top = Math.max(8, r.top - th - 8) + "px";
  }
  function hideTip() { tip.hidden = true; }
  ["chart-visits", "chart-books"].forEach(function (id) {
    var el = $("#" + id);
    el.addEventListener("pointerover", function (e) { if (e.target.classList.contains("hit")) showTip(e.target); });
    el.addEventListener("pointerleave", hideTip);
    el.addEventListener("focusin", function (e) { if (e.target.classList.contains("hit")) showTip(e.target); });
    el.addEventListener("focusout", hideTip);
  });
  var resizeT;
  window.addEventListener("resize", function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () { if (stats && !$("#tab-analytics").hidden) renderCharts(); }, 150);
  });
  window.addEventListener("scroll", hideTip, { passive: true });

  function renderSourceTable(rows, names) {
    if (!names.length) { $("#sources-table").innerHTML = '<p class="no-data">No visits recorded yet. Share your site or a campaign link to start seeing numbers.</p>'; return; }
    var maxVisits = Math.max.apply(null, names.map(function (s) { return rows[s].session || 0; })) || 1;
    $("#sources-table").innerHTML = "<table><thead><tr><th>Campaign / source</th><th>Visits</th><th>Car views</th><th>Booking requests</th><th>WhatsApp</th><th>Calls</th><th>Booking rate</th></tr></thead><tbody>" +
      names.map(function (s) {
        var r = rows[s];
        return '<tr class="is-clickable' + (s === stats.source ? " is-selected" : "") + '" data-source="' + esc(s) + '" tabindex="0"><td><span class="name">' + esc(SOURCE_LABEL(s)) + "</span></td>" +
          "<td>" + num(r.session) + '<span class="meter" aria-hidden="true"><i style="width:' + Math.round(((r.session || 0) / maxVisits) * 100) + '%"></i></span></td>' +
          "<td>" + num(r.car_view) + "</td><td>" + num(r.book_send) + "</td><td>" + num(r.whatsapp) + "</td><td>" + num(r.call) + "</td><td>" + pct(r.book_send || 0, r.session || 0) + "</td></tr>";
      }).join("") + "</tbody></table>";
  }
  function pickSource(tr) {
    var s = tr.getAttribute("data-source");
    $("#st-source").value = s === stats.source ? "" : s;
    loadStats();
  }
  $("#sources-table").addEventListener("click", function (e) { var tr = e.target.closest("tr[data-source]"); if (tr) pickSource(tr); });
  $("#sources-table").addEventListener("keydown", function (e) { var tr = e.target.closest("tr[data-source]"); if (tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickSource(tr); } });

  function renderCarTable() {
    var rows = groupBy(stats.cars, "item");
    var names = {};
    state.cars.forEach(function (c) { names[c.id] = c.name; });
    var ids = Object.keys(rows).sort(function (a, b) { return (rows[b].car_view || 0) - (rows[a].car_view || 0) || (rows[b].book_send || 0) - (rows[a].book_send || 0); });
    if (!ids.length) { $("#cars-table").innerHTML = '<p class="no-data">No car activity in this period yet.</p>'; return; }
    $("#cars-table").innerHTML = "<table><thead><tr><th>Car</th><th>Page views</th><th>Booking form opened</th><th>Booking requests</th></tr></thead><tbody>" +
      ids.map(function (id) {
        var r = rows[id];
        return '<tr><td><span class="name">' + esc(names[id] || id) + (names[id] ? "" : " (removed)") + "</span></td><td>" + num(r.car_view) + "</td><td>" + num(r.book_open) + "</td><td>" + num(r.book_send) + "</td></tr>";
      }).join("") + "</tbody></table>";
  }
  function renderPageTable() {
    if (!stats.pages.length) { $("#pages-table").innerHTML = '<p class="no-data">No page views in this period yet.</p>'; return; }
    $("#pages-table").innerHTML = "<table><thead><tr><th>Page</th><th>Views</th></tr></thead><tbody>" +
      stats.pages.map(function (p) { return '<tr><td><span class="name">' + esc(p.item || "/") + "</span></td><td>" + num(p.n) + "</td></tr>"; }).join("") + "</tbody></table>";
  }

  /* ---------------- Campaign links ---------------- */
  function slug(s) { return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40); }
  function renderLinks() {
    var sel = $("#lb-page"), cur = sel.value;
    var pages = [["/", "Home page"], ["/fleet", "Fleet page"], ["/pricing", "Pricing page"], ["/list-your-car", "List your car (car owners)"]]
      .concat(state.cars.filter(function (c) { return c.active; }).map(function (c) { return ["/cars/" + c.id, "Car: " + c.name]; }));
    sel.innerHTML = pages.map(function (p) { return '<option value="' + esc(p[0]) + '">' + esc(p[1]) + "</option>"; }).join("");
    if (cur) sel.value = cur;
    var osel = $("#lb-offer"), ocur = osel.value;
    osel.innerHTML = '<option value="">No offer</option>' + (state.offers || []).filter(function (o) { return o.code && o.active; })
      .map(function (o) { return '<option value="' + esc(o.code) + '">' + esc(o.code + " — " + o.title) + "</option>"; }).join("");
    osel.value = ocur;
    updateLink();
    var origin = location.origin;
    var cars = state.cars.filter(function (c) { return c.active; });
    $("#car-links").innerHTML = cars.length ? "<table><thead><tr><th>Car</th><th>Page link</th><th></th></tr></thead><tbody>" + cars.map(function (c) {
      var url = origin + "/cars/" + c.id;
      return '<tr><td><span class="name">' + esc(c.name) + '</span></td><td class="url-cell">' + esc(url) + '</td><td><div class="copy-cell">' +
        '<button type="button" class="btn btn--ghost btn--sm" data-copy="' + esc(url) + '">Copy</button>' +
        '<button type="button" class="btn btn--ghost btn--sm" data-use="/cars/' + esc(c.id) + '">Make campaign link</button></div></td></tr>';
    }).join("") + "</tbody></table>" : '<p class="no-data">No visible cars.</p>';
  }
  function updateLink() {
    var src = $("#lb-source").value === "other" ? slug($("#lb-other").value) || "other" : $("#lb-source").value;
    $("#lb-other-wrap").hidden = $("#lb-source").value !== "other";
    var camp = slug($("#lb-campaign").value);
    var url = location.origin + $("#lb-page").value;
    var params = "utm_source=" + encodeURIComponent(src) + "&utm_medium=" + encodeURIComponent($("#lb-medium").value) + (camp ? "&utm_campaign=" + encodeURIComponent(camp) : "") +
      ($("#lb-offer").value ? "&offer=" + encodeURIComponent($("#lb-offer").value) : "");
    var full = url + "?" + params;
    $("#lb-url").textContent = full;
    $("#lb-open").href = full;
    $("#lb-note").textContent = camp ? "In Analytics this shows as “" + src + " / " + camp + "”." : "Add a campaign name so you can tell your ads apart in Analytics.";
  }
  ["lb-page", "lb-source", "lb-medium", "lb-offer"].forEach(function (id) { $("#" + id).addEventListener("change", updateLink); });
  ["lb-campaign", "lb-other"].forEach(function (id) { $("#" + id).addEventListener("input", updateLink); });
  function copy(text) {
    var done = function () { toast("Link copied."); };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    fallbackCopy(text); done();
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }
  $("#lb-copy").addEventListener("click", function () {
    if (!slug($("#lb-campaign").value)) { $("#lb-campaign").focus(); toast("Add a campaign name first.", true); return; }
    copy($("#lb-url").textContent);
  });
  $("#tab-links").addEventListener("click", function (e) {
    var c = e.target.closest("[data-copy]");
    if (c) copy(c.getAttribute("data-copy"));
    var u = e.target.closest("[data-use]");
    if (u) { $("#lb-page").value = u.getAttribute("data-use"); updateLink(); $("#lb-campaign").focus(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  });

  /* ---------------- One-time links: set up, accept invite, reset password ---------------- */
  function tokenFromHash() {
    var m = location.hash.match(/^#token=([\w-]{20,100})/);
    return m ? m[1] : "";
  }
  function showLinkScreen(token) {
    $("#app").hidden = true;
    $("#login").hidden = true;
    fetch("/api/admin/token?t=" + encodeURIComponent(token), { credentials: "same-origin" }).then(function (r) {
      return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || "This link doesn't work."); return d; });
    }).then(function (info) {
      state.link = { token: token, kind: info.kind };
      var role = info.role === "owner" ? "an owner" : "staff";
      var copyByKind = {
        setup: ["Create your owner account", "Set up the first admin account for Miles4Hire. You'll sign in with this email and password.", "Create account"],
        invite: ["Join the Miles4Hire admin", "You've been invited as " + role + ". Choose a password to finish.", "Create account"],
        reset: ["Choose a new password", "Set a new password for your admin account.", "Save new password"],
      }[info.kind];
      $("#link-title").textContent = copyByKind[0];
      $("#link-intro").textContent = copyByKind[1];
      $("#link-submit").textContent = copyByKind[2];
      $("#link-rule").textContent = "At least " + (info.minPassword || 10) + " characters.";
      $("#link-email-wrap").hidden = info.kind !== "setup";
      $("#link-email").required = info.kind === "setup";
      $("#link-email-fixed").hidden = info.kind === "setup";
      $("#link-email-fixed").textContent = info.email || "";
      $("#link-name-wrap").hidden = info.kind === "reset";
      $("#link-name").required = info.kind !== "reset";
      $("#link-name").value = info.name || "";
      $("#link-email").value = info.email || "";
      $("#link-pass").value = $("#link-pass2").value = "";
      $("#link-error").textContent = "";
      $("#link-screen").hidden = false;
      setTimeout(function () { (info.kind === "setup" ? $("#link-email") : info.kind === "invite" ? $("#link-name") : $("#link-pass")).focus(); }, 30);
    }).catch(function (err) {
      if (history.replaceState) history.replaceState(null, "", "/admin/");
      showLogin(err.message);
    });
  }
  $("#link-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#link-error");
    var pass = $("#link-pass").value;
    err.textContent = "";
    if (state.link.kind === "setup" && !$("#link-email").checkValidity()) { err.textContent = "Enter a valid email address."; return; }
    if (state.link.kind !== "reset" && !$("#link-name").value.trim()) { err.textContent = "Enter your name."; return; }
    if (pass.length < 10) { err.textContent = "Use at least 10 characters for the password."; return; }
    if (pass !== $("#link-pass2").value) { err.textContent = "The two passwords don't match."; return; }
    var btn = $("#link-submit");
    btn.disabled = true;
    api("/api/admin/accept", { method: "POST", body: { token: state.link.token, email: $("#link-email").value, name: $("#link-name").value, password: pass, remember: $("#link-remember").checked } })
      .then(function (res) {
        var kind = state.link.kind;
        state.link = null;
        $("#link-pass").value = $("#link-pass2").value = "";
        if (history.replaceState) history.replaceState(null, "", "/admin/#cars");
        showApp(res.user);
        toast(kind === "reset" ? "Password changed. You're signed in." : "Welcome, " + (res.user.name || res.user.email) + "! You're signed in.");
      })
      .catch(function (e2) { err.textContent = e2.message; })
      .then(function () { btn.disabled = false; });
  });

  /* ---------------- Users (owners) ---------------- */
  function loadUsers() {
    return api("/api/admin/users").then(function (data) { state.users = data; renderUsers(); })
      .catch(function (err) { toast(err.message, true); });
  }
  function initials(u) {
    var parts = String(u.name || u.email || "?").trim().split(/[\s@._-]+/);
    return ((parts[0] || "?").charAt(0) + (parts[1] || "").charAt(0)).toUpperCase();
  }
  function signedIn(s) {
    if (!s) return "Never signed in";
    var d = new Date(s.replace(" ", "T") + "Z");
    return "Last signed in " + d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function shortDate(sec) {
    return new Date(sec * 1000).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }
  function renderUsers() {
    var data = state.users;
    $("#user-list").innerHTML = data.users.map(function (u) {
      var me = u.id === data.me;
      var label = esc(u.name || u.email);
      return '<div class="offer-row user-row' + (u.active ? "" : " is-off") + '" data-uid="' + esc(u.id) + '">' +
        '<div class="avatar" aria-hidden="true">' + esc(initials(u)) + '</div>' +
        '<div><div class="offer-row__title">' + esc(u.name || "(no name)") + (me ? ' <span class="muted-inline">(you)</span>' : "") + '</div>' +
          '<div class="offer-row__meta">' + esc(u.email) + ' · ' + esc(signedIn(u.last_login)) + '</div>' +
          '<div class="pills"><span class="pill ' + (u.role === "owner" ? "pill--gold" : "pill--navy") + '">' + (u.role === "owner" ? "Owner" : "Staff") + '</span>' +
          (u.active ? "" : '<span class="pill pill--off">Switched off</span>') + '</div></div>' +
        '<div class="offer-row__actions">' +
          '<select data-uact="role" aria-label="Access for ' + label + '"' + (me ? " disabled" : "") + '>' +
            '<option value="staff"' + (u.role === "staff" ? " selected" : "") + '>Staff</option>' +
            '<option value="owner"' + (u.role === "owner" ? " selected" : "") + '>Owner</option></select>' +
          (me ? "" : '<button type="button" class="switch" role="switch" data-uact="active" aria-checked="' + (u.active ? "true" : "false") + '" aria-label="Can sign in: ' + label + '" title="' + (u.active ? "Can sign in" : "Switched off") + '"></button>') +
          '<button type="button" class="btn btn--ghost btn--sm" data-uact="reset">Reset password</button>' +
          (me ? "" : '<button type="button" class="icon-btn icon-btn--danger" data-uact="delete" aria-label="Remove ' + label + '" title="Remove">🗑</button>') +
        '</div></div>';
    }).join("");
    $("#invite-wrap").hidden = !data.invites.length;
    $("#invite-list").innerHTML = data.invites.map(function (i) {
      return '<div class="offer-row user-row" data-invite="' + esc(i.id) + '" data-email="' + esc(i.email) + '" data-name="' + esc(i.name) + '" data-role="' + esc(i.role) + '">' +
        '<div class="avatar" aria-hidden="true">✉</div>' +
        '<div><div class="offer-row__title">' + esc(i.email) + '</div>' +
          '<div class="offer-row__meta">Invited as ' + (i.role === "owner" ? "Owner" : "Staff") + ' · link works until ' + esc(shortDate(i.expires_at)) + '</div></div>' +
        '<div class="offer-row__actions">' +
          '<button type="button" class="btn btn--ghost btn--sm" data-iact="again">New link</button>' +
          '<button type="button" class="btn btn--danger-ghost btn--sm" data-iact="cancel">Cancel invite</button>' +
        '</div></div>';
    }).join("");
  }
  function findUser(id) { return state.users.users.filter(function (u) { return u.id === id; })[0]; }
  function editUser(u, change, revert) {
    return api("/api/admin/users/" + encodeURIComponent(u.id), { method: "PUT", body: change })
      .then(function () { toast("Saved."); return loadUsers(); })
      .catch(function (err) { toast(err.message, true); if (revert) revert(); });
  }
  $("#user-list").addEventListener("change", function (e) {
    var sel = e.target.closest("[data-uact=role]");
    if (!sel) return;
    var u = findUser(sel.closest("[data-uid]").getAttribute("data-uid"));
    editUser(u, { role: sel.value }, function () { sel.value = u.role; });
  });
  $("#user-list").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-uact]");
    if (!b) return;
    var u = findUser(b.closest("[data-uid]").getAttribute("data-uid"));
    var act = b.getAttribute("data-uact");
    if (act === "active") editUser(u, { active: !u.active });
    if (act === "reset") {
      api("/api/admin/users/" + encodeURIComponent(u.id) + "/reset", { method: "POST" })
        .then(function (res) { showLinkResult("reset", res, u.name); })
        .catch(function (err) { toast(err.message, true); });
    }
    if (act === "delete") {
      if (!confirm("Remove " + (u.name || u.email) + "?\n\nThey won't be able to sign in any more. To stop them for now, switch their account off instead.")) return;
      api("/api/admin/users/" + encodeURIComponent(u.id), { method: "DELETE" })
        .then(function () { toast("Removed."); loadUsers(); })
        .catch(function (err) { toast(err.message, true); });
    }
  });
  $("#invite-list").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-iact]");
    if (!b) return;
    var row = b.closest("[data-invite]");
    if (b.getAttribute("data-iact") === "cancel") {
      api("/api/admin/invites/" + encodeURIComponent(row.getAttribute("data-invite")), { method: "DELETE" })
        .then(function () { toast("Invite cancelled."); loadUsers(); })
        .catch(function (err) { toast(err.message, true); });
    } else {
      sendInvite({ email: row.getAttribute("data-email"), name: row.getAttribute("data-name"), role: row.getAttribute("data-role") });
    }
  });

  var userDialog = $("#user-dialog");
  function openUserDialog() {
    $("#user-dialog-title").textContent = "Invite someone";
    $("#user-body").hidden = false;
    $("#user-result").hidden = true;
    $("#u-submit").hidden = false;
    $("#u-cancel").textContent = "Cancel";
    $("#u-email").value = $("#u-name").value = "";
    $("#u-role").value = "staff";
    $("#u-error").textContent = "";
    if (userDialog.showModal) userDialog.showModal(); else userDialog.setAttribute("open", "");
    setTimeout(function () { $("#u-email").focus(); }, 30);
  }
  function closeUserDialog() { if (userDialog.close) userDialog.close(); else userDialog.removeAttribute("open"); }
  $$("[data-user-close]").forEach(function (b) { b.addEventListener("click", closeUserDialog); });
  $("#add-user").addEventListener("click", openUserDialog);
  function sendInvite(body) {
    return api("/api/admin/users/invite", { method: "POST", body: body })
      .then(function (res) { showLinkResult("invite", res, body.name); loadUsers(); })
      .catch(function (err) {
        if (userDialog.open && !$("#user-body").hidden) $("#u-error").textContent = err.message; else toast(err.message, true);
      });
  }
  $("#user-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!$("#u-email").checkValidity() || !$("#u-email").value) { $("#u-error").textContent = "Enter a valid email address."; return; }
    var btn = $("#u-submit");
    btn.disabled = true;
    sendInvite({ email: $("#u-email").value, name: $("#u-name").value, role: $("#u-role").value })
      .then(function () { btn.disabled = false; });
  });
  function showLinkResult(kind, res, name) {
    var who = name || res.email;
    var msg = kind === "invite"
      ? "Hi " + (name || "") + ", you're invited to the Miles4Hire admin. Open this link to choose your password: " + res.link
      : "Hi " + (name || "") + ", use this link to choose a new password for the Miles4Hire admin: " + res.link;
    msg = msg.replace("Hi , ", "Hi, ");
    $("#user-dialog-title").textContent = kind === "invite" ? "Invite link ready" : "Password reset link";
    $("#u-result-text").textContent = kind === "invite"
      ? "Send this link to " + who + ". When they open it they choose their own password and are signed in."
      : "Send this link to " + who + ". It lets them choose a new password; their old one stops working once they do.";
    $("#u-link").textContent = res.link;
    $("#u-whatsapp").href = "https://wa.me/?text=" + encodeURIComponent(msg);
    $("#u-mail").href = "mailto:" + encodeURIComponent(res.email) + "?subject=" + encodeURIComponent(kind === "invite" ? "Your Miles4Hire admin invite" : "Reset your Miles4Hire admin password") + "&body=" + encodeURIComponent(msg);
    $("#u-expiry").textContent = "Works once, until " + shortDate(res.expires_at) + ".";
    $("#user-body").hidden = true;
    $("#user-result").hidden = false;
    $("#u-submit").hidden = true;
    $("#u-cancel").textContent = "Done";
    if (!userDialog.open) { if (userDialog.showModal) userDialog.showModal(); else userDialog.setAttribute("open", ""); }
  }
  $("#u-copy").addEventListener("click", function () { copy($("#u-link").textContent); });

  /* ---------------- My account ---------------- */
  function renderAccount() {
    if (!state.me) return;
    $("#acc-name").value = state.me.name || "";
    $("#acc-email").value = state.me.email || "";
    $("#acc-new").value = $("#acc-new2").value = $("#acc-current").value = "";
    $("#acc-error").textContent = "";
    $("#acc-role").textContent = "Your access: " + (state.me.role === "owner" ? "Owner" : "Staff");
  }
  $("#account-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#acc-error");
    var next = $("#acc-new").value;
    err.textContent = "";
    if (!$("#acc-email").checkValidity() || !$("#acc-email").value) { err.textContent = "Enter a valid email address."; return; }
    if (next && next.length < 10) { err.textContent = "Use at least 10 characters for the new password."; return; }
    if (next !== $("#acc-new2").value) { err.textContent = "The two new passwords don't match."; return; }
    if (!$("#acc-current").value) { err.textContent = "Enter your current password to save changes."; return; }
    var btn = this.querySelector("button[type=submit]");
    btn.disabled = true;
    api("/api/admin/account", { method: "PUT", body: { name: $("#acc-name").value, email: $("#acc-email").value, current_password: $("#acc-current").value, new_password: next } })
      .then(function (res) { setMe(res.user); renderAccount(); toast(next ? "Saved. Your password is changed." : "Saved."); })
      .catch(function (e2) { err.textContent = e2.message; })
      .then(function () { btn.disabled = false; });
  });

  /* ---------------- Start ---------------- */
  function start() {
    if (tokenFromHash()) return showLinkScreen(tokenFromHash());
    fetch("/api/admin/me", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (me) {
      if (me.loggedIn) return showApp(me.user);
      showLogin(me.setupNeeded ? "This admin isn't set up yet. Open the setup link you were given to create the owner account." : "");
    }).catch(function () { showLogin("Can't reach the server. Check your connection and reload."); });
  }
  start();
})();
