import Booking from '../models/Booking.js';
import Resource from '../models/Resource.js';
import { notifyUser, notifyAdmins, broadcastToAdmins } from '../utils/notificationService.js';
import { emitToAll } from '../config/socket.js';

const broadcastBookingUpdate = (booking, action) => {
  emitToAll('booking:updated', {
    resourceId: String(booking.resource?._id || booking.resource),
    bookingId: String(booking._id),
    date: booking.date,
    startTime: booking.startTime,
    endTime: booking.endTime,
    status: booking.status,
    action,
  });
};

const BUSINESS_START = 8 * 60;
const BUSINESS_END = 20 * 60;
const SLOT_STEP = 30;

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const minutesToTime = (mins) => {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
};

const rangesOverlap = (startA, endA, startB, endB) => {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);
};

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const findConflicts = async (resourceId, date, startTime, endTime, excludeBookingId = null) => {
  const day = startOfDay(date);
  const nextDay = new Date(day);
  nextDay.setDate(nextDay.getDate() + 1);

  const query = {
    resource: resourceId,
    date: { $gte: day, $lt: nextDay },
    status: { $in: ['pending', 'approved'] },
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const sameDayBookings = await Booking.find(query);
  return sameDayBookings.filter((b) => rangesOverlap(startTime, endTime, b.startTime, b.endTime));
};

// Finds the next free slot for the same resource: first tries later times the
// same day, then the same time on each of the following 6 days.
const findAlternativeSlot = async (resourceId, date, startTime, endTime) => {
  const duration = toMinutes(endTime) - toMinutes(startTime);
  const day = startOfDay(date);
  const sameDayBookings = await findConflicts(resourceId, day, '00:00', '23:59');

  for (let s = BUSINESS_START; s + duration <= BUSINESS_END; s += SLOT_STEP) {
    const sStr = minutesToTime(s);
    const eStr = minutesToTime(s + duration);
    const clashes = sameDayBookings.some((b) => rangesOverlap(sStr, eStr, b.startTime, b.endTime));
    if (!clashes) {
      return { date: day, startTime: sStr, endTime: eStr };
    }
  }

  for (let offset = 1; offset <= 6; offset++) {
    const candidateDay = new Date(day);
    candidateDay.setDate(candidateDay.getDate() + offset);
    const conflicts = await findConflicts(resourceId, candidateDay, startTime, endTime);
    if (conflicts.length === 0) {
      return { date: candidateDay, startTime, endTime };
    }
  }

  return null;
};

// Finds other available resources of the same type/capacity that are free
// for the exact requested slot.
const findAlternativeResources = async (resourceDoc, date, startTime, endTime, attendees) => {
  const candidates = await Resource.find({
    _id: { $ne: resourceDoc._id },
    type: resourceDoc.type,
    status: 'available',
    capacity: { $gte: attendees || 1 },
  }).limit(10);

  const free = [];
  for (const candidate of candidates) {
    const conflicts = await findConflicts(candidate._id, date, startTime, endTime);
    if (conflicts.length === 0) {
      free.push(candidate);
      if (free.length >= 3) break;
    }
  }
  return free;
};

// @desc    Create a booking request
// @route   POST /api/bookings
// @access  Private
const createBooking = async (req, res) => {
  try {
    const { resource, date, startTime, endTime, purpose, attendees } = req.body;

    if (toMinutes(startTime) >= toMinutes(endTime)) {
      return res.status(400).json({ message: 'End time must be after start time' });
    }

    const resourceDoc = await Resource.findById(resource);
    if (!resourceDoc) {
      return res.status(404).json({ message: 'Resource not found' });
    }
    if (resourceDoc.status !== 'available') {
      return res.status(400).json({ message: `Resource is currently ${resourceDoc.status} and cannot be booked` });
    }
    if (attendees && attendees > resourceDoc.capacity) {
      return res.status(400).json({ message: `Attendees exceed resource capacity of ${resourceDoc.capacity}` });
    }

    const conflicts = await findConflicts(resource, date, startTime, endTime);
    if (conflicts.length > 0) {
      const [nextSlot, alternativeResources] = await Promise.all([
        findAlternativeSlot(resource, date, startTime, endTime),
        findAlternativeResources(resourceDoc, date, startTime, endTime, attendees),
      ]);

      return res.status(409).json({
        message: 'This resource is already booked for an overlapping time slot',
        conflicts: conflicts.map((c) => ({ startTime: c.startTime, endTime: c.endTime, status: c.status })),
        suggestion: nextSlot
          ? {
              resource: resourceDoc._id,
              resourceName: resourceDoc.name,
              date: nextSlot.date,
              startTime: nextSlot.startTime,
              endTime: nextSlot.endTime,
            }
          : null,
        alternativeResources: alternativeResources.map((r) => ({
          _id: r._id,
          name: r.name,
          type: r.type,
          location: r.location,
          capacity: r.capacity,
        })),
      });
    }

    const booking = await Booking.create({
      resource,
      user: req.user._id,
      date: startOfDay(date),
      startTime,
      endTime,
      purpose,
      attendees: attendees || 1,
    });

    const populated = await booking.populate([
      { path: 'resource', select: 'name type location capacity' },
      { path: 'user', select: 'name email role' },
    ]);

    await notifyUser(
      req.user._id,
      `Your request for "${resourceDoc.name}" on ${startOfDay(date).toLocaleDateString()} has been submitted and is awaiting approval.`,
      'booking_created',
      booking._id
    );
    await notifyAdmins(
      `${req.user.name} requested "${resourceDoc.name}" for ${startOfDay(date).toLocaleDateString()}, ${startTime}-${endTime}.`,
      'booking_created',
      booking._id
    );
    broadcastToAdmins('booking:new', populated);
    broadcastBookingUpdate(populated, 'created');

    res.status(201).json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Get bookings for the logged in user
// @route   GET /api/bookings/mine
// @access  Private
const getMyBookings = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = { user: req.user._id };
    if (status) filter.status = status;

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity image')
      .populate('reviewedBy', 'name')
      .sort({ date: -1, startTime: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all bookings (admin) with optional filters
// @route   GET /api/bookings
// @access  Private/Admin
const getAllBookings = async (req, res) => {
  try {
    const { status, resource } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (resource) filter.resource = resource;

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity image')
      .populate('user', 'name email role department')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get pending booking requests (admin approval queue)
// @route   GET /api/bookings/pending
// @access  Private/Admin
const getPendingBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ status: 'pending' })
      .populate('resource', 'name type location capacity image')
      .populate('user', 'name email role department')
      .sort({ createdAt: 1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get booking history (completed / rejected / cancelled)
// @route   GET /api/bookings/history
// @access  Private
const getBookingHistory = async (req, res) => {
  try {
    const filter = { status: { $in: ['rejected', 'cancelled', 'completed'] } };
    if (req.user.role !== 'admin') {
      filter.user = req.user._id;
    }

    const bookings = await Booking.find(filter)
      .populate('resource', 'name type location capacity image')
      .populate('user', 'name email role')
      .populate('reviewedBy', 'name')
      .sort({ updatedAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get availability (booked slots) for a resource on a given date
// @route   GET /api/bookings/availability?resource=&date=
// @access  Private
const getAvailability = async (req, res) => {
  try {
    const { resource, date } = req.query;
    if (!resource || !date) {
      return res.status(400).json({ message: 'resource and date are required' });
    }

    const day = startOfDay(date);
    const nextDay = new Date(day);
    nextDay.setDate(nextDay.getDate() + 1);

    const bookings = await Booking.find({
      resource,
      date: { $gte: day, $lt: nextDay },
      status: { $in: ['pending', 'approved'] },
    })
      .populate('user', 'name')
      .select('startTime endTime status user purpose')
      .sort({ startTime: 1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get a resource's booked slots across a whole month (for the availability calendar)
// @route   GET /api/bookings/schedule?resource=&month=YYYY-MM
// @access  Private
const getResourceSchedule = async (req, res) => {
  try {
    const { resource, month } = req.query;
    if (!resource || !month) {
      return res.status(400).json({ message: 'resource and month are required' });
    }

    const [year, monthIndex] = month.split('-').map(Number);
    const start = new Date(year, monthIndex - 1, 1);
    const end = new Date(year, monthIndex, 1);

    const bookings = await Booking.find({
      resource,
      date: { $gte: start, $lt: end },
      status: { $in: ['pending', 'approved'] },
    })
      .populate('user', 'name')
      .select('date startTime endTime status user purpose')
      .sort({ date: 1, startTime: 1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Approve a booking request
// @route   PUT /api/bookings/:id/approve
// @access  Private/Admin
const approveBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (booking.status !== 'pending') {
      return res.status(400).json({ message: `Booking is already ${booking.status}` });
    }

    const conflicts = await findConflicts(booking.resource, booking.date, booking.startTime, booking.endTime, booking._id);
    const approvedConflict = conflicts.find((c) => c.status === 'approved');
    if (approvedConflict) {
      return res.status(409).json({ message: 'Cannot approve: overlaps with an already approved booking' });
    }

    booking.status = 'approved';
    booking.reviewedBy = req.user._id;
    booking.reviewNote = req.body?.reviewNote || '';
    await booking.save();

    await notifyUser(booking.user, 'Your booking request has been approved.', 'booking_approved', booking._id);
    broadcastBookingUpdate(booking, 'approved');

    res.json(booking);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Reject a booking request
// @route   PUT /api/bookings/:id/reject
// @access  Private/Admin
const rejectBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (booking.status !== 'pending') {
      return res.status(400).json({ message: `Booking is already ${booking.status}` });
    }

    booking.status = 'rejected';
    booking.reviewedBy = req.user._id;
    booking.reviewNote = req.body?.reviewNote || '';
    await booking.save();

    await notifyUser(
      booking.user,
      `Your booking request was rejected.${booking.reviewNote ? ` Reason: ${booking.reviewNote}` : ''}`,
      'booking_rejected',
      booking._id
    );
    broadcastBookingUpdate(booking, 'rejected');

    res.json(booking);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Cancel a booking (owner or admin)
// @route   PUT /api/bookings/:id/cancel
// @access  Private
const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (String(booking.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to cancel this booking' });
    }
    if (!['pending', 'approved'].includes(booking.status)) {
      return res.status(400).json({ message: `Booking is already ${booking.status}` });
    }

    booking.status = 'cancelled';
    await booking.save();

    if (String(booking.user) !== String(req.user._id)) {
      await notifyUser(booking.user, 'Your booking was cancelled by an administrator.', 'booking_cancelled', booking._id);
    }
    broadcastBookingUpdate(booking, 'cancelled');

    res.json(booking);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export default {
  createBooking,
  getMyBookings,
  getAllBookings,
  getPendingBookings,
  getBookingHistory,
  getAvailability,
  getResourceSchedule,
  approveBooking,
  rejectBooking,
  cancelBooking,
};
