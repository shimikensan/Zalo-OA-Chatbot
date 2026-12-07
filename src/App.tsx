import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Database } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppointmentModal } from './components/AppointmentModal';
import { SalonLayout } from './components/SalonLayout';
import { auth, isFirebaseReady } from './lib/firebase';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { ServicesPage } from './pages/ServicesPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';
import { salonService, type SalonStoreState } from './services/salonService';
import type { AppRole, Appointment, AuthSession, NavTab } from './types/salon';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(isFirebaseReady);
  const [authError, setAuthError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [store, setStore] = useState<SalonStoreState>(() => salonService.getSnapshot());
  const [seedingFirestore, setSeedingFirestore] = useState(false);

  const [aptModalOpen, setAptModalOpen] = useState(false);
  const [editingApt, setEditingApt] = useState<Appointment | null>(null);
  const [aptPrefill, setAptPrefill] = useState<{
    date?: string;
    startTime?: string;
    staffId?: string;
  } | null>(null);

  useEffect(() => {
    const unsubStore = salonService.subscribe(setStore);
    return () => unsubStore();
  }, []);

  useEffect(() => {
    if (!isFirebaseReady || !auth) {
      setAuthChecking(false);
      return;
    }

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const role = await salonService.resolveAuthorizedRole(user.uid, user.email);
        if (!role) {
          setAuthError(
            `Tài khoản ${user.email || user.uid} chưa được cấp quyền nhân sự LUNA Studio.`
          );
          setSession((prev) => (prev?.isDemo ? prev : null));
          setAuthChecking(false);
          return;
        }
        setAuthError('');
        setSession({
          uid: user.uid,
          email: user.email || '',
          displayName:
            user.displayName || (role === 'manager' ? 'Chủ tiệm LUNA' : 'Lễ tân LUNA'),
          role,
          isDemo: false,
        });
        salonService.connectMode(true);
      } else {
        setSession((prev) => (prev?.isDemo ? prev : null));
      }
      setAuthChecking(false);
    });

    return () => unsubAuth();
  }, []);

  const handleDemoLogin = (role: AppRole) => {
    setAuthError('');
    salonService.connectMode(false);
    setSession({
      uid: `demo-${role}`,
      email: role === 'manager' ? 'chutiem@lunasalon.vn' : 'letan@lunasalon.vn',
      displayName: role === 'manager' ? 'Chủ tiệm (Demo)' : 'Lễ tân (Demo)',
      role,
      isDemo: true,
    });
    setActiveTab('dashboard');
  };

  const handleFirebaseSuccess = (nextSession: AuthSession) => {
    setAuthError('');
    setSession(nextSession);
    salonService.connectMode(true);
    setActiveTab('dashboard');
  };

  const handleSwitchRole = (role: AppRole) => {
    setSession((prev) =>
      prev
        ? {
            ...prev,
            role,
            displayName: prev.isDemo
              ? role === 'manager'
                ? 'Chủ tiệm (Demo)'
                : 'Lễ tân (Demo)'
              : prev.displayName,
          }
        : null
    );
  };

  const handleLogout = async () => {
    salonService.disconnectFirestore();
    if (isFirebaseReady && auth && session && !session.isDemo) {
      await signOut(auth);
    }
    setSession(null);
  };

  const handleSeedFromEmptyBanner = async () => {
    setSeedingFirestore(true);
    try {
      await salonService.seedFirestoreWithDemoData();
    } catch {
      // handled via ErrorBoundary / store
    } finally {
      setSeedingFirestore(false);
    }
  };

  const openNewAppointment = (
    prefill?: { date?: string; startTime?: string; staffId?: string }
  ) => {
    setEditingApt(null);
    setAptPrefill(prefill || null);
    setAptModalOpen(true);
  };

  const openEditAppointment = (apt: Appointment) => {
    setEditingApt(apt);
    setAptPrefill(null);
    setAptModalOpen(true);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <p className="text-sm text-[#6B6258]">Đang kết nối LUNA Nail &amp; Hair Studio...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <LoginPage
        onDemoLogin={handleDemoLogin}
        onFirebaseSuccess={handleFirebaseSuccess}
        externalError={authError}
      />
    );
  }

  const showEmptyFirestoreBanner =
    store.isFirestoreActive &&
    !store.loading &&
    store.services.length === 0 &&
    store.staff.length === 0;

  return (
    <>
      <SalonLayout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        session={session}
        onSwitchRole={handleSwitchRole}
        onLogout={handleLogout}
        onOpenNewAppointment={() => openNewAppointment()}
        isFirestoreActive={store.isFirestoreActive}
        salonName={store.settings.salonName}
      >
        {store.error && (
          <div className="mb-5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
            {store.error}
          </div>
        )}

        {showEmptyFirestoreBanner && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#B8DED5] bg-[#E6F4F1] px-5 py-4">
            <div className="flex items-start gap-3">
              <Database className="h-5 w-5 text-[#1B5E4E] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#144B3E]">
                  Đã kết nối Cloud Firestore thành công — Dữ liệu hiện đang trống
                </p>
                <p className="text-xs text-[#1B5E4E] mt-0.5">
                  Bạn có thể nạp nhanh bộ dữ liệu mẫu (8 dịch vụ Nail/Hair, 4 thợ, 6 khách hàng, 14 lịch hẹn) vào Firestore để bắt đầu trải nghiệm ngay.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seedingFirestore}
              onClick={handleSeedFromEmptyBanner}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2 text-xs font-medium text-white hover:bg-[#154B3E] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Database className="h-4 w-4" />
              <span>{seedingFirestore ? 'Đang nạp dữ liệu...' : 'Nạp dữ liệu mẫu lên Firestore'}</span>
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardPage
            appointments={store.appointments}
            services={store.services}
            staff={store.staff}
            onEditAppointment={openEditAppointment}
            onNavigateAppointments={() => setActiveTab('appointments')}
          />
        )}

        {activeTab === 'appointments' && (
          <AppointmentsPage
            appointments={store.appointments}
            staff={store.staff}
            settings={store.settings}
            onEditAppointment={openEditAppointment}
            onCreateWithPrefill={(prefill) => openNewAppointment(prefill)}
          />
        )}

        {activeTab === 'services' && <ServicesPage services={store.services} />}

        {activeTab === 'customers' && (
          <CustomersPage
            customers={store.customers}
            appointments={store.appointments}
          />
        )}

        {activeTab === 'staff' && (
          <StaffPage
            staff={store.staff}
            appointments={store.appointments}
            services={store.services}
          />
        )}

        {activeTab === 'ai' && (
          <AiAssistantPage
            appointments={store.appointments}
            services={store.services}
            staff={store.staff}
            customers={store.customers}
            settings={store.settings}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            settings={store.settings}
            isFirestoreActive={store.isFirestoreActive}
            currentUserRole={session.role}
          />
        )}
      </SalonLayout>

      <AppointmentModal
        isOpen={aptModalOpen}
        onClose={() => setAptModalOpen(false)}
        services={store.services}
        staff={store.staff}
        customers={store.customers}
        editingAppointment={editingApt}
        prefill={aptPrefill}
      />
    </>
  );
}
