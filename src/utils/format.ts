import type {
  AppointmentSource,
  AppointmentStatus,
  PaymentMethod,
  ServiceCategory,
  StaffRole,
  StaffSpecialty,
} from '../types/salon';

export function formatVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('vi-VN')} đ`;
}

export function formatShortVND(amount: number): string {
  if (amount >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return `${val}tr đ`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount} đ`;
}

export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateISO: string, daysOffset: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + daysOffset);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatDateVN(dateISO: string): string {
  if (!dateISO) return '—';
  const clean = dateISO.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateISO;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatPhoneVN(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return phone;
}

export function normalizePhone10(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length === 11) {
    return `0${digits.slice(2)}`;
  }
  return digits.slice(0, 10);
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateEndTime(startTime: string, durationMin: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMin);
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = toISO.slice(0, 10).split('-').map(Number);
  const t1 = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const t2 = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  nail: 'Dịch vụ Nail',
  hair: 'Dịch vụ Hair',
  combo: 'Combo Nail & Hair',
};

export const CATEGORY_SHORT_LABELS: Record<ServiceCategory, string> = {
  nail: 'Nail',
  hair: 'Hair',
  combo: 'Combo',
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  booked: 'Đã đặt',
  confirmed: 'Đã xác nhận',
  in_service: 'Đang làm',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

export const SOURCE_LABELS: Record<AppointmentSource, string> = {
  zalo_oa: 'Zalo OA',
  walk_in: 'Tại quầy',
  hotline: 'Hotline',
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản',
  card: 'Thẻ',
  unpaid: 'Chưa thanh toán',
};

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  nail_artist: 'Thợ Nail',
  hair_stylist: 'Thợ Tóc',
  receptionist: 'Lễ tân',
  manager: 'Quản lý',
};

export const SPECIALTY_LABELS: Record<StaffSpecialty, string> = {
  nail: 'Chuyên Nail',
  hair: 'Chuyên Hair',
  both: 'Nail & Hair',
};
