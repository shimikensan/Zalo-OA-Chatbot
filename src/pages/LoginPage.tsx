import { signInWithEmailAndPassword } from 'firebase/auth';
import { ArrowRight, KeyRound, Mail, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth, isFirebaseReady } from '../lib/firebase';
import type { AppRole, AuthSession } from '../types/salon';

interface LoginPageProps {
  onDemoLogin: (role: AppRole) => void;
  onFirebaseSuccess: (session: AuthSession) => void;
}

export function LoginPage({ onDemoLogin, onFirebaseSuccess }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isFirebaseReady || !auth) {
      setError(
        'Chưa cấu hình biến môi trường Firebase (VITE_FIREBASE_*). Vui lòng chọn nút vào nhanh chế độ Demo bên dưới để trải nghiệm ngay.'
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
      const userEmail = cred.user.email || email.trim();
      const inferredRole: AppRole = userEmail.toLowerCase().includes('letan')
        ? 'receptionist'
        : 'manager';
      onFirebaseSuccess({
        uid: cred.user.uid,
        email: userEmail,
        displayName: cred.user.displayName || (inferredRole === 'manager' ? 'Chủ tiệm LUNA' : 'Lễ tân LUNA'),
        role: inferredRole,
        isDemo: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Đăng nhập thất bại.';
      setError(`Không thể đăng nhập Firebase Auth: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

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
              Đồng bộ lịch hẹn thời gian thực từ quầy lễ tân &amp; Chatbot Zalo OA, kiểm soát hoa hồng thợ và phân tích kinh doanh bằng Trợ lý AI.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-white/75">
              <span>Lịch biểu theo thợ</span>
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
        <div className="w-full max-w-md space-y-8">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#1C1917]">
              Đăng nhập hệ thống
            </h2>
            <p className="mt-1.5 text-sm text-[#6B6258]">
              {isFirebaseReady
                ? 'Đã phát hiện cấu hình Firebase. Đăng nhập bằng tài khoản nhân viên hoặc dùng thử chế độ Demo.'
                : 'Chưa cấu hình biến môi trường Firebase — bạn có thể trải nghiệm đầy đủ tính năng ngay với chế độ Demo.'}
            </p>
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
                className="flex items-center justify-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#154B3E] transition-colors whitespace-nowrap"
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
            <p className="text-xs text-[#6B6258] leading-relaxed">
              Có sẵn 8 dịch vụ Nail &amp; Hair, 4 kỹ thuật viên, 6 hồ sơ khách hàng và lịch hẹn đặt qua Zalo OA.
            </p>
          </div>

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#E6DFD5]" />
            <span className="mx-3 text-xs text-[#8C8276]">Hoặc đăng nhập Firebase Auth</span>
            <div className="flex-grow border-t border-[#E6DFD5]" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Email quản trị / lễ tân
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8276]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="quanly@lunasalon.vn"
                  className="w-full rounded-lg border border-[#DDD5CA] bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#1B5E4E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8276]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[#DDD5CA] bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#1B5E4E] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1C1917] bg-[#1C1917] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#332E2A] disabled:opacity-50 transition-colors"
            >
              <span>{loading ? 'Đang xác thực...' : 'Đăng nhập bằng Email'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex items-center gap-2 text-xs text-[#8C8276]">
            <Sparkles className="h-3.5 w-3.5 text-[#B89352] shrink-0" />
            <span>Cấu trúc Firestore chuẩn hóa sẵn sàng cho Chatbot Zalo OA &amp; Vercel.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
