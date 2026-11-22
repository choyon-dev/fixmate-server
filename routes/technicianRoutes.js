const express = require('express');
const { getTechnicians, getTechnicianBySlug, getTechnicianReviews } = require('../controllers/technicianController');

const router = express.Router();

router.get('/', getTechnicians);
router.get('/:slug', getTechnicianBySlug);
router.get('/:slug/reviews', getTechnicianReviews);

module.exports = router;
