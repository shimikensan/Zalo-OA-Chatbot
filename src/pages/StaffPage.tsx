import {
  Download,
  Pencil,
  Phone,
  Plus,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { salonService } from '../services/salonService';
import type {
  Appointment,
  SalonService,
  StaffMember,
  StaffRole,
  StaffSpecialty,
} from '../types/salon';
import {
  formatPhoneVN,
  formatVND,
  getLocalTodayISO,
  SPECIALTY_LABELS,
  STAFF_ROLE_LABELS,
} from '../utils/format';

interface StaffPageProps {
  staff: StaffMember[];
  appointments: Appointment[];
  services: SalonService[];
}

const AVATAR_COLORS = ['#1B5E4E', '#B87A6A', '#9D7B3E', '#3B5978', '#6B4C7A'];

export function StaffPage({ staff, appointments, services }: StaffPageProps) {
  const today = getLocalTodayISO();
  const [selectedMonth, setSelectedMonth] = useState<string>(today.slice(0, 7));

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('nail_artist');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState<StaffSpecialty>('nail');
  const [workShift, setWorkShift] = useState('09:00 - 20:00');
  const [avatarColor, setAvatarColor] = useState('#1B5E4E');
  const [isActive, setIsActive] = useState(true);

  const serviceCommissionMap = useMemo(() => {
    const map = new Map<string, number>();
    services.forEach((s) => map.set(s.id, s.commissionRate));
    return map;
  }, [services]);

  const todayLoadMap = useMemo(() => {
    const map = new Map<string, number>();
    appointments
      .filter((a) => a.date === today && a.status !== 'cancelled')
      .forEach((a) => {
        map.set(a.staffId, (map.get(a.staffId) || 0) + 1);
      });
    return map;
  }, [appointments, today]);

  const commissionStats = useMemo(() => {
    const completedInMonth = appointments.filter(
      (a) => a.status === 'completed' && a.date.startsWith(selectedMonth)
    );

    const rows = staff.map((member) => {
      const memberApts = completedInMonth.filter((a) => a.staffId === member.id);
      const visits = memberApts.length;
      const revenue = memberApts.reduce((sum, a) => sum + a.price, 0);
      const commission = memberApts.reduce((sum, a) => {
        const rate = serviceCommissionMap.get(a.serviceId) ?? 20;
        return sum + Math.round((a.price * rate) / 100);
      }, 0);
      const effectiveRate = revenue > 0 ? Math.round((commission / revenue) * 100) : 0;

      return {
        member,
        visits,
        revenue,
        commission,
        effectiveRate,
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        visits: acc.visits + r.visits,
        revenue: acc.revenue + r.revenue,
        commission: acc.commission + r.commission,
      }),
      { visits: 0, revenue: 0, commission: 0 }
    );

    return { rows, totals };
  }, [staff, appointments, selectedMonth, serviceCommissionMap]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setRole('nail_artist');
    setPhone('');
    setSpecialty('nail');
    setWorkShift('09:00 - 20:00');
    setAvatarColor(AVATAR_COLORS[staff.length % AVATAR_COLORS.length]);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (m: StaffMember) => {
    setEditing(m);
    setName(m.name);
    setRole(m.role);
    setPhone(m.phone);
    setSpecialty(m.specialty);
    setWorkShift(m.workShift);
    setAvatarColor(m.avatarColor);
    setIsActive(m.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await salonService.saveStaff({
      id: editing?.id,
      name,
      role,
      phone,
      specialty,
      workShift,
      avatarColor,
      isActive,
    });
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const header = ['Nhan vien', 'Chuc vu', 'Chuyen mon', 'So luot khach', 'Doanh thu (VND)', 'Hoa hong uoc tinh (VND)'];
    const lines = commissionStats.rows.map((r) => [
      `"${r.member.name}"`,
      `"${STAFF_ROLE_LABELS[r.member.role]}"`,
      `"${SPECIALTY_LABELS[r.member.specialty]}"`,
      r.visits,
      r.revenue,
      r.commission,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hoa-hong-luna-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Staff Roster Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
            Đội ngũ kỹ thuật viên &amp; Ca làm việc
          </h2>
          <p className="text-xs text-[#6B6258]">
            Quản lý ca làm việc trong ngày của thợ Nail, thợ Tóc và nhân sự lễ tân
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2 text-xs font-medium text-white hover:bg-[#154B3E] transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm nhân sự</span>
        </button>
      </div>

      {/* Staff Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {staff.map((m) => {
          const todayCount = todayLoadMap.get(m.id) || 0;
          return (
            <div
              key={m.id}
              className={`rounded-xl border border-[#E6DFD5] bg-white p-5 flex flex-col justify-between gap-4 ${
                !m.isActive ? 'opacity-70 bg-[#FAF8F5]' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-10 w-10 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.name.split(' ').slice(-1)[0]?.[0] || 'N'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917] truncate">
                      {m.name}
                    </p>
                    <p className="text-xs text-[#6B6258] truncate">
                      {STAFF_ROLE_LABELS[m.role]} · {SPECIALTY_LABELS[m.specialty]}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="rounded-lg p-1.5 text-[#6B6258] hover:bg-[#F4EFE8] hover:text-[#1C1917]"
                  title="Chỉnh sửa nhân sự"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5 text-xs text-[#57534E]">
                <div className="flex items-center justify-between">
                  <span>Ca làm việc:</span>
                  <span className="font-mono tabular-nums font-medium text-[#1C1917]">
                    {m.workShift}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Liên hệ:</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Phone className="h-3 w-3 text-[#8C8276]" />
                    {formatPhoneVN(m.phone)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Lịch hôm nay:</span>
                  <span className="font-mono tabular-nums font-semibold text-[#1B5E4E]">
                    {todayCount} lượt
                  </span>
                </div>
              </div>

              <div className="border-t border-[#F1ECE4] pt-3 flex items-center justify-between">
                <span className="text-xs font-medium text-[#57534E]">
                  {m.isActive ? 'Đang làm việc' : 'Tạm nghỉ'}
                </span>
                <button
                  type="button"
                  onClick={() => salonService.toggleStaffActive(m.id, !m.isActive)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    m.isActive
                      ? 'border-[#B8DED5] bg-[#E6F4F1] text-[#1B5E4E]'
                      : 'border-[#DDD5CA] bg-white text-[#6B6258]'
                  }`}
                >
                  {m.isActive ? (
                    <>
                      <UserCheck className="h-3 w-3" />
                      <span>Đang trực</span>
                    </>
                  ) : (
                    <>
                      <UserX className="h-3 w-3" />
                      <span>Nghỉ phép</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Monthly Commission Table */}
      <section className="rounded-xl border border-[#E6DFD5] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFEAE2] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              Bảng tính doanh thu &amp; hoa hồng theo tháng
            </h2>
            <p className="text-xs text-[#6B6258]">
              Tổng hợp tự động dựa trên các lịch hẹn đã hoàn thành (completed) và % hoa hồng của từng dịch vụ
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3 py-1.5 text-xs font-mono tabular-nums focus:border-[#1B5E4E] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD5CA] bg-white px-3 py-1.5 text-xs font-medium text-[#44403C] hover:bg-[#FAF8F5] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFEAE2] bg-[#FAF8F5] text-xs font-medium text-[#6B6258]">
                <th className="px-6 py-3">Kỹ thuật viên</th>
                <th className="px-4 py-3">Chuyên môn</th>
                <th className="px-4 py-3 text-right">Lượt phục vụ</th>
                <th className="px-4 py-3 text-right">Doanh thu mang về</th>
                <th className="px-4 py-3 text-right">Tỷ lệ TB</th>
                <th className="px-6 py-3 text-right">Hoa hồng ước tính</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE4] text-sm">
              {commissionStats.rows.map((row) => (
                <tr key={row.member.id} className="hover:bg-[#FCFBF9]">
                  <td className="px-6 py-3.5 font-semibold text-[#1C1917]">
                    {row.member.name}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#57534E]">
                    {STAFF_ROLE_LABELS[row.member.role]} · {SPECIALTY_LABELS[row.member.specialty]}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {row.visits} lượt
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums font-medium text-[#1C1917]">
                    {formatVND(row.revenue)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#6B6258]">
                    {row.effectiveRate}%
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums font-semibold text-[#1B5E4E]">
                    {formatVND(row.commission)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#E6DFD5] bg-[#FAF8F5] font-semibold text-sm">
                <td colSpan={2} className="px-6 py-3.5 text-[#1C1917]">
                  Tổng cộng tháng {selectedMonth}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                  {commissionStats.totals.visits} lượt
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#1C1917]">
                  {formatVND(commissionStats.totals.revenue)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#6B6258]">
                  —
                </td>
                <td className="px-6 py-3.5 text-right font-mono tabular-nums text-[#1B5E4E]">
                  {formatVND(commissionStats.totals.commission)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Staff Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E6DFD5] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFEAE2] px-6 py-4">
              <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                {editing ? 'Cập nhật nhân sự' : 'Thêm nhân sự mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6B6258] hover:bg-[#F4EFE8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Họ và tên <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Vai trò
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as StaffRole)}
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  >
                    <option value="nail_artist">Thợ Nail</option>
                    <option value="hair_stylist">Thợ Tóc</option>
                    <option value="receptionist">Lễ tân</option>
                    <option value="manager">Quản lý</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Chuyên môn
                  </label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value as StaffSpecialty)}
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  >
                    <option value="nail">Chuyên Nail</option>
                    <option value="hair">Chuyên Hair</option>
                    <option value="both">Nail &amp; Hair</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Ca làm việc
                  </label>
                  <input
                    type="text"
                    value={workShift}
                    onChange={(e) => setWorkShift(e.target.value)}
                    placeholder="09:00 - 20:00"
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Màu hiển thị trên lịch biểu
                </label>
                <div className="flex items-center gap-2.5">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAvatarColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        avatarColor === c ? 'border-[#1C1917] scale-110' : 'border-transparent'
                      }`}
                      aria-label={`Chọn màu ${c}`}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#1B5E4E]"
                />
                <span>Nhân sự đang hoạt động</span>
              </label>

              <div className="flex justify-end gap-3 border-t border-[#EFEAE2] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#DDD5CA] px-4 py-2 text-sm font-medium text-[#44403C] hover:bg-[#FAF8F5]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1B5E4E] px-5 py-2 text-sm font-medium text-white hover:bg-[#154B3E]"
                >
                  Lưu thông tin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
