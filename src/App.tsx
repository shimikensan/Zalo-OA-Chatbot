import { onAuthStateChanged, signOut } from 'firebase/auth';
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
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [store, setStore] = useState<SalonStoreState>(() => salonService.getSnapshot());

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

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        const email = user.email || 'admin@lunasalon.vn';
        const role: AppRole = email.toLowerCase().includes('letan')
          ? 'receptionist'
          : 'manager';
        setSession({
          uid: user.uid,
          email,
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
        <p className="text-sm text-[#6B6258]">Đang khởi tạo LUNA Nail &amp; Hair Studio...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <LoginPage
        onDemoLogin={handleDemoLogin}
        onFirebaseSuccess={handleFirebaseSuccess}
      />
    );
  }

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
