import {
  AlertCircle,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Scissors,
  Settings,
  Sparkles,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AppRole, AuthSession, NavTab } from '../types/salon';

interface SalonLayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  session: AuthSession;
  onSwitchRole: (role: AppRole) => void;
  onLogout: () => void;
  onOpenNewAppointment: () => void;
  isFirestoreActive: boolean;
  salonName: string;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
  managerOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'appointments', label: 'Lịch hẹn & Timeline', icon: CalendarDays },
  { id: 'services', label: 'Dịch vụ & Bảng giá', icon: Scissors },
  { id: 'customers', label: 'Khách hàng CRM', icon: Users },
  { id: 'staff', label: 'Nhân sự & Hoa hồng', icon: UserCog },
  { id: 'ai', label: 'Trợ lý AI Quản trị', icon: Sparkles },
  { id: 'settings', label: 'Cài đặt & Zalo OA', icon: Settings },
];

export function SalonLayout({
  activeTab,
  onSelectTab,
  session,
  onSwitchRole,
  onLogout,
  onOpenNewAppointment,
  isFirestoreActive,
  salonName,
  children,
}: SalonLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleNavClick = (id: NavTab) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E6DFD5]">
      <div>
        {/* Brand */}
        <div className="px-6 py-6 border-b border-[#EFEAE2]">
          <p className="font-display text-2xl font-semibold tracking-wide text-[#1C1917]">
            LUNA
          </p>
          <p className="text-xs text-[#6B6258] mt-0.5 truncate">{salonName}</p>
        </div>

        {/* Navigation */}
        <nav className="px-3 py-4 space-y-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1B5E4E] text-white'
                    : 'text-[#44403C] hover:bg-[#FAF8F5] hover:text-[#1C1917]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-[#6B6258]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom account & role switcher */}
      <div className="border-t border-[#EFEAE2] p-4 space-y-3">
        <div className="rounded-lg bg-[#FAF8F5] border border-[#EAE3D8] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1C1917] truncate">
                {session.displayName}
              </p>
              <p className="text-[11px] text-[#6B6258] truncate">{session.email}</p>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-md bg-[#EFEAE2] p-0.5">
            <button
              type="button"
              onClick={() => onSwitchRole('manager')}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                session.role === 'manager'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#6B6258] hover:text-[#1C1917]'
              }`}
            >
              Chủ tiệm
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('receptionist')}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                session.role === 'receptionist'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#6B6258] hover:text-[#1C1917]'
              }`}
            >
              Lễ tân
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E6DFD5] px-3 py-2 text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917] transition-colors whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[270px] h-full">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-5 rounded-lg p-1.5 text-[#57534E] hover:bg-[#FAF8F5]"
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Demo Mode Notification Banner (when Firebase not connected) */}
        {!isFirestoreActive && (
          <div className="border-b border-[#E7D8B9] bg-[#FDF8EC] px-4 sm:px-6 py-2 text-xs text-[#7A591C] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#B47D1A]" />
              <span className="font-medium">
                Đang chạy chế độ Demo - Chưa kết nối Firebase
              </span>
              <span className="hidden sm:inline text-[#8D6F34]">
                (Dữ liệu được lưu tạm trong trình duyệt, cấu hình biến VITE_FIREBASE_* để đồng bộ Firestore &amp; Zalo OA)
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="font-semibold underline underline-offset-2 hover:text-[#573E11] whitespace-nowrap"
            >
              Xem hướng dẫn kết nối
            </button>
          </div>
        )}

        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E6DFD5] bg-white/95 backdrop-blur-xs px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border border-[#E6DFD5] p-2 text-[#44403C] hover:bg-[#FAF8F5]"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1C1917] leading-tight truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenNewAppointment}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2 text-sm font-medium text-white hover:bg-[#154B3E] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Tạo lịch hẹn mới</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
