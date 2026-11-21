const SORT_OPTIONS = Object.freeze([
  { value: 'newest', label: 'Newest', mongo: { createdAt: -1 } },
  { value: 'price_asc', label: 'Price: low to high', mongo: { basePrice: 1, createdAt: -1 } },
  { value: 'price_desc', label: 'Price: high to low', mongo: { basePrice: -1, createdAt: -1 } },
  { value: 'rating', label: 'Top rated', mongo: { averageRating: -1, reviewCount: -1, createdAt: -1 } }
]);

const DURATION_OPTIONS = Object.freeze([
  { value: 'quick', label: 'Under 2 hours', mongo: { $lte: 2 } },
  { value: 'few-hours', label: '2 to 4 hours', mongo: { $gt: 2, $lte: 4 } },
  { value: 'longer', label: 'More than 4 hours', mongo: { $gt: 4 } }
]);

const RATING_OPTIONS = Object.freeze([
  { value: '4', label: '4 stars and up', min: 4 },
  { value: '3', label: '3 stars and up', min: 3 }
]);

const SORT_ALIASES = Object.freeze({ 'price-asc': 'price_asc', 'price-desc': 'price_desc' });

const DEFAULT_SORT = 'newest';
const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 24;
const MAX_SEARCH_LENGTH = 80;

module.exports = { SORT_OPTIONS, DURATION_OPTIONS, RATING_OPTIONS, SORT_ALIASES, DEFAULT_SORT, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, MAX_SEARCH_LENGTH };
