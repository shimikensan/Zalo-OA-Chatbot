import {
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Save,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AppointmentStatusBadge,
  CategoryLabel,
  SourceBadge,
} from '../components/StatusBadge';
import { salonService } from '../services/salonService';
import type { Appointment, Customer } from '../types/salon';
import {
  daysBetweenISO,
  formatDateVN,
  formatPhoneVN,
  formatVND,
  getLocalTodayISO,
  normalizePhone10,
} from '../utils/format';

interface CustomersPageProps {
  customers: Customer[];
  appointments: Appointment[];
}

export function CustomersPage({ customers, appointments }: CustomersPageProps) {
  const today = getLocalTodayISO();
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<'all' | 'zalo' | 'inactive30'>('all');
  const [selectedId, setSelectedId] = useState<string>(customers[0]?.id || '');

  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [zaloUserId, setZaloUserId] = useState('');
  const [notes, setNotes] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (segment === 'zalo' && !c.zaloUserId) return false;
        if (segment === 'inactive30') {
          if (!c.lastVisitAt) return false;
          if (daysBetweenISO(c.lastVisitAt, today) < 30) return false;
        }
        if (!q) return true;
        return (
          c.fullName.toLowerCase().includes(q) ||
          c.phone.includes(q.replace(/\s/g, ''))
        );
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [customers, search, segment, today]);

  const selectedCustomer = useMemo(
    () =>
      customers.find((c) => c.id === selectedId) ||
      filteredCustomers[0] ||
      null,
    [customers, selectedId, filteredCustomers]
  );

  const customerHistory = useMemo(() => {
    if (!selectedCustomer) return [];
    const targetPhone = normalizePhone10(selectedCustomer.phone);
    return appointments
      .filter(
        (a) =>
          a.customerId === selectedCustomer.id ||
          normalizePhone10(a.customerPhone) === targetPhone
      )
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.startTime.localeCompare(a.startTime);
      });
  }, [selectedCustomer, appointments]);

  const handleSelectCustomer = (c: Customer) => {
    setSelectedId(c.id);
    setEditingNotes(null);
  };

  const handleSaveInlineNotes = async () => {
    if (!selectedCustomer || editingNotes === null) return;
    setSavingNotes(true);
    try {
      await salonService.saveCustomer({
        ...selectedCustomer,
        notes: editingNotes,
      });
      setEditingNotes(null);
    } finally {
      setSavingNotes(false);
    }
  };

  const openCreateModal = () => {
    setEditingCustomer(null);
    setFullName('');
    setPhone('');
    setZaloUserId('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c);
    setFullName(c.fullName);
    setPhone(c.phone);
    setZaloUserId(c.zaloUserId || '');
    setNotes(c.notes);
    setModalOpen(true);
  };

  const handleSubmitCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || normalizePhone10(phone).length < 9) return;
    const saved = await salonService.saveCustomer({
      id: editingCustomer?.id,
      fullName,
      phone,
      zaloUserId,
      notes,
      totalVisits: editingCustomer?.totalVisits ?? 0,
      totalSpent: editingCustomer?.totalSpent ?? 0,
      lastVisitAt: editingCustomer?.lastVisitAt ?? '',
    });
    setSelectedId(saved.id);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-[#E6DFD5] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8276]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên hoặc SĐT khách hàng..."
              className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] pl-9 pr-3.5 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F4EFE8] p-1">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'zalo', label: 'Liên kết Zalo OA' },
                { id: 'inactive30', label: '> 30 ngày chưa quay lại' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegment(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  segment === tab.id
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#6B6258] hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2 text-xs font-medium text-white hover:bg-[#154B3E] transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          <span>Thêm khách hàng</span>
        </button>
      </div>

      {/* Master-Detail CRM Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Customer Directory List */}
        <div className="lg:col-span-5 rounded-xl border border-[#E6DFD5] bg-white overflow-hidden">
          <div className="border-b border-[#EFEAE2] bg-[#FAF8F5] px-5 py-3 flex items-center justify-between text-xs text-[#6B6258]">
            <span className="font-medium">Danh sách khách hàng</span>
            <span className="font-mono tabular-nums">{filteredCustomers.length} hồ sơ</span>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6B6258]">
              Không tìm thấy khách hàng nào phù hợp.
            </div>
          ) : (
            <div className="divide-y divide-[#F1ECE4] max-h-[640px] overflow-y-auto">
              {filteredCustomers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                const daysSince = c.lastVisitAt ? daysBetweenISO(c.lastVisitAt, today) : null;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCustomer(c)}
                    className={`w-full text-left px-5 py-4 transition-colors flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-[#F0F7F5]' : 'hover:bg-[#FCFBF9]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#1C1917] truncate">
                          {c.fullName}
                        </span>
                        {c.zaloUserId && (
                          <MessageCircle
                            className="h-3.5 w-3.5 text-[#0068FF] shrink-0"
                            aria-label="Đã liên kết Zalo OA"
                          />
                        )}
                      </div>
                      <p className="text-xs font-mono tabular-nums text-[#6B6258]">
                        {formatPhoneVN(c.phone)}
                      </p>
                      {daysSince !== null && daysSince >= 30 && (
                        <p className="text-[11px] font-medium text-[#B45309]">
                          {daysSince} ngày chưa quay lại
                        </p>
                      )}
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {formatVND(c.totalSpent)}
                      </p>
                      <p className="text-xs text-[#6B6258]">{c.totalVisits} lượt</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Customer Detail Profile & Visit History */}
        <div className="lg:col-span-7 rounded-xl border border-[#E6DFD5] bg-white">
          {!selectedCustomer ? (
            <div className="p-10 text-center text-sm text-[#6B6258]">
              Chọn một khách hàng bên trái để xem hồ sơ chi tiết.
            </div>
          ) : (
            <div>
              <div className="border-b border-[#EFEAE2] p-6 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                      {selectedCustomer.fullName}
                    </h2>
                    {selectedCustomer.zaloUserId ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#B8D7FF] bg-[#EEF5FF] px-2 py-0.5 text-xs font-semibold text-[#0068FF]">
                        <MessageCircle className="h-3 w-3" />
                        <span>Đã liên kết Zalo OA</span>
                      </span>
                    ) : (
                      <span className="text-xs text-[#8C8276]">Chưa liên kết Zalo</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Phone className="h-3.5 w-3.5 text-[#8C8276]" />
                      {formatPhoneVN(selectedCustomer.phone)}
                    </span>
                    {selectedCustomer.zaloUserId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#6B6258]">
                          Zalo ID: {selectedCustomer.zaloUserId}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal(selectedCustomer)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD5CA] px-3 py-1.5 text-xs font-medium text-[#44403C] hover:bg-[#FAF8F5] whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Sửa thông tin</span>
                </button>
              </div>

              {/* Key Stats Row */}
              <div className="grid grid-cols-3 divide-x divide-[#EFEAE2] border-b border-[#EFEAE2] bg-[#FCFBF9]">
                <div className="p-4">
                  <p className="text-xs text-[#6B6258]">Tổng chi tiêu</p>
                  <p className="mt-1 text-base sm:text-lg font-semibold font-mono tabular-nums text-[#1C1917]">
                    {formatVND(selectedCustomer.totalSpent)}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#6B6258]">Số lần làm dịch vụ</p>
                  <p className="mt-1 text-base sm:text-lg font-semibold font-mono tabular-nums text-[#1C1917]">
                    {selectedCustomer.totalVisits} lần
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#6B6258]">Lần ghé gần nhất</p>
                  <p className="mt-1 text-base sm:text-lg font-semibold font-mono tabular-nums text-[#1C1917]">
                    {selectedCustomer.lastVisitAt
                      ? formatDateVN(selectedCustomer.lastVisitAt)
                      : 'Chưa có'}
                  </p>
                </div>
              </div>

              {/* Technical Notes & Preferences */}
              <div className="border-b border-[#EFEAE2] p-6 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#44403C]">
                    Sở thích &amp; Lưu ý kỹ thuật (Màu sơn, chất tóc, dị ứng)
                  </h3>
                  {editingNotes === null ? (
                    <button
                      type="button"
                      onClick={() => setEditingNotes(selectedCustomer.notes)}
                      className="text-xs font-medium text-[#1B5E4E] hover:underline"
                    >
                      Chỉnh sửa ghi chú
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingNotes(null)}
                        className="text-xs text-[#6B6258] hover:text-[#1C1917]"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        disabled={savingNotes}
                        onClick={handleSaveInlineNotes}
                        className="inline-flex items-center gap-1 rounded bg-[#1B5E4E] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#154B3E]"
                      >
                        <Save className="h-3 w-3" />
                        <span>Lưu</span>
                      </button>
                    </div>
                  )}
                </div>

                {editingNotes !== null ? (
                  <textarea
                    rows={3}
                    value={editingNotes}
                    onChange={(e) => setEditingNotes(e.target.value)}
                    className="w-full rounded-lg border border-[#1B5E4E] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:outline-none"
                    placeholder="Nhập lưu ý về màu sơn yêu thích, tình trạng tóc, dị ứng hóa chất..."
                  />
                ) : (
                  <p className="rounded-lg border border-[#EFEAE2] bg-[#FAF8F5] p-3.5 text-sm text-[#44403C] leading-relaxed">
                    {selectedCustomer.notes || 'Chưa có ghi chú kỹ thuật cho khách hàng này.'}
                  </p>
                )}
              </div>

              {/* Visit History */}
              <div className="p-6 space-y-3">
                <h3 className="text-xs font-semibold text-[#44403C]">
                  Lịch sử làm Nail &amp; Tóc ({customerHistory.length} lượt)
                </h3>

                {customerHistory.length === 0 ? (
                  <p className="text-sm text-[#6B6258] py-4">
                    Chưa có lịch hẹn nào được ghi nhận trong hệ thống.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1ECE4] border border-[#EFEAE2] rounded-lg">
                    {customerHistory.map((apt) => (
                      <div
                        key={apt.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono tabular-nums font-semibold text-[#1C1917]">
                              {formatDateVN(apt.date)} · {apt.startTime}
                            </span>
                            <CategoryLabel category={apt.serviceCategory} />
                            <SourceBadge source={apt.source} />
                          </div>
                          <p className="text-sm font-medium text-[#1C1917]">
                            {apt.serviceName}
                          </p>
                          <p className="text-xs text-[#6B6258]">
                            Thực hiện: {apt.staffName}
                            {apt.notes ? ` · ${apt.notes}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <AppointmentStatusBadge status={apt.status} />
                          <span className="text-sm font-semibold font-mono tabular-nums text-[#1C1917]">
                            {formatVND(apt.price)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E6DFD5] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFEAE2] px-6 py-4">
              <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                {editingCustomer ? 'Cập nhật khách hàng' : 'Thêm khách hàng mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#6B6258] hover:bg-[#F4EFE8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitCustomer} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Họ và tên <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Số điện thoại (10 số - Khóa định danh Zalo OA){' '}
                  <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901234567"
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Zalo User ID (tùy chọn)
                </label>
                <input
                  type="text"
                  value={zaloUserId}
                  onChange={(e) => setZaloUserId(e.target.value)}
                  placeholder="zalo_849..."
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Ghi chú kỹ thuật &amp; sở thích
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                />
              </div>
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E4E] px-5 py-2 text-sm font-medium text-white hover:bg-[#154B3E]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Lưu hồ sơ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
