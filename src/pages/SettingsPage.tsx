import {
  Check,
  Database,
  MessageCircle,
  RefreshCw,
  Save,
  Server,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { firebaseConfig, isFirebaseReady } from '../lib/firebase';
import { salonService } from '../services/salonService';
import type { SalonSettings } from '../types/salon';

interface SettingsPageProps {
  settings: SalonSettings;
  isFirestoreActive: boolean;
}

const FIRESTORE_COLLECTIONS = [
  {
    name: 'services',
    desc: 'Danh mục dịch vụ Nail/Hair/Combo, giá, thời lượng (durationMin), % hoa hồng và trạng thái isActive cho Zalo Bot.',
  },
  {
    name: 'staff',
    desc: 'Hồ sơ kỹ thuật viên, chuyên môn (nail/hair/both), ca làm việc và trạng thái nhận lịch.',
  },
  {
    name: 'customers',
    desc: 'Hồ sơ khách hàng định danh bằng SĐT 10 số, liên kết zaloUserId và ghi chú kỹ thuật.',
  },
  {
    name: 'appointments',
    desc: 'Lịch hẹn đồng bộ từ quầy lễ tân, hotline và Chatbot Zalo OA (source: "zalo_oa").',
  },
  {
    name: 'salon_settings',
    desc: 'Cấu hình chung (document "main"): giờ mở/đóng cửa, khoảng slot đặt lịch (slotIntervalMin).',
  },
];

export function SettingsPage({ settings, isFirestoreActive }: SettingsPageProps) {
  const [form, setForm] = useState<SalonSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');
  const [seedError, setSeedError] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await salonService.saveSettings(form);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = () => {
    salonService.resetDemoData();
    setSeedError('');
    setSeedMessage('Đã khôi phục bộ dữ liệu mẫu Demo ban đầu.');
    setTimeout(() => setSeedMessage(''), 3000);
  };

  const handleSeedFirestore = async () => {
    setSeedError('');
    setSeedMessage('');
    try {
      await salonService.seedFirestoreWithDemoData();
      setSeedMessage('Đã nạp thành công dữ liệu mẫu lên Cloud Firestore.');
    } catch (err: unknown) {
      setSeedError(err instanceof Error ? err.message : 'Không thể nạp dữ liệu.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Salon Operations Settings */}
      <section className="lg:col-span-6 rounded-xl border border-[#E6DFD5] bg-white">
        <div className="border-b border-[#EFEAE2] px-6 py-4">
          <h2 className="font-display text-xl font-semibold text-[#1C1917]">
            Thông tin &amp; Giờ hoạt động Salon
          </h2>
          <p className="text-xs text-[#6B6258]">
            Cấu hình hiển thị trên lịch biểu và khung giờ Chatbot Zalo OA cho phép khách đặt
          </p>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Tên thương hiệu Salon
            </label>
            <input
              type="text"
              value={form.salonName}
              onChange={(e) => setForm({ ...form, salonName: e.target.value })}
              className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Địa chỉ cửa hàng
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Hotline đặt lịch
              </label>
              <input
                type="text"
                value={form.hotline}
                onChange={(e) => setForm({ ...form, hotline: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Bước nhảy khung giờ (phút)
              </label>
              <select
                value={form.slotIntervalMin}
                onChange={(e) =>
                  setForm({ ...form, slotIntervalMin: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              >
                <option value={15}>15 phút</option>
                <option value={30}>30 phút (Khuyên dùng)</option>
                <option value={60}>60 phút</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Giờ mở cửa
              </label>
              <input
                type="time"
                value={form.openTime}
                onChange={(e) => setForm({ ...form, openTime: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Giờ đóng cửa
              </label>
              <input
                type="time"
                value={form.closeTime}
                onChange={(e) => setForm({ ...form, closeTime: e.target.value })}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                required
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-lg border border-[#EFEAE2] bg-[#FAF8F5] p-3.5 text-sm text-[#1C1917] cursor-pointer">
            <input
              type="checkbox"
              checked={form.zaloOaConnected}
              onChange={(e) =>
                setForm({ ...form, zaloOaConnected: e.target.checked })
              }
              className="h-4 w-4 accent-[#0068FF]"
            />
            <span>Cho phép Chatbot Zalo OA tự động tiếp nhận &amp; tạo lịch hẹn mới</span>
          </label>

          <div className="flex items-center justify-between pt-2">
            {savedToast ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534]">
                <Check className="h-4 w-4" />
                Đã lưu cấu hình salon
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#154B3E] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Firebase & Zalo OA Backend Readiness */}
      <section className="lg:col-span-6 space-y-5">
        <div className="rounded-xl border border-[#E6DFD5] bg-white p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MessageCircle className="h-5 w-5 text-[#0068FF]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                  Kết nối Firebase &amp; Webhook Zalo OA
                </h2>
                <p className="text-xs text-[#6B6258]">
                  Thông tin đồng bộ cho Chatbot Zalo OA Backend (Firebase Admin SDK)
                </p>
              </div>
            </div>
            <span
              className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                isFirestoreActive
                  ? 'border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]'
                  : 'border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              {isFirestoreActive ? 'Firestore Live' : 'Demo LocalStorage'}
            </span>
          </div>

          <div className="rounded-lg border border-[#EFEAE2] bg-[#FAF8F5] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#6B6258] flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5" />
                Firebase Project ID:
              </span>
              <span className="font-mono font-semibold text-[#1C1917]">
                {firebaseConfig.projectId || 'Chưa cấu hình (VITE_FIREBASE_PROJECT_ID)'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#6B6258] flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5" />
                Trạng thái SDK Client:
              </span>
              <span className="font-mono font-medium text-[#1C1917]">
                {isFirebaseReady ? 'Đã khởi tạo hợp lệ' : 'Chưa có biến môi trường VITE_FIREBASE_*'}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#44403C]">
              5 Firestore Collections cần cấp quyền cho Firebase Admin SDK:
            </p>
            <div className="divide-y divide-[#F1ECE4] rounded-lg border border-[#EFEAE2]">
              {FIRESTORE_COLLECTIONS.map((col) => (
                <div key={col.name} className="p-3">
                  <p className="font-mono text-xs font-semibold text-[#1B5E4E]">
                    {col.name}
                  </p>
                  <p className="text-xs text-[#6B6258] mt-0.5 leading-relaxed">
                    {col.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#EFEAE2] bg-[#FAF8F5] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#44403C]">
              Biến môi trường chuẩn trên Vercel (.env):
            </p>
            <pre className="overflow-x-auto text-[11px] font-mono text-[#44403C] leading-relaxed">
{`VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
GEMINI_API_KEY=...`}
            </pre>
          </div>

          {/* Data management actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!isFirestoreActive ? (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DDD5CA] bg-white px-4 py-2 text-xs font-medium text-[#44403C] hover:bg-[#FAF8F5]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Khôi phục dữ liệu mẫu Demo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSeedFirestore}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1B5E4E] bg-[#E6F4F1] px-4 py-2 text-xs font-medium text-[#1B5E4E] hover:bg-[#D5ECE6]"
              >
                <Database className="h-3.5 w-3.5" />
                <span>Nạp dữ liệu mẫu lên Firestore</span>
              </button>
            )}
          </div>

          {seedMessage && (
            <p className="text-xs font-medium text-[#166534]">{seedMessage}</p>
          )}
          {seedError && (
            <p className="text-xs font-medium text-[#991B1B]">{seedError}</p>
          )}
        </div>
      </section>
    </div>
  );
}
