const express = require('express');
const { getPublicCategories, getCategoryBySlug } = require('../controllers/categoryController');

const router = express.Router();

router.get('/', getPublicCategories);
router.get('/:slug', getCategoryBySlug);

module.exports = router;
