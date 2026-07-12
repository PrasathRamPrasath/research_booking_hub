import axios from 'axios';
import Resource from '../models/Resource.js';
import Booking from '../models/Booking.js';
import envConfig from '../config/envConfig.js';

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const rangesOverlap = (startA, endA, startB, endB) => {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);
};

const getFreeResources = async ({ date, startTime, endTime, attendees }) => {
  const filter = { status: 'available' };
  if (attendees) {
    filter.capacity = { $gte: Number(attendees) };
  }

  let resources = await Resource.find(filter).lean();

  if (date && startTime && endTime) {
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    const nextDay = new Date(day);
    nextDay.setDate(nextDay.getDate() + 1);

    const bookings = await Booking.find({
      date: { $gte: day, $lt: nextDay },
      status: { $in: ['pending', 'approved'] },
    }).lean();

    const busyResourceIds = new Set(
      bookings
        .filter((b) => rangesOverlap(startTime, endTime, b.startTime, b.endTime))
        .map((b) => String(b.resource))
    );

    resources = resources.filter((r) => !busyResourceIds.has(String(r._id)));
  }

  return resources;
};

const rankResources = (resources, attendees, preferredType = null) => {
  return [...resources]
    .sort((a, b) => {
      if (preferredType) {
        const aMatch = a.type === preferredType ? 0 : 1;
        const bMatch = b.type === preferredType ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      if (attendees) {
        const diffA = a.capacity - attendees;
        const diffB = b.capacity - attendees;
        return diffA - diffB;
      }
      return a.capacity - b.capacity;
    })
    .slice(0, 5);
};

// Pulls the requester's past approved/completed bookings and summarizes them
// into simple heuristics (favorite resource type, typical hour) so the AI
// prompt can factor in "previous booking patterns".
const getUserBookingPatterns = async (userId) => {
  const pastBookings = await Booking.find({ user: userId, status: { $in: ['approved', 'completed'] } })
    .populate('resource', 'type')
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  const validBookings = pastBookings.filter((b) => b.resource);
  if (validBookings.length === 0) {
    return null;
  }

  const typeCounts = {};
  const hourCounts = {};
  validBookings.forEach((b) => {
    typeCounts[b.resource.type] = (typeCounts[b.resource.type] || 0) + 1;
    const hour = Number(b.startTime.split(':')[0]);
    hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  });

  const [mostBookedType] = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];
  const [typicalHourStr] = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0];

  return {
    totalPastBookings: validBookings.length,
    mostBookedType,
    typicalHour: Number(typicalHourStr),
  };
};

const buildFallbackReply = (suggestions, criteria) => {
  if (suggestions.length === 0) {
    return "I couldn't find any available resources matching your request. Try adjusting the date, time, or capacity requirements.";
  }
  const top = suggestions[0];
  const criteriaText = [
    criteria.date ? `on ${criteria.date}` : '',
    criteria.startTime && criteria.endTime ? `from ${criteria.startTime} to ${criteria.endTime}` : '',
    criteria.attendees ? `for ${criteria.attendees} people` : '',
  ].filter(Boolean).join(' ');

  return `Based on availability${criteriaText ? ' ' + criteriaText : ''}, I'd recommend "${top.name}" (${top.type.replace('_', ' ')} at ${top.location}, capacity ${top.capacity}). I've listed a few other suitable options below as well.`;
};

const callOllama = async (systemPrompt, userMessage) => {
  const response = await axios.post(
    `${envConfig.ollamaBaseUrl}/chat`,
    {
      model: envConfig.ollamaModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      stream: false,
    },
    {
      headers: {
        Authorization: `Bearer ${envConfig.ollamaApiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    }
  );

  const data = response.data;
  return (
    data?.message?.content ||
    data?.choices?.[0]?.message?.content ||
    data?.response ||
    null
  );
};

// @desc    AI booking assistant - recommends resources based on natural language request
// @route   POST /api/ai/assistant
// @access  Private
const getRecommendation = async (req, res) => {
  try {
    const { message, date, startTime, endTime, attendees } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Please describe what you need' });
    }

    const [freeResources, patterns] = await Promise.all([
      getFreeResources({ date, startTime, endTime, attendees }),
      getUserBookingPatterns(req.user._id),
    ]);
    const suggestions = rankResources(freeResources, attendees, patterns?.mostBookedType);

    const resourceSummary = freeResources
      .slice(0, 20)
      .map((r) => `- [${r._id}] ${r.name} | type: ${r.type} | location: ${r.location} | capacity: ${r.capacity} | amenities: ${(r.amenities || []).join(', ') || 'none'}`)
      .join('\n');

    const patternText = patterns
      ? `This requester has ${patterns.totalPastBookings} prior approved bookings. They most frequently book "${patterns.mostBookedType.replace('_', ' ')}" resources, typically starting around ${String(patterns.typicalHour).padStart(2, '0')}:00. If their request is ambiguous, lean toward this preference; otherwise prioritize what they explicitly asked for.`
      : 'This requester has no prior booking history yet.';

    const systemPrompt = `You are the AI Booking Assistant for Resource Booking Hub, a university resource reservation system. Help students, faculty, and staff find the best available resource (classroom, laboratory, seminar hall, meeting room, projector, computer, or equipment) for their needs.

Currently available resources matching the request context:
${resourceSummary || 'No resources currently match the given filters.'}

Requester's booking history: ${patternText}

Recommend the most suitable resource(s) from this list based on capacity, location, purpose, and the requester's booking history where relevant. Be concise (2-4 sentences), friendly, and professional. If nothing suitable is available, say so and suggest alternatives such as a different time or resource type.`;

    let reply;
    try {
      reply = await callOllama(systemPrompt, message);
    } catch (aiError) {
      console.error('Ollama request failed:', aiError.message);
      reply = null;
    }

    if (!reply) {
      reply = buildFallbackReply(suggestions, { date, startTime, endTime, attendees });
    }

    res.json({ reply, suggestions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export default { getRecommendation };
