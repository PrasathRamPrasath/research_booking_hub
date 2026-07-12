import Booking from '../models/Booking.js';
import Resource from '../models/Resource.js';

const toHours = (startTime, endTime) => {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return (eh * 60 + em - (sh * 60 + sm)) / 60;
};

// @desc    Admin analytics overview: utilization, turnaround, trends
// @route   GET /api/analytics/overview
// @access  Private/Admin
const getOverview = async (req, res) => {
  try {
    const [resources, bookings] = await Promise.all([
      Resource.find().lean(),
      Booking.find().populate('resource', 'name type').lean(),
    ]);

    const statusBreakdown = { pending: 0, approved: 0, rejected: 0, cancelled: 0, completed: 0 };
    bookings.forEach((b) => {
      statusBreakdown[b.status] = (statusBreakdown[b.status] || 0) + 1;
    });

    const resourceStats = {};
    resources.forEach((r) => {
      resourceStats[String(r._id)] = { _id: r._id, name: r.name, type: r.type, bookingCount: 0, hours: 0 };
    });
    bookings
      .filter((b) => ['approved', 'completed'].includes(b.status) && b.resource)
      .forEach((b) => {
        const key = String(b.resource._id);
        if (!resourceStats[key]) return;
        resourceStats[key].bookingCount += 1;
        resourceStats[key].hours += toHours(b.startTime, b.endTime);
      });

    const topResources = Object.values(resourceStats)
      .sort((a, b) => b.bookingCount - a.bookingCount)
      .slice(0, 8);

    const typeCounts = {};
    bookings
      .filter((b) => ['approved', 'completed'].includes(b.status) && b.resource)
      .forEach((b) => {
        typeCounts[b.resource.type] = (typeCounts[b.resource.type] || 0) + 1;
      });
    const bookingsByType = Object.entries(typeCounts)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);

    const reviewed = bookings.filter((b) => b.reviewedBy && ['approved', 'rejected'].includes(b.status));
    const avgApprovalTurnaroundHours = reviewed.length
      ? reviewed.reduce((sum, b) => sum + (new Date(b.updatedAt) - new Date(b.createdAt)) / 3600000, 0) / reviewed.length
      : 0;

    const trendMap = {};
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      trendMap[key] = 0;
    }
    bookings.forEach((b) => {
      const key = new Date(b.createdAt).toISOString().slice(0, 10);
      if (key in trendMap) trendMap[key] += 1;
    });
    const recentTrend = Object.entries(trendMap).map(([date, count]) => ({ date, count }));

    const resourceStatusBreakdown = { available: 0, maintenance: 0, inactive: 0 };
    resources.forEach((r) => {
      resourceStatusBreakdown[r.status] = (resourceStatusBreakdown[r.status] || 0) + 1;
    });

    res.json({
      totalResources: resources.length,
      totalBookings: bookings.length,
      statusBreakdown,
      resourceStatusBreakdown,
      topResources,
      bookingsByType,
      avgApprovalTurnaroundHours: Math.round(avgApprovalTurnaroundHours * 10) / 10,
      recentTrend,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export default { getOverview };
