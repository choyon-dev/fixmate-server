const express = require('express');
const { getAreas, getAreaBySlug } = require('../controllers/areaController');

const router = express.Router();

router.get('/', getAreas);
router.get('/:slug', getAreaBySlug);

module.exports = router;
