const SERVICE_CATEGORIES = Object.freeze([
  { value: 'Smartphone', label: 'Smartphone', labelBn: 'স্মার্টফোন', icon: 'smartphone' },
  { value: 'Laptop & PC', label: 'Laptop & PC', labelBn: 'ল্যাপটপ ও পিসি', icon: 'laptop' },
  { value: 'AC', label: 'Air conditioner', labelBn: 'এসি', icon: 'air-vent' },
  { value: 'Refrigerator', label: 'Refrigerator', labelBn: 'ফ্রিজ', icon: 'refrigerator' },
  { value: 'TV', label: 'TV', labelBn: 'টিভি', icon: 'tv' },
  { value: 'Washing Machine', label: 'Washing machine', labelBn: 'ওয়াশিং মেশিন', icon: 'washing-machine' },
  { value: 'Electrical', label: 'Electrical', labelBn: 'ইলেকট্রিক্যাল', icon: 'plug-zap' }
]);

const SERVICE_CATEGORY_VALUES = Object.freeze(SERVICE_CATEGORIES.map((category) => category.value));

module.exports = { SERVICE_CATEGORIES, SERVICE_CATEGORY_VALUES };
