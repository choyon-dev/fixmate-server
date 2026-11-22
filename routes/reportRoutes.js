const express = require('express');
const { getReportOptions, createReport } = require('../controllers/reportController');
const { verifyToken } = require('../middlewares/auth');

const router = express.Router();

router.get('/options', getReportOptions);
router.post('/', verifyToken, createReport);

module.exports = router;
