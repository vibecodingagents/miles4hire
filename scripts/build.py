"""Builds the 5 HTML pages (shared header, footer, cookie bar, booking modal) and
bakes the car cards into the HTML from assets/js/cars.js, so the site shows its
full content even before (or without) JavaScript.

Also writes templates/car.html (the worker fills it in for every /cars/<id> page),
404.html, and 1200x630 share images for the built-in cars (assets/img/og/).

Run after editing cars.js or any page text:   python3 scripts/build.py
"""
import json, os, re

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public") + os.sep


def load_cars():
    src = open(OUT + "assets/js/cars.js", encoding="utf-8").read()
    def grab(name):
        m = re.search(r"window\." + name + r"\s*=\s*(\[.*?\]);", src, re.S)
        body = re.sub(r"(?m)^\s*/\*.*?\*/", "", m.group(1))
        body = re.sub(r"([{,]\s*)([A-Za-z_]\w*)\s*:", r'\1"\2":', body)  # quote keys
        return json.loads(body)
    return grab("M4H_CARS"), grab("M4H_FLEET_ORDER")


CARS, FLEET_ORDER = load_cars()
BY_ID = {c["id"]: c for c in CARS}
ORDERED = [BY_ID[i] for i in FLEET_ORDER if i in BY_ID]
DUR = [("12H", "12 Hours", "12 HR"), ("24H", "24 Hours", "24 HR"), ("5 Days", "5 Days", "5 DAY"), ("10 Days", "10 Days", "10 DAY")]

ARROW = '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'
CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>'
PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>'
CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z"/></svg>'
MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>'
CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>'
SLIDERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>'
IG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>'
FB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3.5h-2.5A3.5 3.5 0 0 0 9 7v3H6.5v3.5H9v7h3.5v-7H15l.5-3.5h-3V7.5c0-.6.4-1 1-1H15z"/></svg>'
LI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9.5v10M5 5.2v.1M10 19.5v-10M10 13.5c0-2.4 1.6-4 3.7-4s3.3 1.4 3.3 4v6"/></svg>'

NAV = [("home", "Home", "index.html"), ("fleet", "Fleet", "fleet.html"), ("pricing", "Pricing", "pricing.html"), ("offers", "Offers", "offers.html"), ("about", "About", "about.html"), ("contact", "Contact", "contact.html")]

# ---------------------------------------------------------------- car cards (mirror assets/js/main.js)
SEATS_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.5c2 .2 3.4 1.6 4 4"/></svg>'
FUEL_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M3 20h12M4 10h10M14 9l3 2v6.5a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg>'
GEAR_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'


def inr(n):
    s = str(int(n))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:]); head = head[:-2]
        if head: parts.insert(0, head)
        s = ",".join(parts) + "," + tail
    return "₹" + s


def esc(t):
    return str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def badge_cls(b):
    return {"Popular": "badge badge--orange", "Adventure": "badge badge--navy"}.get(b, "badge")


def car_img(c):
    return c.get("image") or f'assets/img/cars/{c["id"]}.webp'


def car_url(c):
    return f'cars/{c["id"]}'


def media(c, extra=""):
    return (f'<div class="car-card__media"><a href="{car_url(c)}" tabindex="-1" aria-hidden="true"><img src="{car_img(c)}" alt="{esc(c["name"])} self-drive rental in Bangalore" '
            f'loading="lazy" decoding="async" width="480" height="270"></a>{extra}</div>')


def car_name(c):
    return f'<h3 class="car-card__name"><a href="{car_url(c)}">{esc(c["name"])}</a></h3>'


def book(c, label):
    return f'<button type="button" class="btn btn--gold btn--block " data-book="{c["id"]}">{label} {ARROW}</button>'


def dot_specs(c):
    return (f'<div class="specs"><span>{c["seats"]} Seats</span><i class="dot"></i><span>{esc(c["fuel"])}</span>'
            f'<i class="dot"></i><span>{esc(c["transmission"])}</span></div>')


def icon_specs(c):
    return (f'<div class="specs specs--icons"><span>{SEATS_I}{c["seats"]} seats</span><span>{FUEL_I}{esc(c["fuel"])}</span>'
            f'<span>{GEAR_I}{esc(c["transmission"])}</span></div>')


def home_card(c):
    p = c["prices"]
    return (f'<article class="car-card reveal" data-category="{c["category"]}">' + media(c, f'<span class="tag">{c["category"]}</span>') +
            f'<div class="car-card__body">' + car_name(c) + dot_specs(c) +
            f'<div class="price-box"><div><small>12 Hours</small><strong>{inr(p[0])}</strong></div>'
            f'<div class="is-hl"><small>24 Hours</small><strong>{inr(p[1])}</strong></div>'
            f'<div><small>5 Days</small><strong>{inr(p[2])}</strong></div>'
            f'<div><small>10 Days</small><strong>{inr(p[3])}</strong></div></div>' + book(c, "Book Now") + '</div></article>')


def fleet_card(c):
    p = c["prices"]
    badge = f'<span class="{badge_cls(c["badge"])}">{c["badge"]}</span>' if c.get("badge") else ""
    cells = "".join(f'<div class="{"is-hl" if i == 1 else ""}"><strong>{inr(p[i])}</strong><small>{d[0]}</small></div>' for i, d in enumerate(DUR))
    return (f'<article class="car-card car-card--fleet reveal" data-id="{c["id"]}" data-category="{c["category"]}">' +
            media(c, badge + f'<span class="tag tag--right">{c["category"]}</span>') +
            f'<div class="car-card__body">' + car_name(c) + icon_specs(c) +
            f'<div class="price-strip">{cells}</div>' + book(c, "Book Now") + '</div></article>')


def pricing_card(c, d=1):
    p = c["prices"]
    cells = "".join(f'<div><small>{x[2]}</small><strong>{inr(p[i])}</strong></div>' for i, x in enumerate(DUR))
    return (f'<article class="car-card car-card--pricing reveal" data-category="{c["category"]}">' + media(c, f'<span class="tag">{c["category"]}</span>') +
            f'<div class="car-card__body"><div class="car-card__head">' + car_name(c) +
            f'<div class="big-price"><strong>{inr(p[d])}</strong><small>{DUR[d][1]}</small></div></div>' + dot_specs(c) +
            f'<div class="price-strip">{cells}</div>' + book(c, "Book This Car") + '</div></article>')


HOME_CARDS = "".join(home_card(c) for c in CARS)
PICKS_CARDS = "".join(fleet_card(c) for c in CARS if c.get("pick"))
FLEET_CARDS = "".join(fleet_card(c) for c in ORDERED)
PRICING_CARDS = "".join(pricing_card(c) for c in ORDERED)



SITE = "https://miles4hire.in"
PAGE_PATHS = {"home": "/", "fleet": "/fleet", "pricing": "/pricing", "offers": "/offers", "about": "/about", "contact": "/contact", "list": "/list-your-car"}
BUSINESS_LD = json.dumps({
    "@context": "https://schema.org", "@type": "AutoRental", "name": "Miles4Hire",
    "description": "Self-drive car rental in Bangalore: hatchbacks, sedans, SUVs and 7-seaters by the hour, day, week or month.",
    "url": SITE + "/", "logo": SITE + "/assets/img/logo.png", "image": SITE + "/assets/img/hero-car.jpg",
    "areaServed": {"@type": "City", "name": "Bengaluru"}, "priceRange": "₹₹",
}, ensure_ascii=False)


