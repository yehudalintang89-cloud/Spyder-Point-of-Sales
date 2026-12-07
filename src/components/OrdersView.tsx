import { useState, useMemo } from 'react';
import {
  Order,
  Operator,
  RestaurantSettings,
  ServiceStatus,
  PaymentStatus,
  Shift,
  RefundRecord,
} from '../types';
import { formatCents, formatDateTime, formatTime } from '../storage';
import { OrderTotals } from './OrderTotals';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Search,
  ExternalLink,
  Printer,
  RotateCcw,
  XCircle,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Clock,
  X,
} from 'lucide-react';
import { AnimatedTabs, Badge, Button, Card, Dialog, Input, Select } from './ui';

interface OrdersViewProps {
  orders: Order[];
  operators: Operator[];
  settings: RestaurantSettings;
  activeOperator: Operator;
  currentShift: Shift | undefined;
  onSelectOrderForRegister: (order: Order) => void;
  onUpdateOrder: (updated: Order) => void;
  onOpenReceipt: (order: Order) => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error') => void;
}

type OrderTab = 'open' | 'held' | 'closed';

const STATUS_LABELS: Record<ServiceStatus, string> = {
  draft: 'Draf / Ditahan',
  sent: 'Terkirim',
  preparing: 'Diproses',
  ready: 'Siap',
  served: 'Disajikan',
  closed: 'Selesai',
  canceled: 'Dibatalkan',
};

