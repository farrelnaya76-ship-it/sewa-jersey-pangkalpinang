import express from 'express';
import {
  cancelRental,
  createRental,
  getAllAdminRentals,
  getUserRentals,
  payRental,
  processAdminReturn,
  updateAdminRentalStatus,
} from '../controllers/rentalController.js';
import {
  createAdminProduct,
  getAdminInventory,
  updateAdminProduct,
} from '../controllers/productController.js';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Customer & authenticated rental routes
router.post('/rentals', requireAuth, createRental);
router.get('/rentals/user/:userId', requireAuth, getUserRentals);
router.patch('/rentals/:rentalId/cancel', requireAuth, cancelRental);
router.patch('/payments/:rentalId/pay', requireAuth, payRental);

// Admin management routes
router.get('/admin/rentals', requireAuth, requireAdmin, getAllAdminRentals);
router.patch('/admin/rentals/:rentalId/status', requireAuth, requireAdmin, updateAdminRentalStatus);
router.post('/admin/returns', requireAuth, requireAdmin, processAdminReturn);
router.get('/admin/inventory', requireAuth, requireAdmin, getAdminInventory);
router.post('/admin/products', requireAuth, requireAdmin, createAdminProduct);
router.patch('/admin/products/:productId', requireAuth, requireAdmin, updateAdminProduct);

export default router;
