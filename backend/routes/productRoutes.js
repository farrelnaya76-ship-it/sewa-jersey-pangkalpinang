import express from 'express';
import {
  getActiveProducts,
  getProductAvailability,
} from '../controllers/productController.js';

const router = express.Router();

router.get('/', getActiveProducts);
router.post('/availability', getProductAvailability);

export default router;
