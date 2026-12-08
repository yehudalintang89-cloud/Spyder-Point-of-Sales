import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
  StickyNote,
  Users,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Customer,
  Order,
  Reservation,
  ReservationStatus,
  RestaurantTable,
  WaitlistEntry,
} from '../../types';
import { useNow } from '../../hooks/useNow';
import {
  addDaysKey,
  dateKey,
  formatClock,
  formatDateShort,
  formatHHMM,
  parseHHMM,
} from '../../lib/time';
import { Modal } from '../Modal';
import { ReservationDialog } from './ReservationDialog';
import { SeatPartyDialog } from './SeatPartyDialog';
import { WaitlistPanel } from './WaitlistPanel';
import { AnimatedTabs, Badge, BadgeVariant, Button, Card } from '../ui';

interface ReservationsViewProps {
  reservations: Reservation[];
  waitlist: WaitlistEntry[];
  tables: RestaurantTable[];
  customers: Customer[];
  orders: Order[];
  onSaveReservation: (r: Reservation) => void;
  onSaveWaitlistEntry: (w: WaitlistEntry) => void;
  onSeatParty: (params: {
    tableNumber: number;
    guestCount: number;
    customerId: string | null;
    customerName: string | null;
    reservationId?: string;
    waitlistId?: string;
  }) => void;
  onOpenOrder: (order: Order) => void;
  onOpenCustomer: (customerId: string) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const SLOT_WIDTH = 72; // 30 mnt
const TIMELINE_START_MIN = 8 * 60;
const TIMELINE_END_MIN = 22 * 60;
const TOTAL_SLOTS = 28;

function statusPill(status: ReservationStatus): {
  label: string;
  variant: BadgeVariant;
  blockCls: string;
} {
  switch (status) {
    case 'booked':
      return {
        label: 'Dipesan',
        variant: 'outline',
        blockCls: 'bg-white border border-slate-900 text-slate-900 shadow-2xs',
      };
    case 'arrived':
      return {
        label: 'Tiba',
        variant: 'warning',
        blockCls: 'bg-amber-50 border border-amber-400 text-amber-900',
      };
    case 'seated':
      return {
        label: 'Duduk',
        variant: 'success',
        blockCls: 'bg-emerald-50 border border-emerald-400 text-emerald-900',
      };
    case 'no_show':
      return {
        label: 'Tidak Hadir',
        variant: 'destructive',
        blockCls: 'bg-rose-50 border border-rose-300 text-rose-800',
      };
    case 'cancelled':
      return {
        label: 'Dibatalkan',
        variant: 'secondary',
        blockCls: 'bg-slate-100 border border-slate-300 text-slate-600',
      };
  }
}

export function ReservationsView({
  reservations,
  waitlist,
  tables,
  customers,
  orders,
  onSaveReservation,
  onSaveWaitlistEntry,
  onSeatParty,
  onOpenOrder,
  onOpenCustomer,
  onShowToast,
}: ReservationsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const now = useNow(30000);
  const todayKey = dateKey(now);
  const tomorrowKey = addDaysKey(todayKey, 1);
  const minDateKey = addDaysKey(todayKey, -7);
  const maxDateKey = addDaysKey(todayKey, 30);

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');
  const [mobileTab, setMobileTab] = useState<'bookings' | 'waitlist'>('bookings');
  const [listFilter, setListFilter] = useState<'all' | 'upcoming' | 'seated' | 'inactive'>('all');

  const [drawerResId, setDrawerResId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'no_show' | 'cancelled' | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRes, setEditingRes] = useState<Reservation | null>(null);
  const [prefillTime, setPrefillTime] = useState<string>('14:00');
  const [prefillTableId, setPrefillTableId] = useState<string | null>(null);

  const [seatTarget, setSeatTarget] = useState<
    | { kind: 'reservation'; res: Reservation }
    | { kind: 'waitlist'; entry: WaitlistEntry }
    | null
  >(null);

  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const isToday = selectedDate === todayKey;

  useEffect(() => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const inService = nowMin >= TIMELINE_START_MIN && nowMin <= TIMELINE_END_MIN;
    const targetMin = isToday && inService
      ? Math.min(Math.max(TIMELINE_START_MIN, nowMin - 60), 17 * 60)
      : 14 * 60;
    const scrollLeft = Math.max(0, ((targetMin - TIMELINE_START_MIN) / 30) * SLOT_WIDTH);
    el.scrollLeft = scrollLeft;
  }, [selectedDate, viewMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const dayReservations = useMemo(
    () =>
      reservations
        .filter((r) => r.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [reservations, selectedDate]
  );

  const activeWaitlist = useMemo(
    () => waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified'),
    [waitlist]
  );

  const summary = useMemo(() => {
    const upcoming = dayReservations.filter(
      (r) => r.status === 'booked' || r.status === 'arrived'
    );
    const bookedCovers = upcoming.reduce((s, r) => s + r.partySize, 0);
    const arrived = dayReservations.filter((r) => r.status === 'arrived').length;
    const seated = dayReservations.filter((r) => r.status === 'seated').length;
    const noShows = dayReservations.filter((r) => r.status === 'no_show').length;
    const avgQuote =
      activeWaitlist.length > 0
        ? Math.round(
            activeWaitlist.reduce((s, w) => s + w.quotedMinutes, 0) / activeWaitlist.length
          )
        : 0;
    return {
      bookedParties: upcoming.length,
      bookedCovers,
      arrived,
      seated,
      noShows,
      waitCount: activeWaitlist.length,
      avgQuote,
    };
  }, [dayReservations, activeWaitlist]);

  const drawerRes = useMemo(
    () => (drawerResId ? reservations.find((r) => r.id === drawerResId) || null : null),
    [drawerResId, reservations]
  );

  const dateLabel = useMemo(() => {
    const short = formatDateShort(selectedDate);
    if (selectedDate === todayKey) return `Hari Ini · ${short}`;
    if (selectedDate === tomorrowKey) return `Besok · ${short}`;
    return short;
  }, [selectedDate, todayKey, tomorrowKey]);

  const hasUnassigned = dayReservations.some(
    (r) => !r.tableId && r.status !== 'cancelled'
  );

  const timelineRows = useMemo(() => {
    const rows: Array<{ id: string | null; title: string; subtitle: string }> = [];
    if (hasUnassigned) {
      rows.push({ id: null, title: 'Belum Ditentukan', subtitle: 'Belum ada meja' });
    }
    for (const t of tables) {
      rows.push({
        id: t.id,
        title: `Meja ${t.number}`,
        subtitle: `${t.capacity} kursi · ${t.area}`,
      });
    }
    return rows;
  }, [hasUnassigned, tables]);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNowLine =
    isToday && nowMin >= TIMELINE_START_MIN && nowMin <= TIMELINE_END_MIN;
  const nowLeftPx = ((nowMin - TIMELINE_START_MIN) / 30) * SLOT_WIDTH;

  const filteredList = useMemo(() => {
    return dayReservations.filter((r) => {
      if (listFilter === 'upcoming') return r.status === 'booked' || r.status === 'arrived';
      if (listFilter === 'seated') return r.status === 'seated';
      if (listFilter === 'inactive') return r.status === 'no_show' || r.status === 'cancelled';
      return true;
    });
  }, [dayReservations, listFilter]);

  const morningList = filteredList.filter((r) => parseHHMM(r.time) < 16 * 60);
  const eveningList = filteredList.filter((r) => parseHHMM(r.time) >= 16 * 60);

  const handleMarkArrived = (r: Reservation) => {
    onSaveReservation({
      ...r,
      status: 'arrived',
      arrivedAt: new Date().toISOString(),
    });
    onShowToast(`${r.guestName} ditandai sudah tiba.`, 'info');
  };

  const handleConfirmStatus = (r: Reservation, nextStatus: 'no_show' | 'cancelled') => {
    onSaveReservation({ ...r, status: nextStatus });
    setConfirmAction(null);
    onShowToast(
      nextStatus === 'no_show'
        ? `${r.guestName} ditandai tidak hadir.`
        : `Reservasi ${r.guestName} dibatalkan.`,
      'info'
    );
  };

  const handleRestoreBooked = (r: Reservation) => {
    onSaveReservation({ ...r, status: 'booked' });
    onShowToast(`Reservasi ${r.guestName} dipulihkan ke status Dipesan.`, 'info');
  };

  const openNewDialog = (time = '14:00', tableId: string | null = null) => {
    setEditingRes(null);
    setPrefillTime(time);
    setPrefillTableId(tableId);
    setDialogOpen(true);
  };

  const renderPrimaryAction = (r: Reservation) => {
    if (r.status === 'booked') {
      return (
        <Button
          variant="outline"
          disabled={!isToday}
          title={!isToday ? 'Hanya tersedia pada hari H' : undefined}
          onClick={(e) => {
            e.stopPropagation();
            handleMarkArrived(r);
          }}
          className="border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
        >
          Tandai Tiba
        </Button>
      );
    }
    if (r.status === 'arrived') {
      return (
        <Button
          disabled={!isToday}
          title={!isToday ? 'Hanya tersedia pada hari H' : undefined}
          onClick={(e) => {
            e.stopPropagation();
            setSeatTarget({ kind: 'reservation', res: r });
          }}
        >
          Dudukkan di Meja
        </Button>
      );
    }
    if (r.status === 'seated' && r.orderId) {
      const ord = orders.find((o) => o.id === r.orderId && o.serviceStatus !== 'closed');
      if (ord) {
        return (
          <Button
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              onOpenOrder(ord);
            }}
          >
            Buka Pesanan
          </Button>
        );
      }
    }
    if (r.status === 'no_show' || r.status === 'cancelled') {
      return (
        <Button
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            handleRestoreBooked(r);
          }}
        >
          Pulihkan
        </Button>
      );
    }
    return null;
  };

  const renderListGroup = (title: string, items: Reservation[]) => {
    if (items.length === 0) return null;
    return (
      <div>
        <div className="sticky top-0 z-10 px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
          {title} ({items.length})
        </div>
        <div className="divide-y divide-slate-200">
          {items.map((r) => {
            const tbl = r.tableId ? tables.find((t) => t.id === r.tableId) : null;
            const pill = statusPill(r.status);
            return (
              <div
                key={r.id}
                onClick={() => {
                  setConfirmAction(null);
                  setDrawerResId(r.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setConfirmAction(null);
                    setDrawerResId(r.id);
                  }
                }}
                className="p-4 min-h-[64px] hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center gap-3 justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/20"
              >
                <div className="flex items-start md:items-center gap-4 min-w-0">
                  <span className="w-20 font-semibold text-[15px] text-slate-900 tabular-nums shrink-0">
                    {formatHHMM(r.time)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-semibold text-[15px] text-slate-900 ${r.status === 'no_show' ? 'line-through text-slate-400' : ''}`}>
                        {r.guestName}
                      </span>
                      {r.notes && (
                        <span title={r.notes} className="text-slate-400">
                          <StickyNote className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-slate-500">{r.phone || 'Tanpa nomor HP'}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-700 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {r.partySize}
                  </span>
                  <span className={`text-[13px] font-medium w-28 ${tbl ? 'text-slate-900' : 'text-slate-400'}`}>
                    {tbl ? `Meja ${tbl.number}` : 'Belum ditentukan'}
                  </span>
                  <Badge variant={pill.variant}>{pill.label}</Badge>
                  <div className="w-full md:w-auto flex justify-end">
                    {renderPrimaryAction(r)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="pb-3 lg:pb-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="hidden lg:block">
          <h1
            id="view-title"
            tabIndex={-1}
            className="font-display font-bold text-[24px] leading-tight text-slate-900 focus:outline-none"
          >
            Reservasi &amp; Antrean
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Jadwal reservasi meja dan daftar tunggu tamu untuk area indoor maupun teras.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Date control */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white shadow-2xs">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hari sebelumnya"
              disabled={selectedDate <= minDateKey}
              onClick={() => setSelectedDate((d) => addDaysKey(d, -1))}
              className="rounded-r-none"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="px-3 font-semibold text-[14px] text-slate-900 whitespace-nowrap">
              {dateLabel}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hari berikutnya"
              disabled={selectedDate >= maxDateKey}
              onClick={() => setSelectedDate((d) => addDaysKey(d, 1))}
              className="rounded-l-none"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          {!isToday && (
            <Button variant="outline" onClick={() => setSelectedDate(todayKey)}>
              Hari Ini
            </Button>
          )}

          {/* View toggle >= 768 */}
          <div className="hidden md:block">
            <AnimatedTabs
              layoutId="res-view-tabs"
              value={viewMode}
              onChange={setViewMode}
              options={[
                {
                  id: 'timeline',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarRange className="w-4 h-4" />
                      <span>Linimasa</span>
                    </span>
                  ),
                },
                {
                  id: 'list',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <List className="w-4 h-4" />
                      <span>Daftar</span>
                    </span>
                  ),
                },
              ]}
            />
          </div>

          <Button onClick={() => openNewDialog()}>
            <Plus className="w-4 h-4" />
            <span>Reservasi Baru</span>
          </Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Dipesan
          </div>
          <div className="mt-1 font-sans font-bold text-[18px] text-slate-900 tabular-nums">
            {summary.bookedParties} rombongan · {summary.bookedCovers} tamu
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Tiba
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-amber-700 tabular-nums">
            {summary.arrived}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Duduk
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-emerald-700 tabular-nums">
            {summary.seated}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Tidak Hadir
          </div>
          <div className="mt-1 font-sans font-bold text-[22px] text-rose-700 tabular-nums">
            {summary.noShows}
          </div>
        </Card>
        <Card className="col-span-2 sm:col-span-1 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
            Daftar Tunggu
          </div>
          <div className="mt-1 font-sans font-bold text-[18px] text-slate-900 tabular-nums">
            {summary.waitCount} antre · rata-rata {summary.avgQuote}m
          </div>
        </Card>
      </div>

      {/* Tabs < 1280 */}
      <div className="xl:hidden mt-4">
        <AnimatedTabs
          layoutId="res-mobile-tabs"
          variant="underline"
          value={mobileTab}
          onChange={setMobileTab}
          options={[
            { id: 'bookings', label: `Reservasi (${dayReservations.length})` },
            { id: 'waitlist', label: `Daftar Tunggu (${activeWaitlist.length})` },
          ]}
        />
      </div>

      {/* Main layout */}
      <div className="mt-4 flex flex-col xl:flex-row items-stretch gap-5 flex-1 min-h-0">
        {/* Left: Bookings */}
        <div
          className={`flex-1 min-w-0 flex flex-col ${
            mobileTab === 'waitlist' ? 'hidden xl:flex' : 'flex'
          }`}
        >
          {/* Timeline (>= 768) */}
          <div className={viewMode === 'timeline' ? 'hidden md:block' : 'hidden'}>
            <Card ref={timelineScrollRef} className="overflow-x-auto relative">
              <div style={{ width: `${132 + TOTAL_SLOTS * SLOT_WIDTH}px` }}>
                <div className="sticky top-0 z-20 flex h-9 bg-slate-50 border-b border-slate-200">
                  <div className="sticky left-0 z-30 w-[132px] shrink-0 bg-slate-50 border-r border-slate-200 px-3 flex items-center text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                    Meja
                  </div>
                  <div className="relative flex-1 flex">
                    {Array.from({ length: TOTAL_SLOTS }).map((_, i) => {
                      const isHour = i % 2 === 0;
                      const hour = 8 + Math.floor(i / 2);
                      const label = `${String(hour).padStart(2, '0')}:00`;
                      return (
                        <div
                          key={i}
                          style={{ width: `${SLOT_WIDTH}px` }}
                          className={`shrink-0 h-full px-1.5 flex items-center text-[11px] font-semibold text-slate-500 border-l ${
                            isHour ? 'border-slate-200' : 'border-dashed border-slate-200'
                          }`}
                        >
                          {isHour ? label : ''}
                        </div>
                      );
                    })}

                    {showNowLine && (
                      <div
                        style={{ left: `${nowLeftPx}px` }}
                        className="absolute top-1 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap tabular-nums"
                      >
                        Sekarang {formatClock(now)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Rows */}
                <div className="relative divide-y divide-slate-200">
                  {timelineRows.map((row) => {
                    const rowBlocks = dayReservations.filter(
                      (r) => r.status !== 'cancelled' && (r.tableId || null) === row.id
                    );
                    return (
                      <div key={row.id || 'unassigned'} className="flex h-[56px]">
                        <div className="sticky left-0 z-10 w-[132px] shrink-0 bg-white border-r border-slate-200 px-3 flex flex-col justify-center">
                          <span className="font-sans font-bold text-[14px] text-slate-900 leading-tight">
                            {row.title}
                          </span>
                          <span className="text-[11px] text-slate-500 truncate">
                            {row.subtitle}
                          </span>
                        </div>

                        <div className="relative flex-1 flex">
                          {Array.from({ length: TOTAL_SLOTS }).map((_, idx) => {
                            const slotMin = TIMELINE_START_MIN + idx * 30;
                            const hh = String(Math.floor(slotMin / 60)).padStart(2, '0');
                            const mm = String(slotMin % 60).padStart(2, '0');
                            const slotTime = `${hh}:${mm}`;
                            return (
                              <button
                                key={idx}
                                type="button"
                                aria-label={`Reservasi baru pukul ${formatHHMM(slotTime)} di ${row.title}`}
                                onClick={() => openNewDialog(slotTime, row.id)}
                                style={{ width: `${SLOT_WIDTH}px` }}
                                className={`shrink-0 h-full hover:bg-slate-100/70 transition-colors border-l focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/20 ${
                                  idx % 2 === 0
                                    ? 'border-slate-200'
                                    : 'border-dashed border-slate-200'
                                }`}
                              />
                            );
                          })}

                          {showNowLine && (
                            <div
                              style={{ left: `${nowLeftPx}px` }}
                              className="absolute top-0 bottom-0 w-0.5 bg-slate-900 pointer-events-none z-10"
                            />
                          )}

                          {rowBlocks.map((r) => {
                            const startMin = parseHHMM(r.time);
                            const left = ((startMin - TIMELINE_START_MIN) / 30) * SLOT_WIDTH;
                            const width = Math.max(
                              64,
                              (r.durationMin / 30) * SLOT_WIDTH - 4
                            );
                            const lateMin = isToday ? nowMin - startMin : 0;
                            const isLate = r.status === 'booked' && lateMin >= 15;
                            const pill = statusPill(r.status);

                            return (
                              <motion.button
                                key={r.id}
                                type="button"
                                whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                                aria-label={`${r.guestName}, ${r.partySize} orang, ${formatHHMM(r.time)}, ${row.title}, ${pill.label}`}
                                onClick={() => {
                                  setConfirmAction(null);
                                  setDrawerResId(r.id);
                                }}
                                style={{ left: `${left}px`, width: `${width}px` }}
                                className={`absolute top-[6px] h-[44px] rounded-lg px-2.5 py-1 text-left flex flex-col justify-center overflow-hidden z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${pill.blockCls}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={`font-semibold text-[13px] truncate ${
                                      r.status === 'no_show' ? 'line-through' : ''
                                    }`}
                                  >
                                    {r.guestName}
                                  </span>
                                  {r.status === 'arrived' && <BellRing className="w-3 h-3 shrink-0" />}
                                  {r.status === 'seated' && <Check className="w-3 h-3 shrink-0" />}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] opacity-85 truncate tabular-nums">
                                  <Users className="w-3 h-3 shrink-0" />
                                  <span>{r.partySize}</span>
                                  <span>·</span>
                                  <span>{formatHHMM(r.time)}</span>
                                  {isLate && (
                                    <span className="ml-1 px-1 rounded bg-rose-100 text-rose-700 font-semibold">
                                      Telat {lateMin}m
                                    </span>
                                  )}
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          </div>

          {/* List view */}
          <div className={viewMode === 'list' ? 'block' : 'block md:hidden'}>
            <div className="pb-3">
              <AnimatedTabs
                layoutId="res-list-filter-tabs"
                value={listFilter}
                onChange={setListFilter}
                options={[
                  { id: 'all', label: 'Semua' },
                  { id: 'upcoming', label: 'Akan Datang' },
                  { id: 'seated', label: 'Duduk' },
                  { id: 'inactive', label: 'Tidak Hadir & Batal' },
                ]}
              />
            </div>

            <Card className="overflow-hidden">
              {filteredList.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-[14px] text-slate-500">
                    Belum ada reservasi untuk {dateLabel}.
                  </p>
                  <Button onClick={() => openNewDialog()}>Reservasi Baru</Button>
                </div>
              ) : (
                <>
                  {renderListGroup('Pagi & Siang', morningList)}
                  {renderListGroup('Sore & Malam', eveningList)}
                </>
              )}
            </Card>
          </div>
        </div>

        {/* Right: WaitlistPanel */}
        <div
          className={`xl:w-[360px] shrink-0 self-stretch ${
            mobileTab === 'bookings' ? 'hidden xl:flex xl:flex-col' : 'flex flex-col'
          }`}
        >
          <WaitlistPanel
            isToday={isToday}
            waitlist={waitlist}
            tables={tables}
            now={now}
            onGoToToday={() => setSelectedDate(todayKey)}
            onAdd={(entry) => {
              onSaveWaitlistEntry(entry);
              onShowToast(`${entry.guestName} ditambahkan ke daftar tunggu.`, 'success');
            }}
            onNotify={(entry) => {
              onSaveWaitlistEntry({
                ...entry,
                status: 'notified',
                notifiedAt: new Date().toISOString(),
              });
              onShowToast(`Pesan panggilan dikirim ke ${entry.guestName} (simulasi).`, 'info');
            }}
            onSeat={(entry) => setSeatTarget({ kind: 'waitlist', entry })}
            onRemove={(entry) => {
              onSaveWaitlistEntry({ ...entry, status: 'left' });
              onShowToast(`${entry.guestName} dihapus dari daftar tunggu.`, 'info');
            }}
          />
        </div>
      </div>

      {/* Reservation Drawer */}
      <Modal
        open={Boolean(drawerRes)}
        onClose={() => setDrawerResId(null)}
        titleId="res-drawer-title"
        variant="sheet"
      >
        {drawerRes && (
          <>
            <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <h2 id="res-drawer-title" className="font-display font-bold text-[24px] text-slate-900">
                  {drawerRes.guestName}
                </h2>
                <div className="mt-1.5">
                  <Badge variant={statusPill(drawerRes.status).variant}>
                    {statusPill(drawerRes.status).label}
                  </Badge>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDrawerResId(null)}
                aria-label="Tutup detail reservasi"
                className="-mr-2"
              >
                <X className="w-5 h-5 text-slate-500" />
              </Button>
            </div>

            <div className="flex-1 p-5 overflow-y-auto space-y-5">
              <dl className="space-y-3 text-[14px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Jumlah Tamu</dt>
                  <dd className="font-semibold text-slate-900">{drawerRes.partySize} orang</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Tanggal</dt>
                  <dd className="font-semibold text-slate-900">{formatDateShort(drawerRes.date)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Waktu</dt>
                  <dd className="font-semibold text-slate-900">
                    {formatHHMM(drawerRes.time)} ({drawerRes.durationMin} mnt)
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Meja</dt>
                  <dd className="font-semibold text-slate-900">
                    {drawerRes.tableId
                      ? (() => {
                          const t = tables.find((tbl) => tbl.id === drawerRes.tableId);
                          return t ? `Meja ${t.number} · ${t.area}` : 'Belum ditentukan';
                        })()
                      : 'Belum ditentukan'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Telepon</dt>
                  <dd>
                    {drawerRes.phone ? (
                      <a href={`tel:${drawerRes.phone}`} className="font-semibold text-slate-900 hover:underline">
                        {drawerRes.phone}
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </dd>
                </div>
                {drawerRes.customerId && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Pelanggan</dt>
                    <dd>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerResId(null);
                          onOpenCustomer(drawerRes.customerId!);
                        }}
                        className="font-semibold text-slate-900 hover:underline cursor-pointer"
                      >
                        Lihat profil
                      </button>
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Catatan</dt>
                  <dd className="text-right text-slate-900">{drawerRes.notes || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Dibuat</dt>
                  <dd className="text-slate-500">{formatClock(drawerRes.createdAt)}</dd>
                </div>
                {drawerRes.arrivedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Tiba</dt>
                    <dd className="text-slate-900">{formatClock(drawerRes.arrivedAt)}</dd>
                  </div>
                )}
                {drawerRes.seatedAt && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Duduk</dt>
                    <dd className="text-slate-900">{formatClock(drawerRes.seatedAt)}</dd>
                  </div>
                )}
              </dl>

              {confirmAction && (
                <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 space-y-2.5">
                  <p className="text-[13px] font-semibold text-rose-700">
                    {confirmAction === 'no_show'
                      ? `Tandai ${drawerRes.guestName} tidak hadir?`
                      : `Batalkan reservasi untuk ${drawerRes.guestName}?`}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleConfirmStatus(drawerRes, confirmAction)}
                    >
                      {confirmAction === 'no_show' ? 'Tandai tidak hadir' : 'Ya, batalkan'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmAction(null)}
                    >
                      Pertahankan
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 space-y-2">
              {(drawerRes.status === 'booked' || drawerRes.status === 'arrived') && (
                <Button
                  size="lg"
                  disabled={!isToday}
                  title={!isToday ? 'Hanya tersedia pada hari H' : undefined}
                  onClick={() => {
                    setDrawerResId(null);
                    setSeatTarget({ kind: 'reservation', res: drawerRes });
                  }}
                  className="w-full"
                >
                  {drawerRes.status === 'arrived' ? 'Dudukkan di Meja' : 'Dudukkan Sekarang'}
                </Button>
              )}

              <div className="flex flex-wrap gap-2">
                {drawerRes.status === 'booked' && (
                  <Button
                    variant="outline"
                    disabled={!isToday}
                    title={!isToday ? 'Hanya tersedia pada hari H' : undefined}
                    onClick={() => handleMarkArrived(drawerRes)}
                    className="flex-1 border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  >
                    Tandai Tiba
                  </Button>
                )}

                {(drawerRes.status === 'booked' || drawerRes.status === 'arrived') && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditingRes(drawerRes);
                        setDialogOpen(true);
                      }}
                    >
                      Ubah
                    </Button>
                    <Button
                      variant="outline"
                      disabled={!isToday}
                      title={!isToday ? 'Hanya tersedia pada hari H' : undefined}
                      onClick={() => setConfirmAction('no_show')}
                      className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                    >
                      Tidak Hadir
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setConfirmAction('cancelled')}
                    >
                      Batal
                    </Button>
                  </>
                )}

                {(drawerRes.status === 'no_show' || drawerRes.status === 'cancelled') && (
                  <Button
                    variant="outline"
                    onClick={() => handleRestoreBooked(drawerRes)}
                    className="w-full"
                  >
                    Pulihkan ke Dipesan
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </Modal>

      <ReservationDialog
        open={dialogOpen}
        initialDate={selectedDate}
        initialTime={prefillTime}
        initialTableId={prefillTableId}
        editing={editingRes}
        tables={tables}
        customers={customers}
        reservations={reservations}
        onSave={(r) => {
          onSaveReservation(r);
          setDialogOpen(false);
          onShowToast(
            `Reservasi ${r.guestName} (${r.partySize} orang), ${formatDateShort(r.date)} pukul ${formatHHMM(r.time)} tersimpan.`,
            'success'
          );
        }}
        onClose={() => setDialogOpen(false)}
      />

      {seatTarget && (
        <SeatPartyDialog
          open={Boolean(seatTarget)}
          guestName={
            seatTarget.kind === 'reservation'
              ? seatTarget.res.guestName
              : seatTarget.entry.guestName
          }
          initialPartySize={
            seatTarget.kind === 'reservation'
              ? seatTarget.res.partySize
              : seatTarget.entry.partySize
          }
          preferredTableId={
            seatTarget.kind === 'reservation' ? seatTarget.res.tableId : null
          }
          tables={tables}
          onConfirm={(tableNumber, partySize) => {
            if (seatTarget.kind === 'reservation') {
              onSeatParty({
                tableNumber,
                guestCount: partySize,
                customerId: seatTarget.res.customerId,
                customerName: seatTarget.res.guestName,
                reservationId: seatTarget.res.id,
              });
            } else {
              onSeatParty({
                tableNumber,
                guestCount: partySize,
                customerId: null,
                customerName: seatTarget.entry.guestName,
                waitlistId: seatTarget.entry.id,
              });
            }
            setSeatTarget(null);
          }}
          onClose={() => setSeatTarget(null)}
        />
      )}
    </div>
  );
}
