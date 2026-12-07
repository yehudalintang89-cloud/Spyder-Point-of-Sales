import { useMemo, useState } from 'react';
import { ChefHat, ListOrdered, Undo2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  MenuItem,
  ModifierGroup,
  Order,
  RestaurantSettings,
  Station,
} from '../../types';
import { useNow } from '../../hooks/useNow';
import { allDayCounts, buildTickets, KdsTicket, ticketState } from '../../lib/kds';
import { STATIONS, stationLabel, stationMeta } from '../../lib/stations';
import { formatElapsed } from '../../lib/time';
import { Modal } from '../Modal';
import { KdsTicketCard } from './KdsTicketCard';
import { AnimatedTabs, Badge, Button, Card } from '../ui';

interface KitchenViewProps {
  orders: Order[];
  menuItems: MenuItem[];
  modifierGroups: ModifierGroup[];
  settings: RestaurantSettings;
  onBumpLines: (orderId: string, lineIds: string[]) => void;
  onUnbumpLines: (orderId: string, lineIds: string[]) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigateRegister: () => void;
}

export function KitchenView({
  orders,
  menuItems,
  modifierGroups,
  settings,
  onBumpLines,
  onUnbumpLines,
  onShowToast,
  onNavigateRegister,
}: KitchenViewProps) {
  const now = useNow(1000);
  const shouldReduceMotion = useReducedMotion();
  const [stationFilter, setStationFilter] = useState<'all' | Station>('all');
  const [allDayDrawerOpen, setAllDayDrawerOpen] = useState(false);
  const [recallOpen, setRecallOpen] = useState(false);

  const modGroupMap = useMemo(
    () => new Map(modifierGroups.map((g) => [g.id, { minRequired: g.minRequired }])),
    [modifierGroups]
  );

  const { activeTickets, recallTickets } = useMemo(
    () => buildTickets(orders, menuItems),
    [orders, menuItems]
  );

  const countsByStation = useMemo(() => {
    const map: Record<Station, number> = { grill: 0, fry: 0, cold: 0, bar: 0, pastry: 0 };
    for (const t of activeTickets) {
      map[t.station] = (map[t.station] || 0) + 1;
    }
    return map;
  }, [activeTickets]);

  const filteredTickets = useMemo(() => {
    if (stationFilter === 'all') return activeTickets;
    return activeTickets.filter((t) => t.station === stationFilter);
  }, [activeTickets, stationFilter]);

  const allDay = useMemo(
    () => allDayCounts(filteredTickets, modGroupMap),
    [filteredTickets, modGroupMap]
  );

  const summary = useMemo(() => {
    let onTime = 0;
    let watch = 0;
    let late = 0;
    let maxMs = 0;
    for (const t of filteredTickets) {
      const st = ticketState(t, now, settings);
      if (st === 'on_time') onTime++;
      else if (st === 'watch') watch++;
      else late++;
      const ms = Math.max(0, now.getTime() - new Date(t.sentAt).getTime());
      if (ms > maxMs) maxMs = ms;
    }
    return {
      total: filteredTickets.length,
      onTime,
      watch,
      late,
      longestWait: filteredTickets.length > 0 ? formatElapsed(maxMs) : '00:00',
    };
  }, [filteredTickets, now, settings]);

  const stationTabOptions = useMemo(() => {
    return [
      {
        id: 'all' as const,
        label: 'Semua',
        badge: <span className="tabular-nums opacity-75">{activeTickets.length}</span>,
      },
      ...STATIONS.map((s) => {
        const Icon = s.icon;
        return {
          id: s.id as 'all' | Station,
          label: (
            <span className="inline-flex items-center gap-1.5">
              <Icon className="w-3.5 h-3.5" />
              <span>{s.label}</span>
            </span>
          ),
          badge: <span className="tabular-nums opacity-75">{countsByStation[s.id]}</span>,
        };
      }),
    ];
  }, [activeTickets.length, countsByStation]);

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
        `Memanggil ulang ${ticket.orderNumber} ke stasiun ${stationLabel(ticket.station)}.`,
        'info'
      );
      if (recallTickets.length <= 1) {
        setRecallOpen(false);
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            id="view-title"
            tabIndex={-1}
            className="font-serif font-semibold text-[24px] leading-tight text-slate-900 focus:outline-none"
          >
            Layar Dapur & Bar
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Tiket pesanan dari kasir per stasiun. Ketuk item saat siap; selesaikan tiket jika semua item sudah keluar.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant={allDayDrawerOpen ? 'default' : 'outline'}
            aria-pressed={allDayDrawerOpen}
            onClick={() => setAllDayDrawerOpen((v) => !v)}
            className="xl:hidden"
          >
            <ListOrdered className="w-4 h-4" />
            <span>Ringkasan Item</span>
          </Button>

          <Button
            variant="outline"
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
      </div>

      {!settings.kdsEnabled && (
        <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[13px] flex items-center justify-between gap-3">
          <span>KDS saat ini dinonaktifkan di Pengaturan. Di kasir, pesanan langsung diproses tanpa pengiriman tiket dapur.</span>
          <a href="#/settings" className="font-semibold underline shrink-0 hover:text-amber-950">
            Pengaturan
          </a>
        </div>
      )}

      {/* Station Filter */}
      <div className="mt-4 shrink-0">
        <AnimatedTabs
          layoutId="kds-station-tabs"
          options={stationTabOptions}
          value={stationFilter}
          onChange={setStationFilter}
          className="w-full sm:w-auto"
        />
      </div>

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
          {filteredTickets.length === 0 ? (
            <Card className="border-dashed p-12 text-center flex flex-col items-center">
              <ChefHat className="w-8 h-8 text-slate-400" />
              <h2 className="mt-3 font-serif font-semibold text-[20px] text-slate-900">
                Semua Pesanan Beres
              </h2>
              <p className="mt-1 text-[14px] text-slate-500 max-w-sm">
                Tiket baru akan muncul di sini begitu kasir atau pramusaji mengirim pesanan.
              </p>
              <Button variant="outline" onClick={onNavigateRegister} className="mt-5">
                Buka Layar Kasir
              </Button>
            </Card>
          ) : (
            <div className="columns-1 md:columns-2 xl:columns-3 gap-4">
              <AnimatePresence initial={false}>
                {filteredTickets.map((ticket) => (
                  <motion.div
                    key={ticket.id}
                    className="inline-block w-full align-top break-inside-avoid mb-4"
                    layout={!shouldReduceMotion}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.97, transition: { duration: 0.18 } }
                    }
                    transition={{ duration: shouldReduceMotion ? 0 : 0.22 }}
                  >
                    <KdsTicketCard
                      ticket={ticket}
                      now={now}
                      settings={settings}
                      showStationChip={stationFilter === 'all'}
                      onToggleLine={handleToggleLine}
                      onBumpTicket={handleBumpTicket}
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
              {allDay.map((row) => {
                const SIcon = stationMeta(row.station).icon;
                return (
                  <li key={row.key} className="min-h-[44px] py-2 flex items-center gap-2">
                    <span className="w-10 font-sans font-bold text-[18px] text-slate-900 tabular-nums shrink-0">
                      {row.count}
                    </span>
                    <span className="flex-1 text-[13px] font-medium text-slate-800 leading-snug">
                      {row.name}
                    </span>
                    <SIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </li>
                );
              })}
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
          <h2 id="kds-recall-title" className="font-serif font-semibold text-[18px] text-slate-900">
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
                      {stationLabel(t.station)} · Selesai {minsAgo} menit lalu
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