def seo_extra(page, og_image):
    """Canonical address, share-card tags and structured data for the static pages."""
    if page not in PAGE_PATHS:
        return ""
    url = SITE + PAGE_PATHS[page]
    out = f"""
<link rel="canonical" href="{url}">
<meta property="og:url" content="{url}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{og_image}">"""
    if page == "home":
        out += f'\n<script type="application/ld+json">{BUSINESS_LD}</script>'
    return out


APP_TAGS = """
<link rel="manifest" href="/manifest.json">
<link rel="apple-touch-icon" href="/assets/img/app/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Miles4Hire">
<meta name="apple-mobile-web-app-status-bar-style" content="default">"""


def head(title, desc, page, extra="", og_image="assets/img/hero-car.jpg", root=""):
    if not og_image.startswith(("http", "%%")):
        og_image = SITE + "/" + og_image.lstrip("/")
    extra = seo_extra(page, og_image) + extra
    if page != "list":  # the List your car page is left exactly as it is
        extra += APP_TAGS
    return f'''<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#faf9f6">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{og_image}">
<meta property="og:site_name" content="Miles4Hire">
<meta property="og:locale" content="en_IN">{extra}
<link rel="icon" href="assets/img/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/styles.css">
</head>
<body data-page="{page}" data-root="{root}">
<script>document.documentElement.classList.add("js")</script>
<a class="sr-only" href="#main">Skip to content</a>
'''


def header(page):
    links = "".join(f'<a href="{h}"{" class=\"is-active\" aria-current=\"page\"" if k == page else ""}>{n}</a>' for k, n, h in NAV)
    mlinks = "".join(f'<a class="link{" is-active" if k == page else ""}" href="{h}">{n}</a>' for k, n, h in NAV)
    return f'''<div class="offer-bar" id="offer-bar" hidden></div>
<header class="site-header">
  <div class="container">
    <a class="brand" href="index.html" aria-label="Miles4Hire home"><img src="assets/img/logo.png" alt="Miles4Hire" width="185" height="26"></a>
    <nav class="nav" aria-label="Main">{links}</nav>
    <div class="header-actions">
      <button type="button" class="btn btn--gold" data-book>Book Now</button>
      <button type="button" class="menu-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav"><span></span></button>
    </div>
  </div>
</header>
<div class="mobile-nav" id="mobile-nav">
  {mlinks}
  <div class="mobile-nav__actions">
    <button type="button" class="btn btn--gold" data-book>Book Now {ARROW}</button>
    <a class="btn btn--ghost" href="https://wa.me/917022083769" target="_blank" rel="noopener">{CHAT} Chat on WhatsApp</a>
  </div>
</div>
<main id="main">
'''


FOOTER = f'''</main>
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <a class="footer-logo" href="index.html" aria-label="Miles4Hire home"><img src="assets/img/logo.png" alt="Miles4Hire" width="185" height="26"></a>
        <p class="footer-about">Bangalore's premium self-drive car rental. Your road, your rules — drive the car you deserve.</p>
      </div>
      <div>
        <h4 class="footer-title">Quick Links</h4>
        <ul class="footer-links">
          <li><a href="fleet.html">Browse Fleet</a></li>
          <li><a href="pricing.html">Pricing &amp; Plans</a></li>
          <li><a href="about.html#how-it-works">How It Works</a></li>
          <li><a href="pricing.html#faq">FAQs</a></li>
          <li><a href="offers.html">Offers</a></li>
          <li><a href="contact.html">Contact Us</a></li>
        </ul>
      </div>
      <div>
        <h4 class="footer-title">Contact</h4>
        <address class="footer-contact">
          <span>123 MG Road, Bengaluru<br>Karnataka 560001</span>
          <a href="tel:+918012345678">+91 80 1234 5678</a>
          <a href="mailto:hello@miles4hire.in">hello@miles4hire.in</a>
        </address>
      </div>
      <div>
        <h4 class="footer-title">Follow Us</h4>
        <div class="socials">
          <a href="#" aria-label="Instagram">{IG}</a>
          <a href="#" aria-label="Facebook">{FB}</a>
          <a href="#" aria-label="LinkedIn">{LI}</a>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© <span id="year">2026</span> Miles4Hire. All rights reserved.</span>
      <span>Self-drive car rental · Bangalore</span>
    </div>
  </div>
</footer>

<div class="cookie" id="cookie" role="region" aria-label="Cookie consent">
  <div class="container">
    <div>
      <h4>Cookie Consent</h4>
      <p>We serve cookies. We use tools, such as cookies, to enable essential services and functionality on our site and to collect data on how visitors interact with our site, products and services. By clicking Accept, you agree to our use of these tools for advertising, analytics and support.</p>
    </div>
    <div class="cookie__actions">
      <button type="button" class="btn btn--decline" data-cookie="declined">Decline</button>
      <button type="button" class="btn btn--gold" data-cookie="accepted">Accept</button>
    </div>
  </div>
</div>

<div class="modal" id="book-modal" role="dialog" aria-modal="true" aria-labelledby="book-title">
  <div class="modal__backdrop" data-close></div>
  <div class="modal__dialog">
    <button type="button" class="modal__close" aria-label="Close" data-close>&times;</button>
    <h2 id="book-title">Book Your Car</h2>
    <p class="lead">Pick your car and dates — we'll confirm your booking on WhatsApp.</p>
    <form class="form" id="book-form" novalidate>
      <div class="full"><label for="b-car">Car <i>*</i></label><select id="b-car" required></select></div>
      <div><label for="b-duration">Duration <i>*</i></label>
        <select id="b-duration" required><option value="0">12 Hours</option><option value="1" selected>24 Hours</option><option value="2">5 Days</option><option value="3">10 Days</option><option value="4">30 Days</option><option value="custom">Custom days…</option></select></div>
      <div class="b-days" id="b-days-wrap" hidden><label for="b-days">Number of days <i>*</i></label><input type="number" id="b-days" min="1" max="90" value="3" inputmode="numeric"></div>
      <div><label for="b-pickup">Pick-up <i>*</i></label>
        <select id="b-pickup" required><option>Our Bangalore hub</option><option>Doorstep delivery</option><option>Airport delivery</option></select></div>
      <div><label for="b-start">Pick-up date <i>*</i></label><input type="date" id="b-start" required></div>
      <div><label for="b-time">Pick-up time <i>*</i></label><input type="time" id="b-time" value="09:00" required></div>
      <div><label for="b-name">Full Name <i>*</i></label><input id="b-name" autocomplete="name" placeholder="Rahul Sharma" required></div>
      <div><label for="b-phone">Phone <i>*</i></label><input id="b-phone" type="tel" autocomplete="tel" placeholder="+91 98765 43210" pattern="[0-9+ \\(\\)\\-]{{8,}}" required></div>
      <div class="full b-code"><label for="b-code">Offer code</label>
        <div class="code-row"><input id="b-code" autocomplete="off" autocapitalize="characters" placeholder="Have a code? Enter it here"><button type="button" class="btn btn--ghost" id="b-code-apply">Apply</button></div>
        <p class="offer-msg" id="b-offer" role="status" aria-live="polite"></p></div>
      <div class="quote"><span id="b-price-label">Estimated total (incl. GST)</span><strong id="b-price">—</strong></div>
      <button type="submit" class="btn btn--gold btn--lg full">Send Booking on WhatsApp {ARROW}</button>
    </form>
  </div>
</div>

<script src="assets/js/cars.js"></script>
<script src="assets/js/main.js"></script>
<script src="assets/js/pwa.js"></script>
</body>
</html>
'''


