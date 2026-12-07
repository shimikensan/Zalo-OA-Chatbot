import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  buildInitialAppointments,
  buildInitialCustomers,
  INITIAL_SERVICES,
  INITIAL_SETTINGS,
  INITIAL_STAFF,
} from '../data/mockData';
import {
  db,
  handleFirestoreError,
  isFirebaseReady,
  OperationType,
} from '../lib/firebase';
import type {
  Appointment,
  AppointmentStatus,
  AppRole,
  Customer,
  PaymentMethod,
  SalonService,
  SalonSettings,
  StaffMember,
} from '../types/salon';
import { normalizePhone10, timeToMinutes } from '../utils/format';
import {
  BLUEPRINT_LIMITS,
  BLUEPRINT_PATTERNS,
  clampNumber,
  sanitizePhoneForBlueprint,
  sanitizeText,
} from '../utils/validation';

const STORAGE_KEYS = {
  services: 'luna_salon_v1_services',
  staff: 'luna_salon_v1_staff',
  customers: 'luna_salon_v1_customers',
  appointments: 'luna_salon_v1_appointments',
  settings: 'luna_salon_v1_settings',
};

export interface SalonStoreState {
  services: SalonService[];
  staff: StaffMember[];
  customers: Customer[];
  appointments: Appointment[];
  settings: SalonSettings;
  loading: boolean;
  isFirestoreActive: boolean;
  error: string | null;
}

type Listener = (state: SalonStoreState) => void;

function readLocal<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // ignore storage parse error
  }
  const initial = fallback();
  try {
    localStorage.setItem(key, JSON.stringify(initial));
  } catch {
    // ignore quota error
  }
  return initial;
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function toIsoString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export interface StaffAccessRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AppRole;
}

class SalonServiceManager {
  private state: SalonStoreState = {
    services: readLocal(STORAGE_KEYS.services, () => INITIAL_SERVICES),
    staff: readLocal(STORAGE_KEYS.staff, () => INITIAL_STAFF),
    customers: readLocal(STORAGE_KEYS.customers, buildInitialCustomers),
    appointments: readLocal(STORAGE_KEYS.appointments, buildInitialAppointments),
    settings: readLocal(STORAGE_KEYS.settings, () => INITIAL_SETTINGS),
    loading: false,
    isFirestoreActive: false,
    error: null,
  };

