import Resource from '../models/Resource.js';
import Booking from '../models/Booking.js';
import { notifyUser } from '../utils/notificationService.js';

// @desc    Get all resources (with optional filters)
// @route   GET /api/resources
// @access  Private
const getResources = async (req, res) => {
  try {
    const { type, status, minCapacity, location, search } = req.query;
    const filter = {};

    if (type) filter.type = type;
    if (status) filter.status = status;
    if (minCapacity) filter.capacity = { $gte: Number(minCapacity) };
    if (location) filter.location = { $regex: location, $options: 'i' };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const resources = await Resource.find(filter).sort({ createdAt: -1 });
    res.json(resources);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single resource
// @route   GET /api/resources/:id
// @access  Private
const getResourceById = async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }
    res.json(resource);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new resource
// @route   POST /api/resources
// @access  Private/Admin
const createResource = async (req, res) => {
  try {
    const payload = { ...req.body, user: req.user._id };
    if (req.file) {
      payload.image = `/uploads/${req.file.filename}`;
    }
    if (typeof payload.amenities === 'string') {
      payload.amenities = payload.amenities.split(',').map((a) => a.trim()).filter(Boolean);
    }
    const resource = await Resource.create(payload);
    res.status(201).json(resource);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Update resource
// @route   PUT /api/resources/:id
// @access  Private/Admin
const updateResource = async (req, res) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.image = `/uploads/${req.file.filename}`;
    }
    if (typeof payload.amenities === 'string') {
      payload.amenities = payload.amenities.split(',').map((a) => a.trim()).filter(Boolean);
    }

    const previous = await Resource.findById(req.params.id);
    if (!previous) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    const resource = await Resource.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });

    if (payload.status && payload.status !== 'available' && payload.status !== previous.status) {
      const affectedBookings = await Booking.find({
        resource: resource._id,
        status: { $in: ['pending', 'approved'] },
      }).select('user date startTime endTime');

      const notifiedUsers = new Set();
      await Promise.all(
        affectedBookings.map((booking) => {
          if (notifiedUsers.has(String(booking.user))) return null;
          notifiedUsers.add(String(booking.user));
          return notifyUser(
            booking.user,
            `"${resource.name}" was marked as ${payload.status} and may affect your booking on ${new Date(booking.date).toLocaleDateString()} (${booking.startTime}-${booking.endTime}).`,
            'resource_status_changed',
            booking._id
          );
        })
      );
    }

    res.json(resource);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Delete resource
// @route   DELETE /api/resources/:id
// @access  Private/Admin
const deleteResource = async (req, res) => {
  try {
    const activeBookings = await Booking.countDocuments({
      resource: req.params.id,
      status: { $in: ['pending', 'approved'] },
    });
    if (activeBookings > 0) {
      return res.status(400).json({ message: 'Cannot delete a resource with active (pending or approved) bookings' });
    }

    const resource = await Resource.findByIdAndDelete(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }
    res.json({ message: 'Resource removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export default {
  getResources,
  getResourceById,
  createResource,
  updateResource,
  deleteResource,
};
