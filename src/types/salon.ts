export type ServiceCategory = 'nail' | 'hair' | 'combo';

export type StaffRole = 'nail_artist' | 'hair_stylist' | 'receptionist' | 'manager';
export type StaffSpecialty = 'nail' | 'hair' | 'both';

export type AppointmentStatus =
  | 'booked'
  | 'confirmed'
  | 'in_service'
  | 'completed'
  | 'cancelled';

export type AppointmentSource = 'walk_in' | 'zalo_oa' | 'hotline';

export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'unpaid';

export interface SalonService {
  id: string;
  name: string;
  category: ServiceCategory;
  durationMin: number;
  price: number;
  commissionRate: number;
  description: string;
  isActive: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  phone: string;
  specialty: StaffSpecialty;
  workShift: string;
  isActive: boolean;
  avatarColor: string;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  zaloUserId?: string;
  notes: string;
  totalVisits: number;
  totalSpent: number;
  lastVisitAt: string;
}

export interface Appointment {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: ServiceCategory;
  staffId: string;
  staffName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  status: AppointmentStatus;
  source: AppointmentSource;
  price: number;
  paymentMethod: PaymentMethod;
  notes: string;
  createdAt: string;
}

export interface SalonSettings {
  salonName: string;
  address: string;
  hotline: string;
  openTime: string;
  closeTime: string;
  slotIntervalMin: number;
  zaloOaConnected: boolean;
}

export type AppRole = 'manager' | 'receptionist';

export interface AuthSession {
  uid: string;
  email: string;
  displayName: string;
  role: AppRole;
  isDemo: boolean;
}

export type NavTab =
  | 'dashboard'
  | 'appointments'
  | 'services'
  | 'customers'
  | 'staff'
  | 'ai'
  | 'settings';
