import { useMemo, useState } from 'react';
import {
  MenuItem,
  ModifierGroup,
  Order,
  Operator,
  PaymentStatus,
  RefundRecord,
  RestaurantSettings,
  ServiceStatus,
  Shift,
} from '../types';
import { formatCents, formatDateTime, formatTime } from '../storage';
import { OrderTotals } from './OrderTotals';
import { KitchenView } from './kitchen/KitchenView';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Card, Dialog, Input, Select } from './ui';

interface OrdersViewProps {
  orders: Order[];
  menuItems: MenuItem[];
  modifierGroups: ModifierGroup[];
  operators: Operator[];
  settings: RestaurantSettings;
  activeOperator: Operator;
  currentShift: Shift | undefined;
  onSelectOrderForRegister: (order: Order) => void;
  onUpdateOrder: (updated: Order) => void;
  onBumpLines: (orderId: string, lineIds: string[]) => void;
  onUnbumpLines: (orderId: string, lineIds: string[]) => void;
  onOpenReceipt: (order: Order) => void;
  onNavigateRegister: () => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

type OrderTab = 'active' | 'saved_open' | 'all';
type SavedOpenFilter = 'all' | 'saved' | 'open';
type AllDropdownScope = 'all_orders' | 'closed' | 'canceled' | 'unpaid';

const ALL_SCOPE_LABELS: Record<AllDropdownScope, string> = {
  all_orders: 'Semua Pesanan',
  closed: 'Selesai / Lunas',
  canceled: 'Dibatalkan',
  unpaid: 'Belum Lunas',
};

const STATUS_LABELS: Record<ServiceStatus, string> = {
  draft: 'Saved Bill',
  sent: 'Terkirim',
  preparing: 'Diproses',
  ready: 'Siap',
  served: 'Disajikan',
  closed: 'Selesai',
  canceled: 'Dibatalkan',
};

const TYPE_FILTER_OPTIONS: Array<{ value: 'all' | 'dine_in' | 'takeaway'; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'dine_in', label: 'Makan di Tempat' },
  { value: 'takeaway', label: 'Bawa Pulang' },
];

const SERVICE_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'draft', label: 'Saved Bill' },
  { value: 'sent', label: 'Terkirim' },
  { value: 'preparing', label: 'Diproses' },
  { value: 'ready', label: 'Siap' },
  { value: 'served', label: 'Disajikan' },
  { value: 'closed', label: 'Selesai' },
  { value: 'canceled', label: 'Dibatalkan' },
];

const PAYMENT_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'unpaid', label: 'Belum Bayar' },
  { value: 'partially_paid', label: 'Bayar Sebagian' },
  { value: 'paid', label: 'Lunas' },
  { value: 'partially_refunded', label: 'Refund Sebagian' },
  { value: 'refunded', label: 'Refund Penuh' },
];

