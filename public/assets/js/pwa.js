/* Miles4Hire app (PWA): registers the offline helper and offers "Add to Home Screen". */
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(function () { /* the site works without it */ });
  });

  var KEY = "m4h-app-banner", INSTALLED = "m4h-app-installed", IOS_SHOWN = "m4h-app-ios-hint";
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  // Opened from the home screen: it's installed, so never offer it again
  var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (standalone) { set(INSTALLED, "1"); document.documentElement.classList.add("is-app"); return; }
  if (get(INSTALLED)) return;

  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var deferred = null;

  var css = document.createElement("style");
  css.textContent =
    ".app-banner{position:fixed;left:12px;right:12px;bottom:12px;z-index:70;max-width:440px;margin:0 auto;display:flex;align-items:center;gap:12px;" +
    "padding:12px 12px 12px 14px;background:#faf9f6;border:1px solid #e6dcc0;border-top:3px solid #c9a646;border-radius:14px;" +
    "box-shadow:0 10px 30px rgba(43,58,79,.18);font:14px/1.4 'DM Sans',system-ui,sans-serif;color:#2b3a4f;transform:translateY(140%);transition:transform .35s ease}" +
    ".app-banner.is-shown{transform:none}" +
    ".app-banner img{width:44px;height:44px;border-radius:10px;flex:none;border:1px solid #eee6cf}" +
    ".app-banner__text{flex:1;min-width:0}.app-banner__text strong{display:block;font-size:15px}" +
    ".app-banner__text span{color:#5c5a52;font-size:13px}" +
    ".app-banner__go{flex:none;height:38px;padding:0 16px;border:0;border-radius:999px;background:#c9a646;color:#fff;font:600 14px 'DM Sans',system-ui,sans-serif;cursor:pointer}" +
    ".app-banner__go:hover{background:#b08f33}" +
    ".app-banner__x{flex:none;width:30px;height:30px;border:0;background:none;color:#8a877d;font-size:22px;line-height:1;cursor:pointer}" +
    ".app-share{display:inline-block;width:14px;height:16px;vertical-align:-2px;margin:0 2px}" +
    ".footer-app{display:inline-flex;align-items:center;gap:6px;margin-top:14px;padding:8px 14px;border:1px solid #c9a646;border-radius:999px;background:none;color:inherit;font:inherit;font-size:14px;cursor:pointer}" +
    ".footer-app:hover{background:rgba(201,166,70,.12)}";
  document.head.appendChild(css);

  function dismissed() { return Date.now() - Number(get(KEY) || 0) < 14 * 864e5; }
  function remember() { set(KEY, String(Date.now())); }
  function installed() { set(INSTALLED, "1"); deferred = null; hide(); footerButton(false); }

  var SHARE = '<svg class="app-share" viewBox="0 0 14 16" aria-hidden="true"><path d="M7 1v9M3.5 4.5 7 1l3.5 3.5M2 7.5V15h10V7.5" fill="none" stroke="#2b7cf6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function banner(text, button) {
    if (document.getElementById("app-banner") || get(INSTALLED)) return;
    var el = document.createElement("div");
    el.className = "app-banner";
    el.id = "app-banner";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Install the Miles4Hire app");
    el.innerHTML = '<img src="/assets/img/app/icon-192.png" alt="">' +
      '<div class="app-banner__text"><strong>Get the Miles4Hire app</strong><span>' + text + '</span></div>' +
      (button ? '<button type="button" class="app-banner__go">' + button + '</button>' : "") +
      '<button type="button" class="app-banner__x" aria-label="Not now">&times;</button>';
    document.body.appendChild(el);
    var cookie = document.getElementById("cookie");
    function place() { el.style.bottom = cookie && cookie.classList.contains("is-shown") ? (cookie.offsetHeight + 12) + "px" : ""; }
    place();
    if (cookie && window.MutationObserver) new MutationObserver(place).observe(cookie, { attributes: true, attributeFilter: ["class"] });
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("is-shown"); }); });
    el.querySelector(".app-banner__x").addEventListener("click", function () { remember(); hide(); });
    var go = el.querySelector(".app-banner__go");
    if (go) go.addEventListener("click", install);
  }
  function hide() {
    var el = document.getElementById("app-banner");
    if (!el) return;
    el.classList.remove("is-shown");
    setTimeout(function () { el.remove(); }, 400);
  }
  function install() {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (c) {
        if (c && c.outcome === "accepted") installed(); else { deferred = null; hide(); }
      }).catch(function () {});
    } else if (ios) {
      hide();
      banner("Tap " + SHARE + " <b>Share</b>, then <b>Add to Home Screen</b>.", "");
    }
  }

  // Footer: a permanent "Install the app" button (shown only where installing is possible)
  function footerButton(show) {
    var btn = document.getElementById("footer-app");
    if (!btn) {
      var spot = document.querySelector(".site-footer .footer-about");
      if (!spot || !show) return;
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "footer-app";
      btn.className = "footer-app";
      btn.innerHTML = "&#128242; Install the Miles4Hire app";
      btn.addEventListener("click", install);
      spot.insertAdjacentElement("afterend", btn);
    }
    btn.hidden = !show;
  }

  // Android / Chrome / Edge: the browser says the site can be installed
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    footerButton(true);
    if (!dismissed()) setTimeout(function () { banner("Book faster from your home screen.", "Install"); }, 2500);
  });
  window.addEventListener("appinstalled", installed);

  // Android Chrome: ask the browser whether the app is already on this phone
  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then(function (apps) { if (apps && apps.length) installed(); }).catch(function () {});
  }

  // iPhone / iPad: Safari can't tell a website whether it was added to the home screen,
  // so the "how to install" tip is shown only once per phone, never again.
  if (ios) {
    footerButton(true);
    if (!get(IOS_SHOWN)) setTimeout(function () {
      if (get(INSTALLED)) return;
      set(IOS_SHOWN, "1");
      banner("Tap " + SHARE + " <b>Share</b>, then <b>Add to Home Screen</b>.", "");
    }, 2500);
  }
})();
