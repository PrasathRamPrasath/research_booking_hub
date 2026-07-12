import { Router } from 'express';
import analyticsController from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/overview', protect, authorize('admin'), analyticsController.getOverview);

export default router;
