import type { Booking, BookingStatus, Resource, ResourceStatus, User } from '../types';

export const formatResourceType = (type: string): string => {
  if (!type) return '';
  return type
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export const statusColor = (status: BookingStatus): string => {
  switch (status) {
    case 'pending':
      return 'gold';
    case 'approved':
      return 'green';
    case 'rejected':
      return 'red';
    case 'cancelled':
      return 'default';
    case 'completed':
      return 'blue';
    default:
      return 'default';
  }
};

export const resourceStatusColor = (status: ResourceStatus): string => {
  switch (status) {
    case 'available':
      return 'green';
    case 'maintenance':
      return 'gold';
    case 'inactive':
      return 'default';
    default:
      return 'default';
  }
};

export const resourceName = (resource: Booking['resource']): string => {
  if (typeof resource === 'object' && resource !== null) {
    return (resource as Resource).name;
  }
  return 'Unknown resource';
};

export const userName = (user: Booking['user']): string => {
  if (typeof user === 'object' && user !== null) {
    return (user as User).name;
  }
  return 'Unknown user';
};

export const resourceTypeOf = (resource: Booking['resource']): string => {
  if (typeof resource === 'object' && resource !== null) {
    return (resource as Resource).type;
  }
  return '';
};

export const userRoleOf = (user: Booking['user']): string => {
  if (typeof user === 'object' && user !== null) {
    return (user as User).role;
  }
  return '';
};
