import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  buildInitialAppointments,
  buildInitialCustomers,
  INITIAL_SERVICES,
  INITIAL_SETTINGS,
  INITIAL_STAFF,
} from '../data/mockData';
import { db, isFirebaseReady } from '../lib/firebase';
import type {
  Appointment,
  AppointmentStatus,
  Customer,
  PaymentMethod,
  SalonService,
  SalonSettings,
  StaffMember,
} from '../types/salon';
import { normalizePhone10, timeToMinutes } from '../utils/format';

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

  /**
   * Connects to real-time Firestore listeners when Firebase is configured & authenticated.
   * When useDemoMode is true or Firebase is not configured, falls back cleanly to localStorage.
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
      collection(firestore, 'services'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<SalonService, 'id'>), id: d.id }));
        this.emit({ services: list, loading: false });
      },
      (err) => {
        console.error('Firestore services error:', err);
        this.emit({ error: `Lỗi đồng bộ dịch vụ: ${err.message}`, loading: false });
      }
    );

    const unsubStaff = onSnapshot(
      collection(firestore, 'staff'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<StaffMember, 'id'>), id: d.id }));
        this.emit({ staff: list, loading: false });
      },
      (err) => {
        console.error('Firestore staff error:', err);
        this.emit({ error: `Lỗi đồng bộ nhân sự: ${err.message}`, loading: false });
      }
    );

    const unsubCustomers = onSnapshot(
      collection(firestore, 'customers'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Customer, 'id'>), id: d.id }));
        this.emit({ customers: list, loading: false });
      },
      (err) => {
        console.error('Firestore customers error:', err);
        this.emit({ error: `Lỗi đồng bộ khách hàng: ${err.message}`, loading: false });
      }
    );

    const unsubAppointments = onSnapshot(
      collection(firestore, 'appointments'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Appointment, 'id'>), id: d.id }));
        this.emit({ appointments: list, loading: false });
      },
      (err) => {
        console.error('Firestore appointments error:', err);
        this.emit({ error: `Lỗi đồng bộ lịch hẹn: ${err.message}`, loading: false });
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
        console.error('Firestore settings error:', err);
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
      name: input.name.trim(),
      category: input.category,
      durationMin: Number(input.durationMin),
      price: Number(input.price),
      commissionRate: Number(input.commissionRate),
      description: input.description.trim(),
      isActive: Boolean(input.isActive),
    };

    if (this.state.isFirestoreActive && db) {
      const { id: _id, ...payload } = item;
      await setDoc(doc(db, 'services', id), payload, { merge: true });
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
      await updateDoc(doc(db, 'services', id), { isActive });
      return;
    }
    const next = this.state.services.map((s) => (s.id === id ? { ...s, isActive } : s));
    writeLocal(STORAGE_KEYS.services, next);
    this.emit({ services: next });
  }

  async deleteService(id: string): Promise<void> {
    if (this.state.isFirestoreActive && db) {
      await deleteDoc(doc(db, 'services', id));
      return;
    }
    const next = this.state.services.filter((s) => s.id !== id);
    writeLocal(STORAGE_KEYS.services, next);
    this.emit({ services: next });
  }

  // -------------------- STAFF CRUD --------------------
  async saveStaff(input: Omit<StaffMember, 'id'> & { id?: string }): Promise<StaffMember> {
    const id = input.id || generateId('stf');
    const item: StaffMember = {
      id,
      name: input.name.trim(),
      role: input.role,
      phone: normalizePhone10(input.phone),
      specialty: input.specialty,
      workShift: input.workShift.trim(),
      isActive: Boolean(input.isActive),
      avatarColor: input.avatarColor || '#1B5E4E',
    };

    if (this.state.isFirestoreActive && db) {
      const { id: _id, ...payload } = item;
      await setDoc(doc(db, 'staff', id), payload, { merge: true });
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
      await updateDoc(doc(db, 'staff', id), { isActive });
      return;
    }
    const next = this.state.staff.map((s) => (s.id === id ? { ...s, isActive } : s));
    writeLocal(STORAGE_KEYS.staff, next);
    this.emit({ staff: next });
  }

  // -------------------- CUSTOMERS CRUD --------------------
  async saveCustomer(input: Omit<Customer, 'id'> & { id?: string }): Promise<Customer> {
    const id = input.id || generateId('cus');
    const item: Customer = {
      id,
      fullName: input.fullName.trim(),
      phone: normalizePhone10(input.phone),
      zaloUserId: input.zaloUserId?.trim() || undefined,
      notes: input.notes.trim(),
      totalVisits: Number(input.totalVisits) || 0,
      totalSpent: Number(input.totalSpent) || 0,
      lastVisitAt: input.lastVisitAt || '',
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
      await setDoc(doc(db, 'customers', id), payload, { merge: true });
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
    const id = input.id || generateId('apt');
    const normalizedPhone = normalizePhone10(input.customerPhone);

    // Ensure customer exists or create new customer automatically
    let customerId = input.customerId;
    if (!customerId) {
      const existingCustomer = this.findCustomerByPhone(normalizedPhone);
      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const created = await this.saveCustomer({
          fullName: input.customerName,
          phone: normalizedPhone,
          notes: '',
          totalVisits: 0,
          totalSpent: 0,
          lastVisitAt: input.date,
        });
        customerId = created.id;
      }
    }

    const item: Appointment = {
      id,
      customerId,
      customerName: input.customerName.trim(),
      customerPhone: normalizedPhone,
      serviceId: input.serviceId,
      serviceName: input.serviceName,
      serviceCategory: input.serviceCategory,
      staffId: input.staffId,
      staffName: input.staffName,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      status: input.status,
      source: input.source,
      price: Number(input.price),
      paymentMethod: input.paymentMethod,
      notes: input.notes.trim(),
      createdAt: input.createdAt || new Date().toISOString(),
    };

    if (this.state.isFirestoreActive && db) {
      const { id: _id, ...payload } = item;
      await setDoc(doc(db, 'appointments', id), payload, { merge: true });
      return item;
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
      await updateDoc(doc(db, 'appointments', id), {
        status,
        paymentMethod: nextPayment,
      });
    } else {
      const next = this.state.appointments.map((a) =>
        a.id === id ? { ...a, status, paymentMethod: nextPayment } : a
      );
      writeLocal(STORAGE_KEYS.appointments, next);
      this.emit({ appointments: next });
    }

    // Update customer visit & spend statistics when transitioning to completed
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
    if (this.state.isFirestoreActive && db) {
      await setDoc(doc(db, 'salon_settings', 'main'), settings, { merge: true });
      return;
    }
    writeLocal(STORAGE_KEYS.settings, settings);
    this.emit({ settings });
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

    const existingServices = await getDocs(collection(firestore, 'services'));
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
      const { id, ...rest } = a;
      batch.set(doc(firestore, 'appointments', id), rest);
    }
    batch.set(doc(firestore, 'salon_settings', 'main'), INITIAL_SETTINGS);

    await batch.commit();
  }
}

export const salonService = new SalonServiceManager();
