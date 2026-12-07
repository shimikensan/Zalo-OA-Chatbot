import {
  Calendar,
  CheckCircle2,
  ListFilter,
  Pencil,
  Play,
  Plus,
  Table2,
  XCircle,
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
  AppointmentSource,
  AppointmentStatus,
  SalonSettings,
  StaffMember,
} from '../types/salon';
import {
  formatDateVN,
  formatVND,
  getLocalTodayISO,
  minutesToTime,
  PAYMENT_LABELS,
  SOURCE_LABELS,
  SPECIALTY_LABELS,
  STATUS_LABELS,
  timeToMinutes,
} from '../utils/format';

interface AppointmentsPageProps {
  appointments: Appointment[];
  staff: StaffMember[];
  settings: SalonSettings;
  onEditAppointment: (apt: Appointment) => void;
  onCreateWithPrefill: (prefill: { date: string; startTime: string; staffId: string }) => void;
}

export function AppointmentsPage({
  appointments,
  staff,
  settings,
  onEditAppointment,
  onCreateWithPrefill,
}: AppointmentsPageProps) {
  const today = getLocalTodayISO();
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | AppointmentSource>('all');
  const [showAllDatesInTable, setShowAllDatesInTable] = useState(false);

  const activeStaff = useMemo(
    () => staff.filter((s) => s.isActive && s.role !== 'receptionist'),
    [staff]
  );

  const openMin = timeToMinutes(settings.openTime || '09:00');
  const closeMin = timeToMinutes(settings.closeTime || '20:30');
  const totalMinutes = Math.max(240, closeMin - openMin);
  const PX_PER_MIN = 1.3; // 78px per hour
  const timelineHeight = Math.round(totalMinutes * PX_PER_MIN);

  const hourMarks = useMemo(() => {
    const marks: Array<{ label: string; min: number }> = [];
    const startHour = Math.floor(openMin / 60);
    const endHour = Math.ceil(closeMin / 60);
    for (let h = startHour; h <= endHour; h++) {
      const m = h * 60;
      if (m >= openMin && m <= closeMin) {
        marks.push({ label: `${String(h).padStart(2, '0')}:00`, min: m });
      }
    }
    return marks;
  }, [openMin, closeMin]);

  const filteredAppointments = useMemo(() => {
    return appointments
      .filter((a) => {
        if (viewMode === 'timeline' || !showAllDatesInTable) {
          if (a.date !== selectedDate) return false;
        }
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (sourceFilter !== 'all' && a.source !== sourceFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.startTime.localeCompare(b.startTime);
      });
  }, [appointments, viewMode, showAllDatesInTable, selectedDate, statusFilter, sourceFilter]);

  const handleQuickStatus = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    if (nextStatus === 'completed') {
      await salonService.updateAppointmentStatus(apt.id, 'completed', apt.paymentMethod === 'unpaid' ? 'cash' : apt.paymentMethod);
    } else {
      await salonService.updateAppointmentStatus(apt.id, nextStatus);
    }
  };

  const categoryBlockStyles: Record<Appointment['serviceCategory'], string> = {
    nail: 'border-[#E6BFB6] bg-[#FDF4F2] text-[#783126]',
    hair: 'border-[#B6D9D0] bg-[#EEF7F4] text-[#144B3E]',
    combo: 'border-[#E4D1AE] bg-[#FBF6EC] text-[#7A591C]',
  };

  return (
    <div className="space-y-5">
      {/* Controls & Filters Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 rounded-xl border border-[#E6DFD5] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-lg bg-[#F4EFE8] p-1">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'timeline'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#6B6258] hover:text-[#1C1917]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Lịch biểu theo Thợ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#6B6258] hover:text-[#1C1917]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Bảng danh sách</span>
            </button>
          </div>

          {/* Date Picker */}
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setShowAllDatesInTable(false);
              }}
              className="rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3 py-1.5 text-xs font-mono tabular-nums focus:border-[#1B5E4E] focus:outline-none"
            />
            {selectedDate !== today && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(today);
                  setShowAllDatesInTable(false);
                }}
                className="rounded-lg border border-[#DDD5CA] px-2.5 py-1.5 text-xs font-medium text-[#1B5E4E] hover:bg-[#FAF8F5] whitespace-nowrap"
              >
                Hôm nay
              </button>
            )}
            {viewMode === 'table' && (
              <button
                type="button"
                onClick={() => setShowAllDatesInTable((prev) => !prev)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  showAllDatesInTable
                    ? 'border-[#1B5E4E] bg-[#1B5E4E] text-white'
                    : 'border-[#DDD5CA] bg-white text-[#44403C] hover:bg-[#FAF8F5]'
                }`}
              >
                Tất cả ngày
              </button>
            )}
          </div>
        </div>

        {/* Status & Source Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <ListFilter className="h-4 w-4 text-[#8C8276] hidden sm:block" />
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | AppointmentSource)}
            className="rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#44403C] focus:border-[#1B5E4E] focus:outline-none"
          >
            <option value="all">Tất cả nguồn đặt</option>
            {(['zalo_oa', 'walk_in', 'hotline'] as const).map((src) => (
              <option key={src} value={src}>
                {SOURCE_LABELS[src]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
            className="rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#44403C] focus:border-[#1B5E4E] focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            {(['booked', 'confirmed', 'in_service', 'completed', 'cancelled'] as const).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Staff Timeline View */}
      {viewMode === 'timeline' ? (
        <div className="rounded-xl border border-[#E6DFD5] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EFEAE2] px-5 py-3 bg-[#FCFBF9]">
            <p className="text-xs text-[#6B6258]">
              Ngày <span className="font-mono font-semibold text-[#1C1917]">{formatDateVN(selectedDate)}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Nhấp vào khung giờ trống trên cột thợ để tạo lịch nhanh</span>
            </p>
            <div className="hidden sm:flex items-center gap-4 text-xs text-[#57534E]">
              <span className="font-medium text-[#9F4E42]">Nail</span>
              <span className="font-medium text-[#1B5E4E]">Hair</span>
              <span className="font-medium text-[#9A7434]">Combo</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              {/* Staff Column Headers */}
              <div className="grid border-b border-[#EFEAE2]" style={{ gridTemplateColumns: `72px repeat(${activeStaff.length}, minmax(180px, 1fr))` }}>
                <div className="p-3 text-xs font-medium text-[#8C8276] border-r border-[#EFEAE2]">
                  Giờ
                </div>
                {activeStaff.map((st) => (
                  <div
                    key={st.id}
                    className="p-3 border-r border-[#EFEAE2] last:border-r-0 flex items-center gap-2.5"
                  >
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                      style={{ backgroundColor: st.avatarColor }}
                    >
                      {st.name.split(' ').slice(-1)[0]?.[0] || 'T'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1C1917] truncate">{st.name}</p>
                      <p className="text-[11px] text-[#6B6258] truncate">
                        {SPECIALTY_LABELS[st.specialty]} · {st.workShift}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Time Axis + Staff Columns */}
              <div
                className="grid relative"
                style={{
                  gridTemplateColumns: `72px repeat(${activeStaff.length}, minmax(180px, 1fr))`,
                  height: `${timelineHeight}px`,
                }}
              >
                {/* Left Time Ruler */}
                <div className="relative border-r border-[#EFEAE2] bg-[#FAF8F5]">
                  {hourMarks.map((mark) => {
                    const topPx = (mark.min - openMin) * PX_PER_MIN;
                    return (
                      <div
                        key={mark.label}
                        style={{ top: `${topPx}px` }}
                        className="absolute inset-x-0 px-2 -translate-y-2 text-[11px] font-mono tabular-nums text-[#6B6258]"
                      >
                        {mark.label}
                      </div>
                    );
                  })}
                </div>

                {/* Staff Tracks */}
                {activeStaff.map((st) => {
                  const staffApts = filteredAppointments.filter(
                    (a) => a.staffId === st.id && a.status !== 'cancelled'
                  );

                  return (
                    <div
                      key={st.id}
                      className="relative border-r border-[#EFEAE2] last:border-r-0"
                    >
                      {/* Hour gridlines & quick-add slot buttons */}
                      {hourMarks.map((mark) => {
                        const topPx = (mark.min - openMin) * PX_PER_MIN;
                        const slotTime = minutesToTime(mark.min);
                        return (
                          <button
                            key={mark.label}
                            type="button"
                            onClick={() =>
                              onCreateWithPrefill({
                                date: selectedDate,
                                startTime: slotTime,
                                staffId: st.id,
                              })
                            }
                            style={{ top: `${topPx}px`, height: `${60 * PX_PER_MIN}px` }}
                            className="group absolute inset-x-0 border-t border-[#F1ECE4] hover:bg-[#FAF8F5] transition-colors text-left"
                            title={`Đặt lịch với ${st.name} lúc ${slotTime}`}
                          >
                            <span className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 m-2 text-[11px] font-medium text-[#1B5E4E] transition-opacity">
                              <Plus className="h-3 w-3" /> {slotTime}
                            </span>
                          </button>
                        );
                      })}

                      {/* Appointment Blocks */}
                      {staffApts.map((apt) => {
                        const startOffset = Math.max(0, timeToMinutes(apt.startTime) - openMin);
                        const duration = Math.max(
                          35,
                          timeToMinutes(apt.endTime) - timeToMinutes(apt.startTime)
                        );
                        const topPx = startOffset * PX_PER_MIN;
                        const heightPx = Math.max(46, duration * PX_PER_MIN - 4);

                        return (
                          <button
                            key={apt.id}
                            type="button"
                            onClick={() => onEditAppointment(apt)}
                            style={{ top: `${topPx + 2}px`, height: `${heightPx}px` }}
                            className={`absolute left-1.5 right-1.5 z-10 rounded-lg border p-2 text-left shadow-xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between ${
                              categoryBlockStyles[apt.serviceCategory]
                            } ${apt.status === 'completed' ? 'opacity-80' : ''}`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-mono tabular-nums font-semibold">
                                  {apt.startTime} - {apt.endTime}
                                </span>
                                {apt.source === 'zalo_oa' && (
                                  <span className="rounded bg-[#0068FF] px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap shrink-0">
                                    Zalo OA
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold truncate text-[#1C1917]">
                                {apt.customerName}
                              </p>
                              <p className="text-[11px] truncate opacity-90">
                                {apt.serviceName}
                              </p>
                            </div>
                            {heightPx >= 76 && (
                              <div className="flex items-center justify-between text-[11px] pt-1">
                                <span className="font-medium">{STATUS_LABELS[apt.status]}</span>
                                <span className="font-mono tabular-nums font-semibold">
                                  {formatVND(apt.price)}
                                </span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="rounded-xl border border-[#E6DFD5] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFEAE2] bg-[#FAF8F5] text-xs font-medium text-[#6B6258]">
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Dịch vụ</th>
                  <th className="px-4 py-3">Kỹ thuật viên</th>
                  <th className="px-4 py-3">Nguồn</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thành tiền</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE4] text-sm">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-sm text-[#6B6258]">
                      Không tìm thấy lịch hẹn phù hợp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-[#FCFBF9] transition-colors">
                      <td className="px-4 py-3.5 font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-[#1C1917]">
                          {apt.startTime} - {apt.endTime}
                        </p>
                        <p className="text-xs text-[#6B6258]">{formatDateVN(apt.date)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#1C1917]">{apt.customerName}</p>
                        <p className="text-xs font-mono tabular-nums text-[#6B6258]">
                          {apt.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <CategoryLabel category={apt.serviceCategory} />
                          <span aria-hidden="true" className="text-[#B8AE9F]">·</span>
                          <span className="font-medium text-[#1C1917]">{apt.serviceName}</span>
                        </div>
                        {apt.notes && (
                          <p className="text-xs text-[#6B6258] truncate max-w-[260px] mt-0.5">
                            {apt.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#44403C] whitespace-nowrap">
                        {apt.staffName}
                      </td>
                      <td className="px-4 py-3.5">
                        <SourceBadge source={apt.source} />
                      </td>
                      <td className="px-4 py-3.5">
                        <AppointmentStatusBadge status={apt.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-[#1C1917]">{formatVND(apt.price)}</p>
                        <p className="text-[11px] text-[#6B6258]">
                          {PAYMENT_LABELS[apt.paymentMethod]}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(apt.status === 'booked' || apt.status === 'confirmed') && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(apt, 'in_service')}
                              title="Bắt đầu làm"
                              className="rounded p-1.5 text-[#1B5E4E] hover:bg-[#E6F4F1]"
                            >
                              <Play className="h-4 w-4" />
                            </button>
                          )}
                          {apt.status === 'in_service' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(apt, 'completed')}
                              title="Hoàn thành & Thanh toán"
                              className="rounded p-1.5 text-[#166534] hover:bg-[#ECFDF3]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditAppointment(apt)}
                            title="Chỉnh sửa lịch hẹn"
                            className="rounded p-1.5 text-[#57534E] hover:bg-[#F4EFE8]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(apt, 'cancelled')}
                              title="Hủy lịch hẹn"
                              className="rounded p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2]"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
