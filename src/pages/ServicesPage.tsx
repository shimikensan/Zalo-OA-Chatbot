import {
  Clock,
  Eye,
  EyeOff,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { CategoryLabel } from '../components/StatusBadge';
import { salonService } from '../services/salonService';
import type { SalonService, ServiceCategory } from '../types/salon';
import { CATEGORY_LABELS, formatVND } from '../utils/format';

interface ServicesPageProps {
  services: SalonService[];
}

export function ServicesPage({ services }: ServicesPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ServiceCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SalonService | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('nail');
  const [durationMin, setDurationMin] = useState(60);
  const [price, setPrice] = useState(180000);
  const [commissionRate, setCommissionRate] = useState(20);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const groupedServices = useMemo(() => {
    const categories: ServiceCategory[] =
      categoryFilter === 'all' ? ['nail', 'hair', 'combo'] : [categoryFilter];
    return categories.map((cat) => ({
      category: cat,
      label: CATEGORY_LABELS[cat],
      items: services.filter((s) => s.category === cat),
    }));
  }, [services, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('nail');
    setDurationMin(60);
    setPrice(180000);
    setCommissionRate(20);
    setDescription('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (srv: SalonService) => {
    setEditing(srv);
    setName(srv.name);
    setCategory(srv.category);
    setDurationMin(srv.durationMin);
    setPrice(srv.price);
    setCommissionRate(srv.commissionRate);
    setDescription(srv.description);
    setIsActive(srv.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await salonService.saveService({
        id: editing?.id,
        name,
        category,
        durationMin,
        price,
        commissionRate,
        description,
        isActive,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Zalo OA Sync Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#C7DFFF] bg-[#F5F9FF] px-5 py-4">
        <div className="flex items-start gap-3">
          <MessageCircle className="h-5 w-5 text-[#0068FF] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#0F3D82]">
              Đồng bộ bảng giá cho Chatbot Zalo OA
            </p>
            <p className="text-xs text-[#2E548E] mt-0.5">
              Dữ liệu này được đồng bộ trực tiếp cho Chatbot Zalo OA tư vấn khách. Chỉ các dịch vụ đang bật hiển thị mới được bot gửi báo giá và cho phép đặt lịch.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1B5E4E] px-4 py-2 text-xs font-medium text-white hover:bg-[#154B3E] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm dịch vụ mới</span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#EFEAE2] p-1 w-fit">
        {(
          [
            { id: 'all', label: `Tất cả (${services.length})` },
            { id: 'nail', label: 'Dịch vụ Nail' },
            { id: 'hair', label: 'Dịch vụ Hair' },
            { id: 'combo', label: 'Combo' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategoryFilter(tab.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              categoryFilter === tab.id
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Grouped Service Sections */}
      <div className="space-y-6">
        {groupedServices.map((group) => (
          <section key={group.category} className="rounded-xl border border-[#E6DFD5] bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EFEAE2] bg-[#FAF8F5] px-6 py-3.5">
              <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                {group.label}
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#6B6258]">
                {group.items.length} dịch vụ
              </span>
            </div>

            {group.items.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#6B6258]">
                Chưa có dịch vụ nào trong nhóm {group.label}.
              </div>
            ) : (
              <div className="divide-y divide-[#F1ECE4]">
                {group.items.map((srv) => (
                  <div
                    key={srv.id}
                    className={`flex flex-col md:flex-row md:items-center justify-between gap-4 px-6 py-4 transition-colors ${
                      srv.isActive ? 'hover:bg-[#FCFBF9]' : 'bg-[#FAF8F5]/70 opacity-75'
                    }`}
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <CategoryLabel category={srv.category} />
                        <span aria-hidden="true" className="text-[#B8AE9F]">·</span>
                        <h3 className="text-sm font-semibold text-[#1C1917]">
                          {srv.name}
                        </h3>
                        {!srv.isActive && (
                          <span className="text-xs font-medium text-[#991B1B]">
                            (Đang ẩn khỏi Zalo OA)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#6B6258] leading-relaxed">
                        {srv.description || 'Chưa có mô tả chi tiết.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 shrink-0">
                      <div className="flex items-center gap-1.5 text-xs text-[#57534E] font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[#8C8276]" />
                        <span>{srv.durationMin} phút</span>
                      </div>

                      <div className="text-right font-mono tabular-nums min-w-[110px]">
                        <p className="text-sm font-semibold text-[#1C1917]">
                          {formatVND(srv.price)}
                        </p>
                        <p className="text-[11px] text-[#1B5E4E]">
                          Hoa hồng thợ: {srv.commissionRate}%
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => salonService.toggleServiceActive(srv.id, !srv.isActive)}
                          title={srv.isActive ? 'Ẩn khỏi Zalo OA' : 'Hiện trên Zalo OA'}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            srv.isActive
                              ? 'border-[#B8DED5] bg-[#E6F4F1] text-[#1B5E4E] hover:bg-[#D5ECE6]'
                              : 'border-[#DDD5CA] bg-white text-[#6B6258] hover:bg-[#FAF8F5]'
                          }`}
                        >
                          {srv.isActive ? (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>Đang bật</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>Đang ẩn</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEdit(srv)}
                          className="rounded-lg p-2 text-[#57534E] hover:bg-[#F4EFE8] hover:text-[#1C1917]"
                          title="Chỉnh sửa dịch vụ"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => salonService.deleteService(srv.id)}
                          className="rounded-lg p-2 text-[#B91C1C] hover:bg-[#FEF2F2]"
                          title="Xóa dịch vụ"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {/* Service Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#E6DFD5] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFEAE2] px-6 py-4">
              <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                {editing ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới'}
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
                  Tên dịch vụ <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Sơn Gel Mắt Mèo Hàn Quốc"
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Nhóm dịch vụ
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                  >
                    <option value="nail">Dịch vụ Nail</option>
                    <option value="hair">Dịch vụ Hair</option>
                    <option value="combo">Combo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Thời lượng (phút)
                  </label>
                  <input
                    type="number"
                    min={15}
                    step={15}
                    value={durationMin}
                    onChange={(e) => setDurationMin(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Giá niêm yết (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                    Hoa hồng thợ (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Mô tả tư vấn (Zalo OA bot dùng để giới thiệu)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#DDD5CA] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:border-[#1B5E4E] focus:bg-white focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#DDD5CA] accent-[#1B5E4E]"
                />
                <span>Hiển thị dịch vụ này cho Chatbot Zalo OA tư vấn &amp; đặt lịch</span>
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
                  disabled={saving}
                  className="rounded-lg bg-[#1B5E4E] px-5 py-2 text-sm font-medium text-white hover:bg-[#154B3E] disabled:opacity-50"
                >
                  {saving ? 'Đang lưu...' : 'Lưu dịch vụ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
