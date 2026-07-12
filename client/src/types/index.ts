export type UserRole = 'student' | 'faculty' | 'admin';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  phone?: string;
}

export interface AuthUser extends User {
  token: string;
}

export type ResourceType =
  | 'classroom'
  | 'laboratory'
  | 'seminar_hall'
  | 'meeting_room'
  | 'projector'
  | 'computer'
  | 'equipment'
  | 'other';

export type ResourceStatus = 'available' | 'maintenance' | 'inactive';

export interface Resource {
  _id: string;
  name: string;
  type: ResourceType;
  description: string;
  location: string;
  capacity: number;
  amenities: string[];
  image: string;
  status: ResourceStatus;
  user: string;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';

export interface Booking {
  _id: string;
  resource: Resource | string;
  user: User | string;
  date: string;
  startTime: string;
  endTime: string;
  purpose: string;
  attendees: number;
  status: BookingStatus;
  reviewedBy?: User | string | null;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'booking_created'
  | 'booking_approved'
  | 'booking_rejected'
  | 'booking_cancelled'
  | 'resource_status_changed'
  | 'general';

export interface AppNotification {
  _id: string;
  user: string;
  message: string;
  type: NotificationType;
  booking?: string | null;
  read: boolean;
  createdAt: string;
}

export interface AiSuggestion {
  _id: string;
  name: string;
  type: ResourceType;
  location: string;
  capacity: number;
  amenities: string[];
  image?: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  suggestions?: AiSuggestion[];
}

export interface TopResourceStat {
  _id: string;
  name: string;
  type: ResourceType;
  bookingCount: number;
  hours: number;
}

export interface AnalyticsOverview {
  totalResources: number;
  totalBookings: number;
  statusBreakdown: Record<BookingStatus, number>;
  resourceStatusBreakdown: Record<ResourceStatus, number>;
  topResources: TopResourceStat[];
  bookingsByType: { type: ResourceType; count: number }[];
  avgApprovalTurnaroundHours: number;
  recentTrend: { date: string; count: number }[];
}
