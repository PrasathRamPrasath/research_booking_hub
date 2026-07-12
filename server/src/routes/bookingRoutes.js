import { Router } from 'express';
import { body } from 'express-validator';
import bookingController from '../controllers/bookingController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';

const router = Router();

const bookingValidation = [
  body('resource').notEmpty().withMessage('Resource is required'),
  body('date').isISO8601().withMessage('A valid date is required'),
  body('startTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Start time must be in HH:mm format'),
  body('endTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('End time must be in HH:mm format'),
  body('purpose').trim().notEmpty().withMessage('Purpose is required'),
];

router.get('/availability', protect, bookingController.getAvailability);
router.get('/schedule', protect, bookingController.getResourceSchedule);
router.get('/mine', protect, bookingController.getMyBookings);
router.get('/pending', protect, authorize('admin'), bookingController.getPendingBookings);
router.get('/history', protect, bookingController.getBookingHistory);

router.route('/')
  .get(protect, authorize('admin'), bookingController.getAllBookings)
  .post(protect, bookingValidation, validate, bookingController.createBooking);

router.put('/:id/approve', protect, authorize('admin'), bookingController.approveBooking);
router.put('/:id/reject', protect, authorize('admin'), bookingController.rejectBooking);
router.put('/:id/cancel', protect, bookingController.cancelBooking);

export default router;
