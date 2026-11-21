const { SERVICE_CATEGORY_VALUES } = require('../constants/categories');
const { SERVICE_MODE_VALUES } = require('../constants/serviceModes');
const {
  SORT_OPTIONS,
  SORT_ALIASES,
  DURATION_OPTIONS,
  RATING_OPTIONS,
  DEFAULT_SORT,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_SEARCH_LENGTH
} = require('../constants/serviceQuery');

const PUBLIC_SERVICE_FILTER = Object.freeze({ approvalStatus: 'approved', isAvailable: true });

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const firstString = (value) => {
  const single = Array.isArray(value) ? value[0] : value;
  return typeof single === 'string' ? single.trim() : '';
};

const allStrings = (value) =>
  (Array.isArray(value) ? value : [value]).filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim());

const toPositiveInt = (value, fallback) => {
  const parsed = parseInt(firstString(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const toPrice = (value) => {
  const raw = firstString(value);
  if (raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

const parseServiceQuery = (rawQuery, knownAreas = []) => {
  const search = firstString(rawQuery.search).slice(0, MAX_SEARCH_LENGTH);

  const rawCategory = firstString(rawQuery.category);
  const category = SERVICE_CATEGORY_VALUES.includes(rawCategory) ? rawCategory : null;

  const rawMode = firstString(rawQuery.serviceMode);
  const serviceMode = SERVICE_MODE_VALUES.includes(rawMode) ? rawMode : null;

  const rawSort = firstString(rawQuery.sort) || firstString(rawQuery.sortBy);
  const sortOption =
    SORT_OPTIONS.find((option) => option.value === (SORT_ALIASES[rawSort] || rawSort)) ||
    SORT_OPTIONS.find((option) => option.value === DEFAULT_SORT);

  let minPrice = toPrice(rawQuery.minPrice);
  let maxPrice = toPrice(rawQuery.maxPrice);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  const areas = [...new Set(allStrings(rawQuery.area))].filter((area) => knownAreas.includes(area));

  const durationValues = [...new Set(allStrings(rawQuery.duration))];
  const durations = DURATION_OPTIONS.filter((option) => durationValues.includes(option.value));

  const ratingOption = RATING_OPTIONS.find((option) => option.value === firstString(rawQuery.minRating)) || null;

  const limit = Math.min(toPositiveInt(rawQuery.limit, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  const page = toPositiveInt(rawQuery.page, 1);

  const clauses = [{ ...PUBLIC_SERVICE_FILTER }];
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    clauses.push({ $or: [{ title: pattern }, { category: pattern }, { serviceArea: pattern }, { description: pattern }] });
  }
  if (category) clauses.push({ category });
  if (serviceMode) clauses.push({ serviceMode });
  if (minPrice !== null || maxPrice !== null) {
    clauses.push({
      basePrice: {
        ...(minPrice !== null ? { $gte: minPrice } : {}),
        ...(maxPrice !== null ? { $lte: maxPrice } : {})
      }
    });
  }
  if (areas.length > 0) clauses.push({ serviceArea: { $in: areas } });
  if (durations.length > 0) {
    clauses.push({ $or: durations.map((option) => ({ durationMaxHours: option.mongo })) });
  }
  if (ratingOption) {
    clauses.push({ reviewCount: { $gt: 0 }, averageRating: { $gte: ratingOption.min } });
  }

  return {
    filter: clauses.length === 1 ? clauses[0] : { $and: clauses },
    sort: sortOption.mongo,
    page,
    limit,
    applied: {
      search: search || null,
      category,
      serviceMode,
      minPrice,
      maxPrice,
      areas,
      durations: durations.map((option) => option.value),
      minRating: ratingOption ? ratingOption.value : null,
      sort: sortOption.value,
      page,
      limit
    }
  };
};

module.exports = { parseServiceQuery, escapeRegex, PUBLIC_SERVICE_FILTER };