export function OrdersView({
  orders,
  menuItems,
  modifierGroups,
  operators: _operators,
  settings,
  activeOperator,
  currentShift,
  onSelectOrderForRegister,
  onUpdateOrder,
  onBumpLines,
  onUnbumpLines,
  onOpenReceipt,
  onNavigateRegister,
  onShowToast,
}: OrdersViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<OrderTab>('active');
  const [savedOpenFilter, setSavedOpenFilter] = useState<SavedOpenFilter>('all');
  const [allScope, setAllScope] = useState<AllDropdownScope>('all_orders');
  const [allDropdownOpen, setAllDropdownOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'dine_in' | 'takeaway'>('all');
  const [serviceStatusFilter, setServiceStatusFilter] = useState<string>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (serviceStatusFilter !== 'all' ? 1 : 0) +
    (paymentStatusFilter !== 'all' ? 1 : 0);

  const handleResetFilters = () => {
    setTypeFilter('all');
    setServiceStatusFilter('all');
    setPaymentStatusFilter('all');
    setCurrentPage(1);
  };

  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 25;

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const selectedOrder = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) || null : null),
    [orders, selectedOrderId]
  );

  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundAmountInput, setRefundAmountInput] = useState('');
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card_demo'>('card_demo');
  const [refundReason, setRefundReason] = useState('');
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  // Active Orders = orders currently being processed (sent / preparing / ready / served)
  const activeProcessingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.serviceStatus !== 'closed' &&
          o.serviceStatus !== 'canceled' &&
          o.serviceStatus !== 'draft'
      ),
    [orders]
  );

  // Saved Bill (draft) & Open Bill (unpaid / partially paid non-closed orders)
  const savedOnlyCount = useMemo(
    () => orders.filter((o) => o.serviceStatus === 'draft').length,
    [orders]
  );

  const openUnpaidOnlyCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.serviceStatus !== 'closed' &&
          o.serviceStatus !== 'canceled' &&
          o.serviceStatus !== 'draft' &&
          (o.paymentStatus === 'unpaid' || o.paymentStatus === 'partially_paid')
      ).length,
    [orders]
  );

  const savedOpenOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.serviceStatus === 'draft' ||
          (o.serviceStatus !== 'closed' &&
            o.serviceStatus !== 'canceled' &&
            (o.paymentStatus === 'unpaid' || o.paymentStatus === 'partially_paid'))
      ),
    [orders]
  );

  const tabFilteredOrders = useMemo(() => {
    if (activeTab === 'active') {
      return activeProcessingOrders;
    }
    if (activeTab === 'saved_open') {
      if (savedOpenFilter === 'saved') {
        return savedOpenOrders.filter((o) => o.serviceStatus === 'draft');
      }
      if (savedOpenFilter === 'open') {
        return savedOpenOrders.filter((o) => o.serviceStatus !== 'draft');
      }
      return savedOpenOrders;
    }
    // activeTab === 'all'
    if (allScope === 'closed') {
      return orders.filter((o) => o.serviceStatus === 'closed');
    }
    if (allScope === 'canceled') {
      return orders.filter((o) => o.serviceStatus === 'canceled');
    }
    if (allScope === 'unpaid') {
      return orders.filter(
        (o) =>
          o.serviceStatus !== 'canceled' &&
          (o.paymentStatus === 'unpaid' || o.paymentStatus === 'partially_paid')
      );
    }
    return orders;
  }, [activeTab, activeProcessingOrders, savedOpenOrders, savedOpenFilter, orders, allScope]);

  const filteredOrders = useMemo(() => {
    return tabFilteredOrders
      .filter((order) => {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          order.orderNumber.toLowerCase().includes(q) ||
          (order.tableNumber !== null &&
            (`meja ${order.tableNumber}`.includes(q) ||
              `table ${order.tableNumber}`.includes(q) ||
              `m${order.tableNumber}`.includes(q))) ||
          (order.customerName && order.customerName.toLowerCase().includes(q));

        if (!matchesSearch) return false;
        if (typeFilter !== 'all' && order.type !== typeFilter) return false;
        if (serviceStatusFilter !== 'all' && order.serviceStatus !== serviceStatusFilter)
          return false;
        if (paymentStatusFilter !== 'all' && order.paymentStatus !== paymentStatusFilter)
          return false;

        return true;
      })
      .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
  }, [tabFilteredOrders, searchQuery, typeFilter, serviceStatusFilter, paymentStatusFilter]);

  // Orders already done with kitchen/bar prep or awaiting settlement (shown below KDS in Active tab)
  const awaitingSettlementActiveOrders = useMemo(
    () =>
      (activeTab === 'active' ? filteredOrders : activeProcessingOrders).filter((o) => {
        const activeLines = o.lines.filter((l) => !l.voided && l.sent);
        const hasPendingKitchenItem = activeLines.some((l) => l.bumpedAt === null);
        return !hasPendingKitchenItem;
      }),
    [activeTab, filteredOrders, activeProcessingOrders]
  );

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / rowsPerPage));
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredOrders.slice(start, start + rowsPerPage);
  }, [filteredOrders, currentPage, rowsPerPage]);

  const handleOpenRefundModal = (order: Order) => {
    const remainingRefundableCents = order.amountPaidCents - order.refundedAmountCents;
    setRefundAmountInput(String(Math.round(remainingRefundableCents / 100)));
    setRefundReason('');
    setRefundMethod('card_demo');
    setIsRefundModalOpen(true);
  };

  const handleConfirmRefund = () => {
    if (!selectedOrder) return;
    const remainingRefundableCents =
      selectedOrder.amountPaidCents - selectedOrder.refundedAmountCents;
    const parsedAmountCents = Math.round(parseFloat(refundAmountInput || '0') * 100);

    if (isNaN(parsedAmountCents) || parsedAmountCents <= 0) {
      onShowToast('Masukkan nominal refund yang valid', 'error');
      return;
    }

    if (parsedAmountCents > remainingRefundableCents) {
      onShowToast(
        `Nominal refund tidak boleh melebihi sisa yang dibayar (${formatCents(remainingRefundableCents)})`,
        'error'
      );
      return;
    }

    if (!refundReason.trim()) {
      onShowToast('Alasan refund wajib diisi', 'error');
      return;
    }

    const now = new Date().toISOString();
    const refundRec: RefundRecord = {
      id: `ref-${Date.now()}`,
      timestamp: now,
      shiftId: currentShift?.id || null,
      amountCents: parsedAmountCents,
      method: refundMethod,
      reason: refundReason.trim(),
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    const newRefundedTotal = selectedOrder.refundedAmountCents + parsedAmountCents;
    const nextPaymentStatus: PaymentStatus =
      newRefundedTotal >= selectedOrder.amountPaidCents
        ? 'refunded'
        : 'partially_refunded';

    const updated: Order = {
      ...selectedOrder,
      refundedAmountCents: newRefundedTotal,
      paymentStatus: nextPaymentStatus,
      refunds: [...selectedOrder.refunds, refundRec],
      timeline: [
        ...selectedOrder.timeline,
        {
          timestamp: now,
          description: `Mencatat refund ${refundMethod === 'cash' ? 'tunai' : 'QRIS / Kartu'} sebesar ${formatCents(parsedAmountCents)}: ${refundReason.trim()}`,
          operatorName: activeOperator.name,
        },
      ],
    };

    onUpdateOrder(updated);
    setIsRefundModalOpen(false);
    onShowToast(`Refund sebesar ${formatCents(parsedAmountCents)} dicatat`, 'success');
  };

  const handleCancelOrder = () => {
    if (!selectedOrder) return;
    if (selectedOrder.amountPaidCents > 0) {
      onShowToast(
        'Pesanan yang sudah dibayar tidak dapat dibatalkan langsung. Gunakan Catat Refund.',
        'error'
      );
      return;
    }

    const now = new Date().toISOString();
    const updated: Order = {
      ...selectedOrder,
      serviceStatus: 'canceled',
      closedAt: now,
      timeline: [
        ...selectedOrder.timeline,
        {
          timestamp: now,
          description: 'Pesanan dibatalkan oleh operator',
          operatorName: activeOperator.name,
        },
      ],
    };

    onUpdateOrder(updated);
    setIsCancelConfirmOpen(false);
    onShowToast(`Pesanan ${selectedOrder.orderNumber} dibatalkan`, 'warning');
  };

  const renderStatusBadge = (status: ServiceStatus) => {
    switch (status) {
      case 'draft':
        return <Badge variant="warning">Saved Bill</Badge>;
      case 'sent':
        return <Badge variant="info">Terkirim</Badge>;
      case 'preparing':
        return <Badge variant="warning">Diproses</Badge>;
      case 'ready':
        return <Badge variant="success">Siap</Badge>;
      case 'served':
        return <Badge variant="success">Disajikan</Badge>;
      case 'closed':
        return <Badge variant="secondary">Selesai</Badge>;
      case 'canceled':
        return <Badge variant="destructive">Dibatalkan</Badge>;
    }
  };

  const renderPaymentBadge = (status: PaymentStatus) => {
    switch (status) {
      case 'unpaid':
        return <Badge variant="destructive">Belum Bayar</Badge>;
      case 'partially_paid':
        return <Badge variant="warning">Bayar Sebagian</Badge>;
      case 'paid':
        return <Badge variant="success">Lunas</Badge>;
      case 'partially_refunded':
        return <Badge variant="warning">Refund Sebagian</Badge>;
      case 'refunded':
        return <Badge variant="destructive">Refund Penuh</Badge>;
    }
  };

  const showOrdersTable = activeTab !== 'active';

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto">
      <div className="p-4 lg:p-6 max-w-[1440px] w-full mx-auto flex flex-col">
      {/* Header (Desktop only, consistent across all tabs) */}
      <div className="hidden lg:flex justify-between items-center gap-3 pb-4 border-b border-slate-200 shrink-0">
        <div>
          <h1
            id="view-title"
            tabIndex={-1}
            className="font-display font-bold text-[24px] text-slate-900 leading-tight focus:outline-none"
          >
            Orders
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Pantau antrean pesanan aktif, kelola saved / open bill, dan riwayat transaksi
          </p>
        </div>
      </div>

      {/* Main 3 Tabs: Active Order | Saved Bill / Open Bill | Semua ⌄ */}
      <div className="mt-0 mb-3 lg:my-4 relative z-20 shrink-0">
        <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar">
          {/* Tab 1: Active Order */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('active');
              setAllDropdownOpen(false);
              setCurrentPage(1);
            }}
            aria-pressed={activeTab === 'active'}
            className={`relative h-11 px-3.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer rounded-t-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
              activeTab === 'active' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Active Order</span>
            <Badge variant="secondary" className="tabular-nums py-0">
              {activeProcessingOrders.length}
            </Badge>
            {activeTab === 'active' && (
              <motion.span
                layoutId="orders-main-tabs"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.13, ease: [0.22, 1, 0.36, 1] }
                }
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900 rounded-full"
              />
            )}
          </button>

          {/* Tab 2: Saved Bill / Open Bill */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('saved_open');
              setAllDropdownOpen(false);
              setCurrentPage(1);
            }}
            aria-pressed={activeTab === 'saved_open'}
            className={`relative h-11 px-3.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer rounded-t-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
              activeTab === 'saved_open' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Saved Bill / Open Bill</span>
            <Badge variant="secondary" className="tabular-nums py-0">
              {savedOpenOrders.length}
            </Badge>
            {activeTab === 'saved_open' && (
              <motion.span
                layoutId="orders-main-tabs"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.13, ease: [0.22, 1, 0.36, 1] }
                }
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900 rounded-full"
              />
            )}
          </button>

          {/* Tab 3: Semua ⌄ with dropdown filter */}
          <div className="relative shrink-0 flex items-center">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'all') {
                  setActiveTab('all');
                  setCurrentPage(1);
                  setAllDropdownOpen(false);
                } else {
                  setAllDropdownOpen((v) => !v);
                }
              }}
              aria-pressed={activeTab === 'all'}
              className={`h-11 pl-3.5 sm:pl-4 pr-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-colors cursor-pointer rounded-tl-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                activeTab === 'all' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>
                {activeTab === 'all' && allScope !== 'all_orders'
                  ? `Semua · ${ALL_SCOPE_LABELS[allScope]}`
                  : 'Semua'}
              </span>
              <Badge variant="secondary" className="tabular-nums py-0">
                {orders.length}
              </Badge>
            </button>
            <button
              type="button"
              aria-label="Filter daftar Semua"
              aria-expanded={activeTab === 'all' && allDropdownOpen}
              aria-haspopup="menu"
              onClick={() => {
                setActiveTab('all');
                setAllDropdownOpen((v) => !v);
              }}
              className={`h-11 px-2 flex items-center justify-center rounded-tr-md transition-colors cursor-pointer hover:bg-slate-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                activeTab === 'all' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  allDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {activeTab === 'all' && (
              <motion.span
                layoutId="orders-main-tabs"
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.13, ease: [0.22, 1, 0.36, 1] }
                }
                className="pointer-events-none absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900 rounded-full"
              />
            )}
          </div>
        </div>

        <AnimatePresence>
          {allDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setAllDropdownOpen(false)}
              />
              <motion.div
                role="menu"
                initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute right-0 sm:left-[340px] sm:right-auto top-full mt-1.5 w-52 bg-white rounded-xl border border-slate-200 shadow-xl py-1 z-30"
              >
                {(Object.keys(ALL_SCOPE_LABELS) as AllDropdownScope[]).map((scopeKey) => {
                  const isScopeSelected = allScope === scopeKey;
                  return (
                    <button
                      key={scopeKey}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isScopeSelected}
                      onClick={() => {
                        setActiveTab('all');
                        setAllScope(scopeKey);
                        setAllDropdownOpen(false);
                        setCurrentPage(1);
                      }}
                      className={`w-full min-h-[42px] px-3.5 py-2 text-left text-[13px] flex items-center justify-between transition-colors cursor-pointer hover:bg-slate-50 ${
                        isScopeSelected
                          ? 'bg-slate-100 font-semibold text-slate-900'
                          : 'text-slate-700'
                      }`}
                    >
                      <span>{ALL_SCOPE_LABELS[scopeKey]}</span>
                      {isScopeSelected && (
                        <span className="w-2 h-2 rounded-full bg-slate-900" />
                      )}
                    </button>
                  );
                })}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Unified Search + Single Filter Button Toolbar (Same position across all 3 tabs) */}
      <div className="flex flex-col gap-2.5 mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nomor pesanan, meja, atau nama tamu..."
              className="pl-9 pr-8"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <Button
            type="button"
            variant={activeFilterCount > 0 ? 'default' : 'outline'}
            onClick={() => setIsFilterOpen(true)}
            aria-expanded={isFilterOpen}
            aria-haspopup="dialog"
            className="shrink-0 gap-2"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-white text-slate-900 text-[11px] font-bold tabular-nums inline-flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {typeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setCurrentPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                <span>
                  Layanan:{' '}
                  {TYPE_FILTER_OPTIONS.find((o) => o.value === typeFilter)?.label}
                </span>
                <X className="w-3 h-3 text-slate-500" />
              </button>
            )}
            {serviceStatusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setServiceStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                <span>
                  Status:{' '}
                  {SERVICE_FILTER_OPTIONS.find((o) => o.value === serviceStatusFilter)?.label}
                </span>
                <X className="w-3 h-3 text-slate-500" />
              </button>
            )}
            {paymentStatusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setPaymentStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                <span>
                  Bayar:{' '}
                  {PAYMENT_FILTER_OPTIONS.find((o) => o.value === paymentStatusFilter)?.label}
                </span>
                <X className="w-3 h-3 text-slate-500" />
              </button>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 px-2 py-1 cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: Unified Active Order (Queue + Order Info & Kasir actions in one) */}
      {activeTab === 'active' && (
        <div className="flex flex-col gap-5">
          <KitchenView
            embedded
            orders={filteredOrders}
            recallSourceOrders={orders}
            hasActiveFilter={Boolean(searchQuery.trim() || activeFilterCount > 0)}
            hasAwaitingOrders={awaitingSettlementActiveOrders.length > 0}
            menuItems={menuItems}
            modifierGroups={modifierGroups}
            settings={settings}
            onBumpLines={onBumpLines}
            onUnbumpLines={onUnbumpLines}
            onOpenOrderDetail={(orderId) => setSelectedOrderId(orderId)}
            onOpenInRegister={(orderId) => {
              const target = orders.find((o) => o.id === orderId);
              if (target) onSelectOrderForRegister(target);
            }}
            onShowToast={onShowToast}
            onNavigateRegister={onNavigateRegister}
          />

          {awaitingSettlementActiveOrders.length > 0 && (
            <Card className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900">
                    Open Bill Siap / Menunggu Pembayaran ({awaitingSettlementActiveOrders.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Semua item sudah selesai disiapkan; pesanan Open Bill menunggu pelunasan di kasir.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {awaitingSettlementActiveOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-slate-900 tabular-nums">
                          {ord.orderNumber}
                        </span>
                        <span className="text-xs text-slate-500">
                          · {ord.type === 'dine_in' ? `Meja ${ord.tableNumber ?? '-'}` : 'Bawa Pulang'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {renderStatusBadge(ord.serviceStatus)}
                        {renderPaymentBadge(ord.paymentStatus)}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="font-bold text-sm text-slate-900 tabular-nums">
                        {formatCents(ord.totalDueCents)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedOrderId(ord.id)}
                          className="h-8 px-2.5 text-xs bg-white"
                        >
                          Detail
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => onSelectOrderForRegister(ord)}
                          className="h-8 px-2.5 text-xs"
                        >
                          Kasir
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2 (SAVED/OPEN BILL) & TAB 3 (SEMUA) */}
      {showOrdersTable && (
        <>
          {/* Saved Bill / Open Bill quick sub-filter pills */}
          {activeTab === 'saved_open' && (
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {[
                { id: 'all' as const, label: 'Semua', count: savedOpenOrders.length },
                { id: 'saved' as const, label: 'Saved Bill (Draf)', count: savedOnlyCount },
                { id: 'open' as const, label: 'Open Bill (Belum Lunas)', count: openUnpaidOnlyCount },
              ].map((pill) => {
                const isSel = savedOpenFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setSavedOpenFilter(pill.id);
                      setCurrentPage(1);
                    }}
                    className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      isSel
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="tabular-nums opacity-75">({pill.count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Orders Data Table & Mobile Cards */}
          <Card className="overflow-hidden flex flex-col shrink-0">
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-200">
              {paginatedOrders.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-slate-500">
                  Tidak ada pesanan yang sesuai filter.
                </div>
              ) : (
                paginatedOrders.map((order) => {
                  const itemCount = order.lines
                    .filter((l) => !l.voided)
                    .reduce((sum, l) => sum + l.quantity, 0);

                  return (
                    <div key={order.id} className="p-3.5 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[15px] tabular-nums text-slate-900">
                              {order.orderNumber}
                            </span>
                            <span className="text-[12px] font-medium text-slate-500">
                              ·{' '}
                              {order.type === 'dine_in'
                                ? `Meja ${order.tableNumber ?? '-'}`
                                : 'Bawa Pulang'}
                            </span>
                          </div>
                          <div className="text-[12px] text-slate-500 mt-0.5 tabular-nums">
                            {formatDateTime(order.openedAt)} ·{' '}
                            {order.customerName || `${order.guestCount} tamu`} · {itemCount} item
                          </div>
                        </div>
                        <span className="font-bold text-[15px] tabular-nums text-slate-900 shrink-0">
                          {formatCents(order.totalDueCents)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {renderStatusBadge(order.serviceStatus)}
                        {renderPaymentBadge(order.paymentStatus)}
                        <span className="text-[11px] text-slate-500 ml-auto">
                          {order.operatorName}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {order.serviceStatus !== 'closed' &&
                          order.serviceStatus !== 'canceled' && (
                            <Button
                              size="sm"
                              onClick={() => onSelectOrderForRegister(order)}
                              className="flex-1"
                            >
                              Buka di Kasir
                            </Button>
                          )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="flex-1"
                        >
                          Detail
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-[14px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="p-3.5">No. Pesanan</th>
                    <th className="p-3.5">Dibuka</th>
                    <th className="p-3.5">Tipe / Meja</th>
                    <th className="p-3.5">Tamu / Pelanggan</th>
                    <th className="p-3.5 text-center">Item</th>
                    <th className="p-3.5">Status Layanan</th>
                    <th className="p-3.5">Status Bayar</th>
                    <th className="p-3.5 text-right">Total Tagihan</th>
                    <th className="p-3.5">Operator</th>
                    <th className="p-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-500">
                        Tidak ada pesanan yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    paginatedOrders.map((order) => {
                      const itemCount = order.lines
                        .filter((l) => !l.voided)
                        .reduce((sum, l) => sum + l.quantity, 0);

                      return (
                        <tr
                          key={order.id}
                          className="hover:bg-slate-50/80 transition-colors h-[56px]"
                        >
                          <td className="p-3.5 font-bold tabular-nums text-slate-900">
                            {order.orderNumber}
                          </td>
                          <td className="p-3.5 text-[13px] text-slate-500 tabular-nums">
                            {formatDateTime(order.openedAt)}
                          </td>
                          <td className="p-3.5 font-medium text-slate-900">
                            {order.type === 'dine_in'
                              ? `Meja ${order.tableNumber ?? '-'}`
                              : 'Bawa Pulang'}
                          </td>
                          <td className="p-3.5 text-[13px]">
                            {order.customerName ? (
                              <span className="font-medium text-slate-900">
                                {order.customerName}
                              </span>
                            ) : (
                              <span className="text-slate-500">{order.guestCount} tamu</span>
                            )}
                          </td>
                          <td className="p-3.5 text-center tabular-nums font-semibold">
                            {itemCount}
                          </td>
                          <td className="p-3.5">{renderStatusBadge(order.serviceStatus)}</td>
                          <td className="p-3.5">{renderPaymentBadge(order.paymentStatus)}</td>
                          <td className="p-3.5 text-right font-bold tabular-nums text-slate-900">
                            {formatCents(order.totalDueCents)}
                          </td>
                          <td className="p-3.5 text-[13px] text-slate-500">
                            {order.operatorName}
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {order.serviceStatus !== 'closed' &&
                                order.serviceStatus !== 'canceled' && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => onSelectOrderForRegister(order)}
                                    title="Buka pesanan ini di layar Kasir"
                                  >
                                    Buka di Kasir
                                  </Button>
                                )}

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedOrderId(order.id)}
                                title="Lihat rincian struk & riwayat audit"
                              >
                                Detail
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] text-slate-500">
              <span>
                Menampilkan{' '}
                {filteredOrders.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} –{' '}
                {Math.min(currentPage * rowsPerPage, filteredOrders.length)} dari{' '}
                {filteredOrders.length} pesanan
              </span>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  aria-label="Halaman sebelumnya"
                  className="h-8 w-8"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="font-semibold tabular-nums text-slate-900">
                  Hal. {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  aria-label="Halaman berikutnya"
                  className="h-8 w-8"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}
      </div>

      {/* Order Detail Modal */}
      <Dialog
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrderId(null)}
        titleId="order-detail-title"
        maxWidthClass="max-w-4xl"
      >
        {selectedOrder && (
          <>
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50 shrink-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span
                  id="order-detail-title"
                  className="text-[17px] sm:text-[20px] font-bold text-slate-900 tabular-nums"
                >
                  Pesanan {selectedOrder.orderNumber}
                </span>
                {renderStatusBadge(selectedOrder.serviceStatus)}
                {renderPaymentBadge(selectedOrder.paymentStatus)}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedOrderId(null)}
                aria-label="Tutup detail pesanan"
                className="-mr-2 shrink-0"
              >
                <X className="w-5 h-5 text-slate-500" />
              </Button>
            </div>

            <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden min-h-0">
              {/* Left */}
              <div className="flex-1 p-4 sm:p-6 md:overflow-y-auto flex flex-col gap-5 border-b md:border-b-0 md:border-r border-slate-200">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[13px]">
                  <div>
                    <span className="text-[11px] text-slate-500 block uppercase">Tipe</span>
                    <span className="font-semibold text-slate-900">
                      {selectedOrder.type === 'dine_in'
                        ? `Meja ${selectedOrder.tableNumber ?? '-'}`
                        : 'Bawa Pulang'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block uppercase">Tamu</span>
                    <span className="font-semibold text-slate-900">
                      {selectedOrder.guestCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block uppercase">Dibuka</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatTime(selectedOrder.openedAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block uppercase">Operator</span>
                    <span className="font-semibold text-slate-900">
                      {selectedOrder.operatorName}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="font-semibold text-[15px] text-slate-900">Daftar Menu</h3>
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                    {selectedOrder.lines.map((line) => (
                      <div
                        key={line.id}
                        className={`p-3 text-[13px] flex items-start justify-between gap-3 ${
                          line.voided ? 'bg-rose-50/50 opacity-60 line-through' : 'bg-white'
                        }`}
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {line.quantity}x {line.nameSnapshot}
                          </span>
                          {line.selectedModifiers.map((mod, i) => (
                            <span key={i} className="block text-[12px] text-slate-500 pl-3">
                              + {mod.optionName}{' '}
                              {mod.priceDeltaCents > 0 &&
                                `(${formatCents(mod.priceDeltaCents * line.quantity)})`}
                            </span>
                          ))}
                          {line.lineNote && (
                            <span className="block text-[11px] text-emerald-700 italic pl-3">
                              &ldquo;{line.lineNote}&rdquo;
                            </span>
                          )}
                          {line.lineDiscountCents > 0 && (
                            <span className="block text-[11px] text-rose-700 font-medium pl-3">
                              {line.lineDiscountLabel || 'Diskon'} (−
                              {formatCents(line.lineDiscountCents)})
                            </span>
                          )}
                          {line.voided && (
                            <span className="block text-[11px] text-rose-700 font-bold pl-3">
                              Dibatalkan: {line.voidReason}
                            </span>
                          )}
                        </div>
                        <span className="font-bold tabular-nums text-slate-900">
                          {formatCents(line.lineTotalCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {(selectedOrder.prepNote || selectedOrder.internalNote) && (
                  <div className="flex flex-col gap-2">
                    {selectedOrder.prepNote && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[13px] text-amber-800">
                        <span className="font-bold block">Catatan dapur/bar:</span>
                        <span>{selectedOrder.prepNote}</span>
                      </div>
                    )}
                    {selectedOrder.internalNote && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[13px] text-slate-600">
                        <span className="font-bold block">Catatan internal:</span>
                        <span>{selectedOrder.internalNote}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-1.5 text-[13px]">
                  <OrderTotals order={selectedOrder} settings={settings} showPaymentRows />

                  {selectedOrder.refundedAmountCents > 0 && (
                    <div className="flex justify-between text-[13px] text-rose-700 font-semibold">
                      <span>Total Refund:</span>
                      <span className="tabular-nums">
                        -{formatCents(selectedOrder.refundedAmountCents)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right */}
              <div className="w-full md:w-[300px] lg:w-[320px] p-4 sm:p-5 md:overflow-y-auto bg-slate-50 flex flex-col justify-between gap-5 shrink-0">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    {selectedOrder.serviceStatus !== 'closed' &&
                      selectedOrder.serviceStatus !== 'canceled' && (
                        <Button
                          onClick={() => {
                            onSelectOrderForRegister(selectedOrder);
                            setSelectedOrderId(null);
                          }}
                          className="w-full"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Lanjutkan di Kasir
                        </Button>
                      )}

                    <Button
                      variant="outline"
                      onClick={() => onOpenReceipt(selectedOrder)}
                      className="w-full"
                    >
                      <Printer className="w-4 h-4" />
                      Cetak Struk
                    </Button>

                    {selectedOrder.amountPaidCents > selectedOrder.refundedAmountCents && (
                      <Button
                        variant="outline"
                        onClick={() => handleOpenRefundModal(selectedOrder)}
                        className="w-full text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Catat Refund
                      </Button>
                    )}

                    {selectedOrder.amountPaidCents === 0 &&
                      selectedOrder.serviceStatus !== 'closed' &&
                      selectedOrder.serviceStatus !== 'canceled' && (
                        <Button
                          variant="outline"
                          onClick={() => setIsCancelConfirmOpen(true)}
                          className="w-full text-rose-700 border-rose-300 hover:bg-rose-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Batalkan Pesanan
                        </Button>
                      )}
                  </div>

                  {selectedOrder.payments.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wider">
                        Pembayaran
                      </span>
                      {selectedOrder.payments.map((p) => (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-lg border border-slate-200 bg-white text-[12px] flex flex-col gap-0.5"
                        >
                          <div className="flex justify-between font-semibold">
                            <span>{p.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}</span>
                            <span className="tabular-nums">{formatCents(p.amountCents)}</span>
                          </div>
                          {p.splitItems && p.splitItems.length > 0 && (
                            <span className="text-[11px] text-slate-500">
                              {p.splitItems.map((si) => `${si.quantity}x ${si.name}`).join(', ')}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500">
                            {formatTime(p.timestamp)} • oleh {p.operatorName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedOrder.refunds.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-bold text-rose-700 uppercase tracking-wider">
                        Riwayat Refund
                      </span>
                      {selectedOrder.refunds.map((r) => (
                        <div
                          key={r.id}
                          className="p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-[12px] flex flex-col gap-0.5"
                        >
                          <div className="flex justify-between font-semibold text-rose-700">
                            <span>{r.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}</span>
                            <span className="tabular-nums">-{formatCents(r.amountCents)}</span>
                          </div>
                          <p className="text-[11px] text-slate-600 italic">"{r.reason}"</p>
                          <span className="text-[11px] text-slate-500">
                            {formatTime(r.timestamp)} • oleh {r.operatorName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-bold text-slate-500 uppercase tracking-wider">
                      Jejak Audit
                    </span>
                    <div className="flex flex-col gap-2 border-l-2 border-slate-200 pl-3">
                      {selectedOrder.timeline.map((event, idx) => (
                        <div key={idx} className="text-[12px] leading-tight">
                          <span className="text-slate-500 text-[11px] block tabular-nums">
                            {formatTime(event.timestamp)} • {event.operatorName}
                          </span>
                          <span className="text-slate-900 font-medium">
                            {event.description}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </Dialog>

      {/* Record Refund Modal */}
      <Dialog
        open={isRefundModalOpen && Boolean(selectedOrder)}
        onClose={() => setIsRefundModalOpen(false)}
        titleId="refund-modal-title"
        maxWidthClass="max-w-md"
      >
        {selectedOrder && (
          <div className="p-6 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 id="refund-modal-title" className="font-semibold text-[17px] text-slate-900">
                Catat Refund untuk {selectedOrder.orderNumber}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsRefundModalOpen(false)}
                className="-mr-2"
                aria-label="Tutup dialog refund"
              >
                <X className="w-4 h-4 text-slate-500" />
              </Button>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[13px] flex justify-between">
              <span className="text-slate-500">Maksimal Refund:</span>
              <span className="font-bold tabular-nums text-slate-900">
                {formatCents(selectedOrder.amountPaidCents - selectedOrder.refundedAmountCents)}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium text-slate-900">
                Nominal Refund (Rp)
              </label>
              <Input
                type="number"
                step="1000"
                value={refundAmountInput}
                onChange={(e) => setRefundAmountInput(e.target.value)}
                className="text-[15px] font-bold tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium text-slate-900">Metode Refund</label>
              <Select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value as 'cash' | 'card_demo')}
              >
                <option value="card_demo">Simulasi Refund QRIS / Kartu</option>
                <option value="cash">Refund Tunai</option>
              </Select>
              <span className="text-[11px] text-slate-500">
                Refund non-tunai disimulasikan secara lokal tanpa mesin EDC.
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium text-slate-900">
                Alasan Refund (Wajib)
              </label>
              <Input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="cth. Pesanan salah buat, koreksi tagihan, komplain tamu"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsRefundModalOpen(false)}>
                Batal
              </Button>
              <Button variant="destructive" onClick={handleConfirmRefund}>
                Konfirmasi Refund
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Cancel Order Confirmation Modal */}
      <Dialog
        open={isCancelConfirmOpen && Boolean(selectedOrder)}
        onClose={() => setIsCancelConfirmOpen(false)}
        titleId="cancel-order-title"
        maxWidthClass="max-w-md"
      >
        {selectedOrder && (
          <div className="p-6 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 id="cancel-order-title" className="font-semibold text-[17px] text-slate-900">
                Batalkan Pesanan {selectedOrder.orderNumber}?
              </h3>
            </div>
            <p className="text-[14px] text-slate-500">
              Yakin ingin membatalkan pesanan yang belum dibayar ini? Status akan ditandai sebagai Dibatalkan pada riwayat audit.
            </p>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsCancelConfirmOpen(false)}>
                Kembali
              </Button>
              <Button variant="destructive" onClick={handleCancelOrder}>
                Ya, Batalkan
              </Button>
            </div>
          </div>
        )}
      </Dialog>
      {/* Unified Orders Filter Modal / Bottom Sheet / Side Drawer */}
      <Dialog
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        titleId="orders-filter-title"
        maxWidthClass="max-w-lg"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-700" />
            <h3 id="orders-filter-title" className="font-display font-bold text-base text-slate-900">
              Filter Pesanan
            </h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsFilterOpen(false)}
            aria-label="Tutup filter"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-5">
          {/* Tipe Layanan */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tipe Layanan
            </span>
            <div className="flex flex-wrap gap-2">
              {TYPE_FILTER_OPTIONS.map((opt) => {
                const isSelected = typeFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setTypeFilter(opt.value);
                      setCurrentPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Layanan */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Status Layanan
            </span>
            <div className="flex flex-wrap gap-2">
              {SERVICE_FILTER_OPTIONS.map((opt) => {
                const isSelected = serviceStatusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setServiceStatusFilter(opt.value);
                      setCurrentPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Bayar */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Status Bayar
            </span>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_FILTER_OPTIONS.map((opt) => {
                const isSelected = paymentStatusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setPaymentStatusFilter(opt.value);
                      setCurrentPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            disabled={activeFilterCount === 0}
            onClick={handleResetFilters}
          >
            Reset
          </Button>
          <Button type="button" onClick={() => setIsFilterOpen(false)}>
            Tampilkan ({filteredOrders.length})
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
