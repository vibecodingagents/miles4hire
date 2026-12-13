/*
 * List your car (miles4hire.in/list-your-car)
 *
 * The owner form is the only form on the website that goes to Zoho CRM. The Zoho web form is
 * connected in Admin → Options → Zoho CRM form; /api/settings then carries its address, its hidden
 * keys and the names of its fields. The browser posts the lead straight to Zoho, the same way
 * Zoho's own embed code does, into a hidden frame so the visitor stays on this page.
 * If no Zoho form is connected yet, the details open in WhatsApp instead, so no lead is lost.
 */
(function () {
  "use strict";
  var form = document.getElementById("owner-form");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var WHATSAPP = "917022083769";
  var zoho = null;

  var settings = fetch("/api/settings", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (s) {
      if (s.whatsapp) WHATSAPP = String(s.whatsapp).replace(/\D/g, "");
      zoho = s.zoho && s.zoho.action ? s.zoho : null;
    })
    .catch(function () { /* fall back to WhatsApp */ });

  function val(id) { return ($(id).value || "").trim(); }
  function track(metric, item) { if (window.M4H_TRACK) window.M4H_TRACK(metric, item); }

  /* Which field of the connected Zoho form takes which value (Zoho names fields by their label). */
  function zohoField(names, re) {
    for (var i = 0; i < names.length; i++) if (re.test(names[i])) return names[i];
    return null;
  }

  function details() {
    var lines = [
      "Car: " + val("o-car") + " (" + val("o-year") + ", " + val("o-fuel") + ", " + val("o-trans") + ")",
      "Kilometres driven: " + (val("o-km") || "not given"),
      "Area: " + val("o-area"),
      "Wants to list: " + val("o-avail")
    ];
    if (val("o-msg")) lines.push("Message: " + val("o-msg"));
    var src = "";
    try { src = localStorage.getItem("m4h-src") || ""; } catch (e) { /* ignore */ }
    lines.push("From: miles4hire.in/list-your-car" + (src ? " (campaign: " + src + ")" : ""));
    return lines.join("\n");
  }

  // "HSR Layout" -> "HSR Layout, Bangalore"; "bangalore" -> "Bangalore"; "Indiranagar, Bengaluru" stays as typed
  function cityText(area) {
    area = String(area || "").trim();
    if (/^(bangalore|bengaluru|blr)$/i.test(area)) return "Bangalore";
    if (/\b(bangalore|bengaluru|blr)\b/i.test(area)) return area;
    return area ? area + ", Bangalore" : "Bangalore";
  }

  function sendToZoho() {
    var names = zoho.fields || [];
    var name = val("o-name"), mobile = val("o-mobile"), email = val("o-email");
    var parts = name.split(/\s+/), last = parts.length > 1 ? parts.pop() : name, first = parts.length && name !== last ? parts.join(" ") : "";
    var values = {};
    var set = function (re, v) { var f = zohoField(names, re); if (f && v) values[f] = v; return !!f; };
    if (!set(/^first[ _]?name$/i, first)) last = name;       // no First Name field: whole name in Last Name
    set(/^last[ _]?name$/i, last);
    if (!set(/^mobile$/i, mobile)) set(/^phone$/i, mobile);
    set(/^e-?mail$/i, email);
    set(/city$/i, cityText(val("o-area")));
    set(/^company$/i, val("o-car"));                          // free plan: no custom fields, so Company holds the car model
    set(/^description$/i, details());

    var target = "zoho-frame-" + Date.now();
    var frame = document.createElement("iframe");
    frame.name = target; frame.title = "Sending"; frame.hidden = true;
    document.body.appendChild(frame);
    var post = document.createElement("form");
    post.method = "POST"; post.action = zoho.action; post.target = target; post.acceptCharset = "UTF-8"; post.hidden = true;
    var add = function (k, v) { var i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; post.appendChild(i); };
    Object.keys(zoho.hidden || {}).forEach(function (k) { add(k, zoho.hidden[k]); });
    Object.keys(values).forEach(function (k) { add(k, values[k]); });
    document.body.appendChild(post);

    return new Promise(function (resolve) {
      var finished = false;
      var finish = function () { if (finished) return; finished = true; resolve(); setTimeout(function () { post.remove(); frame.remove(); }, 1000); };
      frame.addEventListener("load", finish);
      setTimeout(finish, 8000);           // Zoho answered slowly: the lead is on its way
      post.submit();
    });
  }

  function sendOnWhatsApp() {
    var text = "Hi Miles4Hire! I'd like to list my car.\n\nName: " + val("o-name") + "\nMobile: " + val("o-mobile") +
      (val("o-email") ? "\nEmail: " + val("o-email") : "") + "\n" + details();
    window.open("https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text), "_blank", "noopener");
  }

  function done(text) {
    form.hidden = true;
    if (text) $("o-done-text").textContent = text;
    $("o-done").hidden = false;
    $("o-done").focus();
    $("list-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("o-error");
    err.textContent = "";
    if (!form.reportValidity()) return;
    var digits = val("o-mobile").replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) {
      err.textContent = "Please enter a valid mobile number (10 digits).";
      $("o-mobile").focus();
      return;
    }
    if (val("o-website")) { done(); return; }     // filled by a bot: pretend it worked
    var btn = $("o-submit");
    btn.disabled = true;
    btn.classList.add("is-busy");
    settings.then(function () {
      if (zoho) {
        return sendToZoho().then(function () { track("owner_lead", "zoho"); done(); });
      }
      sendOnWhatsApp();
      track("owner_lead", "whatsapp");
      done("WhatsApp has opened with your car details. Press send there and our team will reply soon.");
    }).catch(function () {
      err.textContent = "Something went wrong. Please try again, or message us on WhatsApp.";
    }).then(function () { btn.disabled = false; btn.classList.remove("is-busy"); });
  });
})();
