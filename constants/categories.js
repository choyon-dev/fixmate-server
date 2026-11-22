const SERVICE_CATEGORIES = Object.freeze([
  { value: 'Smartphone', label: 'Smartphone', icon: 'smartphone', defaultImage: 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=800&q=80' },
  { value: 'Laptop & PC', label: 'Laptop & PC', icon: 'laptop', defaultImage: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80' },
  { value: 'AC', label: 'Air conditioner', icon: 'air-vent', defaultImage: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80' },
  { value: 'Refrigerator', label: 'Refrigerator', icon: 'refrigerator', defaultImage: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=800&q=80' },
  { value: 'TV', label: 'TV', icon: 'tv', defaultImage: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80' },
  { value: 'Washing Machine', label: 'Washing machine', icon: 'washing-machine', defaultImage: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80' },
  { value: 'Electrical', label: 'Electrical', icon: 'plug-zap', defaultImage: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=800&q=80' }
]);

const SERVICE_CATEGORY_VALUES = Object.freeze(SERVICE_CATEGORIES.map((category) => category.value));

const findCategory = (value) => SERVICE_CATEGORIES.find((category) => category.value === value) || null;

module.exports = { SERVICE_CATEGORIES, SERVICE_CATEGORY_VALUES, findCategory };
