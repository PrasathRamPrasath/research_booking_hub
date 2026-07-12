import { Router } from 'express';
import aiController from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/assistant', protect, aiController.getRecommendation);

export default router;
