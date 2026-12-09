-- Starting fleet (same cars, prices and photos as smoochcabs.in)
INSERT OR IGNORE INTO cars (id, name, category, seats, fuel, transmission, price_12h, price_24h, price_5d, price_10d, badge, is_pick, image, active, sort_order) VALUES
  ('alto', 'Alto', 'Hatchback', 5, 'Petrol', 'Manual', 1850, 2280, 10999, 19958, '', 0, '/assets/img/cars/alto.webp', 1, 10),
  ('grand-i10', 'Grand i10', 'Hatchback', 5, 'Petrol', 'Manual', 1958, 2580, 11999, 23685, '', 0, '/assets/img/cars/grand-i10.webp', 1, 20),
  ('swift', 'Swift', 'Hatchback', 5, 'Petrol', 'Manual', 2100, 2685, 12999, 25985, 'Popular', 0, '/assets/img/cars/swift.webp', 1, 30),
  ('i20', 'Hyundai i20', 'Hatchback', 5, 'Petrol', 'Manual / Auto', 2116, 2999, 13999, 28795, '', 0, '/assets/img/cars/i20.webp', 1, 40),
  ('baleno', 'Baleno', 'Hatchback', 5, 'Petrol', 'Manual / Auto', 2369, 2999, 13985, 28795, '', 0, '/assets/img/cars/baleno.webp', 1, 50),
  ('glanza', 'Glanza', 'Hatchback', 5, 'Petrol', 'Manual / Auto', 2248, 3168, 14999, 29985, '', 0, '/assets/img/cars/glanza.webp', 1, 60),
  ('swift-dzire', 'Swift Dzire', 'Sedan', 5, 'Petrol', 'Manual', 2352, 2890, 13999, 27985, 'Popular', 0, '/assets/img/cars/swift-dzire.webp', 1, 70),
  ('venue', 'Venue', 'SUV', 5, 'Petrol', 'Automatic', 2589, 3158, 14785, 29605, '', 0, '/assets/img/cars/venue.webp', 1, 80),
  ('thar', 'Mahindra Thar', 'SUV', 4, 'Diesel / Petrol', 'Manual / Auto', 3117, 5999, 28999, 58795, 'Adventure', 1, '/assets/img/cars/thar.webp', 1, 90),
  ('xuv700', 'XUV 700', 'SUV', 7, 'Diesel / Petrol', 'Automatic', 3382, 5999, 29999, 63985, 'Premium', 1, '/assets/img/cars/xuv700.webp', 1, 100),
  ('ertiga', 'Ertiga', 'MPV', 7, 'Petrol / CNG', 'Manual', 2786, 3256, 17565, 36795, '', 0, '/assets/img/cars/ertiga.webp', 1, 110),
  ('xl6', 'Maruti XL6', 'MPV', 6, 'Petrol / CNG', 'Manual / Auto', 2865, 3368, 17380, 36765, '', 0, '/assets/img/cars/xl6.webp', 1, 120),
  ('innova-crysta', 'Innova Crysta', 'MUV', 7, 'Diesel', 'Manual', 3576, 6999, 33999, 68795, 'Premium', 1, '/assets/img/cars/innova-crysta.webp', 1, 130);

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('categories', '["Hatchback", "Sedan", "SUV", "MPV", "MUV"]'),
  ('fuels', '["Petrol", "Diesel", "CNG", "Petrol / CNG", "Diesel / Petrol", "Electric"]'),
  ('transmissions', '["Manual", "Automatic", "Manual / Auto"]'),
  ('badges', '["Popular", "Premium", "Adventure", "New"]'),
  ('whatsapp', '"917022083769"');
