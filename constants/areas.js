const SERVICE_AREAS = Object.freeze([
  { value: 'mirpur', label: 'Mirpur' },
  { value: 'dhanmondi', label: 'Dhanmondi' },
  { value: 'mohammadpur', label: 'Mohammadpur' },
  { value: 'gulshan', label: 'Gulshan' },
  { value: 'banani', label: 'Banani' },
  { value: 'baridhara', label: 'Baridhara' },
  { value: 'uttara', label: 'Uttara' },
  { value: 'bashundhara', label: 'Bashundhara' },
  { value: 'badda', label: 'Badda' },
  { value: 'rampura', label: 'Rampura' },
  { value: 'tejgaon', label: 'Tejgaon' },
  { value: 'farmgate', label: 'Farmgate' },
  { value: 'motijheel', label: 'Motijheel' },
  { value: 'old-dhaka', label: 'Old Dhaka' },
  { value: 'khilgaon', label: 'Khilgaon' },
  { value: 'shyamoli', label: 'Shyamoli' }
]);

const SERVICE_AREA_VALUES = Object.freeze(SERVICE_AREAS.map((area) => area.value));

const findArea = (value) => SERVICE_AREAS.find((area) => area.value === value) || null;

const areasFromText = (text) => {
  if (typeof text !== 'string') return [];
  const lower = text.toLowerCase();
  return SERVICE_AREAS.filter((area) => lower.includes(area.label.toLowerCase())).map((area) => area.value);
};

const areaText = (values) => {
  const labels = (values || []).map((value) => findArea(value)?.label).filter(Boolean);
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
};

const normalizeAreas = (values) => [...new Set((Array.isArray(values) ? values : [values]).filter((value) => SERVICE_AREA_VALUES.includes(value)))];

module.exports = { SERVICE_AREAS, SERVICE_AREA_VALUES, findArea, areasFromText, areaText, normalizeAreas };
