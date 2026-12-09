/* Miles4Hire fleet — names, specs, prices and photos (same as smoochcabs.in).
   Prices are in ₹: [12 hours, 24 hours, 5 days (120 h), 10 days (240 h)].
   To add a car, copy one entry and drop its photo in assets/img/cars/. */
window.M4H_CARS = [
  { id: "alto",          name: "Alto",          category: "Hatchback", seats: 5, fuel: "Petrol",          transmission: "Manual",        prices: [1850, 2280, 10999, 19958] },
  { id: "grand-i10",     name: "Grand i10",     category: "Hatchback", seats: 5, fuel: "Petrol",          transmission: "Manual",        prices: [1958, 2580, 11999, 23685] },
  { id: "swift",         name: "Swift",         category: "Hatchback", seats: 5, fuel: "Petrol",          transmission: "Manual",        prices: [2100, 2685, 12999, 25985], badge: "Popular" },
  { id: "swift-dzire",   name: "Swift Dzire",   category: "Sedan",     seats: 5, fuel: "Petrol",          transmission: "Manual",        prices: [2352, 2890, 13999, 27985], badge: "Popular" },
  { id: "venue",         name: "Venue",         category: "SUV",       seats: 5, fuel: "Petrol",          transmission: "Automatic",     prices: [2589, 3158, 14785, 29605] },
  { id: "baleno",        name: "Baleno",        category: "Hatchback", seats: 5, fuel: "Petrol",          transmission: "Manual / Auto", prices: [2369, 2999, 13985, 28795] },
  { id: "glanza",        name: "Glanza",        category: "Hatchback", seats: 5, fuel: "Petrol",          transmission: "Manual / Auto", prices: [2248, 3168, 14999, 29985] },
  { id: "ertiga",        name: "Ertiga",        category: "MPV",       seats: 7, fuel: "Petrol / CNG",    transmission: "Manual",        prices: [2786, 3256, 17565, 36795] },
  { id: "xl6",           name: "Maruti XL6",    category: "MPV",       seats: 6, fuel: "Petrol / CNG",    transmission: "Manual / Auto", prices: [2865, 3368, 17380, 36765] },
  { id: "i20",           name: "Hyundai i20",   category: "Hatchback", seats: 5, fuel: "Petrol",          transmission: "Manual / Auto", prices: [2116, 2999, 13999, 28795] },
  { id: "innova-crysta", name: "Innova Crysta", category: "MUV",       seats: 7, fuel: "Diesel",          transmission: "Manual",        prices: [3576, 6999, 33999, 68795], badge: "Premium", pick: true },
  { id: "thar",          name: "Mahindra Thar", category: "SUV",       seats: 4, fuel: "Diesel / Petrol", transmission: "Manual / Auto", prices: [3117, 5999, 28999, 58795], badge: "Adventure", pick: true },
  { id: "xuv700",        name: "XUV 700",       category: "SUV",       seats: 7, fuel: "Diesel / Petrol", transmission: "Automatic",     prices: [3382, 5999, 29999, 63985], badge: "Premium", pick: true }
];

/* Display order used on the Fleet and Pricing pages (Home uses the list order above). */
window.M4H_FLEET_ORDER = ["alto", "grand-i10", "swift", "i20", "baleno", "glanza", "swift-dzire", "venue", "thar", "xuv700", "ertiga", "xl6", "innova-crysta"];

window.M4H_CONTACT = {
  phone: "+91 70220 83769",
  whatsapp: "917022083769",
  email: "support@miles4hire.com"
};