SEO_PAGES = []  # built-in titles and descriptions, shown in the admin SEO tab as the defaults


def page(fname, title, desc, key, body):
    SEO_PAGES.append({"page": key, "path": PAGE_PATHS.get(key, "/"), "title": title, "description": desc})
    open(OUT + fname, "w").write(head(title, desc, key) + header(key) + body + FOOTER)


# ---------------------------------------------------------------- HOME
home = f'''
<section class="hero accent-bar">
  <div class="hero__content">
    <div class="hero__inner">
      <span class="eyebrow">Self-Drive Car Rental · Bangalore</span>
      <h1>Drive the Car <em>You Deserve</em></h1>
      <p class="hero__lead">Bangalore's finest self-drive car rental. Choose your car, set your route, and go — no driver, no hassle.</p>
      <form class="search-card" id="hero-search">
        <label class="field-label" for="s-loc">Pick-up Location</label>
        <div class="input-icon">{PIN}<input id="s-loc" value="Bangalore" readonly></div>
        <div class="search-card__row">
          <div><label class="field-label" for="s-start">Start Date</label><div class="input-icon">{CAL}<input type="date" id="s-start" aria-label="Start date"></div></div>
          <div><label class="field-label" for="s-end">End Date</label><div class="input-icon">{CAL}<input type="date" id="s-end" aria-label="End date"></div></div>
          <button type="submit" class="btn btn--gold">Find a Car {ARROW}</button>
        </div>
      </form>
    </div>
  </div>
  <div class="hero__media"><img src="assets/img/hero-car.jpg" alt="Silver car in a studio" fetchpriority="high" width="1000" height="771"></div>
</section>

<section class="section" id="fleet">
  <div class="container">
    <span class="eyebrow">Our Fleet</span>
    <h2 class="section-title">A Car for Every Journey</h2>
    <p class="section-sub">From city commutes to weekend escapes — pick the perfect drive.</p>
    <div class="car-grid" id="home-cars">{HOME_CARDS}</div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <span class="eyebrow">Why Miles4Hire</span>
    <h2 class="section-title">Built for the Discerning Driver</h2>
    <div class="features">
      <div class="feature reveal"><div class="feature__num">01</div><h3>Zero Hidden Charges</h3><p>Transparent pricing from the start. What you see is what you pay.</p></div>
      <div class="feature reveal"><div class="feature__num">02</div><h3>Flexible Pickup</h3><p>Pick up at our hub or get the car delivered to your doorstep.</p></div>
      <div class="feature reveal"><div class="feature__num">03</div><h3>Fully Insured</h3><p>Every car comes with comprehensive insurance for your peace of mind.</p></div>
      <div class="feature reveal"><div class="feature__num">04</div><h3>24/7 Roadside Support</h3><p>Our team is always on call, wherever your journey takes you.</p></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <span class="eyebrow">What Customers Say</span>
    <h2 class="section-title">Trusted by Bangalore Drivers</h2>
    <div class="testimonials">
      <figure class="testimonial reveal">
        <div class="stars" aria-label="5 out of 5 stars">{STAR * 5}</div>
        <blockquote>“Booked a Creta for a Coorg trip — the car was spotless, the process was seamless. Miles4Hire is now my go-to for every road trip.”</blockquote>
        <cite>Arjun Mehta<span>Indiranagar, Bangalore</span></cite>
      </figure>
      <figure class="testimonial reveal">
        <div class="stars" aria-label="5 out of 5 stars">{STAR * 5}</div>
        <blockquote>“Finally a rental service that doesn't surprise you with hidden fees. Clean cars, honest pricing, and great support. Highly recommended.”</blockquote>
        <cite>Priya Sharma<span>Koramangala, Bangalore</span></cite>
      </figure>
    </div>
  </div>
</section>

<section class="cta-dark">
  <img class="cta-dark__bg" src="assets/img/cta-night-city.jpg" alt="" loading="lazy">
  <div class="container">
    <h2>Your Next Drive Starts Here</h2>
    <p>Join thousands of Bangaloreans who choose Miles4Hire for every journey — weekend escapes, daily commutes, and everything in between.</p>
    <button type="button" class="btn btn--gold btn--lg" data-book>Book Now {ARROW}</button>
  </div>
</section>
'''
page("index.html", "Miles4Hire — Self-Drive Car Rental in Bangalore",
     "Bangalore's finest self-drive car rental. 13 cars from ₹1,850 — hatchbacks, sedans, SUVs, MPVs and MUVs. No hidden charges, fully insured, doorstep delivery.",
     "home", home)

# ---------------------------------------------------------------- FLEET
cats = ["All", "Hatchback", "Sedan", "SUV", "MPV", "MUV"]
tabs = "".join(f'<button type="button" class="cat-tab{" is-active" if c == "All" else ""}" role="tab" data-cat="{c}" aria-selected="{"true" if c == "All" else "false"}">{c}</button>' for c in cats)
fleet = f'''
<section class="page-head" style="padding-bottom:64px">
  <div class="container">
    <span class="eyebrow">Our Fleet</span>
    <h1>Drive the Car<br><span class="gold-text">You Deserve</span></h1>
    <p>{len(CARS)} cars across {len({c["category"] for c in CARS})} categories. Every one serviced, insured, and ready to go.</p>
    <div class="cat-tabs" role="tablist" aria-label="Car category">{tabs}</div>
  </div>
</section>

<section class="picks">
  <div class="container">
    <div class="picks__head"><span class="eyebrow">Editor's Picks</span><h2>Most Popular Drives</h2></div>
    <div class="car-grid" id="fleet-picks">{PICKS_CARDS}</div>
  </div>
</section>

<section class="fleet-list">
  <div class="container">
    <div class="toolbar">
      <p>Showing <strong id="fleet-count">{len(CARS)}</strong> cars</p>
      <button type="button" class="filters-btn" id="filters-toggle" aria-expanded="false" aria-controls="filter-panel">{SLIDERS} Filters <span class="count" id="filter-count" hidden>0</span></button>
    </div>
    <div class="filter-panel" id="filter-panel">
      <div><label class="field-label" for="f-trans">Transmission</label><select id="f-trans"><option value="">Any</option><option>Manual</option><option>Automatic</option></select></div>
      <div><label class="field-label" for="f-fuel">Fuel</label><select id="f-fuel"><option value="">Any</option><option>Petrol</option><option>Diesel</option><option>CNG</option></select></div>
      <div><label class="field-label" for="f-seats">Seats</label><select id="f-seats"><option value="">Any</option><option value="5">5+ seats</option><option value="6">6+ seats</option><option value="7">7 seats</option></select></div>
      <button type="button" class="btn btn--ghost" id="f-reset">Reset</button>
    </div>
    <div class="car-grid" id="fleet-cars">{FLEET_CARDS}</div>
    <p class="empty" id="fleet-empty">No cars match these filters. Try resetting them.</p>
  </div>
</section>

<section class="help-band">
  <div class="container">
    <div>
      <h2>Not Sure Which Car?</h2>
      <p>Call or WhatsApp us and we'll help you pick the right one for your trip.</p>
    </div>
    <div class="help-band__actions">
      <a class="btn btn--gold" href="tel:+917022083769">{PHONE} +91 70220 83769</a>
      <a class="btn btn--ghost" href="https://wa.me/917022083769" target="_blank" rel="noopener">{CHAT} Chat on WhatsApp</a>
    </div>
  </div>
</section>
'''
page("fleet.html", "Our Fleet — Miles4Hire Self-Drive Cars in Bangalore",
     "Browse 13 self-drive cars in Bangalore: Alto, Swift, Baleno, Dzire, Venue, Thar, XUV 700, Ertiga, XL6, Innova Crysta and more.",
     "fleet", fleet)

