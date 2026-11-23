const SERVICE_CATEGORIES = Object.freeze([
  { value: 'Smartphone', slug: 'smartphone', description: 'Screens, batteries, charging ports and water damage, fixed at your door or at a shop.', label: 'Smartphone', icon: 'smartphone', defaultImage: 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=800&q=80' },
  { value: 'Laptop & PC', slug: 'laptop-pc', description: 'Screens, keyboards, batteries, upgrades and board repairs for laptops and desktops.', label: 'Laptop & PC', icon: 'laptop', defaultImage: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80' },
  { value: 'AC', slug: 'air-conditioner', description: 'Servicing, gas top ups, leaks and installs for split and window units.', label: 'Air conditioner', icon: 'air-vent', defaultImage: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80' },
  { value: 'Refrigerator', slug: 'refrigerator', description: 'Cooling problems, gas recharges, door seals and compressor repairs.', label: 'Refrigerator', icon: 'refrigerator', defaultImage: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=800&q=80' },
  { value: 'TV', slug: 'tv', description: 'Power, panel and board repairs, plus wall mounting for LED and smart TVs.', label: 'TV', icon: 'tv', defaultImage: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80' },
  { value: 'Washing Machine', slug: 'washing-machine', description: 'Drum, motor, drain and control board repairs for front and top loaders.', label: 'Washing machine', icon: 'washing-machine', defaultImage: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80' },
  { value: 'Electrical', slug: 'electrical', description: 'Wiring, sockets, lights, breakers and fittings around the home.', label: 'Electrical', icon: 'plug-zap', defaultImage: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=800&q=80', featureImage: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=800&q=80' }
]);

const CATEGORY_ICONS = Object.freeze([
  'smartphone',
  'tablet',
  'laptop',
  'monitor',
  'printer',
  'router',
  'camera',
  'watch',
  'speaker',
  'gamepad-2',
  'tv',
  'air-vent',
  'fan',
  'heater',
  'refrigerator',
  'washing-machine',
  'microwave',
  'cooking-pot',
  'droplets',
  'lamp',
  'plug-zap',
  'wrench'
]);

module.exports = { SERVICE_CATEGORIES, CATEGORY_ICONS };
