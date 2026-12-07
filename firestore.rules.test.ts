// Security TDD specification covering the Dirty Dozen payloads for LUNA Nail & Hair Studio.
// Intended for execution with @firebase/rules-unit-testing against the Firestore Emulator.

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read on /customers/cus-01', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-staff authenticated user read on /customers/cus-01', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified admin email spoof write on /services/srv-01', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Self-assigned manager role on /users/{uid} create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection on /services create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field injection on /appointments status update', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Document ID poisoning (>128 chars or invalid chars)', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'String length & negative number poisoning on /services', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-forged createdAt timestamp on /appointments create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Immutable createdAt tampering on /appointments update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-admin update on terminal completed appointment', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-staff list scraping on /appointments and /customers', expected: 'PERMISSION_DENIED' },
] as const;