# ---------------------------------------------------------------- PRICING
durs = ["12 Hours", "24 Hours", "5 Days", "10 Days", "30 Days"]
dtabs = "".join(f'<button type="button" class="duration-tab{" is-active" if i == 1 else ""}" data-d="{i}" aria-pressed="{"true" if i == 1 else "false"}">{d}</button>' for i, d in enumerate(durs))
chips = "".join(f'<button type="button" class="chip{" is-active" if c == "All" else ""}" data-cat="{c}" aria-pressed="{"true" if c == "All" else "false"}">{c}</button>' for c in cats)
faqs = [
    ("What documents do I need to rent a car?", "A valid Indian driving licence (held for at least one year) and your Aadhaar card. Please carry the originals at pick-up; we verify them before handing over the keys."),
    ("Is fuel included in the price?", "No. Fuel, tolls and parking are paid by the renter. Every car is handed over with fuel, and we ask that you return it at the same level."),
    ("Can I take the car outside Bangalore?", "Yes. Outstation trips to Coorg, Mysore, Ooty, Goa and beyond are welcome. Just tell us your route when you book."),
    ("What is the security deposit?", "A refundable security deposit is collected at pick-up. The amount depends on the car category, and it is refunded after the car is returned and checked."),
    ("Can I extend my rental period?", "Yes, subject to availability. Call or WhatsApp us before your rental ends and we'll extend it at the regular rate."),
]
faq_html = "".join(f'''<div class="faq-item"><button type="button" class="faq-q" aria-expanded="false">{q}{CHEV}</button><div class="faq-a"><div><p>{a}</p></div></div></div>''' for q, a in faqs)
pricing = f'''
<section class="page-head">
  <div class="container">
    <span class="eyebrow">Pricing</span>
    <h1>Simple, Transparent Pricing</h1>
    <p>No hidden charges. No surprises. Just honest rates for every journey.</p>
  </div>
</section>

<section class="pricing-tools">
  <div class="container">
    <div class="duration-tabs" aria-label="Rental duration">{dtabs}</div>
    <div class="chip-row" aria-label="Car category">{chips}</div>
    <p class="price-note">All prices are inclusive of GST. Fuel, tolls, and parking are to be borne by the renter. A refundable security deposit is collected at the time of booking. Need a different length? Choose <strong>Custom days</strong> when you book.</p>
    <div class="car-grid" id="pricing-cars">{PRICING_CARDS}</div>
  </div>
</section>

<section class="section section--alt" style="margin-top:104px">
  <div class="container">
    <h2 class="section-title">What's Included</h2>
    <div class="included">
      <div class="included-card reveal"><div class="check">{CHECK}</div><h3>GST Inclusive</h3><p>All displayed prices include GST — no surprise tax at checkout.</p></div>
      <div class="included-card reveal"><div class="check">{CHECK}</div><h3>Comprehensive Insurance</h3><p>Every car is fully insured. Drive with complete peace of mind.</p></div>
      <div class="included-card reveal"><div class="check">{CHECK}</div><h3>Unlimited Kilometres</h3><p>Drive as far as you want within Bangalore. No per-km charges for city use.</p></div>
      <div class="included-card reveal"><div class="check">{CHECK}</div><h3>24/7 Roadside Assistance</h3><p>Our support team is always on call, wherever your journey takes you.</p></div>
    </div>
  </div>
</section>

<section class="section" id="faq">
  <div class="container">
    <div class="faq">
      <h2>Frequently Asked Questions</h2>
      {faq_html}
    </div>
  </div>
</section>

<section class="cta-light section--cream">
  <div class="container">
    <h2>Ready to Hit the Road?</h2>
    <p>Pick your car and book in minutes. No hidden fees, no hassle.</p>
    <a class="btn btn--gold btn--lg" href="fleet.html">Browse Fleet {ARROW}</a>
  </div>
</section>
'''
page("pricing.html", "Pricing — Miles4Hire Self-Drive Car Rental Bangalore",
     "Honest self-drive rental rates in Bangalore for 12 hours, 24 hours, 5 days and 10 days. GST inclusive, fully insured, no hidden charges.",
     "pricing", pricing)

