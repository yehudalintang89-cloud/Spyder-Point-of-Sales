import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ActiveNav, Operator, Shift } from '../types';
import { useNow } from '../hooks/useNow';
import { formatClock } from '../lib/time';
import { Badge, Button, Sheet } from './ui';
import {
  BadgePercent,
  Boxes,
  CalendarClock,
  ChartColumn,
  ChefHat,
  ChevronDown,
  Clock,
  Grid2x2,
  LayoutGrid,
  Menu as HamburgerIcon,
  ReceiptText,
  Settings as SettingsIcon,
  SquareAsterisk,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';

interface NavigationProps {
  activeNav: ActiveNav;
  onSelectNav: (nav: ActiveNav) => void;
  restaurantName?: string;
  operators: Operator[];
  activeOperator: Operator;
  onSelectOperator: (operatorId: string) => void;
  currentShift: Shift | undefined;
  openOrdersCount?: number;
  activeTicketsCount?: number;
  waitlistCount?: number;
  inventoryAlertCount?: number;
  happyHourLive?: boolean;
  children?: React.ReactNode;
}

interface NavItemDef {
  id: ActiveNav;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: 'Layanan',
    items: [
      { id: 'register', label: 'Kasir', icon: SquareAsterisk },
      { id: 'orders', label: 'Pesanan', icon: ReceiptText },
      { id: 'kitchen', label: 'Bar & Dapur', icon: ChefHat },
      { id: 'tables', label: 'Meja', icon: Grid2x2 },
      { id: 'reservations', label: 'Reservasi', icon: CalendarClock },
    ],
  },
  {
    title: 'Operasional',
    items: [
      { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
      { id: 'inventory', label: 'Stok', icon: Boxes },
      { id: 'discounts', label: 'Diskon', icon: BadgePercent },
      { id: 'customers', label: 'Pelanggan', icon: Users },
    ],
  },
  {
    title: 'Manajemen',
    items: [
      { id: 'reports', label: 'Laporan', icon: ChartColumn },
      { id: 'shifts', label: 'Shift', icon: Clock },
      { id: 'settings', label: 'Pengaturan', icon: SettingsIcon },
    ],
  },
];

const ROLE_LABELS: Record<Operator['role'], string> = {
  manager: 'Manajer',
  server: 'Barista / Pramusaji',
  cashier: 'Kasir',
};

export function Navigation({
  activeNav,
  onSelectNav,
  restaurantName = 'Kopi Sudut',
  operators,
  activeOperator,
  onSelectOperator,
  currentShift,
  openOrdersCount = 0,
  activeTicketsCount = 0,
  waitlistCount = 0,
  inventoryAlertCount = 0,
  happyHourLive = false,
  children,
}: NavigationProps) {
  const shouldReduceMotion = useReducedMotion();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [operatorDropdownOpen, setOperatorDropdownOpen] = useState(false);
  const now = useNow(30000);

  const currentDateFormatted = now.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleNavClick = (nav: ActiveNav) => {
    onSelectNav(nav);
    setMobileDrawerOpen(false);
  };

  const getBadge = (id: ActiveNav) => {
    if (id === 'orders' && openOrdersCount > 0) {
      return {
        count: openOrdersCount,
        aria: `${openOrdersCount} pesanan aktif`,
        cls: 'bg-slate-900 text-white',
        selectedCls: 'bg-white/20 text-white',
        dotCls: 'bg-slate-900',
      };
    }
    if (id === 'kitchen' && activeTicketsCount > 0) {
      return {
        count: activeTicketsCount,
        aria: `${activeTicketsCount} tiket aktif`,
        cls: 'bg-slate-900 text-white',
        selectedCls: 'bg-white/20 text-white',
        dotCls: 'bg-slate-900',
      };
    }
    if (id === 'reservations' && waitlistCount > 0) {
      return {
        count: waitlistCount,
        aria: `${waitlistCount} tamu di daftar tunggu`,
        cls: 'bg-slate-900 text-white',
        selectedCls: 'bg-white/20 text-white',
        dotCls: 'bg-slate-900',
      };
    }
    if (id === 'inventory' && inventoryAlertCount > 0) {
      return {
        count: inventoryAlertCount,
        aria: `${inventoryAlertCount} peringatan stok`,
        cls: 'bg-amber-50 text-amber-800 border border-amber-200',
        selectedCls: 'bg-amber-400 text-slate-950',
        dotCls: 'bg-amber-600',
      };
    }
    if (id === 'discounts' && happyHourLive) {
      return {
        count: null,
        aria: 'Promo jam ngopi aktif',
        cls: 'bg-emerald-600',
        selectedCls: 'bg-emerald-400',
        dotCls: 'bg-emerald-600',
      };
    }
    return null;
  };

  const renderNavItems = (isDrawer: boolean) =>
    NAV_GROUPS.map((group, gIdx) => (
      <div key={group.title} className={gIdx > 0 ? 'mt-1' : ''}>
        {isDrawer ? (
          <div className="px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
            {group.title}
          </div>
        ) : (
          <>
            <div className="hidden lg:block px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              {group.title}
            </div>
            {gIdx > 0 && (
              <div className="hidden md:block lg:hidden w-6 h-px bg-slate-200 mx-auto my-2" />
            )}
          </>
        )}

        <div className="flex flex-col gap-0.5">
          {group.items.map((item) => {
            const Icon = item.icon;
            const isSelected = activeNav === item.id;
            const badge = getBadge(item.id);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={() => handleNavClick(item.id)}
                title={!isDrawer ? item.label : undefined}
                aria-current={isSelected ? 'page' : undefined}
                className={`h-[42px] w-full rounded-lg flex items-center gap-3 transition-colors relative text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                  isDrawer
                    ? 'px-3 justify-start'
                    : 'px-3 md:px-0 lg:px-3 md:justify-center lg:justify-start'
                } ${
                  isSelected
                    ? 'text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId={isDrawer ? 'drawer-active-pill' : 'sidebar-active-pill'}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 450, damping: 35 }
                    }
                    className="absolute inset-0 rounded-lg bg-slate-900 shadow-xs"
                  />
                )}
                <span className="relative z-10 shrink-0">
                  <Icon
                    className={`w-[18px] h-[18px] transition-colors ${
                      isSelected ? 'text-white' : 'text-slate-500 group-hover:text-slate-900'
                    }`}
                  />
                  {!isDrawer && badge && (
                    <span
                      aria-hidden="true"
                      className={`hidden md:block lg:hidden absolute -top-1 -right-1 w-2 h-2 rounded-full ${badge.dotCls}`}
                    />
                  )}
                </span>

                <span
                  className={`relative z-10 text-[13.5px] truncate leading-none ${
                    isDrawer ? 'inline' : 'md:hidden lg:inline'
                  }`}
                >
                  {item.label}
                </span>

                {badge && badge.count !== null && (
                  <span
                    aria-label={badge.aria}
                    className={`relative z-10 ${
                      isDrawer ? 'inline-flex' : 'hidden lg:inline-flex'
                    } ml-auto text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                      isSelected ? badge.selectedCls : badge.cls
                    }`}
                  >
                    {badge.count}
                  </span>
                )}

                {badge && badge.count === null && (
                  <span
                    aria-label={badge.aria}
                    className={`relative z-10 ${
                      isDrawer ? 'inline-block' : 'hidden lg:inline-block'
                    } ml-auto w-2 h-2 rounded-full ${isSelected ? badge.selectedCls : badge.cls}`}
                  />
                )}

                {!isDrawer && (
                  <span className="hidden md:inline lg:hidden sr-only">
                    {item.label}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    ));

  const mobilePrimaryItems: NavItemDef[] = [
    { id: 'register', label: 'Kasir', icon: SquareAsterisk },
    { id: 'orders', label: 'Pesanan', icon: ReceiptText },
    { id: 'kitchen', label: 'Dapur', icon: ChefHat },
    { id: 'tables', label: 'Meja', icon: Grid2x2 },
  ];
  const isMoreActive = !mobilePrimaryItems.some((item) => item.id === activeNav);

  return (
    <div className="flex-1 flex flex-col w-full h-[100dvh] overflow-hidden bg-slate-50">
      {/* 56px Top Bar */}
      <header className="h-[56px] bg-white/95 backdrop-blur-sm border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between gap-2 z-20 shrink-0 select-none no-print">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileDrawerOpen(true)}
            className="md:hidden -ml-1 shrink-0"
            aria-label="Buka menu navigasi"
          >
            <HamburgerIcon className="w-5 h-5 text-slate-800" />
          </Button>

          <a
            href="#/"
            aria-label={`${restaurantName}, kembali ke beranda`}
            className="flex flex-col min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 focus-visible:ring-offset-2"
          >
            <span className="font-semibold text-[16px] sm:text-[17px] leading-tight text-slate-900 tracking-tight font-serif truncate">
              {restaurantName}
            </span>
            <span className="text-[11px] leading-none text-slate-500 truncate">
              Kedai Kopi & Roti Panggang
            </span>
          </a>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <Badge
            variant={currentShift && currentShift.status === 'open' ? 'success' : 'destructive'}
            pulseDot={Boolean(currentShift && currentShift.status === 'open')}
            className="hidden sm:inline-flex"
          >
            {currentShift && currentShift.status === 'open' ? 'Shift Buka' : 'Shift Tutup'}
          </Badge>

          <div className="hidden lg:flex items-center gap-2 text-[12px] text-slate-500 tabular-nums">
            <span className="font-medium text-slate-700">{formatClock(now)}</span>
            <span>·</span>
            <span>{currentDateFormatted}</span>
          </div>

          {/* Operator Selector Dropdown */}
          <div className="relative">
            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              onClick={() => setOperatorDropdownOpen(!operatorDropdownOpen)}
              className="h-10 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 text-[13px] font-medium flex items-center gap-2 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
              aria-expanded={operatorDropdownOpen}
              aria-haspopup="true"
            >
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center">
                {activeOperator.initials}
              </span>
              <span className="hidden sm:inline">{activeOperator.name}</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform duration-150 ${
                  operatorDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </motion.button>

            <AnimatePresence>
              {operatorDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setOperatorDropdownOpen(false)}
                  />
                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl border border-slate-200 shadow-xl py-1 z-40 origin-top-right"
                  >
                    <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400 border-b border-slate-100">
                      Ganti Kasir / Staf
                    </div>
                    {operators
                      .filter((o) => o.active)
                      .map((op) => {
                        const isOpActive = op.id === activeOperator.id;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => {
                              onSelectOperator(op.id);
                              setOperatorDropdownOpen(false);
                            }}
                            className={`w-full min-h-[44px] px-3 py-2 text-left text-[13px] flex items-center gap-2.5 transition-colors cursor-pointer hover:bg-slate-50 ${
                              isOpActive
                                ? 'bg-slate-100 text-slate-900 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                isOpActive ? 'bg-slate-900' : 'bg-slate-500'
                              }`}
                            >
                              {op.initials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate">{op.name}</div>
                              <div className="text-[11px] text-slate-500">{ROLE_LABELS[op.role]}</div>
                            </div>
                          </button>
                        );
                      })}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop & Tablet Sidebar */}
        <aside className="hidden md:flex flex-col md:w-[72px] lg:w-[208px] bg-white border-r border-slate-200 py-2 px-2 shrink-0 overflow-y-auto no-print">
          <nav className="flex-1 flex flex-col" aria-label="Navigasi utama">
            {renderNavItems(false)}
          </nav>
        </aside>

        {/* Main View Container */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-slate-50">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi cepat seluler"
        className="md:hidden shrink-0 bg-white border-t border-slate-200 px-1.5 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 z-20 no-print select-none"
      >
        {mobilePrimaryItems.map((item) => {
          const Icon = item.icon;
          const isSelected = activeNav === item.id;
          const badge = getBadge(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isSelected ? 'page' : undefined}
              className={`relative min-h-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                isSelected
                  ? 'text-slate-900 font-semibold'
                  : 'text-slate-500 hover:bg-slate-50 font-medium'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 450, damping: 35 }
                  }
                  className="absolute inset-0 rounded-xl bg-slate-100 border border-slate-200/80"
                />
              )}
              <span className="relative z-10">
                <Icon className="w-5 h-5" />
                {badge && badge.count !== null && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {badge.count}
                  </span>
                )}
              </span>
              <span className="relative z-10 text-[10.5px] leading-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className={`relative min-h-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
            isMoreActive
              ? 'text-slate-900 font-semibold'
              : 'text-slate-500 hover:bg-slate-50 font-medium'
          }`}
        >
          {isMoreActive && (
            <motion.span
              layoutId="mobile-nav-pill"
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 450, damping: 35 }
              }
              className="absolute inset-0 rounded-xl bg-slate-100 border border-slate-200/80"
            />
          )}
          <span className="relative z-10">
            <LayoutGrid className="w-5 h-5" />
            {(inventoryAlertCount > 0 || waitlistCount > 0 || happyHourLive) && (
              <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-amber-600" />
            )}
          </span>
          <span className="relative z-10 text-[10.5px] leading-tight">Lainnya</span>
        </button>
      </nav>

      {/* Mobile Animated Sheet Drawer */}
      <Sheet
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        side="left"
        titleId="mobile-drawer-title"
        className="md:hidden p-3 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 mb-1 border-b border-slate-200">
          <div>
            <div id="mobile-drawer-title" className="font-semibold text-[18px] text-slate-900 font-serif">
              {restaurantName}
            </div>
            <div className="mt-1">
              <Badge
                variant={currentShift && currentShift.status === 'open' ? 'success' : 'destructive'}
                pulseDot={Boolean(currentShift && currentShift.status === 'open')}
              >
                {currentShift && currentShift.status === 'open' ? 'Shift Buka' : 'Shift Tutup'}
              </Badge>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5 text-slate-500" />
          </Button>
        </div>
        <nav className="flex-1 flex flex-col" aria-label="Navigasi seluler">
          {renderNavItems(true)}
        </nav>
      </Sheet>
    </div>
  );
}