export function OrdersView({
  orders,
  operators: _operators,
  settings,
  activeOperator,
  currentShift,
  onSelectOrderForRegister,
  onUpdateOrder,
  onOpenReceipt,
  onShowToast,
}: OrdersViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<OrderTab>('open');
  const [showPrepList, setShowPrepList] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'dine_in' | 'takeaway'>('all');
  const [serviceStatusFilter, setServiceStatusFilter] = useState<string>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('all');
  const [operatorFilter] = useState<string>('all');

  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 25;

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundAmountInput, setRefundAmountInput] = useState('');
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card_demo'>('card_demo');
  const [refundReason, setRefundReason] = useState('');

  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  const openCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.serviceStatus !== 'closed' &&
          o.serviceStatus !== 'canceled' &&
          o.serviceStatus !== 'draft'
      ).length,
    [orders]
  );

  const heldCount = useMemo(
    () => orders.filter((o) => o.serviceStatus === 'draft').length,
    [orders]
  );

  const closedCount = useMemo(
    () =>
      orders.filter(
        (o) => o.serviceStatus === 'closed' || o.serviceStatus === 'canceled'
      ).length,
    [orders]
  );

  const tabFilteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (activeTab === 'open') {
        return (
          order.serviceStatus !== 'closed' &&
          order.serviceStatus !== 'canceled' &&
          order.serviceStatus !== 'draft'
        );
      }
      if (activeTab === 'held') {
        return order.serviceStatus === 'draft';
      }
      if (activeTab === 'closed') {
        return (
          order.serviceStatus === 'closed' ||
          order.serviceStatus === 'canceled'
        );
      }
      return true;
    });
  }, [orders, activeTab]);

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
        if (operatorFilter !== 'all' && order.operatorId !== operatorFilter) return false;

        return true;
      })
      .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
  }, [
    tabFilteredOrders,
    searchQuery,
    typeFilter,
    serviceStatusFilter,
    paymentStatusFilter,
    operatorFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / rowsPerPage));
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredOrders.slice(start, start + rowsPerPage);
  }, [filteredOrders, currentPage, rowsPerPage]);

  const prepOrders = useMemo(() => {
    return orders
      .filter(
        (o) =>
          o.serviceStatus === 'sent' ||
          o.serviceStatus === 'preparing' ||
          o.serviceStatus === 'ready'
      )
      .sort((a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime());
  }, [orders]);

  const handleAdvanceServiceState = (order: Order, nextState: ServiceStatus) => {
    const now = new Date().toISOString();
    const actionDesc =
      nextState === 'preparing'
        ? 'Bar / dapur mulai memproses pesanan'
        : nextState === 'ready'
        ? 'Pesanan siap disajikan'
        : nextState === 'served'
        ? 'Pesanan sudah diantar ke meja / tamu'
        : `Status layanan diubah menjadi ${STATUS_LABELS[nextState]}`;

    const updated: Order = {
      ...order,
      serviceStatus: nextState,
      timeline: [
        ...order.timeline,
        {
          timestamp: now,
          description: actionDesc,
          operatorName: activeOperator.name,
        },
      ],
    };

    onUpdateOrder(updated);
    if (selectedOrder && selectedOrder.id === order.id) {
      setSelectedOrder(updated);
    }
    onShowToast(`Pesanan ${order.orderNumber}: ${STATUS_LABELS[nextState]}`, 'success');
  };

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
    setSelectedOrder(updated);
    setIsRefundModalOpen(false);
    onShowToast(`Refund sebesar ${formatCents(parsedAmountCents)} dicatat`, 'success');
  };

  const handleCancelOrder = () => {
    if (!selectedOrder) return;
    if (selectedOrder.amountPaidCents > 0) {
      onShowToast('Pesanan yang sudah dibayar tidak dapat dibatalkan langsung. Gunakan Catat Refund.', 'error');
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
    setSelectedOrder(updated);
    setIsCancelConfirmOpen(false);
    onShowToast(`Pesanan ${selectedOrder.orderNumber} dibatalkan`, 'warning');
  };

  const renderStatusBadge = (status: ServiceStatus) => {
    switch (status) {
      case 'draft':
        return <Badge variant="warning">Draf / Ditahan</Badge>;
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

  return (
    <div className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Title & Primary Actions Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 id="view-title" tabIndex={-1} className="text-[24px] font-semibold text-slate-900 leading-tight focus:outline-none">
            Daftar Pesanan
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Pantau pesanan shift aktif, tiket meja, draf tersimpan, dan riwayat transaksi
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'open' && (
            <Button
              variant={showPrepList ? 'default' : 'outline'}
              onClick={() => setShowPrepList(!showPrepList)}
            >
              <ChefHat className="w-4 h-4" />
              {showPrepList ? 'Sembunyikan Antrean Dapur' : 'Lihat Antrean Dapur'}
            </Button>
          )}
        </div>
      </div>

      {/* Preparation List Panel */}
      <AnimatePresence>
        {showPrepList && activeTab === 'open' && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <Card className="my-4 p-4 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <ChefHat className="w-5 h-5 text-slate-900 shrink-0" />
                  <h2 className="font-semibold text-[16px] sm:text-[17px] text-slate-900">
                    Antrean Pembuatan Dapur & Bar ({prepOrders.length})
                  </h2>
                </div>
                <span className="text-[12px] text-slate-500">
                  Diurutkan dari pesanan paling awal
                </span>
              </div>

              {prepOrders.length === 0 ? (
                <p className="text-[14px] text-slate-500 py-4 text-center">
                  Tidak ada pesanan di antrean dapur/bar saat ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {prepOrders.map((order) => {
                    const unvoidedLines = order.lines.filter((l) => !l.voided);
                    return (
                      <div
                        key={order.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3 text-[13px]"
                      >
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                            <span className="font-bold text-[15px] text-slate-900">
                              {order.orderNumber}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-500">
                                {order.type === 'dine_in' ? `Meja ${order.tableNumber}` : 'Bawa Pulang'}
                              </span>
                              {renderStatusBadge(order.serviceStatus)}
                            </div>
                          </div>

                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-1.5 mb-2">
                            <Clock className="w-3 h-3" />
                            <span>Dibuka: {formatTime(order.openedAt)}</span>
                          </div>

                          <div className="flex flex-col gap-1.5 pt-1">
                            {unvoidedLines.map((line) => (
                              <div key={line.id} className="leading-tight">
                                <span className="font-bold text-slate-900">
                                  {line.quantity}x {line.nameSnapshot}
                                </span>
                                {line.selectedModifiers.map((m, idx) => (
                                  <span key={idx} className="block text-[11px] text-slate-500 pl-3">
                                    • {m.optionName}
                                  </span>
                                ))}
                                {line.lineNote && (
                                  <span className="block text-[11px] text-emerald-700 italic pl-3">
                                    "{line.lineNote}"
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>

                          {order.prepNote && (
                            <div className="mt-2.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-800 font-medium">
                              Catatan: {order.prepNote}
                            </div>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(order)}>
                            Detail
                          </Button>

                          {order.serviceStatus === 'sent' && (
                            <Button size="sm" onClick={() => handleAdvanceServiceState(order, 'preparing')}>
                              Mulai Proses
                            </Button>
                          )}

                          {order.serviceStatus === 'preparing' && (
                            <Button size="sm" onClick={() => handleAdvanceServiceState(order, 'ready')}>
                              Tandai Siap
                            </Button>
                          )}

                          {order.serviceStatus === 'ready' && (
                            <Button variant="success" size="sm" onClick={() => handleAdvanceServiceState(order, 'served')}>
                              Tandai Disajikan
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="my-4">
        <AnimatedTabs
          layoutId="orders-status-tabs"
          variant="underline"
          value={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            setCurrentPage(1);
          }}
          options={[
            {
              id: 'open',
              label: 'Pesanan Aktif',
              badge: <Badge variant="secondary" className="tabular-nums py-0">{openCount}</Badge>,
            },
            {
              id: 'held',
              label: 'Draf Tersimpan',
              badge: <Badge variant="secondary" className="tabular-nums py-0">{heldCount}</Badge>,
            },
            {
              id: 'closed',
              label: 'Riwayat / Selesai',
              badge: <Badge variant="secondary" className="tabular-nums py-0">{closedCount}</Badge>,
            },
          ]}
        />
      </div>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5 mb-4">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nomor pesanan, meja, atau nama tamu..."
            className="pl-9"
          />
        </div>

        <Select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as 'all' | 'dine_in' | 'takeaway');
            setCurrentPage(1);
          }}
        >
          <option value="all">Semua Tipe Layanan</option>
          <option value="dine_in">Makan di Tempat</option>
          <option value="takeaway">Bawa Pulang</option>
        </Select>

        <Select
          value={serviceStatusFilter}
          onChange={(e) => {
            setServiceStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">Semua Status Layanan</option>
          <option value="draft">Draf / Ditahan</option>
          <option value="sent">Terkirim</option>
          <option value="preparing">Diproses</option>
          <option value="ready">Siap</option>
          <option value="served">Disajikan</option>
          <option value="closed">Selesai</option>
          <option value="canceled">Dibatalkan</option>
        </Select>

        <Select
          value={paymentStatusFilter}
          onChange={(e) => {
            setPaymentStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">Semua Status Bayar</option>
          <option value="unpaid">Belum Bayar</option>
          <option value="partially_paid">Bayar Sebagian</option>
          <option value="paid">Lunas</option>
          <option value="partially_refunded">Refund Sebagian</option>
          <option value="refunded">Refund Penuh</option>
        </Select>
      </div>

      {/* Orders Data Table & Mobile Cards */}
      <Card className="overflow-hidden flex flex-col">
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
                          · {order.type === 'dine_in' ? `Meja ${order.tableNumber ?? '-'}` : 'Bawa Pulang'}
                        </span>
                      </div>
                      <div className="text-[12px] text-slate-500 mt-0.5 tabular-nums">
                        {formatDateTime(order.openedAt)} · {order.customerName || `${order.guestCount} tamu`} · {itemCount} item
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
                      onClick={() => setSelectedOrder(order)}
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
                          <span className="text-slate-500">
                            {order.guestCount} tamu
                          </span>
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
                            onClick={() => setSelectedOrder(order)}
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
            Menampilkan {filteredOrders.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} –{' '}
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

      {/* Order Detail Modal */}
      <Dialog
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        titleId="order-detail-title"
        maxWidthClass="max-w-4xl"
      >
        {selectedOrder && (
          <>
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50 shrink-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span id="order-detail-title" className="text-[17px] sm:text-[20px] font-bold text-slate-900 tabular-nums">
                  Pesanan {selectedOrder.orderNumber}
                </span>
                {renderStatusBadge(selectedOrder.serviceStatus)}
                {renderPaymentBadge(selectedOrder.paymentStatus)}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedOrder(null)}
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
                              "{line.lineNote}"
                            </span>
                          )}
                          {line.lineDiscountCents > 0 && (
                            <span className="block text-[11px] text-rose-700 font-medium pl-3">
                              {line.lineDiscountLabel || 'Diskon'} (−{formatCents(line.lineDiscountCents)})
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
                            setSelectedOrder(null);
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
          <div className="p-6 flex flex-col gap-4">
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
              <label className="text-[13px] font-medium text-slate-900">
                Metode Refund
              </label>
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
          <div className="p-6 flex flex-col gap-4">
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
    </div>
  );
}
