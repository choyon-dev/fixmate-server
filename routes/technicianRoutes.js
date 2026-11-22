const express = require('express');
const { getTechnicians, getTechnicianBySlug } = require('../controllers/technicianController');

const router = express.Router();

router.get('/', getTechnicians);
router.get('/:slug', getTechnicianBySlug);

module.exports = router;
