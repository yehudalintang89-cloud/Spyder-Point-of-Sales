import { useMemo, useState } from 'react';
import { ChefHat, ListOrdered, Undo2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  MenuItem,
  ModifierGroup,
  Order,
  RestaurantSettings,
} from '../../types';
import { useNow } from '../../hooks/useNow';
import { allDayCounts, buildTickets, KdsTicket, ticketState } from '../../lib/kds';
import { formatElapsed } from '../../lib/time';
import { Modal } from '../Modal';
import { KdsTicketCard } from './KdsTicketCard';
import { Badge, Button, Card } from '../ui';

interface KitchenViewProps {
  orders: Order[];
  recallSourceOrders?: Order[];
  menuItems: MenuItem[];
  modifierGroups: ModifierGroup[];
  settings: RestaurantSettings;
  embedded?: boolean;
  hasActiveFilter?: boolean;
  hasAwaitingOrders?: boolean;
  onBumpLines: (orderId: string, lineIds: string[]) => void;
  onUnbumpLines: (orderId: string, lineIds: string[]) => void;
  onOpenOrderDetail?: (orderId: string) => void;
  onOpenInRegister?: (orderId: string) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigateRegister: () => void;
}

export function KitchenView({
  orders,
  recallSourceOrders,
  menuItems,
  modifierGroups,
  settings,
  embedded = false,
  hasActiveFilter = false,
  hasAwaitingOrders = false,
  onBumpLines,
  onUnbumpLines,
  onOpenOrderDetail,
  onOpenInRegister,
  onShowToast,
  onNavigateRegister,
}: KitchenViewProps) {
  const now = useNow(1000);
  const shouldReduceMotion = useReducedMotion();
  const [allDayDrawerOpen, setAllDayDrawerOpen] = useState(false);
  const [recallOpen, setRecallOpen] = useState(false);

  const modGroupMap = useMemo(
    () => new Map(modifierGroups.map((g) => [g.id, { minRequired: g.minRequired }])),
    [modifierGroups]
  );

  const { activeTickets } = useMemo(
    () => buildTickets(orders, menuItems),
    [orders, menuItems]
  );

  const { recallTickets } = useMemo(
    () => buildTickets(recallSourceOrders ?? orders, menuItems),
    [recallSourceOrders, orders, menuItems]
  );

  const allDay = useMemo(
    () => allDayCounts(activeTickets, modGroupMap),
    [activeTickets, modGroupMap]
  );

  const summary = useMemo(() => {
    let onTime = 0;
    let watch = 0;
    let late = 0;
    let maxMs = 0;
    for (const t of activeTickets) {
      const st = ticketState(t, now, settings);
      if (st === 'on_time') onTime++;
      else if (st === 'watch') watch++;
      else late++;
      const ms = Math.max(0, now.getTime() - new Date(t.sentAt).getTime());
      if (ms > maxMs) maxMs = ms;
    }
    return {
      total: activeTickets.length,
      onTime,
      watch,
      late,
      longestWait: activeTickets.length > 0 ? formatElapsed(maxMs) : '00:00',
    };
  }, [activeTickets, now, settings]);

  const handleToggleLine = (orderId: string, lineId: string, currentlyBumped: boolean) => {
    if (currentlyBumped) {
      onUnbumpLines(orderId, [lineId]);
    } else {
      onBumpLines(orderId, [lineId]);
    }
  };

  const handleBumpTicket = (ticket: KdsTicket) => {
    const unbumpedIds = ticket.lines
      .filter((l) => !l.voided && l.bumpedAt === null)
      .map((l) => l.id);
    if (unbumpedIds.length > 0) {
      onBumpLines(ticket.orderId, unbumpedIds);
    }
  };

  const handleRecallTicket = (ticket: KdsTicket) => {
    const bumpedIds = ticket.lines
      .filter((l) => !l.voided && l.bumpedAt !== null)
      .map((l) => l.id);
    if (bumpedIds.length > 0) {
      onUnbumpLines(ticket.orderId, bumpedIds);
      onShowToast(
        `Memanggil ulang ${ticket.orderNumber} ke antrean aktif.`,
        'info'
      );
      if (recallTickets.length <= 1) {
        setRecallOpen(false);
      }
    }
  };

  const actionControls = (
    <div className="flex items-center gap-2 shrink-0">
      <Button
        variant={allDayDrawerOpen ? 'default' : 'outline'}
        size={embedded ? 'sm' : 'default'}
        aria-pressed={allDayDrawerOpen}
        onClick={() => setAllDayDrawerOpen((v) => !v)}
        className="xl:hidden"
      >
        <ListOrdered className="w-4 h-4" />
        <span>Ringkasan Item</span>
      </Button>

      <Button
        variant="outline"
        size={embedded ? 'sm' : 'default'}
        disabled={recallTickets.length === 0}
        title={
          recallTickets.length === 0
            ? 'Tidak ada tiket yang diselesaikan dalam 30 menit terakhir'
            : 'Panggil ulang tiket yang baru selesai'
        }
        onClick={() => setRecallOpen(true)}
      >
        <Undo2 className="w-4 h-4" />
        <span>Panggil Ulang</span>
        {recallTickets.length > 0 && (
          <Badge variant="secondary" className="tabular-nums py-0">
            {recallTickets.length}
          </Badge>
        )}
      </Button>
    </div>
  );

  return (
    <div className={embedded ? 'flex flex-col' : 'flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto'}>
      {!embedded && (
        <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1
              id="view-title"
              tabIndex={-1}
              className="font-display font-bold text-[24px] leading-tight text-slate-900 focus:outline-none"
            >
              Layar Antrean Pesanan
            </h1>
            <p className="mt-1 text-[13px] text-slate-500">
              Tiket pesanan dari kasir. Ketuk item saat siap; selesaikan tiket jika semua item sudah keluar.
            </p>
          </div>

          {actionControls}
        </div>
      )}

      {!settings.kdsEnabled && (
        <div className={`${embedded ? '' : 'mt-4 '}mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[13px] flex items-center justify-between gap-3`}>
          <span>KDS saat ini dinonaktifkan di Pengaturan. Di kasir, pesanan langsung diproses tanpa pengiriman tiket dapur.</span>
          <a href="#/settings" className="font-semibold underline shrink-0 hover:text-amber-950">
            Pengaturan
          </a>
        </div>
      )}

      {/* Embedded Quick Actions */}
      {embedded && (
        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          {actionControls}
        </div>
      )}

      {/* 5-up Summary Strip */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3 shrink-0">
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Tiket Aktif
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-slate-900 tabular-nums">
            {summary.total}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Tepat Waktu
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-emerald-700 tabular-nums">
            {summary.onTime}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Perhatian
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-amber-700 tabular-nums">
            {summary.watch}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Terlambat
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-rose-700 tabular-nums">
            {summary.late}
          </div>
        </Card>
        <Card className="col-span-2 sm:col-span-1 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Antrean Terlama
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-slate-900 tabular-nums">
            {summary.longestWait}
          </div>
        </Card>
      </div>

      {/* Collapsible All-day strip below 1280 */}
      <AnimatePresence>
        {allDayDrawerOpen && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="xl:hidden mt-4 overflow-hidden"
          >
            <Card className="p-3.5">
              <div className="text-[13px] font-semibold text-slate-900 mb-2">Ringkasan Item</div>
              {allDay.length === 0 ? (
                <p className="text-[13px] text-slate-500">Tidak ada antrean.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allDay.map((row) => (
                    <Badge key={row.key} variant="secondary" className="text-[12px] py-1 px-2.5 tabular-nums">
                      {row.count} × {row.name}
                    </Badge>
                  ))}
                </div>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main area: Grid + Sticky All-day rail */}
      <div className="mt-4 flex items-start gap-5">
        <div className="flex-1 min-w-0">
          {activeTickets.length === 0 ? (
            hasAwaitingOrders && !hasActiveFilter ? null : (
              <Card className="border-dashed p-12 text-center flex flex-col items-center">
                <ChefHat className="w-8 h-8 text-slate-400" />
                <h2 className="mt-3 font-display font-bold text-[20px] text-slate-900">
                  {hasActiveFilter ? 'Tidak Ada Tiket Sesuai Filter' : 'Semua Pesanan Beres'}
                </h2>
                <p className="mt-1 text-[14px] text-slate-500 max-w-sm">
                  {hasActiveFilter
                    ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat antrean aktif lainnya.'
                    : 'Tiket baru akan muncul di sini begitu kasir atau pramusaji mengirim pesanan.'}
                </p>
                {!hasActiveFilter && (
                  <Button variant="outline" onClick={onNavigateRegister} className="mt-5">
                    Buka Layar Kasir
                  </Button>
                )}
              </Card>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
              <AnimatePresence initial={false}>
                {activeTickets.map((ticket) => (
                  <motion.div
                    key={ticket.id}
                    className="w-full"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.98, transition: { duration: 0.12 } }
                    }
                    transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
                  >
                    <KdsTicketCard
                      ticket={ticket}
                      now={now}
                      settings={settings}
                      onToggleLine={handleToggleLine}
                      onBumpTicket={handleBumpTicket}
                      onOpenOrderDetail={onOpenOrderDetail}
                      onOpenInRegister={onOpenInRegister}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Sticky All-day rail >=1280 */}
        <Card className="hidden xl:block w-[280px] shrink-0 sticky top-0 p-4">
          <h2 className="font-sans font-semibold text-[15px] text-slate-900 pb-3 border-b border-slate-200">
            Ringkasan Item
          </h2>
          {allDay.length === 0 ? (
            <p className="py-4 text-[13px] text-slate-500">Tidak ada antrean.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {allDay.map((row) => (
                <li key={row.key} className="min-h-[44px] py-2 flex items-center gap-2">
                  <span className="w-10 font-sans font-bold text-[18px] text-slate-900 tabular-nums shrink-0">
                    {row.count}
                  </span>
                  <span className="flex-1 text-[13px] font-medium text-slate-800 leading-snug">
                    {row.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recall Modal */}
      <Modal
        open={recallOpen}
        onClose={() => setRecallOpen(false)}
        titleId="kds-recall-title"
        maxWidthClass="max-w-[380px]"
      >
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="kds-recall-title" className="font-display font-bold text-[18px] text-slate-900">
            Baru Selesai
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setRecallOpen(false)}
            aria-label="Tutup daftar panggil ulang"
            className="-mr-2"
          >
            <X className="w-5 h-5 text-slate-500" />
          </Button>
        </div>
        <div className="p-4 overflow-y-auto divide-y divide-slate-200">
          {recallTickets.length === 0 ? (
            <p className="py-4 text-[13px] text-slate-500">Tidak ada tiket yang diselesaikan dalam 30 menit terakhir.</p>
          ) : (
            recallTickets.map((t) => {
              const minsAgo = t.latestBumpedAt
                ? Math.max(1, Math.round((now.getTime() - new Date(t.latestBumpedAt).getTime()) / 60000))
                : 1;
              return (
                <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[14px] font-semibold text-slate-900">
                      {t.orderNumber} · {t.tableNumber ? `Meja ${t.tableNumber}` : 'Bawa Pulang'}
                    </div>
                    <div className="text-[12px] text-slate-500">
                      Selesai {minsAgo} menit lalu
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleRecallTicket(t)}>
                    Panggil Ulang
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </Modal>
    </div>
  );
}
