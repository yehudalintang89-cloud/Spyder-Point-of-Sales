import { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Category,
  MenuItem,
  Order,
  RestaurantSettings,
  Shift,
} from '../../types';
import {
  closedOrdersInRange,
  computePeriodReport,
  generateReportCSV,
  orderBusinessDateKey,
  percentDelta,
} from '../../lib/reports';
import { addDaysKey, dateKey, formatDateShort, formatHourLabel, formatMonthDay } from '../../lib/time';
import { formatCents } from '../../lib/totals';
import { BarChart } from './BarChart';
import { ChartCard } from './ChartCard';
import { HBarChart } from './HBarChart';
import { LineChart } from './LineChart';
import { StackedBar } from './StackedBar';
import { ZReportModal } from './ZReportModal';
import {
  AnimatedPage,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
} from '../ui';

interface ReportsViewProps {
  orders: Order[];
  orderHistory: Order[];
  shifts: Shift[];
  menuItems: MenuItem[];
  categories: Category[];
  settings: RestaurantSettings;
  initialZOpen?: boolean;
}

type RangeKey = 'today' | 'yesterday' | 'last7' | 'last14' | 'custom';

const CATEGORY_COLORS: Record<string, string> = {
  starters: '#059669',
  mains: '#0F172A',
  sides: '#0284C7',
  drinks: '#D97706',
  desserts: '#E11D48',
};