# ---------------------------------------------------------------- ABOUT
areas = ["Indiranagar", "Koramangala", "Whitefield", "HSR Layout", "Jayanagar", "Marathahalli", "Electronic City", "Hebbal"]
area_html = "".join(f'<span class="area">{PIN}{a}</span>' for a in areas)
about = f'''
<section class="about-hero accent-bar">
  <div class="container">
    <span class="eyebrow">About Us</span>
    <h1>Driven by Honesty,<br><span class="gold-text">Built for Bangalore</span></h1>
    <p>We started Miles4Hire because we believed Bangalore deserved a self-drive rental service that was transparent, reliable, and genuinely premium.</p>
  </div>
</section>

<section class="section">
  <div class="container story">
    <div>
      <span class="eyebrow">Our Story</span>
      <h2>From 3 Cars to 50+</h2>
      <p>Miles4Hire was started in 2023 with a simple idea — bring honest, premium self-drive rentals to Bangalore. No hidden charges, no unreliable cars, no compromises.</p>
      <p>We began with just 3 cars and a commitment to doing things differently. Today, our fleet has grown to 50+ well-maintained vehicles, serving thousands of Bangaloreans every month.</p>
      <p>From quick city errands to long weekend road trips, we are here to make every drive feel like it was made for you.</p>
    </div>
    <div class="stats">
      <div class="stat reveal"><strong>2023</strong><span>Founded</span></div>
      <div class="stat reveal"><strong>50+</strong><span>Cars in Fleet</span></div>
      <div class="stat reveal"><strong>10,000+</strong><span>Happy Customers</span></div>
      <div class="stat reveal"><strong>4.8★</strong><span>Average Rating</span></div>
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container">
    <span class="eyebrow">Mission &amp; Values</span>
    <h2 class="section-title">What We Stand For</h2>
    <div class="values">
      <div class="value reveal"><div class="value__num">01</div><div><h3>Radical Transparency</h3><p>Every price you see is the price you pay. No surprise fees, no fine print, no last-minute add-ons.</p></div></div>
      <div class="value reveal"><div class="value__num">02</div><div><h3>Uncompromising Quality</h3><p>Every car in our fleet is regularly serviced, thoroughly cleaned, and inspected before every rental.</p></div></div>
      <div class="value reveal"><div class="value__num">03</div><div><h3>Customer First</h3><p>From booking to return, our team is available 24/7 to make your experience seamless and stress-free.</p></div></div>
      <div class="value reveal"><div class="value__num">04</div><div><h3>Freedom to Explore</h3><p>We believe the best journeys are the ones you plan yourself. We just make sure the car is ready.</p></div></div>
    </div>
  </div>
</section>

<section class="section" id="how-it-works">
  <div class="container">
    <span class="eyebrow">How It Works</span>
    <h2 class="section-title">Book in 4 Simple Steps</h2>
    <div class="steps">
      <div class="step reveal"><div class="step__num">01</div><h3>Choose Your Car</h3><p>Browse our fleet across hatchbacks, sedans, SUVs, MPVs, and MUVs. Filter by category and duration to find your perfect match.</p></div>
      <div class="step reveal"><div class="step__num">02</div><h3>Pick Your Dates</h3><p>Select your pickup date, time, and rental duration — 12 hours, 24 hours, 5 days, or 10 days. Pricing updates instantly.</p></div>
      <div class="step reveal"><div class="step__num">03</div><h3>Confirm on WhatsApp</h3><p>Send your booking on WhatsApp and we'll confirm availability. Bring a valid driving licence and Aadhaar — rent and a refundable deposit are paid at pickup.</p></div>
      <div class="step reveal"><div class="step__num">04</div><h3>Drive Away</h3><p>Pick up your car at our Bangalore hub or opt for doorstep delivery. Return it fuelled up and you're done.</p></div>
    </div>
  </div>
</section>

<section class="section section--alt">
  <div class="container service">
    <div>
      <span class="eyebrow">Service Area</span>
      <h2>Based in Bangalore, Ready for Anywhere</h2>
      <p class="service__lead">We operate across Bangalore with pickup available at our central hub. Outstation trips are welcome — just let us know when you book.</p>
      <div class="areas">{area_html}</div>
      <p class="service__note">Outstation trips to Coorg, Mysore, Ooty, Goa and beyond are available. Please inform us at the time of booking.</p>
    </div>
    <div class="service__media reveal"><img src="assets/img/bangalore-city.jpg" alt="Bangalore skyline at dusk" loading="lazy" width="576" height="432"></div>
  </div>
</section>

<section class="cta-light section--cream">
  <div class="container">
    <h2>Ready to Drive?</h2>
    <p>Browse our fleet and book your car in minutes.</p>
    <a class="btn btn--gold btn--lg" href="pricing.html">View Fleet &amp; Pricing {ARROW}</a>
  </div>
</section>
'''
page("about.html", "About Us — Miles4Hire Self-Drive Car Rental Bangalore",
     "Miles4Hire started in 2023 with 3 cars and a promise of honest, premium self-drive rentals. Today 50+ cars serve 10,000+ happy customers across Bangalore.",
     "about", about)

# ---------------------------------------------------------------- CONTACT
contact = f'''
<section class="page-head">
  <div class="container">
    <span class="eyebrow">Contact Us</span>
    <h1>Get in Touch</h1>
    <p>Have a question about a booking, a car, or anything else? We're here to help.</p>
  </div>
</section>

<section class="section">
  <div class="container contact-grid">
    <div class="contact-cards">
      <a class="contact-card" href="tel:+917022083769"><span class="icon-circle">{PHONE}</span><div><small>Phone</small><strong>+91 70220 83769</strong></div></a>
      <a class="contact-card" href="https://wa.me/917022083769" target="_blank" rel="noopener"><span class="icon-circle">{CHAT}</span><div><small>WhatsApp</small><strong>+91 70220 83769</strong><span>Chat with us on WhatsApp</span></div></a>
      <a class="contact-card" href="mailto:support@miles4hire.com"><span class="icon-circle">{MAIL}</span><div><small>Email</small><strong>support@miles4hire.com</strong></div></a>
      <div class="contact-card"><span class="icon-circle">{CLOCK}</span><div><small>Hours</small><strong>Mon – Sun, 7 AM – 10 PM</strong><span>We're available 7 days a week for bookings and support.</span></div></div>
    </div>
    <div>
      <div class="form-head">
        <h2>Send Us a Message</h2>
        <p>Fill in the form and we'll get back to you within a few hours.</p>
      </div>
      <form class="form" id="contact-form" novalidate>
        <div><label for="c-name">Full Name <i>*</i></label><input id="c-name" autocomplete="name" placeholder="Rahul Sharma" required></div>
        <div><label for="c-email">Email Address <i>*</i></label><input id="c-email" type="email" autocomplete="email" placeholder="rahul@example.com" required></div>
        <div><label for="c-phone">Phone Number</label><input id="c-phone" type="tel" autocomplete="tel" placeholder="+91 98765 43210"></div>
        <div><label for="c-topic">Topic</label>
          <select id="c-topic"><option>General enquiry</option><option>New booking</option><option>Existing booking</option><option>Outstation trip</option><option>Corporate / long-term rental</option><option>Feedback</option></select></div>
        <div class="full"><label for="c-message">Message <i>*</i></label><textarea id="c-message" placeholder="Tell us how we can help..." required></textarea></div>
        <div class="full" style="display:flex;gap:12px;flex-wrap:wrap">
          <button type="submit" class="btn btn--gold" data-via="whatsapp">Send Message</button>
          <button type="submit" class="btn btn--ghost" data-via="email" style="height:48px">Send by Email</button>
        </div>
        <p class="form-success" id="form-success" role="status">Thanks! Your message is ready — we'll get back to you within a few hours.</p>
      </form>
    </div>
  </div>
</section>
'''
page("contact.html", "Contact — Miles4Hire Self-Drive Car Rental Bangalore",
     "Call or WhatsApp +91 70220 83769, email support@miles4hire.com, or send us a message. Open Mon–Sun, 7 AM – 10 PM.",
     "contact", contact)

