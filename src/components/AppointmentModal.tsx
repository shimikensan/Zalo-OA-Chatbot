import { AlertTriangle, Check, UserCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { salonService } from '../services/salonService';
import type {
  Appointment,
  AppointmentSource,
  AppointmentStatus,
  Customer,
  PaymentMethod,
  SalonService,
  StaffMember,
} from '../types/salon';
import {
  calculateEndTime,
  CATEGORY_SHORT_LABELS,
  formatVND,
  getLocalTodayISO,
  normalizePhone10,
  PAYMENT_LABELS,
  SOURCE_LABELS,
  SPECIALTY_LABELS,
  STATUS_LABELS,
} from '../utils/format';

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  services: SalonService[];
  staff: StaffMember[];
  customers: Customer[];
  editingAppointment?: Appointment | null;
  prefill?: {
    date?: string;
    startTime?: string;
    staffId?: string;
  } | null;
}

export function AppointmentModal({
  isOpen,
  onClose,
  services,
  staff,
  customers,
  editingAppointment,
  prefill,
}: AppointmentModalProps) {
  const activeServices = useMemo(
    () => services.filter((s) => s.isActive || s.id === editingAppointment?.serviceId),
    [services, editingAppointment]
  );

  const activeStaff = useMemo(
    () => staff.filter((s) => s.isActive || s.id === editingAppointment?.staffId),
    [staff, editingAppointment]
  );

  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [matchedCustomer, setMatchedCustomer] = useState<Customer | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState(getLocalTodayISO());
  const [startTime, setStartTime] = useState('10:00');
  const [status, setStatus] = useState<AppointmentStatus>('booked');
  const [source, setSource] = useState<AppointmentSource>('walk_in');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('unpaid');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');

    if (editingAppointment) {
      setPhone(editingAppointment.customerPhone);
      setCustomerName(editingAppointment.customerName);
      setServiceId(editingAppointment.serviceId);
      setStaffId(editingAppointment.staffId);
      setDate(editingAppointment.date);
      setStartTime(editingAppointment.startTime);
      setStatus(editingAppointment.status);
      setSource(editingAppointment.source);
      setPaymentMethod(editingAppointment.paymentMethod);
      setNotes(editingAppointment.notes);
      const found = customers.find(
        (c) =>
          c.id === editingAppointment.customerId ||
          normalizePhone10(c.phone) === normalizePhone10(editingAppointment.customerPhone)
      );
      setMatchedCustomer(found || null);
      return;
    }

    const defaultService = activeServices[0];
    setPhone('');
    setCustomerName('');
    setMatchedCustomer(null);
    setServiceId(defaultService?.id || '');
    setDate(prefill?.date || getLocalTodayISO());
    setStartTime(prefill?.startTime || '10:00');
    setStatus('booked');
    setSource('walk_in');
    setPaymentMethod('unpaid');
    setNotes('');

    if (prefill?.staffId) {
      setStaffId(prefill.staffId);
    } else if (defaultService) {
      const compatible = activeStaff.find(
        (st) =>
          defaultService.category === 'combo'
            ? st.specialty === 'both' || st.specialty === 'hair' || st.specialty === 'nail'
            : st.specialty === defaultService.category || st.specialty === 'both'
      );
      setStaffId(compatible?.id || activeStaff[0]?.id || '');
    } else {
      setStaffId(activeStaff[0]?.id || '');
    }
  }, [isOpen, editingAppointment, prefill, activeServices, activeStaff, customers]);

  const selectedService = useMemo(
    () => activeServices.find((s) => s.id === serviceId) || activeServices[0],
    [activeServices, serviceId]
  );

  const selectedStaff = useMemo(
    () => activeStaff.find((st) => st.id === staffId) || activeStaff[0],
    [activeStaff, staffId]
  );

  const computedEndTime = useMemo(() => {
    const dur = selectedService?.durationMin || 60;
    return calculateEndTime(startTime, dur);
  }, [startTime, selectedService]);

  const conflictAppointment = useMemo(() => {
    if (!isOpen || !staffId || !date || !startTime || status === 'cancelled') {
      return null;
    }
    return salonService.checkAppointmentConflict(
      staffId,
      date,
      startTime,
      computedEndTime,
      editingAppointment?.id
    );
  }, [isOpen, staffId, date, startTime, computedEndTime, status, editingAppointment]);

  const specialtyWarning = useMemo(() => {
    if (!selectedService || !selectedStaff) return '';
    if (selectedService.category === 'combo') return '';
    if (
      selectedStaff.specialty !== 'both' &&
      selectedStaff.specialty !== selectedService.category
    ) {
      return `${selectedStaff.name} chuyên ${SPECIALTY_LABELS[selectedStaff.specialty]}, trong khi dịch vụ thuộc nhóm ${CATEGORY_SHORT_LABELS[selectedService.category]}.`;
    }
    return '';
  }, [selectedService, selectedStaff]);

  const handlePhoneChange = (rawValue: string) => {
    setPhone(rawValue);
    const normalized = normalizePhone10(rawValue);
    if (normalized.length >= 9) {
      const existing = customers.find((c) => normalizePhone10(c.phone) === normalized);
      if (existing) {
        setMatchedCustomer(existing);
        setCustomerName(existing.fullName);
      } else {
        setMatchedCustomer(null);
      }
    } else {
      setMatchedCustomer(null);
    }
  };

  const handleServiceChange = (nextServiceId: string) => {
    setServiceId(nextServiceId);
    const srv = activeServices.find((s) => s.id === nextServiceId);
    if (!srv || editingAppointment || prefill?.staffId) return;

    const currentStaff = activeStaff.find((st) => st.id === staffId);
    const isCurrentCompatible =
      currentStaff &&
      (srv.category === 'combo' ||
        currentStaff.specialty === 'both' ||
        currentStaff.specialty === srv.category);

    if (!isCurrentCompatible) {
      const bestStaff = activeStaff.find(
        (st) => st.specialty === srv.category || st.specialty === 'both'
      );
      if (bestStaff) setStaffId(bestStaff.id);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const normalizedPhone = normalizePhone10(phone);
    if (normalizedPhone.length < 9) {
      setFormError('Vui lòng nhập số điện thoại hợp lệ (10 số).');
      return;
    }
    if (!customerName.trim()) {
      setFormError('Vui lòng nhập tên khách hàng.');
      return;
    }
    if (!selectedService || !selectedStaff) {
      setFormError('Vui lòng chọn đầy đủ dịch vụ và kỹ thuật viên.');
      return;
    }
    if (conflictAppointment) {
      setFormError('Không thể lưu vì khung giờ này thợ đã có lịch trùng.');
      return;
    }

    setSubmitting(true);
    try {
      await salonService.saveAppointment({
        id: editingAppointment?.id,
        createdAt: editingAppointment?.createdAt,
        customerId: matchedCustomer?.id || editingAppointment?.customerId || '',
        customerName: customerName.trim(),
        customerPhone: normalizedPhone,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        serviceCategory: selectedService.category,
        staffId: selectedStaff.id,
        staffName: selectedStaff.name,
        date,
        startTime,
        endTime: computedEndTime,
        status,
        source,
        price: selectedService.price,
        paymentMethod: status === 'completed' && paymentMethod === 'unpaid' ? 'cash' : paymentMethod,
        notes,
      });
      onClose();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu lịch hẹn.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apt-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#E6DFD5] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EFEAE2] px-6 py-4">
          <div>
            <h2 id="apt-modal-title" className="font-display text-2xl font-semibold text-[#1C1917]">
              {editingAppointment ? 'Cập nhật lịch hẹn' : 'Tạo lịch hẹn mới'}
            </h2>
            <p className="text-xs text-[#6B6258] mt-0.5">
              Tự động nhận diện khách quen qua SĐT &amp; kiểm tra trùng lịch thợ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#6B6258] hover:bg-[#F4EFE8] hover:text-[#1C1917] transition-colors"
            aria-label="Đóng cửa sổ"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Customer Lookup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Số điện thoại khách hàng <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="Ví dụ: 0918234561"
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                required
              />
              {matchedCustomer && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#1B5E4E] font-medium">
                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Khách quen · {matchedCustomer.totalVisits} lần ghé
                    {matchedCustomer.notes ? ` · "${matchedCustomer.notes.slice(0, 45)}..."` : ''}
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Họ và tên khách <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nhập tên khách hàng"
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Service & Staff */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Dịch vụ <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                value={serviceId}
                onChange={(e) => handleServiceChange(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              >
                {(['nail', 'hair', 'combo'] as const).map((cat) => {
                  const group = activeServices.filter((s) => s.category === cat);
                  if (group.length === 0) return null;
                  return (
                    <optgroup key={cat} label={CATEGORY_SHORT_LABELS[cat]}>
                      {group.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.durationMin}p · {formatVND(s.price)})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Kỹ thuật viên phụ trách <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              >
                {activeStaff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} · {SPECIALTY_LABELS[st.specialty]} ({st.workShift})
                  </option>
                ))}
              </select>
              {specialtyWarning && (
                <p className="mt-1.5 text-xs text-[#B45309]">
                  Lưu ý chuyên môn: {specialtyWarning}
                </p>
              )}
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Ngày hẹn
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Giờ bắt đầu
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Dự kiến kết thúc
              </label>
              <div className="flex items-center justify-between rounded-lg border border-[#E6DFD5] bg-[#F4EFE8] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#44403C]">
                <span>{computedEndTime}</span>
                <span className="text-xs text-[#6B6258]">
                  {selectedService ? `${selectedService.durationMin} phút` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Conflict Detection Alert */}
          {conflictAppointment && (
            <div className="flex items-start gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]">
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-[#DC2626]" />
              <div>
                <p className="font-semibold">Cảnh báo trùng lịch kỹ thuật viên</p>
                <p className="text-xs mt-0.5 leading-relaxed">
                  {selectedStaff?.name} đã có lịch với khách{' '}
                  <span className="font-semibold">{conflictAppointment.customerName}</span> (
                  {conflictAppointment.serviceName}) từ{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {conflictAppointment.startTime} - {conflictAppointment.endTime}
                  </span>
                  . Vui lòng chọn khung giờ hoặc thợ khác.
                </p>
              </div>
            </div>
          )}

          {/* Source, Status, Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Nguồn đặt lịch
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as AppointmentSource)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              >
                {(['walk_in', 'zalo_oa', 'hotline'] as const).map((src) => (
                  <option key={src} value={src}>
                    {SOURCE_LABELS[src]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Trạng thái
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              >
                {(['booked', 'confirmed', 'in_service', 'completed', 'cancelled'] as const).map(
                  (st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Thanh toán
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
              >
                {(['unpaid', 'cash', 'transfer', 'card'] as const).map((pm) => (
                  <option key={pm} value={pm}>
                    {PAYMENT_LABELS[pm]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Ghi chú kỹ thuật / Yêu cầu riêng của khách
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ: Sơn thạch màu hồng đào, không dùng kềm cắt sát..."
              className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
            />
          </div>

          {formError && (
            <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-medium text-[#991B1B]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EFEAE2] pt-4">
            <div>
              <span className="text-xs text-[#6B6258]">Tổng tiền dịch vụ</span>
              <p className="text-lg font-semibold font-mono tabular-nums text-[#1C1917]">
                {selectedService ? formatVND(selectedService.price) : '0 đ'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#DDD5CA] bg-white px-4 py-2.5 text-sm font-medium text-[#44403C] hover:bg-[#FAF8F5] transition-colors whitespace-nowrap"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={submitting || Boolean(conflictAppointment)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#154B3E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                <span>{editingAppointment ? 'Lưu thay đổi' : 'Xác nhận đặt lịch'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
