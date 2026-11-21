const express = require('express');
const {
  getServiceFilters,
  getAllServices,
  getFeaturedServices,
  getServiceById,
  getServiceReviews,
  createService,
  updateService,
  toggleServiceAvailability,
  deleteService,
  getMyServices
} = require('../controllers/serviceController');
const { verifyToken, verifyTechnician } = require('../middlewares/auth');
const { getPublicCategories } = require('../controllers/categoryController');

const router = express.Router();

router.get('/', getAllServices);
router.get('/featured', getFeaturedServices);
router.get('/categories', getPublicCategories);
router.get('/filters', getServiceFilters);
router.get('/my', verifyToken, verifyTechnician, getMyServices);
router.get('/:id', getServiceById);
router.get('/:id/reviews', getServiceReviews);
router.post('/', verifyToken, verifyTechnician, createService);
router.patch('/:id', verifyToken, verifyTechnician, updateService);
router.patch('/:id/availability', verifyToken, verifyTechnician, toggleServiceAvailability);
router.delete('/:id', verifyToken, verifyTechnician, deleteService);

module.exports = router;