# ---------------------------------------------------------------- LIST YOUR CAR (stand-alone landing page)
# Its own slim header and footer: no site menu, so it works as a landing page for ads.
# Only this page's form sends leads to Zoho CRM (set up in Admin → Options → Zoho CRM form).
years = "".join(f"<option>{y}</option>" for y in range(2026, 2011, -1)) + "<option>2011 or older</option>"
owner_faqs = [
    ("How much can I earn?", "It depends on your car, its condition and how many days it is available. Share your details and we'll give you an estimate before you decide anything."),
    ("Do I have to list my car full time?", "No. Tell us which days suit you: weekdays, weekends, a few weeks a month, or full time."),
    ("Who drives my car?", "Customers who have shown a valid driving licence and ID to our team before they get the keys."),
    ("What happens after I send the form?", "Our team calls or WhatsApps you to talk through your car, the availability you want and the next steps. Nothing is agreed until you say yes."),
]
owner_faq_html = "".join(f'''<div class="faq-item"><button type="button" class="faq-q" aria-expanded="false">{q}{CHEV}</button><div class="faq-a"><div><p>{a}</p></div></div></div>''' for q, a in owner_faqs)
docs = ["Registration certificate (RC)", "Valid insurance policy", "Pollution (PUC) certificate", "Recent service record"]
docs_html = "".join(f"<li>{CHECK}<span>{d}</span></li>" for d in docs)

lp_header = f'''<header class="site-header lp-header">
  <div class="container">
    <a class="brand" href="index.html" aria-label="Miles4Hire home"><img src="assets/img/logo.png" alt="Miles4Hire" width="185" height="26"></a>
    <div class="header-actions">
      <a class="btn btn--ghost lp-header__wa" href="https://wa.me/917022083769?text=Hi%20Miles4Hire%2C%20I%27d%20like%20to%20list%20my%20car." target="_blank" rel="noopener">{CHAT}<span>WhatsApp us</span></a>
      <a class="btn btn--gold" href="#list-form">List my car</a>
    </div>
  </div>
</header>
<main id="main">
'''

lp_body = f'''
<section class="lp-hero">
  <div class="container lp-hero__grid">
    <div class="lp-hero__text">
      <span class="eyebrow">For car owners in Bangalore</span>
      <h1>Attach Your Car &amp; Earn More Money in Bangalore!!</h1>
      <p>List your car with Miles4Hire, Bangalore's self-drive rental. We find the renters and handle the bookings. You choose when your car is available.</p>
      <ul class="lp-points">
        <li>{CHECK}<span>Extra income every month from a car that would otherwise sit parked</span></li>
        <li>{CHECK}<span>Renters show a valid driving licence and ID before they get the keys</span></li>
        <li>{CHECK}<span>Full time, weekends only, or a few weeks a month: your choice</span></li>
        <li>{CHECK}<span>Bookings and customer calls handled by our team</span></li>
      </ul>
      <a class="btn btn--gold lp-hero__cta" href="#list-form">Get started {ARROW}</a>
    </div>

    <div class="lp-form-card" id="list-form">
      <h2>Tell us about your car</h2>
      <p class="lp-form-card__sub">Takes a minute. Our team will get back to you.</p>
      <form class="form lp-form" id="owner-form" novalidate>
        <div class="full"><label for="o-name">Full name <i>*</i></label><input id="o-name" autocomplete="name" maxlength="80" placeholder="Rahul Sharma" required></div>
        <div><label for="o-mobile">Mobile number <i>*</i></label><input id="o-mobile" type="tel" autocomplete="tel" inputmode="tel" maxlength="16" placeholder="98765 43210" required></div>
        <div><label for="o-email">Email</label><input id="o-email" type="email" autocomplete="email" maxlength="100" placeholder="rahul@example.com"></div>
        <div class="full"><label for="o-area">Your area in Bangalore <i>*</i></label><input id="o-area" autocomplete="address-level3" maxlength="80" placeholder="e.g. Indiranagar" required></div>
        <div class="full"><label for="o-car">Car make and model <i>*</i></label><input id="o-car" maxlength="80" placeholder="e.g. Hyundai Creta SX" required></div>
        <div><label for="o-year">Registration year <i>*</i></label><select id="o-year" required><option value="">Select year</option>{years}</select></div>
        <div><label for="o-km">Kilometres driven</label><select id="o-km"><option value="">Select</option><option>Under 20,000 km</option><option>20,000 – 50,000 km</option><option>50,000 – 80,000 km</option><option>80,000 – 1,20,000 km</option><option>Over 1,20,000 km</option></select></div>
        <div><label for="o-fuel">Fuel</label><select id="o-fuel"><option>Petrol</option><option>Diesel</option><option>Petrol + CNG</option><option>Electric</option><option>Hybrid</option></select></div>
        <div><label for="o-trans">Transmission</label><select id="o-trans"><option>Manual</option><option>Automatic</option></select></div>
        <div class="full"><label for="o-avail">When can you list it?</label><select id="o-avail"><option>Full time</option><option>Weekdays only</option><option>Weekends only</option><option>A few weeks a month</option><option>Not sure yet</option></select></div>
        <div class="full"><label for="o-msg">Anything else we should know?</label><textarea id="o-msg" maxlength="1000" placeholder="Condition, colour, insurance expiry, best time to call…"></textarea></div>
        <div class="lp-hp" aria-hidden="true"><label for="o-website">Leave this empty</label><input id="o-website" tabindex="-1" autocomplete="off"></div>
        <label class="full lp-consent"><input type="checkbox" id="o-consent" required> <span>I agree that Miles4Hire may call, WhatsApp or email me about listing my car.</span></label>
        <div class="full"><button type="submit" class="btn btn--gold lp-submit" id="o-submit">Send my car details {ARROW}</button></div>
        <p class="form-error full" id="o-error" role="alert"></p>
      </form>
      <div class="lp-done" id="o-done" hidden tabindex="-1">
        <span class="lp-done__icon">{CHECK}</span>
        <h3>Thank you! We've got your details.</h3>
        <p id="o-done-text">Our team will call or WhatsApp you soon about listing your car.</p>
        <a class="btn btn--ghost" href="https://wa.me/917022083769?text=Hi%20Miles4Hire%2C%20I%20just%20sent%20my%20car%20details%20on%20your%20website." target="_blank" rel="noopener">{CHAT} Chat with us now</a>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <span class="eyebrow">How it works</span>
    <h2 class="section-title">From Parked to Earning in 4 Steps</h2>
    <div class="steps">
      <div class="step reveal"><div class="step__num">01</div><h3>Share your car details</h3><p>Fill in the short form on this page. It takes about a minute.</p></div>
      <div class="step reveal"><div class="step__num">02</div><h3>Talk to our team</h3><p>We get in touch to understand your car, the days you want to list it and what you can expect to earn.</p></div>
      <div class="step reveal"><div class="step__num">03</div><h3>Inspection and paperwork</h3><p>We check the car and its documents, and agree the terms with you before anything starts.</p></div>
      <div class="step reveal"><div class="step__num">04</div><h3>Start earning</h3><p>Your car goes on Miles4Hire. We handle the bookings and keep you updated.</p></div>
    </div>
  </div>
</section>

<section class="section section--cream">
  <div class="container lp-two">
    <div>
      <span class="eyebrow">Keep these ready</span>
      <h2>Documents we'll ask for</h2>
      <p class="lp-two__lead">Having these handy makes the first call quicker.</p>
      <ul class="lp-docs">{docs_html}</ul>
    </div>
    <div class="faq lp-faq">
      <h2>Questions from car owners</h2>
      {owner_faq_html}
    </div>
  </div>
</section>

<section class="cta-light">
  <div class="container">
    <h2>Ready to list your car?</h2>
    <p>Send your details now, or message us on WhatsApp.</p>
    <div class="cta-light__actions">
      <a class="btn btn--gold" href="#list-form">List my car {ARROW}</a>
      <a class="btn btn--ghost" href="https://wa.me/917022083769?text=Hi%20Miles4Hire%2C%20I%27d%20like%20to%20list%20my%20car." target="_blank" rel="noopener">{CHAT} WhatsApp us</a>
    </div>
  </div>
</section>
'''