export function ReportsView({
  orders,
  orderHistory,
  shifts,
  menuItems,
  categories,
  settings,
  initialZOpen = false,
}: ReportsViewProps) {
  const today = dateKey(new Date());
  const yesterday = addDaysKey(today, -1);
  const minDate = addDaysKey(today, -14);

  const allOrders = useMemo(
    () => [...orderHistory, ...orders],
    [orderHistory, orders]
  );

  const todayClosedCount = useMemo(
    () =>
      orders.filter(
        (o) => o.serviceStatus === 'closed' && orderBusinessDateKey(o) === today
      ).length,
    [orders, today]
  );

  const [range, setRange] = useState<RangeKey>(() =>
    todayClosedCount >= 5 ? 'today' : 'yesterday'
  );
  const [customFrom, setCustomFrom] = useState(addDaysKey(today, -7));
  const [customTo, setCustomTo] = useState(yesterday);
  const [topMetric, setTopMetric] = useState<'qty' | 'rev'>('qty');
  const [zOpen, setZOpen] = useState(initialZOpen);

  const { fromKey, toKey, prevFromKey, prevToKey, prevLabel, dateError } =
    useMemo(() => {
      if (range === 'today') {
        const prev = addDaysKey(today, -7);
        return {
          fromKey: today,
          toKey: today,
          prevFromKey: prev,
          prevToKey: prev,
          prevLabel: `vs ${formatDateShort(prev)}`,
          dateError: '',
        };
      }
      if (range === 'yesterday') {
        const prev = addDaysKey(yesterday, -1);
        return {
          fromKey: yesterday,
          toKey: yesterday,
          prevFromKey: prev,
          prevToKey: prev,
          prevLabel: `vs ${formatDateShort(prev)}`,
          dateError: '',
        };
      }
      if (range === 'last7') {
        const f = addDaysKey(today, -7);
        const t = yesterday;
        const pf = addDaysKey(today, -14);
        const pt = addDaysKey(today, -8);
        return {
          fromKey: f,
          toKey: t,
          prevFromKey: pf,
          prevToKey: pt,
          prevLabel: `vs ${formatMonthDay(pf)}–${formatMonthDay(pt)}`,
          dateError: '',
        };
      }
      if (range === 'last14') {
        const f = addDaysKey(today, -14);
        const t = yesterday;
        return {
          fromKey: f,
          toKey: t,
          prevFromKey: addDaysKey(today, -28),
          prevToKey: addDaysKey(today, -15),
          prevLabel: 'vs 14 hari sebelumnya',
          dateError: '',
        };
      }
      if (customFrom > customTo) {
        return {
          fromKey: customFrom,
          toKey: customFrom,
          prevFromKey: customFrom,
          prevToKey: customFrom,
          prevLabel: '',
          dateError: 'Tanggal mulai harus sebelum atau sama dengan tanggal akhir.',
        };
      }
      return {
        fromKey: customFrom,
        toKey: customTo,
        prevFromKey: addDaysKey(customFrom, -7),
        prevToKey: addDaysKey(customTo, -7),
        prevLabel: 'vs minggu sebelumnya',
        dateError: '',
      };
    }, [range, today, yesterday, customFrom, customTo]);

  const current = useMemo(
    () => computePeriodReport(allOrders, fromKey, toKey, menuItems, categories),
    [allOrders, fromKey, toKey, menuItems, categories]
  );

  const previous = useMemo(
    () =>
      computePeriodReport(
        allOrders,
        prevFromKey,
        prevToKey,
        menuItems,
        categories
      ),
    [allOrders, prevFromKey, prevToKey, menuItems, categories]
  );

  const openOrdersToday = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.serviceStatus !== 'closed' &&
          o.serviceStatus !== 'canceled' &&
          o.lines.some((l) => !l.voided)
      ),
    [orders]
  );

  const handleExportCSV = () => {
    const csv = generateReportCSV(allOrders, fromKey, toKey, menuItems, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kopi_sudut_laporan_${fromKey}_${toKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const kpis = [
    {
      label: 'Penjualan bersih',
      value: formatCents(current.netCents),
      delta: percentDelta(current.netCents, previous.netCents),
      invertGood: false,
    },
    {
      label: 'Transaksi',
      value: String(current.checks),
      delta: percentDelta(current.checks, previous.checks),
      invertGood: false,
    },
    {
      label: 'Jumlah tamu',
      value: String(current.covers),
      delta: percentDelta(current.covers, previous.covers),
      invertGood: false,
    },
    {
      label: 'Rata-rata transaksi',
      value: formatCents(current.avgCheckCents),
      delta: percentDelta(current.avgCheckCents, previous.avgCheckCents),
      invertGood: false,
    },
    {
      label: 'Penjualan kotor',
      value: formatCents(current.grossCents),
      delta: percentDelta(current.grossCents, previous.grossCents),
      invertGood: false,
    },
    {
      label: 'Diskon & komplimen',
      value: formatCents(current.discountsTotalCents),
      delta: percentDelta(current.discountsTotalCents, previous.discountsTotalCents),
      invertGood: true,
    },
    {
      label: 'Rata-rata per tamu',
      value: formatCents(current.avgCoverCents),
      delta: percentDelta(current.avgCoverCents, previous.avgCoverCents),
      invertGood: false,
    },
    {
      label: 'Pergantian meja',
      value: String(current.tableTurns),
      delta: percentDelta(current.tableTurns, previous.tableTurns),
      invertGood: false,
    },
  ];

  const busiestHour = useMemo(() => {
    let best = current.hourly[0];
    for (const h of current.hourly) {
      if (h.avgNetCents > best.avgNetCents) best = h;
    }
    const totalHourly = current.hourly.reduce((s, h) => s + h.avgNetCents, 0);
    const pct = totalHourly > 0 ? Math.round((best.avgNetCents * 100) / totalHourly) : 0;
    return { hour: best.hour, avgNetCents: best.avgNetCents, pct };
  }, [current.hourly]);

  const totalTenders = current.cardPaymentsCents + current.cashPaymentsCents;
  const cardPct = totalTenders > 0 ? Math.round((current.cardPaymentsCents * 100) / totalTenders) : 0;
  const cashPct = totalTenders > 0 ? 100 - cardPct : 0;

  const topSellers =
    topMetric === 'qty' ? current.topSellersByQty : current.topSellersByRev;

  const discountRows = [
    { label: 'Jam Ngopi', count: closedOrdersInRange(allOrders, fromKey, toKey).filter((o) => o.happyHourCents > 0).length, amount: current.happyHourCents, isDanger: false },
    { label: 'Diskon item', count: closedOrdersInRange(allOrders, fromKey, toKey).filter((o) => o.lineDiscountCents - o.happyHourCents > 0).length, amount: current.itemDiscountCents, isDanger: false },
    { label: 'Komplimen', count: current.compReasons.reduce((s, r) => s + r.count, 0), amount: current.compCents, isDanger: true },
    { label: 'Diskon staf', count: closedOrdersInRange(allOrders, fromKey, toKey).filter((o) => o.orderDiscounts.some((d) => d.source === 'manual')).length, amount: current.staffDiscountCents, isDanger: false },
    { label: 'Kupon', count: closedOrdersInRange(allOrders, fromKey, toKey).filter((o) => o.orderDiscounts.some((d) => d.source === 'coupon')).length, amount: current.couponDiscountCents, isDanger: false },
    { label: 'Pembatalan (sesudah kirim)', count: current.voidsCount, amount: current.voidsCents, isDanger: true },
  ];

  return (
    <AnimatedPage className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div>
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight leading-tight text-slate-900 focus:outline-none"
          >
            Laporan
          </h1>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Omzet, komposisi menu, dan metode pembayaran dari transaksi selesai. Pesanan aktif belum dihitung hingga dibayar dan ditutup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AnimatedTabs
            layoutId="reports-range-tabs"
            value={range}
            onChange={setRange}
            options={[
              { id: 'today', label: 'Hari Ini' },
              { id: 'yesterday', label: 'Kemarin' },
              { id: 'last7', label: '7 Hari' },
              { id: 'last14', label: '14 Hari' },
              { id: 'custom', label: 'Kustom' },
            ]}
          />

          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </Button>

          <Button onClick={() => setZOpen(true)}>
            <FileText className="w-4 h-4" />
            <span>Laporan Z</span>
          </Button>
        </div>
      </div>

      {range === 'custom' && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="text-[13px] font-semibold text-slate-800 flex items-center gap-2">
            Dari
            <Input
              type="date"
              min={minDate}
              max={today}
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="w-auto"
            />
          </label>
          <label className="text-[13px] font-semibold text-slate-800 flex items-center gap-2">
            Sampai
            <Input
              type="date"
              min={minDate}
              max={today}
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="w-auto"
            />
          </label>
          {dateError && <p className="text-[12px] font-medium text-rose-600">{dateError}</p>}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-slate-500">
        <Badge variant="secondary">
          {formatDateShort(fromKey)} – {formatDateShort(toKey)}
        </Badge>
        <span>·</span>
        <span>{current.checks} transaksi selesai</span>
        <span>·</span>
        <span>dibanding {prevLabel}</span>
      </div>

      {/* 8 KPI cards */}
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((k, idx) => {
          const isGood = k.invertGood
            ? k.delta.direction === 'down'
            : k.delta.direction === 'up';
          const isBad = k.invertGood
            ? k.delta.direction === 'up'
            : k.delta.direction === 'down';
          const deltaColor = isGood
            ? 'text-emerald-600'
            : isBad
            ? 'text-rose-600'
            : 'text-slate-500';
          const DeltaIcon =
            k.delta.direction === 'up'
              ? TrendingUp
              : k.delta.direction === 'down'
              ? TrendingDown
              : Minus;
          return (
            <Card
              key={k.label}
              animateEntrance
              delay={Math.min(idx * 0.03, 0.21)}
              className="p-3.5 sm:p-4 min-w-0"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {k.label}
              </div>
              <div className="mt-1 font-bold text-[18px] sm:text-[22px] lg:text-[25px] leading-tight text-slate-900 tabular-nums break-words">
                {k.value}
              </div>
              <div className={`mt-1.5 flex items-center gap-1 text-[12px] font-semibold tabular-nums ${deltaColor}`}>
                <DeltaIcon className="w-3.5 h-3.5" />
                <span>
                  {k.delta.label} {prevLabel}
                </span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Chart grid */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Sales by hour (8 cols) */}
        <ChartCard
          className="lg:col-span-8"
          title="Penjualan per Jam"
          summary={
            current.checks > 0
              ? `Jam tersibuk: ${formatHourLabel(busiestHour.hour)}, ${formatCents(busiestHour.avgNetCents)}${current.daysCount > 1 ? ' / hari' : ''} (${busiestHour.pct}% dari omzet).`
              : 'Belum ada penjualan tercatat pada rentang ini.'
          }
          isEmpty={current.checks === 0}
          tableContent={
            <table className="w-full text-left border-collapse text-[13px]">
              <caption className="sr-only">Penjualan per jam</caption>
              <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                <tr>
                  <th scope="col" className="py-2 px-3">Jam</th>
                  <th scope="col" className="py-2 px-3 text-right">Transaksi</th>
                  <th scope="col" className="py-2 px-3 text-right">
                    {current.daysCount > 1 ? 'Rata-rata / hari' : 'Penjualan bersih'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {current.hourly.map((h) => (
                  <tr key={h.hour}>
                    <td className="py-2 px-3 font-medium text-slate-900">{formatHourLabel(h.hour)}</td>
                    <td className="py-2 px-3 text-right text-slate-600">{h.checks}</td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900">{formatCents(h.avgNetCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarChart
            height={240}
            title="Penjualan per Jam"
            desc={
              current.daysCount > 1
                ? 'Rata-rata penjualan bersih per hari berdasarkan jam buka transaksi.'
                : 'Penjualan bersih berdasarkan jam buka transaksi.'
            }
            data={current.hourly.map((h) => ({
              label: formatHourLabel(h.hour),
              valueCents: h.avgNetCents,
              tooltipTitle: formatHourLabel(h.hour),
              checks: h.checks,
            }))}
          />
        </ChartCard>

        {/* Tenders (4 cols) */}
        <ChartCard
          className="lg:col-span-4"
          title="Metode Pembayaran"
          summary={`Kartu / QRIS ${cardPct}%, Tunai ${cashPct}% (${current.cardPaymentsCount + current.cashPaymentsCount} pembayaran).`}
          isEmpty={current.checks === 0}
          footerContent={
            <div className="space-y-2 text-[13px] tabular-nums overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                  <tr>
                    <th className="py-1.5">Metode</th>
                    <th className="py-1.5 text-right">Jml</th>
                    <th className="py-1.5 text-right">Nominal</th>
                    <th className="py-1.5 text-right">Porsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-1.5 font-medium text-slate-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-slate-900" />
                      Kartu / QRIS
                    </td>
                    <td className="py-1.5 text-right text-slate-600">{current.cardPaymentsCount}</td>
                    <td className="py-1.5 text-right font-semibold text-slate-900">{formatCents(current.cardPaymentsCents)}</td>
                    <td className="py-1.5 text-right text-slate-600">{cardPct}%</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-medium text-slate-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                      Tunai
                    </td>
                    <td className="py-1.5 text-right text-slate-600">{current.cashPaymentsCount}</td>
                    <td className="py-1.5 text-right font-semibold text-slate-900">{formatCents(current.cashPaymentsCents)}</td>
                    <td className="py-1.5 text-right text-slate-600">{cashPct}%</td>
                  </tr>
                  {current.cardTipsCents > 0 && (
                    <tr>
                      <td className="py-1.5 font-medium text-slate-500">Tip (kartu)</td>
                      <td className="py-1.5 text-right">—</td>
                      <td className="py-1.5 text-right font-semibold">{formatCents(current.cardTipsCents)}</td>
                      <td className="py-1.5 text-right">—</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="text-[12px] text-slate-500 pt-1">
                Refund: {current.refundsCount} · −{formatCents(current.refundsCents)}
              </div>
            </div>
          }
          tableContent={
            <table className="w-full text-left border-collapse text-[13px] tabular-nums">
              <caption className="sr-only">Ringkasan metode pembayaran</caption>
              <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                <tr>
                  <th scope="col" className="py-2 px-3">Metode</th>
                  <th scope="col" className="py-2 px-3 text-right">Pembayaran</th>
                  <th scope="col" className="py-2 px-3 text-right">Nominal</th>
                  <th scope="col" className="py-2 px-3 text-right">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 px-3 font-medium">Kartu / QRIS (demo)</td>
                  <td className="py-2 px-3 text-right">{current.cardPaymentsCount}</td>
                  <td className="py-2 px-3 text-right font-semibold">{formatCents(current.cardPaymentsCents)}</td>
                  <td className="py-2 px-3 text-right">{cardPct}%</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">Tunai</td>
                  <td className="py-2 px-3 text-right">{current.cashPaymentsCount}</td>
                  <td className="py-2 px-3 text-right font-semibold">{formatCents(current.cashPaymentsCents)}</td>
                  <td className="py-2 px-3 text-right">{cashPct}%</td>
                </tr>
              </tbody>
            </table>
          }
        >
          <StackedBar
            height={32}
            title="Porsi metode pembayaran"
            desc={`Kartu ${cardPct}% dan Tunai ${cashPct}%.`}
            segments={[
              { label: 'Kartu', value: current.cardPaymentsCents, percent: cardPct, color: '#0F172A' },
              { label: 'Tunai', value: current.cashPaymentsCents, percent: cashPct, color: '#059669' },
            ]}
          />
        </ChartCard>

        {/* Top sellers (6 cols) */}
        <ChartCard
          className="lg:col-span-6"
          title="Menu Terlaris"
          summary={
            topSellers[0]
              ? `${topSellers[0].name} memimpin dengan ${topSellers[0].quantity} terjual (${formatCents(topSellers[0].netCents)}).`
              : 'Belum ada item terjual.'
          }
          isEmpty={current.checks === 0}
          headerExtra={
            <AnimatedTabs
              layoutId="reports-top-metric"
              value={topMetric}
              onChange={setTopMetric}
              options={[
                { id: 'qty', label: 'Porsi' },
                { id: 'rev', label: 'Omzet' },
              ]}
            />
          }
          tableContent={
            <table className="w-full text-left border-collapse text-[13px] tabular-nums">
              <caption className="sr-only">Daftar menu terlaris</caption>
              <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                <tr>
                  <th scope="col" className="py-2 px-3">Menu</th>
                  <th scope="col" className="py-2 px-3 text-right">Terjual</th>
                  <th scope="col" className="py-2 px-3 text-right">Omzet bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topSellers.map((it) => (
                  <tr key={it.menuItemId}>
                    <td className="py-2 px-3 font-medium text-slate-900">{it.name}</td>
                    <td className="py-2 px-3 text-right text-slate-600">{it.quantity}</td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900">{formatCents(it.netCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <HBarChart
            title="Menu Terlaris"
            desc="10 menu dengan penjualan tertinggi."
            rows={topSellers.map((it) => ({
              label: it.name,
              value: topMetric === 'qty' ? it.quantity : it.netCents,
              valueText: `${it.quantity} terjual · ${formatCents(it.netCents)}`,
            }))}
          />
        </ChartCard>

        {/* Category mix (6 cols) */}
        <ChartCard
          className="lg:col-span-6"
          title="Komposisi Kategori"
          summary="Pendapatan bersih di lima kategori menu Kopi Sudut."
          isEmpty={current.checks === 0}
          footerContent={
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                  <tr>
                    <th className="py-1.5">Kategori</th>
                    <th className="py-1.5 text-right">Porsi</th>
                    <th className="py-1.5 text-right">Omzet bersih</th>
                    <th className="py-1.5 text-right">Porsi %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {current.categoryMix.map((c) => (
                    <tr key={c.categoryId}>
                      <td className="py-1.5 font-medium text-slate-900 flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[c.categoryId] || '#059669' }}
                        />
                        <span>{c.categoryName}</span>
                      </td>
                      <td className="py-1.5 text-right text-slate-600">{c.itemsSold}</td>
                      <td className="py-1.5 text-right font-semibold text-slate-900">{formatCents(c.netCents)}</td>
                      <td className="py-1.5 text-right text-slate-600">{c.sharePercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
          tableContent={
            <table className="w-full text-left border-collapse text-[13px] tabular-nums">
              <caption className="sr-only">Komposisi kategori</caption>
              <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                <tr>
                  <th scope="col" className="py-2 px-3">Kategori</th>
                  <th scope="col" className="py-2 px-3 text-right">Item terjual</th>
                  <th scope="col" className="py-2 px-3 text-right">Omzet bersih</th>
                  <th scope="col" className="py-2 px-3 text-right">Porsi %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {current.categoryMix.map((c) => (
                  <tr key={c.categoryId}>
                    <td className="py-2 px-3 font-medium">{c.categoryName}</td>
                    <td className="py-2 px-3 text-right">{c.itemsSold}</td>
                    <td className="py-2 px-3 text-right font-semibold">{formatCents(c.netCents)}</td>
                    <td className="py-2 px-3 text-right">{c.sharePercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <StackedBar
            height={40}
            title="Komposisi kategori"
            desc="Porsi penjualan bersih berdasarkan kategori menu."
            segments={current.categoryMix.map((c) => ({
              label: c.categoryName,
              value: c.netCents,
              percent: c.sharePercent,
              color: CATEGORY_COLORS[c.categoryId] || '#059669',
            }))}
          />
        </ChartCard>

        {/* Daily net (12 cols, >= 2 days) */}
        {current.daysCount >= 2 && (
          <ChartCard
            className="lg:col-span-12"
            title="Penjualan Harian"
            summary={`Sepanjang ${current.daysCount} hari dalam rentang ini.`}
            isEmpty={current.checks === 0}
            tableContent={
              <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                <caption className="sr-only">Penjualan bersih harian</caption>
                <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                  <tr>
                    <th scope="col" className="py-2 px-3">Tanggal</th>
                    <th scope="col" className="py-2 px-3 text-right">Transaksi</th>
                    <th scope="col" className="py-2 px-3 text-right">Penjualan bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {current.dailyNet.map((d) => (
                    <tr key={d.dateKey}>
                      <td className="py-2 px-3 font-medium">{d.dateLabel}</td>
                      <td className="py-2 px-3 text-right">{d.checks}</td>
                      <td className="py-2 px-3 text-right font-semibold">{formatCents(d.netCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <LineChart
              height={220}
              title="Penjualan Harian"
              desc="Tren penjualan bersih harian."
              data={current.dailyNet.map((d) => ({
                label: formatMonthDay(d.dateKey),
                valueCents: d.netCents,
                checks: d.checks,
              }))}
            />
          </ChartCard>
        )}

        {/* Discounts, comps & voids (12 cols) */}
        <Card animateEntrance className="lg:col-span-12 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-semibold text-[17px] text-slate-900">
              Diskon, Komplimen & Pembatalan
            </h2>
            <p className="mt-0.5 text-[13px] text-slate-500">
              Potongan harga dari penjualan kotor serta item yang dibatalkan setelah dikirim ke dapur/bar.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px] tabular-nums min-w-[540px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Jenis</th>
                  <th className="py-2.5 px-3 text-right">Jumlah</th>
                  <th className="py-2.5 px-3 text-right">Nominal</th>
                  <th className="py-2.5 px-3 text-right">% dari kotor</th>
                  <th className="py-2.5 px-3 w-[140px]">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {discountRows.map((row) => {
                  const pct =
                    current.grossCents > 0
                      ? ((row.amount * 100) / current.grossCents).toFixed(1)
                      : '0.0';
                  const barW =
                    current.grossCents > 0
                      ? Math.min(100, Math.round((row.amount / Math.max(1, current.discountsTotalCents + current.voidsCents)) * 100))
                      : 0;
                  return (
                    <tr key={row.label} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-medium text-slate-900">{row.label}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{row.count}</td>
                      <td className={`py-2.5 px-3 text-right font-semibold ${row.isDanger ? 'text-rose-600' : 'text-slate-900'}`}>
                        {formatCents(row.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500">{pct}%</td>
                      <td className="py-2.5 px-3">
                        <div className="w-[120px] h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.isDanger ? 'bg-rose-600' : 'bg-emerald-600'}`}
                            style={{ width: `${barW}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                Alasan komplimen
              </div>
              {current.compReasons.length === 0 ? (
                <p className="p-3.5 text-[13px] text-slate-500">Tidak ada komplimen dalam rentang ini.</p>
              ) : (
                <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                  <tbody className="divide-y divide-slate-100">
                    {current.compReasons.map((r) => (
                      <tr key={r.reason}>
                        <td className="py-2 px-3.5 font-medium text-slate-900">{r.reason}</td>
                        <td className="py-2 px-3 text-right text-slate-500">{r.count}</td>
                        <td className="py-2 px-3.5 text-right font-semibold text-rose-600">
                          {formatCents(r.amountCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-[12px] font-semibold text-slate-600">
                Alasan pembatalan
              </div>
              {current.voidReasons.length === 0 ? (
                <p className="p-3.5 text-[13px] text-slate-500">Tidak ada pembatalan dalam rentang ini.</p>
              ) : (
                <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                  <tbody className="divide-y divide-slate-100">
                    {current.voidReasons.map((r) => (
                      <tr key={r.reason}>
                        <td className="py-2 px-3.5 font-medium text-slate-900">{r.reason}</td>
                        <td className="py-2 px-3 text-right text-slate-500">{r.count}</td>
                        <td className="py-2 px-3.5 text-right font-semibold text-rose-600">
                          {formatCents(r.amountCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </Card>
      </div>

      <ZReportModal
        open={zOpen}
        initialDateKey={initialZOpen ? today : null}
        allOrders={allOrders}
        openOrders={openOrdersToday}
        shifts={shifts}
        menuItems={menuItems}
        categories={categories}
        settings={settings}
        onClose={() => setZOpen(false)}
      />
    </AnimatedPage>
  );
}
