# Miles4Hire — Self-Drive Car Rental, Bangalore

Static website (HTML, CSS, vanilla JS — no build step). Open `index.html` in a browser, or deploy the folder as-is to any static host (Vercel, Netlify, GitHub Pages, cPanel).

## Pages
| File | Page |
| --- | --- |
| `index.html` | Home — hero search, full fleet, why us, reviews |
| `fleet.html` | Fleet — editor's picks, category tabs, filters |
| `pricing.html` | Pricing — 12h / 24h / 5 days / 10 days switch, FAQ |
| `about.html` | About — story, values, how it works, service area |
| `contact.html` | Contact — phone, WhatsApp, email, message form |

## Rebuilding the pages
The car cards are written into the HTML so every page shows its full content even before JavaScript loads. After editing `assets/js/cars.js` or page text in `scripts/build.py`, run:

```bash
python3 scripts/build.py
```

## Where to change things
- **Cars & prices:** `assets/js/cars.js` (one list feeds every page; run the build afterwards). Prices are `[12h, 24h, 5 days, 10 days]`.
- **Car photos:** `assets/img/cars/<car-id>.webp`
- **Logo:** `assets/img/logo.png` (original file: `assets/img/miles4hire-logo-original.jpg`)
- **Colours & fonts:** the `:root` block at the top of `assets/css/styles.css`
- **Phone / WhatsApp / email:** `assets/js/cars.js` (`M4H_CONTACT`) and the contact links in the HTML

## Booking
"Book Now" opens a booking form that sends the request, with the car, duration and price, to WhatsApp +91 70220 83769. The contact form sends via WhatsApp or email.