_cookie = re.search(r'<div class="cookie".*?\n</div>\n', FOOTER, re.S).group(0)
lp_footer = f'''</main>
<footer class="lp-footer">
  <div class="container">
    <span>© <span id="year">2026</span> Miles4Hire · Self-drive car rental, Bangalore</span>
    <span><a href="index.html">miles4hire.in</a> · <a href="tel:+917022083769">+91 70220 83769</a></span>
  </div>
</footer>

{_cookie}
<script src="assets/js/cars.js"></script>
<script src="assets/js/main.js"></script>
<script src="assets/js/list-your-car.js"></script>
</body>
</html>
'''
_lyc_title = "Attach Your Car & Earn More Money in Bangalore!!"
_lyc_desc = "Own a car in Bangalore? List it on Miles4Hire and earn when you're not using it. We find verified renters and handle the bookings. Send your car details today."
SEO_PAGES.append({"page": "list", "path": PAGE_PATHS["list"], "title": _lyc_title, "description": _lyc_desc})
open(OUT + "list-your-car.html", "w").write(head(_lyc_title, _lyc_desc, "list") + lp_header + lp_body + lp_footer)

# ---------------------------------------------------------------- CAR PAGE TEMPLATE (filled in by src/worker.js)
def absolutize(html):
    """Root-relative links, because car pages live at /cars/<id>."""
    return re.sub(r'(href|src)="(?!https?:|#|tel:|mailto:|/|%%)([^"]+)"', r'\1="/\2"', html)


car_extra = """
<link rel="canonical" href="%%URL%%">
<meta property="og:url" content="%%URL%%">
<meta property="og:type" content="product">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="%%TITLE%%">
<meta name="twitter:description" content="%%DESC%%">
<meta name="twitter:image" content="%%OGIMAGE%%">
<script type="application/ld+json">%%JSONLD%%</script>
<script>window.M4H_CAR = %%CARJSON%%;</script>"""

plans = "".join(
    f'<button type="button" class="plan{" is-active" if i == 1 else ""}" data-plan="{i}" aria-pressed="{"true" if i == 1 else "false"}">'
    f'<small>{label}</small><strong>%%P{i}%%</strong>{"<em>Most booked</em>" if i == 1 else ""}</button>'
    for i, label in enumerate(["12 Hours", "24 Hours", "5 Days", "10 Days", "30 Days"]))
plans += ('<button type="button" class="plan plan--custom" data-plan="custom" aria-pressed="false">'
          '<small>Custom</small><strong>Pick days</strong></button>')
custom_days = """<div class="custom-days" id="custom-days" hidden>
          <label for="cd-days">Number of days</label>
          <div class="stepper"><button type="button" data-step="-1" aria-label="One day less">&minus;</button><input type="number" id="cd-days" min="1" max="90" value="3" inputmode="numeric"><button type="button" data-step="1" aria-label="One day more">+</button></div>
          <div class="custom-days__est"><strong id="cd-price">—</strong><small id="cd-rate">Estimate · final price confirmed on WhatsApp</small></div>
        </div>"""
included = ["GST included — the price you see is the price you pay", "Fully insured for your trip",
            "Pick up at our hub, or get doorstep / airport delivery", "Confirmed on WhatsApp — no online payment needed",
            "Refundable deposit collected at pickup"]
inc_html = "".join(f'<li>{CHECK}<span>{t}</span></li>' for t in included)
car_body = f"""
<section class="car-hero accent-bar">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="fleet.html">Fleet</a><span>/</span><span aria-current="page">%%NAME%%</span></nav>
    <div class="car-detail">
      <div class="car-detail__media">
        %%BADGE%%<span class="tag tag--right">%%CATEGORY%%</span>
        <img src="%%IMAGE%%" alt="%%ALT%%" width="760" height="460" fetchpriority="high">
      </div>
      <div class="car-detail__info">
        <span class="eyebrow">%%CATEGORY%% · Self-Drive · Bangalore</span>
        <h1>%%NAME%%</h1>
        <div class="specs specs--icons car-detail__specs"><span>{SEATS_I}%%SEATS%% seats</span><span>{FUEL_I}%%FUEL%%</span><span>{GEAR_I}%%TRANSMISSION%%</span></div>
        <h2 class="car-detail__label">Choose your plan</h2>
        <div class="plan-grid" role="group" aria-label="Rental plan">{plans}</div>
        {custom_days}
        <p class="car-detail__note">All prices include GST. Fully insured.</p>
        <div class="car-offers" id="car-offers" hidden></div>
        <div class="car-detail__cta">
          <button type="button" class="btn btn--gold btn--lg" data-book="%%ID%%" data-use-plan>Book Now {ARROW}</button>
          <a class="btn btn--ghost btn--lg" href="https://wa.me/%%WHATSAPP%%?text=%%WATEXT%%" target="_blank" rel="noopener">{CHAT} Ask on WhatsApp</a>
        </div>
        <a class="car-detail__call" href="tel:+917022083769">{PHONE} Or call us: +91 70220 83769</a>
      </div>
    </div>
  </div>
</section>

<section class="section section--alt car-included">
  <div class="container car-included__grid">
    <div>
      <span class="eyebrow">What's Included</span>
      <h2 class="section-title">Simple, Honest Renting</h2>
      <ul class="check-list">{inc_html}</ul>
    </div>
    <div>
      <span class="eyebrow">How to Book</span>
      <ol class="mini-steps">
        <li><strong>Pick a plan and date</strong><span>12 hours, 24 hours, 5 days or 10 days.</span></li>
        <li><strong>Send it on WhatsApp</strong><span>We confirm availability, usually within minutes.</span></li>
        <li><strong>Pick up and drive</strong><span>Show your driving licence and Aadhaar, pay at pickup, and go.</span></li>
      </ol>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <span class="eyebrow">More Cars</span>
    <h2 class="section-title">You Might Also Like</h2>
    <div class="car-grid car-grid--similar" id="similar-cars" data-category="%%CATEGORY%%"></div>
    <div class="center-cta"><a class="btn btn--ghost btn--lg" href="fleet.html">See the Full Fleet {ARROW}</a></div>
  </div>
</section>
"""
os.makedirs(OUT + "templates", exist_ok=True)
tpl = head("%%TITLE%%", "%%DESC%%", "car", extra=car_extra, og_image="%%OGIMAGE%%", root="/") + header("fleet") + car_body + FOOTER
tpl = tpl.replace('<meta name="theme-color"', '<meta name="robots" content="index,follow">\n<meta name="theme-color"', 1)
open(OUT + "templates/car.html", "w").write(absolutize(tpl))

