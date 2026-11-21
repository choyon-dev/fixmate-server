const { SERVICE_CATEGORY_VALUES } = require('../constants/categories');
const { SERVICE_MODE_VALUES } = require('../constants/serviceModes');
const {
  SORT_OPTIONS,
  SORT_ALIASES,
  DEFAULT_SORT,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_SEARCH_LENGTH
} = require('../constants/serviceQuery');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const firstString = (value) => (Array.isArray(value) ? value[0] : value);

const toPositiveInt = (value, fallback) => {
  const parsed = parseInt(firstString(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseServiceQuery = (rawQuery) => {
  const rawSearch = typeof firstString(rawQuery.search) === 'string' ? firstString(rawQuery.search).trim() : '';
  const search = rawSearch.slice(0, MAX_SEARCH_LENGTH);

  const rawCategory = typeof firstString(rawQuery.category) === 'string' ? firstString(rawQuery.category).trim() : '';
  const category = SERVICE_CATEGORY_VALUES.includes(rawCategory) ? rawCategory : null;

  const rawMode = typeof firstString(rawQuery.serviceMode) === 'string' ? firstString(rawQuery.serviceMode).trim() : '';
  const serviceMode = SERVICE_MODE_VALUES.includes(rawMode) ? rawMode : null;

  const rawSort = firstString(rawQuery.sort) || firstString(rawQuery.sortBy) || '';
  const normalizedSort = SORT_ALIASES[rawSort] || rawSort;
  const sortOption = SORT_OPTIONS.find((option) => option.value === normalizedSort) ||
    SORT_OPTIONS.find((option) => option.value === DEFAULT_SORT);

  const limit = Math.min(toPositiveInt(rawQuery.limit, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  const page = toPositiveInt(rawQuery.page, 1);

  const filter = { approvalStatus: 'approved', isAvailable: true };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: pattern }, { category: pattern }, { serviceArea: pattern }, { description: pattern }];
  }
  if (category) filter.category = category;
  if (serviceMode) filter.serviceMode = serviceMode;

  return {
    filter,
    sort: sortOption.mongo,
    page,
    limit,
    applied: {
      search: search || null,
      category,
      serviceMode,
      sort: sortOption.value,
      page,
      limit
    }
  };
};

module.exports = { parseServiceQuery, escapeRegex };
