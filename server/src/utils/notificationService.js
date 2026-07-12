import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser, emitToAdmins } from '../config/socket.js';

const notifyUser = async (userId, message, type, bookingId = null) => {
  try {
    const notification = await Notification.create({ user: userId, message, type, booking: bookingId });
    emitToUser(String(userId), 'notification:new', notification);
    return notification;
  } catch (error) {
    console.error('Failed to create notification:', error.message);
    return null;
  }
};

const notifyAdmins = async (message, type, bookingId = null) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(admins.map((admin) => notifyUser(admin._id, message, type, bookingId)));
  } catch (error) {
    console.error('Failed to notify admins:', error.message);
  }
};

const broadcastToAdmins = (event, payload) => {
  emitToAdmins(event, payload);
};

export { notifyUser, notifyAdmins, broadcastToAdmins };