# ---------------------------------------------------------------- 404
nf_body = f"""
<section class="about-hero accent-bar">
  <div class="container">
    <span class="eyebrow">Page Not Found</span>
    <h1>This Road <span class="gold-text">Doesn't Exist</span></h1>
    <p>The page you're looking for has moved, or the car is no longer in our fleet.</p>
    <div class="center-cta center-cta--left"><a class="btn btn--gold btn--lg" href="fleet.html">Browse the Fleet {ARROW}</a></div>
  </div>
</section>
"""
nf = head("Page not found — Miles4Hire", "This page doesn't exist.", "404", root="/") + header("") + nf_body + FOOTER
nf = nf.replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<meta name="theme-color"', 1)
open(OUT + "404.html", "w").write(absolutize(nf))

# ---------------------------------------------------------------- share images (WhatsApp / Facebook / Instagram previews)
try:
    from PIL import Image
    os.makedirs(OUT + "assets/img/og", exist_ok=True)
    for c in CARS:
        dst = OUT + f'assets/img/og/{c["id"]}.jpg'
        src = OUT + f'assets/img/cars/{c["id"]}.webp'
        if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        car = Image.open(src).convert("RGBA")
        scale = min(960 / car.width, 500 / car.height)
        car = car.resize((int(car.width * scale), int(car.height * scale)), Image.LANCZOS)
        canvas = Image.new("RGBA", (1200, 630), (245, 241, 230, 255))
        canvas.alpha_composite(car, ((1200 - car.width) // 2, (630 - car.height) // 2 + 10))
        canvas.convert("RGB").save(dst, quality=86, optimize=True, progressive=True)
except ImportError:
    print("Pillow not installed: share images skipped (pip install pillow)")

# ---------------------------------------------------------------- OFFERS (cards filled in by main.js from /api/offers)
offers_body = f"""
<section class="page-head accent-bar">
  <div class="container">
    <span class="eyebrow">Offers</span>
    <h1>Current Offers</h1>
    <p>Save on your next self-drive trip in Bangalore. Offers are applied when you book — or enter the code in the booking form.</p>
  </div>
</section>

<section class="section offers-section">
  <div class="container">
    <div class="offer-grid" id="offers-list"><p class="offers-empty" id="offers-empty">Loading offers…</p></div>
    <div class="offers-help">
      <h2>How offers work</h2>
      <ul class="check-list">
        <li>{CHECK}<span>Offers without a code are applied automatically when you book an eligible car.</span></li>
        <li>{CHECK}<span>Got a code? Enter it in the booking form and the discount shows straight away.</span></li>
        <li>{CHECK}<span>Your discounted price is included in the WhatsApp message, and we confirm it with your booking.</span></li>
      </ul>
      <div class="center-cta center-cta--left"><a class="btn btn--gold btn--lg" href="fleet.html">Browse the Fleet {ARROW}</a></div>
    </div>
  </div>
</section>
"""
page("offers.html", "Offers — Miles4Hire Self-Drive Car Rental Bangalore",
     "Current offers and promo codes on self-drive car rentals in Bangalore from Miles4Hire.",
     "offers", offers_body)

print("built")


order = list(PAGE_PATHS)
with open(OUT + "admin/seo-pages.json", "w") as f:
    json.dump(sorted(SEO_PAGES, key=lambda p: order.index(p["page"]) if p["page"] in order else 99), f, ensure_ascii=False, indent=1)


# ---------------------------------------------------------------- app: "You're offline" page (saved on the phone by sw.js)
open(OUT + "offline.html", "w").write('''<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>You're offline — Miles4Hire</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#faf9f6">
<link rel="icon" href="/assets/img/favicon.png">
<style>
  *{box-sizing:border-box;margin:0}
  html,body{height:100%}
  body{display:flex;align-items:center;justify-content:center;padding:24px;background:#faf9f6;color:#2b3a4f;
    font:16px/1.55 "DM Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}
  .box{max-width:380px;width:100%;padding:36px 26px 30px;background:#fff;border:1px solid #eee6cf;border-top:4px solid #c9a646;
    border-radius:18px;box-shadow:0 12px 34px rgba(43,58,79,.08)}
  .logo{width:185px;height:auto;margin-bottom:26px}
  .icon{width:58px;height:58px;margin:0 auto 16px;border-radius:50%;background:#f1e9d2;display:flex;align-items:center;justify-content:center}
  h1{font:600 30px/1.15 "Cormorant Garamond",Georgia,serif;margin-bottom:10px}
  p{color:#5c5a52;font-size:15px}
  button{margin-top:24px;height:46px;padding:0 30px;border:0;border-radius:999px;background:#c9a646;color:#fff;
    font:600 15px inherit;font-family:inherit;cursor:pointer}
  button:hover{background:#b08f33}
  small{display:block;margin-top:18px;color:#8a877d;font-size:13px}
</style>
</head>
<body>
<main class="box">
  <img class="logo" src="/assets/img/logo.png" alt="Miles4Hire" width="185" height="26">
  <div class="icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#b08f33" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.6a10 10 0 0 1 14 0M8.5 16.3a5 5 0 0 1 7 0M12 20h.01"/><path d="M3 3l18 18"/></svg></div>
  <h1>You're offline</h1>
  <p>Please check your internet connection and try again. Pages you opened before will still work.</p>
  <button type="button" onclick="location.reload()">Try again</button>
  <small>Miles4Hire · Self-drive car rental · Bangalore</small>
</main>
<script>window.addEventListener("online",function(){location.reload()})</script>
</body>
</html>
''')


# ---------------------------------------------------------------- cache-busting
# Give scripts and stylesheets a ?v=<content hash> so browsers fetch the new file as soon as it changes.
import glob
import hashlib
import re as _re

ASSETS = {
    "assets/css/styles.css": "assets/css/styles.css",
    "assets/js/main.js": "assets/js/main.js",
    "assets/js/cars.js": "assets/js/cars.js",
    "assets/js/list-your-car.js": "assets/js/list-your-car.js",
    "assets/js/pwa.js": "assets/js/pwa.js",
    "/admin/admin.css": "admin/admin.css",
    "/admin/admin.js": "admin/admin.js",
}
VERSIONS = {ref: hashlib.sha256(open(OUT + path, "rb").read()).hexdigest()[:10] for ref, path in ASSETS.items()}
pattern = _re.compile(r'((?:href|src)=")(/?)(' + "|".join(_re.escape(r.lstrip("/")) for r in ASSETS) + r')(?:\?v=[0-9a-f]+)?"')


def _version(m):
    ref = m.group(2) + m.group(3)
    key = ref if ref in VERSIONS else ref.lstrip("/")
    return f'{m.group(1)}{ref}?v={VERSIONS[key]}"'


for page in glob.glob(OUT + "**/*.html", recursive=True):
    html = open(page, encoding="utf-8").read()
    new = pattern.sub(_version, html)
    if new != html:
        open(page, "w", encoding="utf-8").write(new)
print("versioned", ", ".join(f"{k}={v}" for k, v in VERSIONS.items()))
