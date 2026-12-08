import { useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  StickyNote,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { RestaurantSettings, type PaymentStatus } from '../../types';
import { KdsTicket, ticketState } from '../../lib/kds';
import { stationMeta } from '../../lib/stations';
import { formatCents } from '../../storage';
import { formatClock, formatElapsed } from '../../lib/time';
import { Badge, Button, Card } from '../ui';

const COLLAPSE_AFTER_LINES = 5;
const VISIBLE_WHEN_COLLAPSED = 4;

interface KdsTicketCardProps {
  ticket: KdsTicket;
  now: Date;
  settings: Pick<RestaurantSettings, 'kdsWarnMinutes' | 'kdsLateMinutes'>;
  showStationChip?: boolean;
  interactive?: boolean;
  onToggleLine?: (orderId: string, lineId: string, currentlyBumped: boolean) => void;
  onBumpTicket?: (ticket: KdsTicket) => void;
  onOpenOrderDetail?: (orderId: string) => void;
  onOpenInRegister?: (orderId: string) => void;
}

const PAYMENT_BADGE_MAP: Record<PaymentStatus, { label: string; variant: 'destructive' | 'warning' | 'success' }> = {
  unpaid: { label: 'Belum Bayar', variant: 'destructive' },
  partially_paid: { label: 'Bayar Sebagian', variant: 'warning' },
  paid: { label: 'Lunas', variant: 'success' },
  partially_refunded: { label: 'Refund Sebagian', variant: 'warning' },
  refunded: { label: 'Refund Penuh', variant: 'destructive' },
};

const STATE_STYLES = {
  on_time: {
    bg: 'bg-emerald-50/90',
    stripe: 'bg-emerald-600',
    text: 'text-emerald-700',
    label: 'Tepat Waktu',
    icon: Clock,
  },
  watch: {
    bg: 'bg-amber-50/90',
    stripe: 'bg-amber-600',
    text: 'text-amber-800',
    label: 'Perhatian',
    icon: AlarmClock,
  },
  late: {
    bg: 'bg-rose-50/90',
    stripe: 'bg-rose-600',
    text: 'text-rose-700',
    label: 'Terlambat',
    icon: AlertTriangle,
  },
} as const;

export function KdsTicketCard({
  ticket,
  now,
  settings,
  showStationChip = false,
  interactive = true,
  onToggleLine,
  onBumpTicket,
  onOpenOrderDetail,
  onOpenInRegister,
}: KdsTicketCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(false);

  const st = ticketState(ticket, now, settings);
  const style = STATE_STYLES[st];
  const StatusIcon = style.icon;
  const elapsedMs = Math.max(0, now.getTime() - new Date(ticket.sentAt).getTime());
  const elapsedStr = formatElapsed(elapsedMs);
  const sMeta = stationMeta(ticket.station);
  const StationIcon = sMeta.icon;

  const targetLabel =
    ticket.orderType === 'dine_in' && ticket.tableNumber !== null
      ? `Meja ${ticket.tableNumber}`
      : 'Bawa Pulang';

  const activeLines = ticket.lines.filter((l) => !l.voided);
  const totalQty = activeLines.reduce((sum, l) => sum + l.quantity, 0);
  const doneLinesCount = activeLines.filter((l) => l.bumpedAt !== null).length;

  const hasOverflow = ticket.lines.length > COLLAPSE_AFTER_LINES;
  const visibleLines =
    hasOverflow && !isExpanded ? ticket.lines.slice(0, VISIBLE_WHEN_COLLAPSED) : ticket.lines;
  const hiddenLines =
    hasOverflow && !isExpanded ? ticket.lines.slice(VISIBLE_WHEN_COLLAPSED) : [];
  const hiddenPendingCount = hiddenLines.filter((l) => !l.voided && l.bumpedAt === null).length;

  return (
    <Card
      role="group"
      aria-label={
        showStationChip
          ? `Tiket ${ticket.orderNumber}, ${sMeta.label}, ${elapsedStr} berlalu, ${style.label}`
          : `Tiket ${ticket.orderNumber}, ${elapsedStr} berlalu, ${style.label}`
      }
      className="overflow-hidden flex flex-col shadow-xs"
    >
      {/* Header band */}
      <div className={`relative min-h-[52px] px-3.5 py-2 pl-4 flex items-center justify-between gap-2 ${style.bg}`}>
        <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${style.stripe}`} aria-hidden="true" />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-sans font-bold text-[15px] text-slate-900 leading-tight">
              {ticket.orderNumber} · {targetLabel}
            </span>
            {showStationChip && (
              <Badge variant="outline" className="bg-white/95 text-[11px] py-0">
                <StationIcon className="w-3 h-3 text-slate-700" />
                {sMeta.label}
              </Badge>
            )}
          </div>
          <div className="text-[12px] text-slate-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span>{totalQty} menu</span>
            <span>·</span>
            <span>{ticket.customerName || `${ticket.guestCount} tamu`}</span>
            <span>·</span>
            <span>{formatClock(ticket.sentAt)}</span>
            {activeLines.length > 1 && doneLinesCount > 0 && (
              <>
                <span>·</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {doneLinesCount}/{activeLines.length} siap
                </span>
              </>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className={`font-sans font-bold text-[20px] leading-none tabular-nums ${style.text}`}>
            {elapsedStr}
          </div>
          <div className={`mt-1 inline-flex items-center justify-end gap-1 text-[11px] font-semibold ${style.text}`}>
            <StatusIcon className="w-3 h-3" />
            <span>{style.label}</span>
          </div>
        </div>
      </div>

      {/* Billing & Payment Strip (Unified Order + Queue info) */}
      {(ticket.totalDueCents !== undefined || ticket.paymentStatus) && (
        <div className="px-3.5 py-1.5 bg-slate-50/80 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-900 tabular-nums">
            {ticket.totalDueCents !== undefined ? formatCents(ticket.totalDueCents) : ''}
          </span>
          {ticket.paymentStatus && (
            <Badge
              variant={PAYMENT_BADGE_MAP[ticket.paymentStatus].variant}
              className="text-[10.5px] py-0 px-2"
            >
              {PAYMENT_BADGE_MAP[ticket.paymentStatus].label}
            </Badge>
          )}
        </div>
      )}

      {/* Prep Note */}
      {ticket.prepNote && (
        <div className="px-3.5 py-1.5 bg-amber-50 border-t border-slate-200 flex items-start gap-2 text-[12px] italic text-amber-800">
          <StickyNote className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{ticket.prepNote}</span>
        </div>
      )}

      {/* Lines */}
      <div className="flex-1 flex flex-col">
        {visibleLines.map((line) => {
          const modifiersSummary = line.selectedModifiers.map((m) => m.optionName).join(', ');

          if (line.voided) {
            return (
              <div
                key={line.id}
                className="min-h-[40px] px-3.5 py-2 border-t border-slate-200 flex items-center justify-between gap-2 text-slate-400"
              >
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="w-7 font-bold text-[15px] tabular-nums shrink-0 line-through">
                    {line.quantity}
                  </span>
                  <span className="font-semibold text-[14px] line-through truncate">
                    {line.nameSnapshot}
                  </span>
                </div>
                <Badge variant="destructive" className="uppercase shrink-0 text-[10px] py-0">
                  BATAL
                </Badge>
              </div>
            );
          }

          const isBumped = line.bumpedAt !== null;

          if (!interactive) {
            return (
              <div
                key={line.id}
                className="min-h-[40px] px-3.5 py-2 border-t border-slate-200 flex items-start justify-between gap-2"
              >
                <div className="flex items-start gap-1.5 min-w-0">
                  <span className={`w-7 font-bold text-[15px] tabular-nums shrink-0 ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {line.quantity}×
                  </span>
                  <div className="min-w-0">
                    <div className={`font-semibold text-[14px] leading-snug ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                      {line.nameSnapshot}
                    </div>
                    {modifiersSummary && (
                      <div className="text-[12px] text-slate-500 leading-snug">
                        + {modifiersSummary}
                      </div>
                    )}
                    {line.lineNote && (
                      <div className="text-[12px] italic text-emerald-700 leading-snug">
                        "{line.lineNote}"
                      </div>
                    )}
                  </div>
                </div>
                {isBumped && <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
              </div>
            );
          }

          return (
            <motion.button
              key={line.id}
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
              aria-pressed={isBumped}
              onClick={() => onToggleLine?.(ticket.orderId, line.id, isBumped)}
              className={`w-full min-h-[42px] px-3.5 py-2 border-t border-slate-200 flex items-start justify-between gap-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/20 ${
                isBumped ? 'bg-slate-50/70' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <span className={`w-7 font-bold text-[15px] tabular-nums shrink-0 transition-colors ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                  {line.quantity}×
                </span>
                <div className="min-w-0">
                  <div className={`font-semibold text-[14px] leading-snug transition-colors ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {line.nameSnapshot}
                  </div>
                  {modifiersSummary && (
                    <div className="text-[12px] text-slate-500 leading-snug">
                      + {modifiersSummary}
                    </div>
                  )}
                  {line.lineNote && (
                    <div className="text-[12px] italic text-emerald-700 leading-snug">
                      "{line.lineNote}"
                    </div>
                  )}
                </div>
              </div>
              {isBumped && <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            </motion.button>
          );
        })}

        {hasOverflow && (
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-expanded={isExpanded}
            className="w-full min-h-[40px] px-3.5 py-2 border-t border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                <span className="text-slate-500">
                  Menampilkan semua {ticket.lines.length} baris menu
                </span>
                <span className="inline-flex items-center gap-1 text-slate-900">
                  Ringkaskan
                  <ChevronUp className="w-4 h-4" />
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 flex-wrap">
                  <span>+{hiddenLines.length} menu lainnya</span>
                  {hiddenPendingCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-semibold">
                      {hiddenPendingCount} belum siap
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-900 shrink-0">
                  Lihat semua
                  <ChevronDown className="w-4 h-4" />
                </span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Footer */}
      {interactive && (
        <div className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-1.5">
          {onOpenOrderDetail && (
            <Button
              variant="outline"
              size="default"
              onClick={() => onOpenOrderDetail(ticket.orderId)}
              className="px-2.5 text-xs shrink-0"
            >
              Detail
            </Button>
          )}
          {onOpenInRegister && ticket.paymentStatus !== 'paid' && (
            <Button
              variant="secondary"
              size="default"
              onClick={() => onOpenInRegister(ticket.orderId)}
              className="px-2.5 text-xs shrink-0"
            >
              Kasir
            </Button>
          )}
          <Button
            size="default"
            onClick={() => onBumpTicket?.(ticket)}
            className="flex-1 text-xs sm:text-sm"
          >
            <CheckCheck className="w-4 h-4 shrink-0" />
            <span>Selesaikan</span>
          </Button>
        </div>
      )}
    </Card>
  );
}
