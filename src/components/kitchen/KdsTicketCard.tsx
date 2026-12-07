import { AlarmClock, AlertTriangle, Check, CheckCheck, Clock, StickyNote } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { RestaurantSettings } from '../../types';
import { KdsTicket, ticketState } from '../../lib/kds';
import { stationMeta } from '../../lib/stations';
import { formatClock, formatElapsed } from '../../lib/time';
import { Badge, Button, Card } from '../ui';

interface KdsTicketCardProps {
  ticket: KdsTicket;
  now: Date;
  settings: Pick<RestaurantSettings, 'kdsWarnMinutes' | 'kdsLateMinutes'>;
  showStationChip?: boolean;
  interactive?: boolean;
  onToggleLine?: (orderId: string, lineId: string, currentlyBumped: boolean) => void;
  onBumpTicket?: (ticket: KdsTicket) => void;
}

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
}: KdsTicketCardProps) {
  const shouldReduceMotion = useReducedMotion();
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

  return (
    <Card
      role="group"
      aria-label={`Tiket ${ticket.orderNumber}, ${sMeta.label}, ${elapsedStr} berlalu, ${style.label}`}
      className="overflow-hidden flex flex-col shadow-xs"
    >
      {/* Header band */}
      <div className={`relative min-h-[56px] px-3.5 py-2.5 pl-4 flex items-center justify-between gap-2 ${style.bg}`}>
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
          <div className="text-[12px] text-slate-600 mt-0.5">
            {ticket.guestCount} tamu · {ticket.operatorInitials} · Masuk {formatClock(ticket.sentAt)}
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className={`font-sans font-bold text-[22px] leading-none tabular-nums ${style.text}`}>
            {elapsedStr}
          </div>
          <div className={`mt-1 inline-flex items-center justify-end gap-1 text-[11px] font-semibold ${style.text}`}>
            <StatusIcon className="w-3 h-3" />
            <span>{style.label}</span>
          </div>
        </div>
      </div>

      {/* Prep Note */}
      {ticket.prepNote && (
        <div className="px-3.5 py-2 bg-amber-50 border-t border-slate-200 flex items-start gap-2 text-[13px] italic text-amber-800">
          <StickyNote className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{ticket.prepNote}</span>
        </div>
      )}

      {/* Lines */}
      <div className="flex-1 flex flex-col">
        {ticket.lines.map((line) => {
          if (line.voided) {
            return (
              <div
                key={line.id}
                className="min-h-[48px] px-3.5 py-2.5 border-t border-slate-200 flex items-center justify-between gap-2 text-slate-400"
              >
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="w-8 font-bold text-[18px] tabular-nums shrink-0 line-through">
                    {line.quantity}
                  </span>
                  <span className="font-semibold text-[16px] line-through">
                    {line.nameSnapshot}
                  </span>
                </div>
                <Badge variant="destructive" className="uppercase shrink-0">
                  DIBATALKAN
                </Badge>
              </div>
            );
          }

          const isBumped = line.bumpedAt !== null;

          if (!interactive) {
            return (
              <div
                key={line.id}
                className="min-h-[48px] px-3.5 py-2.5 border-t border-slate-200 flex items-start justify-between gap-2"
              >
                <div className="flex items-start gap-1 min-w-0">
                  <span className={`w-9 font-bold text-[18px] tabular-nums shrink-0 ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {line.quantity}
                  </span>
                  <div className="min-w-0">
                    <div className={`font-semibold text-[16px] leading-snug ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                      {line.nameSnapshot}
                    </div>
                    {line.selectedModifiers.map((m, idx) => (
                      <div key={idx} className="text-[14px] text-slate-500">
                        + {m.optionName}
                      </div>
                    ))}
                    {line.lineNote && (
                      <div className="text-[14px] italic text-emerald-700">
                        "{line.lineNote}"
                      </div>
                    )}
                  </div>
                </div>
                {isBumped && <Check className="w-[18px] h-[18px] text-emerald-600 shrink-0 mt-0.5" />}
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
              className={`w-full min-h-[48px] px-3.5 py-2.5 border-t border-slate-200 flex items-start justify-between gap-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/20 ${
                isBumped ? 'bg-slate-50/70' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-1 min-w-0">
                <span className={`w-9 font-bold text-[18px] tabular-nums shrink-0 transition-colors ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                  {line.quantity}
                </span>
                <div className="min-w-0">
                  <div className={`font-semibold text-[16px] leading-snug transition-colors ${isBumped ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                    {line.nameSnapshot}
                  </div>
                  {line.selectedModifiers.map((m, idx) => (
                    <div key={idx} className="text-[14px] text-slate-500">
                      + {m.optionName}
                    </div>
                  ))}
                  {line.lineNote && (
                    <div className="text-[14px] italic text-emerald-700">
                      "{line.lineNote}"
                    </div>
                  )}
                </div>
              </div>
              {isBumped && <Check className="w-[18px] h-[18px] text-emerald-600 shrink-0 mt-0.5" />}
            </motion.button>
          );
        })}
      </div>

      {/* Footer */}
      {interactive && (
        <div className="p-2.5 border-t border-slate-200 bg-white">
          <Button
            size="lg"
            onClick={() => onBumpTicket?.(ticket)}
            className="w-full"
          >
            <CheckCheck className="w-[18px] h-[18px]" />
            <span>Selesaikan Tiket</span>
          </Button>
        </div>
      )}
    </Card>
  );
}
