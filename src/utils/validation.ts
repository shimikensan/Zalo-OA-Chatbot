// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules

export const BLUEPRINT_LIMITS = {
  idMaxLength: 128,
  serviceNameMaxLength: 120,
  serviceDescriptionMaxLength: 500,
  staffNameMaxLength: 100,
  workShiftMaxLength: 40,
  customerNameMaxLength: 100,
  customerNotesMaxLength: 1000,
  appointmentNotesMaxLength: 500,
  salonNameMaxLength: 120,
  addressMaxLength: 250,
  hotlineMaxLength: 25,
  zaloUserIdMaxLength: 128,
  phoneMaxLength: 15,
} as const;

export const BLUEPRINT_PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  phone: /^[0-9]{9,11}$/,
  hexColor: /^#[0-9A-Fa-f]{6}$/,
  dateISO: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  timeHHmm: /^[0-9]{2}:[0-9]{2}$/,
} as const;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizePhoneForBlueprint(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const normalized =
    digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
  return normalized.slice(0, 11);
}

export function clampNumber(value: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}
