const SORT_OPTIONS = Object.freeze([
  { value: 'newest', label: 'Newest', mongo: { createdAt: -1 } },
  { value: 'price_asc', label: 'Price: low to high', mongo: { basePrice: 1, createdAt: -1 } },
  { value: 'price_desc', label: 'Price: high to low', mongo: { basePrice: -1, createdAt: -1 } }
]);

const SORT_ALIASES = Object.freeze({ 'price-asc': 'price_asc', 'price-desc': 'price_desc' });

const DEFAULT_SORT = 'newest';
const DEFAULT_PAGE_SIZE = 9;
const MAX_PAGE_SIZE = 24;
const MAX_SEARCH_LENGTH = 80;

module.exports = { SORT_OPTIONS, SORT_ALIASES, DEFAULT_SORT, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, MAX_SEARCH_LENGTH };
