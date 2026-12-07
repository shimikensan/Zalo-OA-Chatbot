import {
  Check,
  Copy,
  Loader2,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type {
  Appointment,
  Customer,
  SalonService,
  SalonSettings,
  StaffMember,
} from '../types/salon';
import { daysBetweenISO, getLocalTodayISO } from '../utils/format';

interface AiAssistantPageProps {
  appointments: Appointment[];
  services: SalonService[];
  staff: StaffMember[];
  customers: Customer[];
  settings: SalonSettings;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const SUGGESTED_PROMPTS = [
  'Tóm tắt tình hình kinh doanh tuần này & khung giờ đang vắng khách',
  'Gợi ý tin nhắn khuyến mãi gửi qua Zalo OA cho khách hơn 30 ngày chưa quay lại',
  'Phân tích dịch vụ Nail/Hair nào đang mang lại doanh thu cao nhất',
];

export function AiAssistantPage({
  appointments,
  services,
  staff,
  customers,
  settings,
}: AiAssistantPageProps) {
  const today = getLocalTodayISO();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const salonContext = useMemo(() => {
    const inactiveCustomers = customers
      .filter((c) => c.lastVisitAt && daysBetweenISO(c.lastVisitAt, today) >= 30)
      .map((c) => ({
        fullName: c.fullName,
        phone: c.phone,
        hasZalo: Boolean(c.zaloUserId),
        daysSinceLastVisit: daysBetweenISO(c.lastVisitAt, today),
        totalVisits: c.totalVisits,
        totalSpent: c.totalSpent,
        notes: c.notes,
      }));

    const revenueByService = services.map((s) => {
      const done = appointments.filter(
        (a) => a.serviceId === s.id && a.status === 'completed'
      );
      return {
        name: s.name,
        category: s.category,
        price: s.price,
        completedCount: done.length,
        totalRevenue: done.reduce((sum, a) => sum + a.price, 0),
      };
    });

    const recentAppointments = appointments.slice(0, 30).map((a) => ({
      date: a.date,
      startTime: a.startTime,
      endTime: a.endTime,
      serviceName: a.serviceName,
      category: a.serviceCategory,
      staffName: a.staffName,
      status: a.status,
      source: a.source,
      price: a.price,
    }));

    return {
      salonName: settings.salonName,
      today,
      openHours: `${settings.openTime} - ${settings.closeTime}`,
      staffCount: staff.filter((s) => s.isActive).length,
      staffList: staff.map((s) => ({
        name: s.name,
        specialty: s.specialty,
        workShift: s.workShift,
        isActive: s.isActive,
      })),
      revenueByService,
      inactiveCustomersOver30Days: inactiveCustomers,
      recentAppointments,
    };
  }, [appointments, services, staff, customers, settings, today]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          salonContext,
        }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };

      if (!res.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'Không thể kết nối máy chủ Trợ lý AI.',
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || 'Chưa có phản hồi.',
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? `Lỗi kết nối: ${err.message}`
              : 'Lỗi mạng khi gọi Trợ lý AI.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Quick Prompts & Context Overview */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E6DFD5] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E6F4F1] text-[#1B5E4E]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                Phân tích thông minh
              </h2>
              <p className="text-xs text-[#6B6258]">
                Dữ liệu thời gian thực từ LUNA Studio
              </p>
            </div>
          </div>

          <p className="text-xs text-[#57534E] leading-relaxed">
            Chọn nhanh một câu hỏi gợi ý bên dưới hoặc nhập yêu cầu riêng để Trợ lý AI phân tích doanh thu, khung giờ vắng và soạn tin nhắn chăm sóc khách hàng Zalo OA.
          </p>

          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendPrompt(q)}
                className="w-full rounded-lg border border-[#E6DFD5] bg-[#FAF8F5] px-3.5 py-2.5 text-left text-xs font-medium text-[#1C1917] hover:border-[#1B5E4E] hover:bg-[#F0F7F5] disabled:opacity-50 transition-colors leading-relaxed"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Live Data Context Summary */}
        <div className="rounded-xl border border-[#E6DFD5] bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#44403C]">
            <TrendingUp className="h-4 w-4 text-[#B89352]" />
            <span>Dữ liệu đang cung cấp cho AI</span>
          </div>
          <div className="space-y-2 text-xs text-[#6B6258] font-mono tabular-nums">
            <div className="flex justify-between">
              <span>Lịch hẹn đang phân tích:</span>
              <span className="font-semibold text-[#1C1917]">{appointments.length} lịch</span>
            </div>
            <div className="flex justify-between">
              <span>Danh mục dịch vụ:</span>
              <span className="font-semibold text-[#1C1917]">{services.length} dịch vụ</span>
            </div>
            <div className="flex justify-between">
              <span>Khách &gt;30 ngày chưa quay lại:</span>
              <span className="font-semibold text-[#B45309]">
                {salonContext.inactiveCustomersOver30Days.length} khách
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Interactive AI Workspace */}
      <section className="lg:col-span-8 rounded-xl border border-[#E6DFD5] bg-white flex flex-col min-h-[560px]">
        <div className="border-b border-[#EFEAE2] px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#1C1917]">
              Trợ lý AI Quản trị Salon
            </h3>
            <p className="text-xs text-[#6B6258]">
              Kết nối an toàn qua endpoint /api/ai-assistant
            </p>
          </div>
        </div>

        <div className="flex-1 p-6 space-y-4 overflow-y-auto max-h-[520px]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="h-12 w-12 rounded-full bg-[#FAF8F5] border border-[#E6DFD5] flex items-center justify-center text-[#1B5E4E]">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-[#1C1917]">
                  Sẵn sàng phân tích dữ liệu vận hành LUNA Studio
                </p>
                <p className="text-xs text-[#6B6258] leading-relaxed">
                  Hãy bấm một gợi ý bên trái để xem báo cáo tuần, tìm khung giờ vắng khách hoặc tạo mẫu tin nhắn khuyến mãi Zalo OA.
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#1B5E4E] text-white'
                      : msg.isError
                      ? 'border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                      : 'border border-[#E6DFD5] bg-[#FAF8F5] text-[#1C1917]'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.text}</div>

                  {msg.role === 'assistant' && !msg.isError && (
                    <div className="mt-2.5 flex justify-end border-t border-[#E6DFD5] pt-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#57534E] hover:text-[#1B5E4E]"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#166534]" />
                            <span>Đã sao chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Sao chép nội dung</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-[#6B6258]">
              <Loader2 className="h-4 w-4 animate-spin text-[#1B5E4E]" />
              <span>Trợ lý AI đang phân tích dữ liệu salon...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-[#EFEAE2] p-4 flex items-center gap-3 bg-[#FCFBF9]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi về doanh thu, lịch hẹn Zalo OA, khung giờ vắng..."
            className="flex-1 rounded-lg border border-[#DDD5CA] bg-white px-4 py-2.5 text-sm focus:border-[#1B5E4E] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#154B3E] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Send className="h-4 w-4" />
            <span>Phân tích</span>
          </button>
        </form>
      </section>
    </div>
  );
}
