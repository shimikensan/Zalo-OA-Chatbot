import {
  CheckCircle2,
  Clock,
  MessageCircle,
  PhoneCall,
  Scissors,
  Sparkles,
  Store,
  XCircle,
} from 'lucide-react';
import type {
  AppointmentSource,
  AppointmentStatus,
  ServiceCategory,
} from '../types/salon';
import {
  CATEGORY_SHORT_LABELS,
  SOURCE_LABELS,
  STATUS_LABELS,
} from '../utils/format';

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const config: Record<
    AppointmentStatus,
    { classes: string; icon: typeof Clock }
  > = {
    booked: {
      classes: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
      icon: Clock,
    },
    confirmed: {
      classes: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
      icon: CheckCircle2,
    },
    in_service: {
      classes: 'bg-[#E6F4F1] text-[#1B5E4E] border-[#B8DED5]',
      icon: Scissors,
    },
    completed: {
      classes: 'bg-[#ECFDF3] text-[#166534] border-[#BBF7D0]',
      icon: Sparkles,
    },
    cancelled: {
      classes: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
      icon: XCircle,
    },
  };

  const { classes, icon: Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export function SourceBadge({ source }: { source: AppointmentSource }) {
  if (source === 'zalo_oa') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#B8D7FF] bg-[#EEF5FF] px-2 py-0.5 text-xs font-semibold text-[#0068FF] whitespace-nowrap shrink-0">
        <MessageCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Zalo OA</span>
      </span>
    );
  }
  if (source === 'hotline') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-[#6B6258] whitespace-nowrap shrink-0">
        <PhoneCall className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{SOURCE_LABELS[source]}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-[#6B6258] whitespace-nowrap shrink-0">
      <Store className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{SOURCE_LABELS[source]}</span>
    </span>
  );
}

export function CategoryLabel({ category }: { category: ServiceCategory }) {
  const colorMap: Record<ServiceCategory, string> = {
    nail: 'text-[#9F4E42]',
    hair: 'text-[#1B5E4E]',
    combo: 'text-[#9A7434]',
  };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${colorMap[category]}`}>
      {CATEGORY_SHORT_LABELS[category]}
    </span>
  );
}
