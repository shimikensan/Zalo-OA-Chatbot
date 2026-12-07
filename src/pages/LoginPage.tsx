import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth, googleProvider, isFirebaseReady } from '../lib/firebase';
import { salonService } from '../services/salonService';
import type { AppRole, AuthSession } from '../types/salon';

interface LoginPageProps {
  onDemoLogin: (role: AppRole) => void;
  onFirebaseSuccess: (session: AuthSession) => void;
  externalError?: string;
}

export function LoginPage({
  onDemoLogin,
  onFirebaseSuccess,
  externalError,
}: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    if (!isFirebaseReady || !auth) {
      setError('Firebase chưa được cấu hình. Vui lòng dùng chế độ Demo bên dưới.');
      return;
    }

    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      const role = await salonService.resolveAuthorizedRole(user.uid, user.email);
      if (!role) {
        setError(
          `Tài khoản ${user.email || user.uid} chưa được cấp quyền truy cập dữ liệu tiệm LUNA Studio. Vui lòng liên hệ Quản trị viên hoặc trải nghiệm chế độ Demo.`
        );
        return;
      }
      onFirebaseSuccess({
        uid: user.uid,
        email: user.email || '',
        displayName:
          user.displayName || (role === 'manager' ? 'Chủ tiệm LUNA' : 'Lễ tân LUNA'),
        role,
        isDemo: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Đăng nhập Google thất bại.';
      setError(`Không thể đăng nhập Google: ${msg}`);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isFirebaseReady || !auth) {
      setError(
        'Chưa cấu hình Firebase. Vui lòng chọn nút vào nhanh chế độ Demo bên dưới để trải nghiệm ngay.'
      );
      return;
    }

    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = cred.user;
      const role = await salonService.resolveAuthorizedRole(user.uid, user.email);
      if (!role) {
        setError(
          `Tài khoản ${user.email || user.uid} chưa được cấp quyền nhân sự LUNA Studio.`
        );
        return;
      }
      onFirebaseSuccess({
        uid: user.uid,
        email: user.email || email.trim(),
        displayName:
          user.displayName || (role === 'manager' ? 'Chủ tiệm LUNA' : 'Lễ tân LUNA'),
        role,
        isDemo: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Đăng nhập thất bại.';
      setError(
        `Không thể đăng nhập bằng Email/Mật khẩu (${msg}). Gợi ý: hãy sử dụng nút "Đăng nhập bằng Google" phía trên.`
      );
    } finally {
      setLoading(false);
    }
  };

  const displayError = error || externalError;

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col lg:flex-row">
      {/* Left editorial studio showcase */}
      <div className="relative lg:w-[46%] min-h-[260px] lg:min-h-screen overflow-hidden bg-[#1B5E4E]">
        {!imageFailed ? (
          <img
            src="/src/assets/images/login_salon_studio_1796608311254.jpg"
            alt="Không gian nội thất LUNA Nail & Hair Studio"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1B5E4E] via-[#274F45] to-[#172E28]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#121A17]/85 via-[#121A17]/30 to-[#121A17]/20" />

        <div className="relative z-10 flex h-full flex-col justify-between p-8 lg:p-12 text-white">
          <div>
            <p className="font-display text-3xl lg:text-4xl font-semibold tracking-wide">
              LUNA
            </p>
            <p className="text-xs tracking-widest text-white/80 mt-1">
              NAIL &amp; HAIR STUDIO
            </p>
          </div>

          <div className="max-w-md space-y-3 pt-12 lg:pt-0">
            <h1 className="font-display text-3xl lg:text-4xl font-semibold leading-tight text-balance">
              Quản trị vận hành tinh tế cho tiệm Nail &amp; Hair hiện đại.
            </h1>
            <p className="text-sm text-white/85 leading-relaxed">
              Đồng bộ lịch hẹn thời gian thực từ quầy lễ tân &amp; Chatbot Zalo OA trên Cloud Firestore, kiểm soát hoa hồng thợ và phân tích kinh doanh bằng Trợ lý AI.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-white/75">
              <span>Cloud Firestore Realtime</span>
              <span aria-hidden="true">·</span>
              <span>CRM Zalo OA</span>
              <span aria-hidden="true">·</span>
              <span>Hoa hồng tự động</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right login & quick demo panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#1C1917]">
              Đăng nhập hệ thống
            </h2>
            <p className="mt-1.5 text-sm text-[#6B6258]">
              {isFirebaseReady
                ? 'Đã kết nối Firebase Firestore. Đăng nhập bằng Google để đồng bộ dữ liệu thực hoặc dùng thử chế độ Demo.'
                : 'Chưa cấu hình Firebase — trải nghiệm đầy đủ tính năng ngay với chế độ Demo.'}
            </p>
          </div>

          {/* Primary Firebase Google Sign-In */}
          <div className="rounded-xl border border-[#E6DFD5] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1C1917]">
                Kết nối Cloud Firestore trực tiếp
              </span>
              <span className="text-xs font-medium text-[#1B5E4E]">Firebase Auth</span>
            </div>

            <button
              type="button"
              disabled={googleLoading || !isFirebaseReady}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#1B5E4E] px-4 py-3 text-sm font-medium text-white hover:bg-[#154B3E] disabled:opacity-50 transition-colors"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>
                {googleLoading
                  ? 'Đang mở xác thực Google...'
                  : 'Đăng nhập bằng Google (Firebase Live)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowEmailForm((prev) => !prev)}
              className="text-xs font-medium text-[#6B6258] hover:text-[#1C1917] underline underline-offset-2"
            >
              {showEmailForm ? 'Ẩn đăng nhập Email/Mật khẩu' : 'Đăng nhập bằng Email & Mật khẩu'}
            </button>

            {showEmailForm && (
              <form onSubmit={handleEmailSignIn} className="space-y-3 pt-2 border-t border-[#F1ECE4]">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8276]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="quanly@lunasalon.vn"
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] pl-10 pr-4 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8276]" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] pl-10 pr-4 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1C1917] bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#332E2A] disabled:opacity-50"
                >
                  <span>{loading ? 'Đang xác thực...' : 'Đăng nhập bằng Email'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>

          {displayError && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] leading-relaxed">
              {displayError}
            </div>
          )}

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#E6DFD5]" />
            <span className="mx-3 text-xs text-[#8C8276]">Hoặc trải nghiệm nhanh không cần đăng nhập</span>
            <div className="flex-grow border-t border-[#E6DFD5]" />
          </div>

          {/* Quick Demo Access */}
          <div className="rounded-xl border border-[#E6DFD5] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1C1917]">
                Vào nhanh chế độ Demo
              </span>
              <span className="text-xs text-[#6B6258]">Lưu trữ LocalStorage</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onDemoLogin('manager')}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#1B5E4E] bg-[#F0F7F5] px-4 py-2.5 text-sm font-medium text-[#1B5E4E] hover:bg-[#E1EFEA] transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Chủ tiệm (Manager)</span>
              </button>
              <button
                type="button"
                onClick={() => onDemoLogin('receptionist')}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#D8CEC0] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#1C1917] hover:bg-[#F1EAE0] transition-colors whitespace-nowrap"
              >
                <UserCheck className="h-4 w-4 shrink-0 text-[#1B5E4E]" />
                <span>Lễ tân (Reception)</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#8C8276]">
            <Sparkles className="h-3.5 w-3.5 text-[#B89352] shrink-0" />
            <span>Đã cấu trúc Firestore &amp; Security Rules sẵn sàng cho Chatbot Zalo OA.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
