import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a resource name'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['classroom', 'laboratory', 'seminar_hall', 'meeting_room', 'projector', 'computer', 'equipment', 'other'],
      required: [true, 'Please specify a resource type'],
    },
    description: {
      type: String,
      default: '',
    },
    location: {
      type: String,
      required: [true, 'Please add a location'],
      trim: true,
    },
    capacity: {
      type: Number,
      required: [true, 'Please add a capacity'],
      min: 1,
    },
    amenities: {
      type: [String],
      default: [],
    },
    image: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['available', 'maintenance', 'inactive'],
      default: 'available',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

resourceSchema.index({ type: 1, status: 1 });

export default mongoose.model('Resource', resourceSchema);
