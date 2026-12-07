import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgePercent,
  Boxes,
  CalendarClock,
  ChartColumn,
  CheckCheck,
  ChefHat,
  ChevronRight,
  Clock,
  Grid2x2,
  ListOrdered,
  ReceiptText,
  Settings,
  Split,
  SquareAsterisk,
  Undo2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ActiveNav,
  Category,
  MenuItem,
  Order,
  RestaurantSettings,
  Shift,
} from '../../types';
import { getLandingStats } from '../../lib/landingStats';
import { buildZReport } from '../../lib/reports';
import { formatHourLabel } from '../../lib/time';
import { formatCents } from '../../lib/totals';
import { DishImage, StationChip } from '../DishImage';
import { BarChart } from '../reports/BarChart';
import { ChartCard } from '../reports/ChartCard';
import { ZReportBody } from '../reports/ZReportBody';
import { KdsTicketCard } from '../kitchen/KdsTicketCard';
import { LandingDemo } from './LandingDemo';
import { KdsTicket } from '../../lib/kds';
import { Badge, Button, Card } from '../ui';

interface LandingProps {
  orderHistory: Order[];
  orders: Order[];
  menuItems: MenuItem[];
  categories: Category[];
  shifts: Shift[];
  settings: RestaurantSettings;
  onNavigate: (nav: ActiveNav) => void;
}

const INDEX_ITEMS: Array<{
  nav: ActiveNav;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { nav: 'register', label: 'Kasir', desc: 'Kartu foto menu, varian, tahan pesanan, dan bayar terpisah.', icon: SquareAsterisk },
  { nav: 'orders', label: 'Pesanan', desc: 'Semua transaksi, linimasa pesanan, pengembalian dana, dan struk.', icon: ReceiptText },
  { nav: 'kitchen', label: 'Layar Dapur', desc: 'Tiket per stasiun, pengatur waktu, selesai, panggil ulang, rekap.', icon: ChefHat },
  { nav: 'tables', label: 'Meja', desc: 'Denah meja, dudukkan tamu, pindah meja, dan bersihkan.', icon: Grid2x2 },
  { nav: 'reservations', label: 'Reservasi', desc: 'Linimasa harian dan daftar tunggu dengan estimasi waktu.', icon: CalendarClock },
  { nav: 'menu', label: 'Menu', desc: 'Daftar sajian, harga Rupiah, varian rasa, foto, dan status habis.', icon: UtensilsCrossed },
  { nav: 'inventory', label: 'Inventori', desc: 'Stok porsi tersedia, batas par, otomatis habis, riwayat stok.', icon: Boxes },
  { nav: 'discounts', label: 'Diskon', desc: 'Jam Ngopi, kupon promo, dan kompensasi dengan PIN manajer.', icon: BadgePercent },
  { nav: 'customers', label: 'Pelanggan', desc: 'Catatan preferensi tamu, jumlah kunjungan, dan total belanja.', icon: Users },
  { nav: 'reports', label: 'Laporan', desc: 'Penjualan per jam, menu terlaris, metode bayar, laporan Z.', icon: ChartColumn },
  { nav: 'shifts', label: 'Shift', desc: 'Modal laci kas, kas masuk/keluar, dan selisih tutup shift.', icon: Clock },
  { nav: 'settings', label: 'Pengaturan', desc: 'Pajak PB1, biaya layanan, info struk, staf, dan data aplikasi.', icon: Settings },
];

function LandingPhoto({
  src,
  srcSet,
  alt,
  aspectClass,
  sizes,
  width,
  height,
  className = '',
}: {
  src: string;
  srcSet?: string;
  alt: string;
  aspectClass: string;
  sizes: string;
  width: number;
  height: number;
  className?: string;
}) {
  const [errored, setErrored] = useState(false);
  return (
    <div className={`bg-slate-100 border border-slate-200 rounded-2xl overflow-hidden shadow-xs ${aspectClass} ${className}`}>
      {!errored ? (
        <img
          src={src}
          srcSet={srcSet}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          loading="lazy"
          decoding="async"
          onError={() => setErrored(true)}
          className="w-full h-full object-cover block"
          style={{ objectPosition: '50% 50%' }}
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="w-full h-full flex items-center justify-center p-6 text-center"
        >
          <span className="font-serif italic text-[16px] text-slate-500">{alt}</span>
        </div>
      )}
    </div>
  );
}

