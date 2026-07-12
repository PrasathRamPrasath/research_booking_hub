import { Router } from 'express';
import { body } from 'express-validator';
import resourceController from '../controllers/resourceController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/uploadMiddleware.js';

const router = Router();

const resourceValidation = [
  body('name').trim().notEmpty().withMessage('Resource name is required'),
  body('type')
    .isIn(['classroom', 'laboratory', 'seminar_hall', 'meeting_room', 'projector', 'computer', 'equipment', 'other'])
    .withMessage('Invalid resource type'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be at least 1'),
];

router.route('/')
  .get(protect, resourceController.getResources)
  .post(protect, authorize('admin'), upload.single('image'), resourceValidation, validate, resourceController.createResource);

router.route('/:id')
  .get(protect, resourceController.getResourceById)
  .put(protect, authorize('admin'), upload.single('image'), resourceController.updateResource)
  .delete(protect, authorize('admin'), resourceController.deleteResource);

export default router;
