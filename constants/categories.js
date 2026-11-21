const SERVICE_CATEGORIES = Object.freeze([
  { value: 'Smartphone', label: 'Smartphone', icon: 'smartphone' },
  { value: 'Laptop & PC', label: 'Laptop & PC', icon: 'laptop' },
  { value: 'AC', label: 'Air conditioner', icon: 'air-vent' },
  { value: 'Refrigerator', label: 'Refrigerator', icon: 'refrigerator' },
  { value: 'TV', label: 'TV', icon: 'tv' },
  { value: 'Washing Machine', label: 'Washing machine', icon: 'washing-machine' },
  { value: 'Electrical', label: 'Electrical', icon: 'plug-zap' }
]);

const SERVICE_CATEGORY_VALUES = Object.freeze(SERVICE_CATEGORIES.map((category) => category.value));

module.exports = { SERVICE_CATEGORIES, SERVICE_CATEGORY_VALUES };
