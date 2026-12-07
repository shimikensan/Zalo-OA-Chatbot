import {
  CalendarCheck2,
  CheckCircle2,
  Coins,
  MessageCircle,
  Play,
  Scissors,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AppointmentStatusBadge,
  CategoryLabel,
  SourceBadge,
} from '../components/StatusBadge';
import { salonService } from '../services/salonService';
import type {
  Appointment,
  PaymentMethod,
  SalonService,
  StaffMember,
} from '../types/salon';
import {
  addDaysISO,
  formatDateVN,
  formatShortVND,
  formatVND,
  getLocalTodayISO,
  PAYMENT_LABELS,
} from '../utils/format';

interface DashboardPageProps {
  appointments: Appointment[];
  services: SalonService[];
  staff: StaffMember[];
  onEditAppointment: (apt: Appointment) => void;
  onNavigateAppointments: () => void;
}

export function DashboardPage({
  appointments,
  onEditAppointment,
  onNavigateAppointments,
}: DashboardPageProps) {
  const today = getLocalTodayISO();
  const [payingAptId, setPayingAptId] = useState<string | null>(null);
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const todayAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.date === today && a.status !== 'cancelled')
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [appointments, today]);

  const kpis = useMemo(() => {
    const completedToday = todayAppointments.filter((a) => a.status === 'completed');
    const todayRevenue = completedToday.reduce((sum, a) => sum + a.price, 0);
    const expectedTodayRevenue = todayAppointments.reduce((sum, a) => sum + a.price, 0);

    const yesterday = addDaysISO(today, -1);
    const yesterdayRevenue = appointments
      .filter((a) => a.date === yesterday && a.status === 'completed')
      .reduce((sum, a) => sum + a.price, 0);

    const nailCount = todayAppointments.filter((a) => a.serviceCategory === 'nail').length;
    const hairCount = todayAppointments.filter((a) => a.serviceCategory === 'hair').length;
    const comboCount = todayAppointments.filter((a) => a.serviceCategory === 'combo').length;

    const inServiceList = todayAppointments.filter((a) => a.status === 'in_service');
    const zaloCount = todayAppointments.filter((a) => a.source === 'zalo_oa').length;
    const zaloRate =
      todayAppointments.length > 0
        ? Math.round((zaloCount / todayAppointments.length) * 100)
        : 0;

    return {
      todayRevenue,
      expectedTodayRevenue,
      yesterdayRevenue,
      totalCount: todayAppointments.length,
      nailCount,
      hairCount,
      comboCount,
      inServiceCount: inServiceList.length,
      inServiceStaff: inServiceList.map((a) => a.staffName).join(', '),
      zaloCount,
      zaloRate,
    };
  }, [todayAppointments, appointments, today]);

  const sevenDaySeries = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, idx) => {
      const dateISO = addDaysISO(today, idx - 6);
      const dayApts = appointments.filter(
        (a) => a.date === dateISO && a.status === 'completed'
      );
      const nail = dayApts
        .filter((a) => a.serviceCategory === 'nail')
        .reduce((s, a) => s + a.price, 0);
      const hair = dayApts
        .filter((a) => a.serviceCategory === 'hair')
        .reduce((s, a) => s + a.price, 0);
      const combo = dayApts
        .filter((a) => a.serviceCategory === 'combo')
        .reduce((s, a) => s + a.price, 0);
      const total = nail + hair + combo;

      const parts = dateISO.split('-');
      const shortLabel = `${parts[2]}/${parts[1]}`;
      return {
        dateISO,
        shortLabel,
        isToday: dateISO === today,
        nail,
        hair,
        combo,
        total,
        count: dayApts.length,
      };
    });

    const maxTotal = Math.max(...days.map((d) => d.total), 500000);
    return { days, maxTotal };
  }, [appointments, today]);

  const categoryBreakdown = useMemo(() => {
    const completed = appointments.filter((a) => a.status === 'completed');
    const nail = completed
      .filter((a) => a.serviceCategory === 'nail')
      .reduce((s, a) => s + a.price, 0);
    const hair = completed
      .filter((a) => a.serviceCategory === 'hair')
      .reduce((s, a) => s + a.price, 0);
    const combo = completed
      .filter((a) => a.serviceCategory === 'combo')
      .reduce((s, a) => s + a.price, 0);
    const total = nail + hair + combo;

    const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
    return {
      total,
      items: [
        { key: 'hair', label: 'Dịch vụ Hair', amount: hair, percent: pct(hair), color: '#1B5E4E' },
        { key: 'nail', label: 'Dịch vụ Nail', amount: nail, percent: pct(nail), color: '#C97A68' },
        { key: 'combo', label: 'Combo', amount: combo, percent: pct(combo), color: '#B89352' },
      ],
    };
  }, [appointments]);

  const handleStartService = async (aptId: string) => {
    await salonService.updateAppointmentStatus(aptId, 'in_service');
  };

  const handleCompleteWithPayment = async (aptId: string, method: PaymentMethod) => {
    await salonService.updateAppointmentStatus(aptId, 'completed', method);
    setPayingAptId(null);
  };

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Chỉ số hôm nay">
        <div className="rounded-xl border border-[#E6DFD5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6258]">
            <span className="font-medium">Doanh thu hôm nay</span>
            <Coins className="h-4 w-4 text-[#B89352]" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-[#1C1917]">
            {formatVND(kpis.todayRevenue)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B6258] tabular-nums">
            Dự kiến cả ngày: <span className="font-medium text-[#1C1917]">{formatVND(kpis.expectedTodayRevenue)}</span>
          </p>
        </div>

        <div className="rounded-xl border border-[#E6DFD5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6258]">
            <span className="font-medium">Tổng lịch hẹn hôm nay</span>
            <CalendarCheck2 className="h-4 w-4 text-[#1B5E4E]" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-[#1C1917]">
            {kpis.totalCount} <span className="text-sm font-normal text-[#6B6258]">lịch</span>
          </p>
          <p className="mt-1.5 text-xs text-[#6B6258] tabular-nums">
            Nail: <span className="font-semibold text-[#9F4E42]">{kpis.nailCount}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Hair: <span className="font-semibold text-[#1B5E4E]">{kpis.hairCount}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Combo: <span className="font-semibold text-[#9A7434]">{kpis.comboCount}</span>
          </p>
        </div>

        <div className="rounded-xl border border-[#E6DFD5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6258]">
            <span className="font-medium">Khách đang phục vụ</span>
            <Scissors className="h-4 w-4 text-[#1B5E4E]" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-[#1C1917]">
            {kpis.inServiceCount} <span className="text-sm font-normal text-[#6B6258]">khách</span>
          </p>
          <p className="mt-1.5 text-xs text-[#6B6258] truncate">
            {kpis.inServiceStaff ? `Thợ: ${kpis.inServiceStaff}` : 'Hiện chưa có ghế đang làm'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E6DFD5] bg-white p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6258]">
            <span className="font-medium">Tỷ lệ đặt qua Zalo OA</span>
            <MessageCircle className="h-4 w-4 text-[#0068FF]" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold font-mono tabular-nums text-[#0068FF]">
            {kpis.zaloRate}%
          </p>
          <p className="mt-1.5 text-xs text-[#6B6258] tabular-nums">
            <span className="font-semibold text-[#1C1917]">{kpis.zaloCount}</span>/{kpis.totalCount} lịch hẹn hôm nay từ Chatbot
          </p>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7-Day Revenue Chart */}
        <div className="lg:col-span-2 rounded-xl border border-[#E6DFD5] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                Doanh thu 7 ngày gần nhất
              </h2>
              <p className="text-xs text-[#6B6258]">
                Thống kê theo các lịch hẹn đã hoàn thành &amp; thanh toán
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#1B5E4E]" />
                Hair
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#C97A68]" />
                Nail
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#B89352]" />
                Combo
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-52 pt-6">
            {sevenDaySeries.days.map((day, idx) => {
              const totalHeightPct = Math.max(
                day.total > 0 ? 8 : 2,
                Math.round((day.total / sevenDaySeries.maxTotal) * 100)
              );
              const hairPct = day.total > 0 ? (day.hair / day.total) * 100 : 0;
              const nailPct = day.total > 0 ? (day.nail / day.total) * 100 : 0;
              const comboPct = day.total > 0 ? (day.combo / day.total) * 100 : 0;

              return (
                <div
                  key={day.dateISO}
                  onMouseEnter={() => setHoveredDayIndex(idx)}
                  onMouseLeave={() => setHoveredDayIndex(null)}
                  className="relative flex flex-col items-center h-full justify-end group"
                >
                  {hoveredDayIndex === idx && (
                    <div className="absolute -top-8 z-10 rounded-md bg-[#1C1917] px-2 py-1 text-[11px] font-mono tabular-nums text-white whitespace-nowrap shadow-sm">
                      {formatVND(day.total)}
                    </div>
                  )}

                  <span className="mb-1.5 text-[11px] font-mono tabular-nums text-[#6B6258]">
                    {day.total > 0 ? formatShortVND(day.total) : '0'}
                  </span>

                  <div className="w-full max-w-[42px] h-36 flex flex-col justify-end rounded-t-md bg-[#F6F2EC] overflow-hidden">
                    {day.total > 0 ? (
                      <div
                        style={{ height: `${totalHeightPct}%` }}
                        className="w-full flex flex-col-reverse overflow-hidden rounded-t-md transition-all"
                      >
                        {day.hair > 0 && (
                          <div style={{ height: `${hairPct}%` }} className="w-full bg-[#1B5E4E]" />
                        )}
                        {day.nail > 0 && (
                          <div style={{ height: `${nailPct}%` }} className="w-full bg-[#C97A68]" />
                        )}
                        {day.combo > 0 && (
                          <div style={{ height: `${comboPct}%` }} className="w-full bg-[#B89352]" />
                        )}
                      </div>
                    ) : (
                      <div className="h-[2px] w-full bg-[#E6DFD5]" />
                    )}
                  </div>

                  <span
                    className={`mt-2 text-xs font-mono tabular-nums ${
                      day.isToday ? 'font-semibold text-[#1B5E4E]' : 'text-[#6B6258]'
                    }`}
                  >
                    {day.isToday ? 'Hôm nay' : day.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Mix Breakdown */}
        <div className="rounded-xl border border-[#E6DFD5] bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Tỷ trọng Nail &amp; Hair
            </h2>
            <p className="text-xs text-[#6B6258]">
              Tổng doanh thu đã ghi nhận từ các lịch hoàn thành
            </p>
          </div>

          <div className="my-6 space-y-4">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#F4EFE8]">
              {categoryBreakdown.items.map((item) =>
                item.percent > 0 ? (
                  <div
                    key={item.key}
                    style={{ width: `${item.percent}%`, backgroundColor: item.color }}
                    title={`${item.label}: ${item.percent}%`}
                  />
                ) : null
              )}
            </div>

            <div className="divide-y divide-[#F1ECE4]">
              {categoryBreakdown.items.map((item) => (
                <div key={item.key} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-xs shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm font-medium text-[#1C1917]">{item.label}</span>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {formatVND(item.amount)}
                    </p>
                    <p className="text-xs text-[#6B6258]">{item.percent}%</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#EFEAE2] pt-3 flex items-center justify-between text-xs">
            <span className="text-[#6B6258]">Tổng tích lũy</span>
            <span className="font-mono tabular-nums font-semibold text-sm text-[#1C1917]">
              {formatVND(categoryBreakdown.total)}
            </span>
          </div>
        </div>
      </section>

      {/* Upcoming Today Appointments with 1-click Status Transition */}
      <section className="rounded-xl border border-[#E6DFD5] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE2] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Lịch hẹn trong ngày ({formatDateVN(today)})
            </h2>
            <p className="text-xs text-[#6B6258]">
              Đổi trạng thái nhanh với 1 cú nhấp: Đã đặt → Đang làm → Hoàn thành &amp; Thanh toán
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateAppointments}
            className="text-xs font-semibold text-[#1B5E4E] hover:underline underline-offset-4 whitespace-nowrap"
          >
            Xem lịch biểu theo thợ →
          </button>
        </div>

        {todayAppointments.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="h-8 w-8 mx-auto text-[#B8AE9F]" />
            <p className="text-sm font-medium text-[#1C1917]">
              Hôm nay chưa có lịch hẹn nào
            </p>
            <p className="text-xs text-[#6B6258]">
              Nhấn &ldquo;Tạo lịch hẹn mới&rdquo; ở góc trên hoặc chờ khách đặt qua Chatbot Zalo OA.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F1ECE4]">
            {todayAppointments.map((apt) => (
              <div
                key={apt.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-6 py-4 hover:bg-[#FCFBF9] transition-colors"
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="w-24 shrink-0 font-mono tabular-nums">
                    <p className="text-sm font-semibold text-[#1C1917]">{apt.startTime}</p>
                    <p className="text-xs text-[#6B6258]">đến {apt.endTime}</p>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditAppointment(apt)}
                        className="text-sm font-semibold text-[#1C1917] hover:text-[#1B5E4E] text-left truncate"
                      >
                        {apt.customerName}
                      </button>
                      <span className="text-xs font-mono tabular-nums text-[#6B6258]">
                        {apt.customerPhone}
                      </span>
                      <SourceBadge source={apt.source} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                      <CategoryLabel category={apt.serviceCategory} />
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#1C1917]">{apt.serviceName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Thợ: {apt.staffName}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                  <div className="text-right font-mono tabular-nums mr-1">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {formatVND(apt.price)}
                    </p>
                    {apt.status === 'completed' && (
                      <p className="text-[11px] text-[#6B6258]">
                        {PAYMENT_LABELS[apt.paymentMethod]}
                      </p>
                    )}
                  </div>

                  <AppointmentStatusBadge status={apt.status} />

                  {(apt.status === 'booked' || apt.status === 'confirmed') && (
                    <button
                      type="button"
                      onClick={() => handleStartService(apt.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E4E] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#154B3E] transition-colors whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Bắt đầu làm</span>
                    </button>
                  )}

                  {apt.status === 'in_service' && payingAptId !== apt.id && (
                    <button
                      type="button"
                      onClick={() => setPayingAptId(apt.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Hoàn thành &amp; Thanh toán</span>
                    </button>
                  )}

                  {apt.status === 'in_service' && payingAptId === apt.id && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#ECFDF3] p-1">
                      {(['cash', 'transfer', 'card'] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => handleCompleteWithPayment(apt.id, method)}
                          className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#166534] border border-[#BBF7D0] hover:bg-[#166534] hover:text-white transition-colors whitespace-nowrap"
                        >
                          {PAYMENT_LABELS[method]}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setPayingAptId(null)}
                        className="px-2 py-1 text-xs text-[#6B6258] hover:text-[#1C1917]"
                      >
                        Hủy
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