  private listeners = new Set<Listener>();
  private firestoreUnsubs: Unsubscribe[] = [];

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<SalonStoreState>) {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((fn) => fn(this.state));
  }

  getSnapshot(): SalonStoreState {
    return this.state;
  }

  async resolveAuthorizedRole(uid: string, email: string | null): Promise<AppRole | null> {
    if (!db) return null;
    if (email === 'buocngoat2020@gmail.com') {
      return 'manager';
    }
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (adminSnap.exists()) {
        return 'manager';
      }
    } catch {
      // ignore if not admin
    }

    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (userSnap.exists()) {
        const data = userSnap.data() as { role?: AppRole };
        if (data.role === 'manager' || data.role === 'receptionist') {
          return data.role;
        }
      }
    } catch {
      // ignore if user doc doesn't exist or denied
    }
    return null;
  }

  async listAuthorizedUsers(): Promise<StaffAccessRecord[]> {
    if (!db) return [];
    const path = 'users';
    try {
      const snap = await getDocs(query(collection(db, path), limit(50)));
      return snap.docs.map((d) => d.data() as StaffAccessRecord);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async grantStaffAccess(record: StaffAccessRecord): Promise<void> {
    if (!db) throw new Error('Firestore chưa sẵn sàng.');
    const uid = sanitizeText(record.uid, BLUEPRINT_LIMITS.idMaxLength);
    if (!BLUEPRINT_PATTERNS.id.test(uid)) {
      throw new Error('UID không hợp lệ (chỉ gồm chữ, số, _ hoặc -).');
    }
    const path = `users/${uid}`;
    try {
      await setDoc(doc(db, 'users', uid), {
        uid,
        email: sanitizeText(record.email, 120),
        displayName: sanitizeText(record.displayName, 100) || 'Nhân viên LUNA',
        role: record.role,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async revokeStaffAccess(uid: string): Promise<void> {
    if (!db) return;
    const path = `users/${uid}`;
    try {
      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  /**
   * Connects to real-time Firestore listeners when Firebase is ready & user is authorized.
   * When useFirestore is false, falls back cleanly to localStorage Demo Mode.
   */
  connectMode(useFirestore: boolean): void {
    this.disconnectFirestore();

    if (!useFirestore || !isFirebaseReady || !db) {
      this.emit({
        services: readLocal(STORAGE_KEYS.services, () => INITIAL_SERVICES),
        staff: readLocal(STORAGE_KEYS.staff, () => INITIAL_STAFF),
        customers: readLocal(STORAGE_KEYS.customers, buildInitialCustomers),
        appointments: readLocal(STORAGE_KEYS.appointments, buildInitialAppointments),
        settings: readLocal(STORAGE_KEYS.settings, () => INITIAL_SETTINGS),
        loading: false,
        isFirestoreActive: false,
        error: null,
      });
      return;
    }

    this.emit({ loading: true, isFirestoreActive: true, error: null });
    const firestore = db;

    const unsubServices = onSnapshot(
      query(collection(firestore, 'services'), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<SalonService, 'id'>), id: d.id }));
        this.emit({ services: list, loading: false });
      },
      (err) => {
        this.emit({ error: `Lỗi đồng bộ dịch vụ: ${err.message}`, loading: false });
        handleFirestoreError(err, OperationType.LIST, 'services');
      }
    );

    const unsubStaff = onSnapshot(
      query(collection(firestore, 'staff'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<StaffMember, 'id'>), id: d.id }));
        this.emit({ staff: list, loading: false });
      },
      (err) => {
        this.emit({ error: `Lỗi đồng bộ nhân sự: ${err.message}`, loading: false });
        handleFirestoreError(err, OperationType.LIST, 'staff');
      }
    );

    const unsubCustomers = onSnapshot(
      query(collection(firestore, 'customers'), limit(250)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Customer, 'id'>), id: d.id }));
        this.emit({ customers: list, loading: false });
      },
      (err) => {
        this.emit({ error: `Lỗi đồng bộ khách hàng: ${err.message}`, loading: false });
        handleFirestoreError(err, OperationType.LIST, 'customers');
      }
    );

    const unsubAppointments = onSnapshot(
      query(collection(firestore, 'appointments'), limit(250)),
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            ...(data as unknown as Omit<Appointment, 'id' | 'createdAt'>),
            id: d.id,
            createdAt: toIsoString(data.createdAt),
          };
        });
        this.emit({ appointments: list, loading: false });
      },
      (err) => {
        this.emit({ error: `Lỗi đồng bộ lịch hẹn: ${err.message}`, loading: false });
        handleFirestoreError(err, OperationType.LIST, 'appointments');
      }
    );

    const unsubSettings = onSnapshot(
      doc(firestore, 'salon_settings', 'main'),
      (snap) => {
        if (snap.exists()) {
          this.emit({ settings: snap.data() as SalonSettings });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'salon_settings/main');
      }
    );

    this.firestoreUnsubs = [
      unsubServices,
      unsubStaff,
      unsubCustomers,
      unsubAppointments,
      unsubSettings,
    ];
  }

  disconnectFirestore(): void {
    this.firestoreUnsubs.forEach((unsub) => unsub());
    this.firestoreUnsubs = [];
  }

  // -------------------- SERVICES CRUD --------------------
  async saveService(input: Omit<SalonService, 'id'> & { id?: string }): Promise<SalonService> {
    const id = input.id || generateId('srv');
    const item: SalonService = {
      id,
      name: sanitizeText(input.name, BLUEPRINT_LIMITS.serviceNameMaxLength),
      category: input.category,
      durationMin: clampNumber(input.durationMin, 15, 480),
      price: clampNumber(input.price, 0, 100000000),
      commissionRate: clampNumber(input.commissionRate, 0, 100),
      description: sanitizeText(input.description, BLUEPRINT_LIMITS.serviceDescriptionMaxLength),
      isActive: Boolean(input.isActive),
    };

    if (this.state.isFirestoreActive && db) {
      const { id: _id, ...payload } = item;
      const path = `services/${id}`;
      try {
        await setDoc(doc(db, 'services', id), payload, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
      return item;
    }

    const exists = this.state.services.some((s) => s.id === id);
    const next = exists
      ? this.state.services.map((s) => (s.id === id ? item : s))
      : [item, ...this.state.services];
    writeLocal(STORAGE_KEYS.services, next);
    this.emit({ services: next });
    return item;
  }

  async toggleServiceActive(id: string, isActive: boolean): Promise<void> {
    if (this.state.isFirestoreActive && db) {
      const path = `services/${id}`;
      try {
        await updateDoc(doc(db, 'services', id), { isActive: Boolean(isActive) });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      return;
    }
    const next = this.state.services.map((s) => (s.id === id ? { ...s, isActive } : s));
    writeLocal(STORAGE_KEYS.services, next);
    this.emit({ services: next });
  }

  async deleteService(id: string): Promise<void> {
    if (this.state.isFirestoreActive && db) {
      const path = `services/${id}`;
      try {
        await deleteDoc(doc(db, 'services', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      return;
    }
    const next = this.state.services.filter((s) => s.id !== id);
    writeLocal(STORAGE_KEYS.services, next);
    this.emit({ services: next });
  }

  // -------------------- STAFF CRUD --------------------
  async saveStaff(input: Omit<StaffMember, 'id'> & { id?: string }): Promise<StaffMember> {
    const id = input.id || generateId('stf');
    const safePhone = sanitizePhoneForBlueprint(input.phone);
    const phone = BLUEPRINT_PATTERNS.phone.test(safePhone) ? safePhone : '0900000000';
    const color = BLUEPRINT_PATTERNS.hexColor.test(input.avatarColor)
      ? input.avatarColor
      : '#1B5E4E';

    const item: StaffMember = {
      id,
      name: sanitizeText(input.name, BLUEPRINT_LIMITS.staffNameMaxLength),
      role: input.role,
      phone,
      specialty: input.specialty,
      workShift: sanitizeText(input.workShift, BLUEPRINT_LIMITS.workShiftMaxLength) || '09:00 - 20:00',
      isActive: Boolean(input.isActive),
      avatarColor: color,
    };

    if (this.state.isFirestoreActive && db) {
      const { id: _id, ...payload } = item;
      const path = `staff/${id}`;
      try {
        await setDoc(doc(db, 'staff', id), payload, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
      return item;
    }

    const exists = this.state.staff.some((s) => s.id === id);
    const next = exists
      ? this.state.staff.map((s) => (s.id === id ? item : s))
      : [...this.state.staff, item];
    writeLocal(STORAGE_KEYS.staff, next);
    this.emit({ staff: next });
    return item;
  }

  async toggleStaffActive(id: string, isActive: boolean): Promise<void> {
    if (this.state.isFirestoreActive && db) {
      const path = `staff/${id}`;
      try {
        await updateDoc(doc(db, 'staff', id), { isActive: Boolean(isActive) });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      return;
    }
    const next = this.state.staff.map((s) => (s.id === id ? { ...s, isActive } : s));
    writeLocal(STORAGE_KEYS.staff, next);
    this.emit({ staff: next });
  }

  // -------------------- CUSTOMERS CRUD --------------------
  async saveCustomer(input: Omit<Customer, 'id'> & { id?: string }): Promise<Customer> {
    const id = input.id || generateId('cus');
    const safePhone = sanitizePhoneForBlueprint(input.phone);
    const phone = BLUEPRINT_PATTERNS.phone.test(safePhone) ? safePhone : '0900000000';
    const zaloId = input.zaloUserId
      ? sanitizeText(input.zaloUserId, BLUEPRINT_LIMITS.zaloUserIdMaxLength)
      : undefined;

    const item: Customer = {
      id,
      fullName: sanitizeText(input.fullName, BLUEPRINT_LIMITS.customerNameMaxLength),
      phone,
      zaloUserId: zaloId || undefined,
      notes: sanitizeText(input.notes, BLUEPRINT_LIMITS.customerNotesMaxLength),
      totalVisits: clampNumber(input.totalVisits, 0, 100000),
      totalSpent: clampNumber(input.totalSpent, 0, 10000000000),
      lastVisitAt: sanitizeText(input.lastVisitAt || '', 32),
    };

    if (this.state.isFirestoreActive && db) {
      const payload: Record<string, unknown> = {
        fullName: item.fullName,
        phone: item.phone,
        notes: item.notes,
        totalVisits: item.totalVisits,
        totalSpent: item.totalSpent,
        lastVisitAt: item.lastVisitAt,
      };
      if (item.zaloUserId) {
        payload.zaloUserId = item.zaloUserId;
      }
      const path = `customers/${id}`;
      try {
        await setDoc(doc(db, 'customers', id), payload, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
      return item;
    }

    const exists = this.state.customers.some((c) => c.id === id);
    const next = exists
      ? this.state.customers.map((c) => (c.id === id ? item : c))
      : [item, ...this.state.customers];
    writeLocal(STORAGE_KEYS.customers, next);
    this.emit({ customers: next });
    return item;
  }

  findCustomerByPhone(phone: string): Customer | undefined {
    const normalized = normalizePhone10(phone);
    if (normalized.length < 9) return undefined;
    return this.state.customers.find((c) => normalizePhone10(c.phone) === normalized);
  }

  // -------------------- APPOINTMENTS CRUD & CONFLICT DETECTION --------------------
  checkAppointmentConflict(
    staffId: string,
    date: string,
    startTime: string,
    endTime: string,
    excludeAppointmentId?: string
  ): Appointment | null {
    const newStart = timeToMinutes(startTime);
    const newEnd = timeToMinutes(endTime);
    if (newEnd <= newStart) return null;

    const conflict = this.state.appointments.find((apt) => {
      if (apt.id === excludeAppointmentId) return false;
      if (apt.staffId !== staffId || apt.date !== date) return false;
      if (apt.status === 'cancelled') return false;
      const existingStart = timeToMinutes(apt.startTime);
      const existingEnd = timeToMinutes(apt.endTime);
      return newStart < existingEnd && newEnd > existingStart;
    });

    return conflict || null;
  }

  async saveAppointment(
    input: Omit<Appointment, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): Promise<Appointment> {
    const isUpdate = Boolean(input.id);
    const id = input.id || generateId('apt');
    const safePhone = sanitizePhoneForBlueprint(input.customerPhone);
    const normalizedPhone = BLUEPRINT_PATTERNS.phone.test(safePhone)
      ? safePhone
      : '0900000000';

    let customerId = input.customerId;
    let newCustomerPayload: Omit<Customer, 'id'> | null = null;

    if (!customerId) {
      const existingCustomer = this.findCustomerByPhone(normalizedPhone);
      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        customerId = generateId('cus');
        newCustomerPayload = {
          fullName: sanitizeText(input.customerName, BLUEPRINT_LIMITS.customerNameMaxLength),
          phone: normalizedPhone,
          notes: '',
          totalVisits: 0,
          totalSpent: 0,
          lastVisitAt: sanitizeText(input.date, 32),
        };
      }
    }

    const item: Appointment = {
      id,
      customerId,
      customerName: sanitizeText(input.customerName, BLUEPRINT_LIMITS.customerNameMaxLength),
      customerPhone: normalizedPhone,
      serviceId: input.serviceId,
      serviceName: sanitizeText(input.serviceName, BLUEPRINT_LIMITS.serviceNameMaxLength),
      serviceCategory: input.serviceCategory,
      staffId: input.staffId,
      staffName: sanitizeText(input.staffName, BLUEPRINT_LIMITS.staffNameMaxLength),
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      status: input.status,
      source: input.source,
      price: clampNumber(input.price, 0, 100000000),
      paymentMethod: input.paymentMethod,
      notes: sanitizeText(input.notes, BLUEPRINT_LIMITS.appointmentNotesMaxLength),
      createdAt: input.createdAt || new Date().toISOString(),
    };

    if (this.state.isFirestoreActive && db) {
      const firestore = db;
      const path = `appointments/${id}`;
      try {
        if (isUpdate) {
          const { id: _id, createdAt: _createdAt, ...updateFields } = item;
          await updateDoc(doc(firestore, 'appointments', id), updateFields);
        } else {
          const batch = writeBatch(firestore);
          if (newCustomerPayload) {
            batch.set(doc(firestore, 'customers', customerId), newCustomerPayload);
          }
          const { id: _id, createdAt: _createdAt, ...createFields } = item;
          batch.set(doc(firestore, 'appointments', id), {
            ...createFields,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        }
      } catch (error) {
        handleFirestoreError(
          error,
          isUpdate ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
      return item;
    }

    if (newCustomerPayload) {
      const nextCustomers = [{ id: customerId, ...newCustomerPayload }, ...this.state.customers];
      writeLocal(STORAGE_KEYS.customers, nextCustomers);
      this.emit({ customers: nextCustomers });
    }

    const exists = this.state.appointments.some((a) => a.id === id);
    const next = exists
      ? this.state.appointments.map((a) => (a.id === id ? item : a))
      : [item, ...this.state.appointments];
    writeLocal(STORAGE_KEYS.appointments, next);
    this.emit({ appointments: next });
    return item;
  }

  async updateAppointmentStatus(
    id: string,
    status: AppointmentStatus,
    paymentMethod?: PaymentMethod
  ): Promise<void> {
    const target = this.state.appointments.find((a) => a.id === id);
    if (!target) return;

    const wasCompleted = target.status === 'completed';
    const nextPayment = paymentMethod ?? target.paymentMethod;

    if (this.state.isFirestoreActive && db) {
      const path = `appointments/${id}`;
      try {
        await updateDoc(doc(db, 'appointments', id), {
          status,
          paymentMethod: nextPayment,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      const next = this.state.appointments.map((a) =>
        a.id === id ? { ...a, status, paymentMethod: nextPayment } : a
      );
      writeLocal(STORAGE_KEYS.appointments, next);
      this.emit({ appointments: next });
    }

    if (!wasCompleted && status === 'completed') {
      const customer =
        this.state.customers.find((c) => c.id === target.customerId) ||
        this.findCustomerByPhone(target.customerPhone);
      if (customer) {
        const updatedLastVisit =
          !customer.lastVisitAt || target.date > customer.lastVisitAt
            ? target.date
            : customer.lastVisitAt;
        await this.saveCustomer({
          ...customer,
          totalVisits: customer.totalVisits + 1,
          totalSpent: customer.totalSpent + target.price,
          lastVisitAt: updatedLastVisit,
        });
      }
    }
  }

  // -------------------- SETTINGS --------------------
  async saveSettings(settings: SalonSettings): Promise<void> {
    const clean: SalonSettings = {
      salonName: sanitizeText(settings.salonName, BLUEPRINT_LIMITS.salonNameMaxLength) || 'LUNA Nail & Hair Studio',
      address: sanitizeText(settings.address, BLUEPRINT_LIMITS.addressMaxLength),
      hotline: sanitizeText(settings.hotline, BLUEPRINT_LIMITS.hotlineMaxLength),
      openTime: BLUEPRINT_PATTERNS.timeHHmm.test(settings.openTime) ? settings.openTime : '09:00',
      closeTime: BLUEPRINT_PATTERNS.timeHHmm.test(settings.closeTime) ? settings.closeTime : '20:30',
      slotIntervalMin: clampNumber(settings.slotIntervalMin, 15, 60),
      zaloOaConnected: Boolean(settings.zaloOaConnected),
    };

    if (this.state.isFirestoreActive && db) {
      const path = 'salon_settings/main';
      try {
        await setDoc(doc(db, 'salon_settings', 'main'), clean, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
      return;
    }
    writeLocal(STORAGE_KEYS.settings, clean);
    this.emit({ settings: clean });
  }

  // -------------------- SEEDING & RESET --------------------
  resetDemoData(): void {
    const services = INITIAL_SERVICES;
    const staff = INITIAL_STAFF;
    const customers = buildInitialCustomers();
    const appointments = buildInitialAppointments();
    const settings = INITIAL_SETTINGS;

    writeLocal(STORAGE_KEYS.services, services);
    writeLocal(STORAGE_KEYS.staff, staff);
    writeLocal(STORAGE_KEYS.customers, customers);
    writeLocal(STORAGE_KEYS.appointments, appointments);
    writeLocal(STORAGE_KEYS.settings, settings);

    this.emit({ services, staff, customers, appointments, settings });
  }

  async seedFirestoreWithDemoData(): Promise<void> {
    if (!db) throw new Error('Firebase chưa được cấu hình.');
    const firestore = db;

    try {
      const existingServices = await getDocs(query(collection(firestore, 'services'), limit(1)));
      if (!existingServices.empty) {
        throw new Error('Firestore đã có dữ liệu. Vui lòng kiểm tra trước khi nạp mẫu.');
      }

      const batch = writeBatch(firestore);
      for (const s of INITIAL_SERVICES) {
        const { id, ...rest } = s;
        batch.set(doc(firestore, 'services', id), rest);
      }
      for (const st of INITIAL_STAFF) {
        const { id, ...rest } = st;
        batch.set(doc(firestore, 'staff', id), rest);
      }
      for (const c of buildInitialCustomers()) {
        const { id, ...rest } = c;
        const payload: Record<string, unknown> = { ...rest };
        if (!payload.zaloUserId) delete payload.zaloUserId;
        batch.set(doc(firestore, 'customers', id), payload);
      }
      for (const a of buildInitialAppointments()) {
        const { id, createdAt: _createdAt, ...rest } = a;
        batch.set(doc(firestore, 'appointments', id), {
          ...rest,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(firestore, 'salon_settings', 'main'), INITIAL_SETTINGS);

      await batch.commit();
    } catch (error) {
      if (error instanceof Error && error.message.includes('Firestore đã có dữ liệu')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, 'seed_demo_batch');
    }
  }
}

export const salonService = new SalonServiceManager();
