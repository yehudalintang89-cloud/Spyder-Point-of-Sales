import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MenuItem, Order, OrderLine, RestaurantSettings } from '../../types';
import { recalculateOrderTotals, formatCents } from '../../lib/totals';
import { DishImage } from '../DishImage';
import { Badge, Card } from '../ui';

interface LandingDemoProps {
  menuItems: MenuItem[];
  settings: RestaurantSettings;
  nextOrderNumber: string;
}

const DEMO_TILE_IDS = [
  'item-20', // Es Kopi Susu Gula Aren
  'item-22', // Caffè Latte
  'item-16', // Roti Bakar Cokelat Keju
  'item-15', // Kentang Goreng Bawang Putih
  'item-28', // Fudgy Brownies Panggang
  'item-10', // Kopi Sudut Smash Burger
];

export function LandingDemo({
  menuItems,
  settings,
  nextOrderNumber,
}: LandingDemoProps) {
  const shouldReduceMotion = useReducedMotion();
  const figRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(shouldReduceMotion ? 5500 : 0);

  const menuMap = useMemo(
    () => new Map(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  const tiles = useMemo(
    () =>
      DEMO_TILE_IDS.map((id) => menuMap.get(id)).filter(
        (m): m is MenuItem => Boolean(m)
      ),
    [menuMap]
  );

  useEffect(() => {
    const el = figRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (shouldReduceMotion || !inView) {
      if (shouldReduceMotion) setElapsedMs(5500);
      return;
    }

    let last = performance.now();
    const interval = window.setInterval(() => {
      if (document.hidden) {
        last = performance.now();
        return;
      }
      const now = performance.now();
      const dt = now - last;
      last = now;
      setElapsedMs((prev) => (prev + dt) % 10000);
    }, 100);

    return () => window.clearInterval(interval);
  }, [shouldReduceMotion, inView]);

  const sec = elapsedMs / 1000;

  const activePressId =
    sec >= 0.6 && sec < 0.78
      ? 'item-20'
      : sec >= 1.6 && sec < 1.78
      ? 'item-16'
      : sec >= 2.6 && sec < 2.78
      ? 'item-22'
      : sec >= 3.6 && sec < 3.78
      ? 'item-10'
      : null;

  const addedIds: string[] = [];
  if (sec >= 0.6 && sec < 9.6) addedIds.push('item-20');
  if (sec >= 1.6 && sec < 9.6) addedIds.push('item-16');
  if (sec >= 2.6 && sec < 9.6) addedIds.push('item-22');
  if (sec >= 3.6 && sec < 9.6) addedIds.push('item-10');

  const isSent = sec >= 4.6 && sec < 9.6;
  const showKds = sec >= 5.0 && sec < 9.2;
  const isBumped = sec >= 8.8 && sec < 9.2;
  const burgerDone = sec >= 7.8;
  const toastDone = sec >= 8.3;

  const kdsPhase: 'green' | 'amber' | 'red' = shouldReduceMotion
    ? 'amber'
    : sec >= 7.0
    ? 'red'
    : sec >= 6.0
    ? 'amber'
    : 'green';

  const kdsTimerText = shouldReduceMotion
    ? '08:12'
    : sec >= 7.0
    ? '15:03'
    : sec >= 6.0
    ? '08:12'
    : `00:0${Math.max(0, Math.min(4, Math.floor(sec - 5.0)))}`;

  const kdsStripe =
    kdsPhase === 'red'
      ? 'bg-rose-600'
      : kdsPhase === 'amber'
      ? 'bg-amber-600'
      : 'bg-emerald-600';

  const kdsTimerColor =
    kdsPhase === 'red'
      ? 'text-rose-700'
      : kdsPhase === 'amber'
      ? 'text-amber-700'
      : 'text-emerald-700';

  const demoTotals = useMemo(() => {
    const lines: OrderLine[] = [];
    addedIds.forEach((id, idx) => {
      const item = menuMap.get(id);
      if (!item) return;
      const isJamNgopi = id === 'item-20' || id === 'item-22';
      lines.push({
        id: `demo-l-${idx}`,
        menuItemId: item.id,
        nameSnapshot: item.name,
        basePriceCentsSnapshot: item.priceCents,
        quantity: 1,
        selectedModifiers: [],
        unitPriceCentsSnapshot: item.priceCents,
        lineTotalCents: item.priceCents,
        station: item.station,
        addedAt: '2026-01-01T16:00:00.000Z',
        sent: isSent,
        sentAt: null,
        bumpedAt: null,
        voided: false,
        voidReason: null,
        voidedAt: null,
        lineNote: '',
        lineDiscountType: isJamNgopi ? 'happy_hour' : 'none',
        lineDiscountKind: isJamNgopi ? 'percent' : null,
        lineDiscountValue: isJamNgopi ? 20 : 0,
        lineDiscountLabel: isJamNgopi ? 'Jam Ngopi 20%' : null,
        lineDiscountRuleId: isJamNgopi ? 'hh-drinks' : null,
        lineDiscountCents: 0,
        compReason: null,
        approvedBy: null,
      });
    });

    const demoOrder: Order = {
      id: 'demo-preview',
      orderNumber: nextOrderNumber,
      type: 'dine_in',
      tableNumber: 12,
      guestCount: 2,
      customerId: null,
      customerName: null,
      operatorId: 'op-1',
      operatorName: 'Rani Wijaya',
      shiftId: null,
      serviceStatus: isSent ? 'sent' : 'draft',
      paymentStatus: 'unpaid',
      openedAt: '2026-01-01T16:00:00.000Z',
      sentAt: null,
      closedAt: null,
      lines,
      prepNote: '',
      internalNote: '',
      orderDiscounts: [],
      subtotalCents: 0,
      lineDiscountCents: 0,
      compCents: 0,
      happyHourCents: 0,
      orderDiscountCents: 0,
      discountCents: 0,
      serviceChargeCents: 0,
      taxCents: 0,
      totalDueCents: 0,
      amountPaidCents: 0,
      refundedAmountCents: 0,
      payments: [],
      refunds: [],
      timeline: [],
      reservationId: null,
    };

    const demoSettings: RestaurantSettings = {
      ...settings,
      taxRatePercent: 10,
      serviceChargeEnabled: false,
    };
    return recalculateOrderTotals(demoOrder, demoSettings, menuMap);
  }, [addedIds.join(','), isSent, menuMap, nextOrderNumber, settings]);

  return (
    <figure ref={figRef} className="relative w-full lg:pb-[108px] lg:pr-6">
      <figcaption className="sr-only">
        Pratinjau animasi: empat menu ditambahkan ke pesanan Meja 12, dikirim ke dapur dan bar, lalu diselesaikan di layar dapur.
      </figcaption>

      <Card
        aria-hidden="true"
        className="relative rounded-2xl overflow-hidden sm:aspect-[16/10.5] flex flex-col shadow-xl border-slate-200"
      >
        {/* Fake app bar 36px */}
        <div className="h-9 px-3 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
          <span className="font-serif font-semibold text-[14px] text-slate-900">
            Kopi Sudut
          </span>
          <div className="flex items-center gap-2">
            <Badge variant="success" pulseDot className="py-0 text-[10px]">
              Shift dibuka
            </Badge>
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
              RW
            </span>
          </div>
        </div>

        {/* Body: 62% tiles, 38% ticket */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0">
          <div className="sm:w-[62%] bg-slate-50 p-3 grid grid-cols-2 sm:grid-cols-3 sm:grid-rows-2 gap-2 min-h-0">
            {tiles.map((item, idx) => {
              const pressed = activePressId === item.id;
              return (
                <motion.div
                  key={item.id}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : pressed
                      ? { scale: 0.96 }
                      : { scale: 1 }
                  }
                  transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  className={`${idx >= 4 ? 'hidden sm:flex' : 'flex'} flex-col min-h-0 bg-white border rounded-xl overflow-hidden transition-colors ${
                    pressed
                      ? 'ring-2 ring-slate-900 border-slate-900'
                      : 'border-slate-200'
                  }`}
                >
                  <DishImage
                    item={item}
                    variant="tile"
                    priority="high"
                    sizes="180px"
                    className="w-full aspect-[3/2] sm:aspect-auto sm:flex-1 sm:min-h-0"
                  />
                  <div className="p-1.5">
                    <div className="font-sans font-semibold text-[11px] text-slate-900 truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {formatCents(item.priceCents)}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Ticket panel */}
          <div className="sm:w-[38%] bg-white border-t sm:border-t-0 sm:border-l border-slate-200 p-3 flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-sans font-semibold text-[12px] text-slate-900">
                  Meja 12 · 2 tamu
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {nextOrderNumber}
                </span>
              </div>

              <div className="py-2 space-y-2 min-h-[112px]">
                {demoTotals.lines.length === 0 ? (
                  <div className="h-[100px] flex items-center justify-center text-[11px] text-slate-400">
                    Ketuk menu untuk memulai
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {demoTotals.lines.map((line) => (
                      <motion.div
                        key={line.id}
                        initial={shouldReduceMotion ? false : { opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="text-[11px] leading-tight"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0 font-medium text-slate-900 flex items-center gap-1">
                            {isSent && <Check className="w-2.5 h-2.5 text-emerald-600 shrink-0" />}
                            <span className="min-w-0 truncate">1 {line.nameSnapshot}</span>
                          </span>
                          <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatCents(line.lineTotalCents)}
                          </span>
                        </div>
                        {line.lineDiscountCents > 0 && (
                          <div className="flex items-center justify-between text-[10px] text-emerald-700 font-medium mt-0.5 pl-3">
                            <span>{line.lineDiscountLabel}</span>
                            <span className="tabular-nums">−{formatCents(line.lineDiscountCents)}</span>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </div>

            <div data-demo-totals className="pt-2 border-t border-slate-200 space-y-1.5">
              <div className="space-y-0.5 text-[11px] tabular-nums">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span>{formatCents(demoTotals.subtotalCents)}</span>
                </div>
                {demoTotals.happyHourCents > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Jam Ngopi</span>
                    <span>−{formatCents(demoTotals.happyHourCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>Pajak (10%)</span>
                  <span>{formatCents(demoTotals.taxCents)}</span>
                </div>
                <div className="flex justify-between text-[13px] font-semibold text-slate-900 pt-0.5">
                  <span>Total</span>
                  <span>{formatCents(demoTotals.totalDueCents)}</span>
                </div>
              </div>

              <div
                className={`h-8 rounded-lg bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center transition-transform ${
                  sec >= 4.6 && sec < 4.8 ? 'scale-[0.98]' : ''
                }`}
              >
                {isSent ? 'Terkirim' : `Kirim pesanan (${demoTotals.lines.length})`}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Kitchen ticket overlay (>=1024 only) */}
      <AnimatePresence>
        {showKds && (
          <motion.div
            data-demo-kds
            aria-hidden="true"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: isBumped ? 0.72 : 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="hidden lg:flex flex-col w-[232px] bg-white border border-slate-200 rounded-xl overflow-hidden absolute right-0 bottom-0 z-20 shadow-xl"
          >
            <div className="relative h-9 px-3 pl-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className={`absolute left-0 top-0 bottom-0 w-1 transition-colors duration-200 ${kdsStripe}`} />
              <span className="font-semibold text-[12px] text-slate-900">Dapur · Meja 12</span>
              <span className={`font-semibold text-[15px] tabular-nums ${kdsTimerColor}`}>
                {kdsTimerText}
              </span>
            </div>
            <div className="p-2.5 space-y-1.5 text-[12px]">
              <div className={`flex items-center justify-between gap-2 ${burgerDone ? 'line-through text-slate-400' : 'text-slate-900 font-medium'}`}>
                <span className="truncate">1 Kopi Sudut Smash Burger</span>
                {burgerDone && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
              </div>
              <div className={`flex items-center justify-between gap-2 ${toastDone ? 'line-through text-slate-400' : 'text-slate-900 font-medium'}`}>
                <span className="truncate">1 Roti Bakar Cokelat Keju</span>
                {toastDone && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
              </div>
              {isBumped && (
                <div className="pt-1">
                  <Badge variant="success">Selesai</Badge>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </figure>
  );
}