export function Landing({
  orderHistory,
  orders,
  menuItems,
  categories,
  shifts,
  settings,
  onNavigate,
}: LandingProps) {
  const shouldReduceMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [tickSec, setTickSec] = useState(0);
  const salesCardRef = useRef<HTMLDivElement>(null);
  const [salesCardHeight, setSalesCardHeight] = useState<number>(0);

  useEffect(() => {
    const el = salesCardRef.current;
    if (!el) return;

    const update = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) setSalesCardHeight(h);
    };

    update();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [orderHistory.length]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setTickSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [shouldReduceMotion]);

  const stats = useMemo(
    () =>
      getLandingStats(
        orderHistory,
        orders,
        menuItems,
        categories,
        shifts,
        settings
      ),
    [orderHistory, orders, menuItems, categories, shifts, settings]
  );

  const yesterdayZReport = useMemo(
    () =>
      buildZReport(
        stats.yesterdayZ.dateKey,
        [...orderHistory, ...orders],
        shifts,
        menuItems,
        categories,
        settings
      ),
    [stats.yesterdayZ.dateKey, orderHistory, orders, shifts, menuItems, categories, settings]
  );

  const menuMap = useMemo(
    () => new Map(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  const wallTiles = useMemo(
    () =>
      ['item-20', 'item-2', 'item-28', 'item-29', 'item-10', 'item-12']
        .map((id) => menuMap.get(id))
        .filter((m): m is MenuItem => Boolean(m)),
    [menuMap]
  );

  const kdsNow = useMemo(() => new Date(), []);
  const previewTickets: KdsTicket[] = useMemo(() => {
    const mkTime = (baseSec: number) =>
      new Date(kdsNow.getTime() - (baseSec + (shouldReduceMotion ? 0 : tickSec)) * 1000).toISOString();
    return [
      {
        id: 'prev-1',
        orderId: 'p1',
        orderNumber: 'KS-1041',
        orderType: 'dine_in',
        tableNumber: 2,
        guestCount: 2,
        operatorInitials: 'RW',
        station: 'bar',
        sentAt: mkTime(3 * 60 + 12),
        prepNote: '',
        active: true,
        latestBumpedAt: null,
        lines: [
          {
            id: 'pl-1',
            menuItemId: 'item-2',
            nameSnapshot: 'Matcha Latte',
            basePriceCentsSnapshot: 3000000,
            quantity: 1,
            selectedModifiers: [],
            unitPriceCentsSnapshot: 3000000,
            lineTotalCents: 3000000,
            station: 'bar',
            addedAt: mkTime(200),
            sent: true,
            sentAt: mkTime(192),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
          {
            id: 'pl-2',
            menuItemId: 'item-22',
            nameSnapshot: 'Caffè Latte',
            basePriceCentsSnapshot: 2800000,
            quantity: 1,
            selectedModifiers: [],
            unitPriceCentsSnapshot: 2800000,
            lineTotalCents: 2800000,
            station: 'bar',
            addedAt: mkTime(200),
            sent: true,
            sentAt: mkTime(192),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
        ],
      },
      {
        id: 'prev-2',
        orderId: 'p2',
        orderNumber: 'KS-1040',
        orderType: 'dine_in',
        tableNumber: 12,
        guestCount: 3,
        operatorInitials: 'BP',
        station: 'grill',
        sentAt: mkTime(9 * 60 + 41),
        prepNote: '',
        active: true,
        latestBumpedAt: null,
        lines: [
          {
            id: 'pl-3',
            menuItemId: 'item-12',
            nameSnapshot: 'Nasi Goreng Kampung Spesial',
            basePriceCentsSnapshot: 3800000,
            quantity: 1,
            selectedModifiers: [],
            unitPriceCentsSnapshot: 3800000,
            lineTotalCents: 3800000,
            station: 'grill',
            addedAt: mkTime(600),
            sent: true,
            sentAt: mkTime(581),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
          {
            id: 'pl-4',
            menuItemId: 'item-16',
            nameSnapshot: 'Roti Bakar Cokelat Keju',
            basePriceCentsSnapshot: 2500000,
            quantity: 1,
            selectedModifiers: [],
            unitPriceCentsSnapshot: 2500000,
            lineTotalCents: 2500000,
            station: 'grill',
            addedAt: mkTime(600),
            sent: true,
            sentAt: mkTime(581),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
        ],
      },
      {
        id: 'prev-3',
        orderId: 'p3',
        orderNumber: 'KS-1039',
        orderType: 'dine_in',
        tableNumber: 6,
        guestCount: 4,
        operatorInitials: 'DK',
        station: 'grill',
        sentAt: mkTime(16 * 60 + 5),
        prepNote: '',
        active: true,
        latestBumpedAt: null,
        lines: [
          {
            id: 'pl-5',
            menuItemId: 'item-10',
            nameSnapshot: 'Kopi Sudut Smash Burger',
            basePriceCentsSnapshot: 5200000,
            quantity: 2,
            selectedModifiers: [
              { groupId: 'mod-level-pedas', groupName: 'Level Sambal', optionId: 'opt-sedang', optionName: 'Sedang', priceDeltaCents: 0 },
            ],
            unitPriceCentsSnapshot: 5200000,
            lineTotalCents: 10400000,
            station: 'grill',
            addedAt: mkTime(990),
            sent: true,
            sentAt: mkTime(965),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
          {
            id: 'pl-6',
            menuItemId: 'item-11',
            nameSnapshot: 'Chicken Katsu Rice Bowl',
            basePriceCentsSnapshot: 4200000,
            quantity: 1,
            selectedModifiers: [],
            unitPriceCentsSnapshot: 4200000,
            lineTotalCents: 4200000,
            station: 'grill',
            addedAt: mkTime(990),
            sent: true,
            sentAt: mkTime(965),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
          {
            id: 'pl-7',
            menuItemId: 'item-15',
            nameSnapshot: 'Kentang Goreng Bawang Putih',
            basePriceCentsSnapshot: 2600000,
            quantity: 1,
            selectedModifiers: [],
            unitPriceCentsSnapshot: 2600000,
            lineTotalCents: 2600000,
            station: 'fry',
            addedAt: mkTime(990),
            sent: true,
            sentAt: mkTime(965),
            bumpedAt: null,
            voided: false,
            voidReason: null,
            voidedAt: null,
            lineNote: '',
            lineDiscountType: 'none',
            lineDiscountKind: null,
            lineDiscountValue: 0,
            lineDiscountLabel: null,
            lineDiscountRuleId: null,
            lineDiscountCents: 0,
            compReason: null,
            approvedBy: null,
          },
        ],
      },
    ];
  }, [kdsNow, shouldReduceMotion, tickSec]);

  const scrollToSection = (sectionId: string, headingId?: string) => {
    const sec = document.getElementById(sectionId);
    if (sec) {
      sec.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
      if (headingId) {
        window.setTimeout(() => {
          document.getElementById(headingId)?.focus({ preventScroll: true });
        }, 300);
      }
    }
  };

  const sectionPad = 'py-12 md:py-16 lg:py-[72px] xl:py-24 px-5 md:px-6 lg:px-8 xl:px-10';
  const containerCls = 'max-w-[1200px] mx-auto';
  const h2Cls =
    'font-serif font-semibold text-[28px] leading-[32px] md:text-[32px] md:leading-[36px] lg:text-[40px] lg:leading-[44px] tracking-[-0.015em] text-slate-900';

  const nextOrdStr = `${settings.receiptPrefix}${settings.nextReceiptNumber}`;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-slate-900 focus:text-white focus:font-semibold"
      >
        Lewati ke konten utama
      </a>

      {/* Sticky Top Bar */}
      <header
        className={`sticky top-0 z-30 h-16 px-5 md:px-6 lg:px-8 xl:px-10 transition-colors bg-white/90 backdrop-blur-md ${
          scrolled ? 'border-b border-slate-200' : 'border-b border-transparent'
        }`}
      >
        <div className="max-w-[1200px] mx-auto h-full flex items-center justify-between gap-4">
          <a
            href="#/"
            className="inline-flex items-center gap-2 font-serif font-bold text-[22px] text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 focus-visible:ring-offset-2 rounded"
          >
            <span>Kopi Sudut</span>
          </a>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Bagian halaman">
            {[
              { label: 'Kasir', sec: 'register-preview', h: 'view-title' },
              { label: 'Dapur', sec: 'kitchen-preview', h: 'kitchen-h2' },
              { label: 'Laporan', sec: 'reports-preview', h: 'reports-h2' },
              { label: 'Fitur Lengkap', sec: 'included', h: 'included-h2' },
            ].map((link) => (
              <button
                key={link.sec}
                type="button"
                onClick={() => scrollToSection(link.sec, link.h)}
                className="h-11 font-sans font-medium text-[14px] text-slate-700 hover:text-slate-900 hover:underline decoration-slate-900 decoration-2 underline-offset-[6px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded"
              >
                {link.label}
              </button>
            ))}
          </nav>

          <Button size="default" onClick={() => onNavigate('register')}>
            <span>Buka Kasir</span>
            <ArrowRight className="w-[17px] h-[17px]" />
          </Button>
        </div>
      </header>

      <main id="landing-main">
        {/* Hero */}
        <section id="register-preview" className={sectionPad}>
          <div className={`${containerCls} grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-start`}>
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5"
            >
              <Badge variant="secondary" className="mb-3">
                Sistem Kasir Kedai Kopi Indonesia
              </Badge>
              <h1
                id="view-title"
                tabIndex={-1}
                className="font-serif font-semibold text-[36px] leading-[40px] md:text-[44px] md:leading-[48px] lg:text-[48px] lg:leading-[52px] xl:text-[60px] xl:leading-[62px] tracking-[-0.02em] text-slate-900 focus:outline-none"
              >
                <span className="block">Catat cepat.</span>
                <span className="block">Sajikan hangat.</span>
                <span className="block">Tutup hari rapi.</span>
              </h1>
              <p className="mt-5 text-[17px] leading-[27px] text-slate-600 max-w-[44ch]">
                Sistem kasir kedai kopi yang langsung jalan di perangkat Anda. Lengkap dengan menu foto, layar dapur &amp; bar, reservasi, kontrol stok otomatis, promo Jam Ngopi, hingga Laporan Z dalam Rupiah.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={() => onNavigate('register')}>
                  <span>Buka Kasir</span>
                  <ArrowRight className="w-[18px] h-[18px]" />
                </Button>

                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => scrollToSection('kitchen-preview', 'kitchen-h2')}
                >
                  <ChefHat className="w-[18px] h-[18px]" />
                  <span>Lihat Layar Dapur</span>
                </Button>
              </div>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-7"
            >
              <LandingDemo
                menuItems={menuItems}
                settings={settings}
                nextOrderNumber={nextOrdStr}
              />
            </motion.div>
          </div>
        </section>

        {/* Service flow rail */}
        <section className={`${sectionPad} border-t border-slate-200 bg-slate-50/60`}>
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={containerCls}
          >
            <h2 className={`mt-3 ${h2Cls} max-w-[20ch]`}>
              Dari meja tunggu hingga laporan tutup hari
            </h2>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-6 lg:grid-cols-5 gap-6 lg:gap-4 relative">
              {[
                {
                  num: '01',
                  label: 'Dudukkan',
                  copy: 'Catat reservasi, estimasi tunggu, lalu dudukkan tamu langsung ke pesanan baru.',
                  span: 'md:col-span-2 lg:col-span-1',
                  fragment: (
                    <Card className="p-2.5 text-[12px] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[13px] text-slate-900 tabular-nums">19:30</span>
                        <Badge variant="warning">Tiba</Badge>
                      </div>
                      <div className="font-semibold text-[14px] text-slate-900">Nadia Kusuma</div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" /> 4
                        </span>
                        <span>· Meja 6</span>
                      </div>
                    </Card>
                  ),
                },
                {
                  num: '02',
                  label: 'Catat',
                  copy: 'Menu foto, pilihan rasa & tingkat gula, catatan barista, serta promo Jam Ngopi otomatis.',
                  span: 'md:col-span-2 lg:col-span-1',
                  fragment: (
                    <Card className="p-2.5 text-[12px] space-y-1 tabular-nums">
                      <div className="flex justify-between gap-2 font-medium text-slate-900">
                        <span className="truncate">1 × Es Kopi Susu Gula Aren</span>
                        <span className="shrink-0">Rp 24.000</span>
                      </div>
                      <div className="flex justify-between gap-2 text-emerald-700 font-semibold text-[11px]">
                        <span>Jam Ngopi 20%</span>
                        <span>−Rp 4.800</span>
                      </div>
                    </Card>
                  ),
                },
                {
                  num: '03',
                  label: 'Teruskan',
                  copy: 'Tiket terkirim ke Bar Kopi, Minuman Dingin, Pastry, Camilan & Dapur dengan timer otomatis.',
                  span: 'md:col-span-2 lg:col-span-1',
                  fragment: (
                    <Card className="bg-amber-50/70 border-amber-200 overflow-hidden relative px-3 py-2.5 pl-4 flex items-center justify-between">
                      <span className="absolute left-0 top-0 bottom-0 w-1 bg-amber-600" />
                      <span className="font-semibold text-[13px] text-slate-900">Dapur · Meja 12</span>
                      <span className="font-bold text-[15px] text-amber-800 tabular-nums">09:41</span>
                    </Card>
                  ),
                },
                {
                  num: '04',
                  label: 'Bayar',
                  copy: 'Bayar terpisah (tunai & kartu/QRIS), hitung kembalian, kupon promo, hingga kompensasi PIN manajer.',
                  span: 'md:col-span-3 lg:col-span-1',
                  fragment: (
                    <Card className="p-2.5 text-[12px] space-y-1 tabular-nums">
                      <div className="flex justify-between text-slate-900">
                        <span>Kartu / QRIS</span>
                        <span>Rp 115.500</span>
                      </div>
                      <div className="flex justify-between text-slate-900">
                        <span>Tunai</span>
                        <span>Rp 150.000</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-slate-200 font-semibold text-slate-600">
                        <span>Kembalian</span>
                        <span>Rp 34.500</span>
                      </div>
                    </Card>
                  ),
                },
                {
                  num: '05',
                  label: 'Tutup Hari',
                  copy: 'Rekap per jam, per menu, metode bayar, serta Laporan Z siap cetak saat hitung kas.',
                  span: 'md:col-span-3 lg:col-span-1',
                  fragment: (
                    <Card className="p-2.5 text-[12px] space-y-1 tabular-nums">
                      <div className="text-[11px] font-bold tracking-[0.08em] uppercase pb-1 border-b border-dashed border-slate-200">
                        LAPORAN Z · {stats.yesterdayZ.dateLabel}
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Penjualan bersih</span>
                        <span className="font-semibold shrink-0">{formatCents(stats.yesterdayZ.netCents)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Transaksi</span>
                        <span>{stats.yesterdayZ.checks}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Tamu</span>
                        <span>{stats.yesterdayZ.covers}</span>
                      </div>
                    </Card>
                  ),
                },
              ].map((step, i) => (
                <div
                  key={step.num}
                  className={`${step.span} ${
                    i > 0 ? 'lg:border-l lg:border-slate-200 lg:pl-4' : ''
                  } flex flex-col`}
                >
                  <div className="font-sans font-semibold text-[13px] text-slate-500 tabular-nums">
                    {step.num}
                  </div>
                  <h3 className="mt-1 font-serif font-semibold text-[22px] text-slate-900">
                    {step.label}
                  </h3>
                  <p className="mt-1.5 text-[15px] leading-[22px] text-slate-600 max-w-[34ch]">
                    {step.copy}
                  </p>
                  <div className="mt-4">{step.fragment}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* Menu wall */}
        <section className={`${sectionPad} border-t border-slate-200`}>
          <div className={containerCls}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
              <div className="lg:col-span-7">
                <LandingPhoto
                  src="/images/landing/landing-pass.jpg"
                  srcSet="/images/landing/landing-pass-800.jpg 800w, /images/landing/landing-pass.jpg 1376w"
                  alt="Lima sajian khas Kopi Sudut tertata di meja saji: kopi susu, minuman dingin, roti bakar, kentang goreng, dan hidangan hangat tampak atas."
                  aspectClass="aspect-[4/3] md:aspect-[16/9]"
                  sizes="(min-width: 1024px) 680px, 100vw"
                  width={1376}
                  height={768}
                />
              </div>

              <div className="lg:col-span-5">
                <h2 className={`mt-3 ${h2Cls} max-w-[16ch]`}>
                  Tiga puluh menu kedai kopi, lengkap dengan foto
                </h2>
                <p className="mt-3 text-[16px] leading-[24px] text-slate-600">
                  Mulai dari Es Kopi Susu Gula Aren, V60, Matcha Latte, Roti Bakar, hingga Nasi Goreng Spesial siap dipilih kasir dalam sekali ketuk. Tambah menu baru kapan saja dan pilih fotonya dari galeri bawaan.
                </p>
              </div>
            </div>

            {/* Row B: 6 photo tiles */}
            <div className="mt-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {wallTiles.map((item, idx) => (
                <Card
                  key={item.id}
                  interactive
                  className={`${idx >= 4 ? 'hidden sm:flex' : 'flex'} flex-col overflow-hidden relative`}
                >
                  <div className="relative">
                    <StationChip station={item.station} />
                    <DishImage
                      item={item}
                      variant="tile"
                      sizes="200px"
                      className="w-full aspect-[3/2]"
                    />
                  </div>
                  <div className="p-2.5">
                    <div className="font-serif font-semibold text-[15px] leading-[19px] text-slate-900 line-clamp-2 min-h-[38px]">
                      {item.name}
                    </div>
                    <div className="mt-1.5 font-bold text-[15px] text-slate-900 tabular-nums">
                      {formatCents(item.priceCents)}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Kitchen band */}
        <section id="kitchen-preview" className={`${sectionPad} bg-slate-50 border-y border-slate-200`}>
          <div className={`${containerCls} grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-start`}>
            <div className="lg:col-span-5">
              <h2 id="kitchen-h2" tabIndex={-1} className={`mt-3 ${h2Cls} max-w-[15ch] focus:outline-none`}>
                Layar dapur dan bar yang menjaga ritme saji
              </h2>
              <p className="mt-3 text-[16px] leading-[24px] text-slate-600">
                Pesanan langsung diteruskan ke stasiun yang tepat. Setiap tiket menghitung waktu sejak dikirim dan berubah warna di menit ke-8 dan ke-15, bisa disesuaikan di Pengaturan.
              </p>

              <dl className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-x-5 gap-y-5">
                {[
                  { icon: Split, dt: 'Arahkan Stasiun', dd: 'Bar Kopi, Minuman Dingin, Pastry, Camilan, dan Dapur melihat antrean masing-masing.' },
                  { icon: CheckCheck, dt: 'Selesaikan', dd: 'Ketuk item saat selesai dibuat, atau tandai seluruh tiket selesai sekaligus.' },
                  { icon: Undo2, dt: 'Panggil Ulang', dd: 'Kembalikan tiket ke antrean aktif jika tidak sengaja tertutup.' },
                  { icon: ListOrdered, dt: 'Rekap Masak', dd: 'Total jumlah setiap minuman dan makanan yang masih harus disiapkan.' },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.dt}>
                      <dt className="font-sans font-semibold text-[15px] text-slate-900 flex items-center gap-2">
                        <Icon className="w-[18px] h-[18px] text-slate-900" />
                        <span>{f.dt}</span>
                      </dt>
                      <dd className="mt-1 text-[14px] leading-[21px] text-slate-600">{f.dd}</dd>
                    </div>
                  );
                })}
              </dl>

              <Button
                variant="outline"
                onClick={() => onNavigate('kitchen')}
                className="mt-6"
              >
                Buka Layar Dapur
              </Button>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start" aria-hidden="true">
              {previewTickets.map((t, idx) => (
                <div
                  key={t.id}
                  className={
                    idx === 0
                      ? 'hidden xl:block'
                      : idx === 1
                      ? 'hidden md:block'
                      : 'block'
                  }
                >
                  <KdsTicketCard
                    ticket={t}
                    now={kdsNow}
                    settings={settings}
                    interactive={false}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Reports band */}
        <section id="reports-preview" className={sectionPad}>
          <div className={containerCls}>
            <h2 id="reports-h2" tabIndex={-1} className={`mt-3 ${h2Cls} max-w-[20ch] focus:outline-none`}>
              Tutup malam dengan laporan kas yang akurat
            </h2>
            <p className="mt-3 text-[16px] leading-[24px] text-slate-600 max-w-[60ch]">
              Riwayat transaksi empat belas hari sudah siap pakai sehingga grafik terisi sejak awal. Setiap angka ditarik langsung dari pesanan lunas yang bisa dicek kembali di menu Pesanan.
            </p>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div ref={salesCardRef} className="lg:col-span-7">
                {orderHistory.length > 0 && (
                  <ChartCard
                    title="Penjualan per jam, 7 hari terakhir"
                    summary="Rata-rata penjualan bersih per jam, 7 hari terakhir."
                    tableContent={
                      <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                        <caption className="sr-only">Rata-rata penjualan bersih per jam, 7 hari terakhir</caption>
                        <thead className="bg-slate-50 border-b border-slate-200 text-[12px] text-slate-500">
                          <tr>
                            <th scope="col" className="py-2 px-3">Jam</th>
                            <th scope="col" className="py-2 px-3 text-right">Rata-rata bersih / hari</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {stats.hourly7.slice(0, 12).map((h) => (
                            <tr key={h.hour}>
                              <td className="py-2 px-3 font-medium text-slate-900">{formatHourLabel(h.hour)}</td>
                              <td className="py-2 px-3 text-right font-semibold text-slate-900">{formatCents(h.avgNetCents)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    }
                  >
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 pb-4 mb-4 border-b border-slate-200">
                      <div>
                        <div className="text-[12px] text-slate-500">Penjualan bersih 7 hari</div>
                        <div className="font-bold text-[18px] text-slate-900 tabular-nums">{formatCents(stats.last7NetCents)}</div>
                      </div>
                      <div>
                        <div className="text-[12px] text-slate-500">Jumlah tamu</div>
                        <div className="font-bold text-[18px] text-slate-900 tabular-nums">{stats.last7Covers}</div>
                      </div>
                      <div>
                        <div className="text-[12px] text-slate-500">Rata-rata transaksi</div>
                        <div className="font-bold text-[18px] text-slate-900 tabular-nums">{formatCents(stats.last7AvgCheckCents)}</div>
                      </div>
                      <div>
                        <div className="text-[12px] text-slate-500">Jam tersibuk</div>
                        <div className="font-bold text-[18px] text-slate-900 tabular-nums">{stats.busiestHourLabel}</div>
                      </div>
                    </div>

                    <BarChart
                      height={220}
                      title="Rata-rata penjualan bersih per jam"
                      desc="Rata-rata penjualan bersih per jam selama 7 hari terakhir."
                      data={stats.hourly7.slice(0, 12).map((h) => ({
                        label: formatHourLabel(h.hour),
                        valueCents: h.avgNetCents,
                        tooltipTitle: formatHourLabel(h.hour),
                        checks: h.checks,
                      }))}
                    />
                  </ChartCard>
                )}
              </div>

              <div className="lg:col-span-5 flex flex-col items-center lg:items-start">
                <Card
                  className="w-full max-w-[360px] rounded-xl overflow-hidden bg-white [&>.print-root]:min-h-full"
                  style={{
                    ...(salesCardHeight > 0 ? { height: `${salesCardHeight}px` } : {}),
                    maskImage: 'linear-gradient(to bottom, black 70%, transparent)',
                    WebkitMaskImage: 'linear-gradient(to bottom, black 70%, transparent)',
                  }}
                >
                  <ZReportBody data={yesterdayZReport} settings={settings} compact />
                </Card>
                <a
                  href="#/reports?z=today"
                  className="mt-3 h-11 inline-flex items-center text-[14px] font-semibold text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded"
                >
                  Buka Laporan Z hari ini
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Everything included */}
        <section id="included" className={`${sectionPad} border-t border-slate-200`}>
          <div className={`${containerCls} grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-start`}>
            <div className="hidden lg:block lg:col-span-4">
              <LandingPhoto
                src="/images/landing/landing-end-of-night.jpg"
                srcSet="/images/landing/landing-end-of-night-480.jpg 480w, /images/landing/landing-end-of-night.jpg 840w"
                alt="Penutup malam di Kopi Sudut: brownies panggang, burnt cheesecake, tart lemon, espreso, dan kopi tubruk tampak atas."
                aspectClass="aspect-[3/4]"
                sizes="380px"
                width={840}
                height={1120}
              />
            </div>

            <div className="lg:col-span-8">
              <h2 id="included-h2" tabIndex={-1} className={`mt-3 ${h2Cls} focus:outline-none`}>
                Dua belas layar dalam satu kedai kopi
              </h2>
              <p className="mt-3 text-[16px] leading-[24px] text-slate-600">
                Semua layar terhubung ke pesanan, meja, menu, dan stok yang sama sehingga setiap perubahan langsung sinkron di seluruh bagian.
              </p>

              <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 border-t border-slate-200">
                {INDEX_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.nav}
                      href={`#/${item.nav}`}
                      className="min-h-[64px] py-3 px-3 border-b border-slate-200 flex items-center gap-3 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900/20"
                    >
                      <span className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                        <Icon className="w-[18px] h-[18px] text-slate-900" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="font-sans font-semibold text-[15px] text-slate-900">
                          {item.label}
                        </div>
                        <div className="text-[13px] text-slate-500 lg:truncate">
                          {item.desc}
                        </div>
                      </div>
                      <ChevronRight className="w-[18px] h-[18px] text-slate-400 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className={`${sectionPad} bg-slate-50 border-t border-slate-200`}>
          <div className={`${containerCls} grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center`}>
            <div className="lg:col-span-6">
              <LandingPhoto
                src="/images/landing/landing-table-spread.jpg"
                srcSet="/images/landing/landing-table-spread-700.jpg 700w, /images/landing/landing-table-spread.jpg 1200w"
                alt="Meja kebersamaan untuk empat tamu di Kopi Sudut: roti bakar, camilan renyah, minuman dingin, dan sajian kopi tampak atas."
                aspectClass="aspect-[3/2]"
                sizes="(min-width: 1024px) 580px, 100vw"
                width={1200}
                height={800}
              />
            </div>
            <div className="lg:col-span-6">
              <h2 className={`${h2Cls} max-w-[16ch]`}>
                Kopi Sudut siap melayani. Ambil pesanan pertama.
              </h2>
              <p className="mt-3 text-[16px] leading-[24px] text-slate-600 max-w-[44ch]">
                Meja 3 sudah terisi dengan Es Kopi Susu Gula Aren dan Roti Bakar Cokelat Keju. Buka kasir sekarang untuk menyelesaikan pesanannya.
              </p>
              <Button
                size="lg"
                onClick={() => onNavigate('register')}
                className="mt-6"
              >
                <span>Buka Kasir</span>
                <ArrowRight className="w-[18px] h-[18px]" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 px-5 md:px-6 lg:px-8 xl:px-10">
        <div className="max-w-[1200px] mx-auto text-[13px] text-slate-500 space-y-1">
          <p>
            Berjalan penuh secara lokal di perangkat Anda. Pesanan, menu, inventori, dan pengaturan tersimpan di localStorage tanpa mengirim data keluar.
          </p>
          <p>
            Kopi Sudut adalah profil contoh untuk aplikasi kasir kedai kopi. Seluruh nama tamu, staf, dan angka transaksi merupakan data simulasi.
          </p>
        </div>
      </footer>
    </div>
  );
}
