import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  MenuItem,
  Category,
  ModifierGroup,
  RestaurantTable,
  Customer,
  Order,
  OrderLine,
  OrderDiscount,
  Operator,
  RestaurantSettings,
  Shift,
  PaymentRecord,
  DiscountRule,
} from '../types';
import { formatCents, recalculateOrderTotals } from '../storage';
import { useNow } from '../hooks/useNow';
import {
  activeScheduledRules,
  needsManagerForItemDiscount,
  scheduledRuleBadgeText,
  scheduledRuleForItem,
  scheduledRuleLabel,
} from '../lib/discounts';
import { availableToAdd, canSend, stockStatus } from '../lib/stock';
import { formatHHMM } from '../lib/time';
import { cn } from '../lib/cn';
import { DishImage } from './DishImage';
import { ManagerPinDialog } from './ManagerPinDialog';
import { OrderTotals } from './OrderTotals';
import { DiscountSheet } from './discounts/DiscountSheet';
import { ModifierDialog } from './ModifierDialog';
import { VoidDialog } from './VoidDialog';
import { PaymentDialog } from './PaymentDialog';
import {
  AnimatedTabs,
  Badge,
  Button,
  Dialog,
  Input,
  Select,
  Sheet,
} from './ui';
import {
  BadgePercent,
  Check,
  CheckCircle,
  LayoutGrid,
  MoreHorizontal,
  PauseCircle,
  Printer,
  Rows3,
  Search,
  Send,
  ShoppingBag,
  Timer,
  User,
  Users as GuestsIcon,
  X,
} from 'lucide-react';

interface RegisterViewProps {
  currentOrder: Order;
  menuItems: MenuItem[];
  categories: Category[];
  modifierGroups: ModifierGroup[];
  tables: RestaurantTable[];
  customers: Customer[];
  operators: Operator[];
  activeOperator: Operator;
  settings: RestaurantSettings;
  currentShift: Shift | undefined;
  discountRules: DiscountRule[];
  onSaveSettings: (s: RestaurantSettings) => void;
  onUpdateOrder: (updated: Order) => void;
  onHoldOrder: (order: Order) => void;
  onSendOrder: (order: Order, newlySentLines: OrderLine[]) => boolean;
  onCloseOrder: (order: Order) => void;
  onOpenReceipt: (order: Order) => void;
  onShowToast: (msg: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

export function RegisterView({
  currentOrder,
  menuItems,
  categories,
  modifierGroups,
  tables,
  customers,
  operators,
  activeOperator,
  settings,
  currentShift,
  discountRules,
  onSaveSettings,
  onUpdateOrder,
  onHoldOrder,
  onSendOrder,
  onCloseOrder,
  onOpenReceipt,
  onShowToast,
}: RegisterViewProps) {
  const now = useNow(30000);
  const shouldReduceMotion = useReducedMotion();
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [hhBannerDismissed, setHhBannerDismissed] = useState(false);

  // Modals state
  const [selectedMenuItem, setSelectedMenuItem] = useState<MenuItem | null>(null);
  const [editingLine, setEditingLine] = useState<OrderLine | null>(null);
  const [voidingLine, setVoidingLine] = useState<OrderLine | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isCustomerPickerOpen, setIsCustomerPickerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [isDiscountSheetOpen, setIsDiscountSheetOpen] = useState(false);
  const [openLineMenuId, setOpenLineMenuId] = useState<string | null>(null);

  // Item Discount Modal state
  const [discountingLine, setDiscountingLine] = useState<OrderLine | null>(null);
  const [itemDiscKind, setItemDiscKind] = useState<'percent' | 'amount'>('percent');
  const [itemDiscVal, setItemDiscVal] = useState('10');
  const [itemDiscReason, setItemDiscReason] = useState('');
  const [itemDiscError, setItemDiscError] = useState('');

  // Comp Item Modal state
  const [compingLine, setCompingLine] = useState<OrderLine | null>(null);
  const [compReasonChoice, setCompReasonChoice] = useState(
    settings.compReasons[0] || 'Salah racik / order'
  );
  const [compOtherText, setCompOtherText] = useState('');
  const [compError, setCompError] = useState('');

  // Manager PIN Dialog state
  const [pinRequest, setPinRequest] = useState<{
    summary: string;
    onApprove: (managerName: string) => void;
  } | null>(null);

  const menuItemsMap = useMemo(
    () => new Map(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );
  const discountRulesMap = useMemo(
    () => new Map(discountRules.map((r) => [r.id, r])),
    [discountRules]
  );

  const liveScheduledRules = useMemo(
    () => activeScheduledRules(discountRules, now),
    [discountRules, now]
  );

  const eightySixedItems = useMemo(
    () => menuItems.filter((m) => !m.archived && !m.available),
    [menuItems]
  );
  const lowStockItems = useMemo(
    () => menuItems.filter((m) => !m.archived && stockStatus(m) === 'low'),
    [menuItems]
  );

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (item.archived) return false;
      const matchesCat =
        selectedCategoryId === 'all' || item.category === selectedCategoryId;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [menuItems, selectedCategoryId, searchQuery]);

  const activeLines = currentOrder.lines.filter((l) => !l.voided);
  const unsentLines = activeLines.filter((l) => !l.sent);
  const unsentCount = unsentLines.length;
  const totalQtyCount = activeLines.reduce((s, l) => s + l.quantity, 0);
  const remainingBalanceCents = Math.max(
    0,
    currentOrder.totalDueCents - currentOrder.amountPaidCents
  );
  const isOrderFullyPaid =
    activeLines.length > 0 &&
    remainingBalanceCents === 0 &&
    (currentOrder.amountPaidCents > 0 || currentOrder.totalDueCents === 0);

  const recalcAndUpdate = (draft: Order) => {
    const recalculated = recalculateOrderTotals(
      draft,
      settings,
      menuItemsMap,
      discountRulesMap
    );
    onUpdateOrder(recalculated);
  };

  const buildNewLine = (
    item: MenuItem,
    quantity: number,
    selectedModifiers: OrderLine['selectedModifiers'],
    unitPriceCents: number,
    lineNote: string
  ): OrderLine => {
    const hhRule = scheduledRuleForItem(discountRules, item, now);
    const nowIso = new Date().toISOString();
    return {
      id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: item.id,
      nameSnapshot: item.name,
      basePriceCentsSnapshot: item.priceCents,
      quantity,
      selectedModifiers,
      unitPriceCentsSnapshot: unitPriceCents,
      lineTotalCents: unitPriceCents * quantity,
      station: item.station,
      addedAt: nowIso,
      sent: false,
      sentAt: null,
      bumpedAt: null,
      voided: false,
      voidReason: null,
      voidedAt: null,
      lineNote,
      lineDiscountType: hhRule ? 'happy_hour' : 'none',
      lineDiscountKind: hhRule ? hhRule.kind : null,
      lineDiscountValue: hhRule ? hhRule.value : 0,
      lineDiscountLabel: hhRule ? scheduledRuleLabel(hhRule) : null,
      lineDiscountRuleId: hhRule ? hhRule.id : null,
      lineDiscountCents: 0,
      compReason: null,
      approvedBy: null,
    };
  };

  const handleItemTileClick = (item: MenuItem) => {
    if (isOrderFullyPaid || currentOrder.serviceStatus === 'closed') {
      onShowToast('Pesanan sebelumnya sudah lunas. Memulai pesanan baru...', 'info');
      onCloseOrder(currentOrder);
      return;
    }

    if (!item.available || (item.trackStock && item.stockOnHand <= 0)) {
      onShowToast(`${item.name} sedang habis (Habis/86)`, 'warning');
      return;
    }

    const avail = availableToAdd(item, currentOrder);
    if (avail <= 0) {
      onShowToast(
        `Stok ${item.name} tersisa ${item.stockOnHand} porsi dan sudah masuk di pesanan ini.`,
        'warning'
      );
      return;
    }

    if (item.modifierGroupIds.length > 0) {
      setEditingLine(null);
      setSelectedMenuItem(item);
      return;
    }

    const existingIndex = currentOrder.lines.findIndex(
      (l) =>
        !l.sent &&
        !l.voided &&
        l.menuItemId === item.id &&
        l.selectedModifiers.length === 0 &&
        !l.lineNote
    );

    let nextLines: OrderLine[];
    if (existingIndex >= 0) {
      nextLines = currentOrder.lines.map((l, idx) =>
        idx === existingIndex
          ? {
              ...l,
              quantity: l.quantity + 1,
              lineTotalCents: l.unitPriceCentsSnapshot * (l.quantity + 1),
            }
          : l
      );
    } else {
      nextLines = [
        ...currentOrder.lines,
        buildNewLine(item, 1, [], item.priceCents, ''),
      ];
    }

    recalcAndUpdate({
      ...currentOrder,
      lines: nextLines,
    });
  };

  const handleConfirmModifierDialog = (
    quantity: number,
    selectedModifiers: OrderLine['selectedModifiers'],
    unitPriceCents: number,
    lineNote: string
  ) => {
    if (!selectedMenuItem) return;

    if (isOrderFullyPaid || currentOrder.serviceStatus === 'closed') {
      onShowToast('Pesanan sebelumnya sudah lunas. Selesaikan terlebih dahulu.', 'warning');
      setSelectedMenuItem(null);
      setEditingLine(null);
      return;
    }

    let nextLines: OrderLine[];
    if (editingLine) {
      nextLines = currentOrder.lines.map((l) =>
        l.id === editingLine.id
          ? {
              ...l,
              quantity,
              selectedModifiers,
              unitPriceCentsSnapshot: unitPriceCents,
              lineTotalCents: unitPriceCents * quantity,
              lineNote,
            }
          : l
      );
    } else {
      nextLines = [
        ...currentOrder.lines,
        buildNewLine(selectedMenuItem, quantity, selectedModifiers, unitPriceCents, lineNote),
      ];
    }

    recalcAndUpdate({
      ...currentOrder,
      lines: nextLines,
    });

    setSelectedMenuItem(null);
    setEditingLine(null);
  };

  const handleUpdateLineQuantity = (lineId: string, delta: number) => {
    const line = currentOrder.lines.find((l) => l.id === lineId);
    if (!line || line.sent) return;

    if (delta > 0) {
      const item = menuItemsMap.get(line.menuItemId);
      if (item && availableToAdd(item, currentOrder) <= 0) {
        onShowToast(
          `Stok ${item.name} tersisa ${item.stockOnHand} porsi dan sudah masuk di pesanan ini.`,
          'warning'
        );
        return;
      }
    }

    const nextQty = line.quantity + delta;
    const nextLines =
      nextQty <= 0
        ? currentOrder.lines.filter((l) => l.id !== lineId)
        : currentOrder.lines.map((l) =>
            l.id === lineId
              ? {
                  ...l,
                  quantity: nextQty,
                  lineTotalCents: l.unitPriceCentsSnapshot * nextQty,
                }
              : l
          );

    recalcAndUpdate({
      ...currentOrder,
      lines: nextLines,
    });
  };

  const handleVoidLineConfirm = (reason: string) => {
    if (!voidingLine) return;
    const nowIso = new Date().toISOString();
    const nextLines = currentOrder.lines.map((l) =>
      l.id === voidingLine.id
        ? { ...l, voided: true, voidReason: reason, voidedAt: nowIso }
        : l
    );

    recalcAndUpdate({
      ...currentOrder,
      lines: nextLines,
      timeline: [
        ...currentOrder.timeline,
        {
          timestamp: nowIso,
          description: `Membatalkan ${voidingLine.quantity}x ${voidingLine.nameSnapshot} (${reason})`,
          operatorName: activeOperator.name,
        },
      ],
    });
    setVoidingLine(null);
    onShowToast(`${voidingLine.nameSnapshot} dibatalkan`, 'info');
  };

  const handleRemoveLineDiscount = (line: OrderLine) => {
    const doRemove = () => {
      const nextLines = currentOrder.lines.map((l) =>
        l.id === line.id
          ? {
              ...l,
              lineDiscountType: 'none' as const,
              lineDiscountKind: null,
              lineDiscountValue: 0,
              lineDiscountLabel: null,
              lineDiscountRuleId: null,
              lineDiscountCents: 0,
              compReason: null,
              approvedBy: null,
            }
          : l
      );
      recalcAndUpdate({ ...currentOrder, lines: nextLines });
    };

    if (line.lineDiscountType === 'comp' && activeOperator.role !== 'manager') {
      setPinRequest({
        summary: `Hapus komplimen ${line.nameSnapshot}`,
        onApprove: () => {
          setPinRequest(null);
          doRemove();
        },
      });
    } else {
      doRemove();
    }
  };

  const handleSaveItemDiscount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountingLine) return;
    setItemDiscError('');
    const num = Number(itemDiscVal);
    if (!Number.isFinite(num) || num <= 0) {
      setItemDiscError('Masukkan nilai diskon yang valid.');
      return;
    }
    if (itemDiscKind === 'percent' && num > 100) {
      setItemDiscError('Persentase tidak boleh lebih dari 100%.');
      return;
    }
    if (!itemDiscReason.trim()) {
      setItemDiscError('Masukkan alasan diskon.');
      return;
    }

    const valueInt = itemDiscKind === 'percent' ? Math.round(num) : Math.round(num * 100);
    const needsPin = needsManagerForItemDiscount(itemDiscKind, valueInt);
    const labelSuffix =
      itemDiscKind === 'percent' ? `${valueInt}%` : `Potongan ${formatCents(valueInt)}`;

    const apply = (approvedBy: string | null) => {
      const nextLines = currentOrder.lines.map((l) =>
        l.id === discountingLine.id
          ? {
              ...l,
              lineDiscountType: 'item' as const,
              lineDiscountKind: itemDiscKind,
              lineDiscountValue: valueInt,
              lineDiscountLabel: `${itemDiscReason.trim()} · ${labelSuffix}`,
              lineDiscountRuleId: null,
              compReason: null,
              approvedBy,
            }
          : l
      );
      recalcAndUpdate({ ...currentOrder, lines: nextLines });
      setDiscountingLine(null);
    };

    if (needsPin && activeOperator.role !== 'manager') {
      setPinRequest({
        summary: `Diskon ${discountingLine.nameSnapshot} · ${labelSuffix}`,
        onApprove: (mgr) => {
          setPinRequest(null);
          apply(mgr);
        },
      });
    } else {
      apply(needsPin ? activeOperator.name : null);
    }
  };

  const handleSaveComp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compingLine) return;
    const reason =
      compReasonChoice === 'Lainnya' || compReasonChoice === 'Other'
        ? compOtherText.trim()
        : compReasonChoice;
    if (!reason) {
      setCompError('Masukkan alasan komplimen.');
      return;
    }
    setCompError('');

    const apply = (managerName: string) => {
      const nowIso = new Date().toISOString();
      const nextLines = currentOrder.lines.map((l) =>
        l.id === compingLine.id
          ? {
              ...l,
              lineDiscountType: 'comp' as const,
              lineDiscountKind: null,
              lineDiscountValue: 0,
              lineDiscountLabel: `Komplimen: ${reason}`,
              lineDiscountRuleId: null,
              compReason: reason,
              approvedBy: managerName,
            }
          : l
      );
      recalcAndUpdate({
        ...currentOrder,
        lines: nextLines,
        timeline: [
          ...currentOrder.timeline,
          {
            timestamp: nowIso,
            description: `Komplimen ${compingLine.quantity}x ${compingLine.nameSnapshot} (${reason}), disetujui oleh ${managerName}`,
            operatorName: activeOperator.name,
          },
        ],
      });
      setCompingLine(null);
      onShowToast(`Komplimen ${compingLine.nameSnapshot}: ${reason}.`, 'info');
    };

    if (activeOperator.role === 'manager') {
      apply(activeOperator.name);
    } else {
      setPinRequest({
        summary: `Komplimen ${compingLine.nameSnapshot} · −${formatCents(compingLine.lineTotalCents)}`,
        onApprove: (mgr) => {
          setPinRequest(null);
          apply(mgr);
        },
      });
    }
  };

  const handleSendToKitchen = () => {
    if (unsentCount === 0) {
      onShowToast('Semua item pada pesanan ini sudah dikirim ke dapur/bar.', 'info');
      return;
    }
    const stockCheck = canSend(unsentLines, menuItems);
    if (stockCheck.ok === false) {
      onShowToast(
        `Stok tidak cukup: ${stockCheck.itemName} tersisa ${stockCheck.remaining} porsi.`,
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const newlySentLines = unsentLines;
    const nextLines = currentOrder.lines.map((l) =>
      !l.sent && !l.voided ? { ...l, sent: true, sentAt: nowIso } : l
    );

    const updatedOrder = recalculateOrderTotals(
      {
        ...currentOrder,
        lines: nextLines,
        sentAt: currentOrder.sentAt || nowIso,
        serviceStatus:
          currentOrder.serviceStatus === 'draft' ? 'sent' : currentOrder.serviceStatus,
        timeline: [
          ...currentOrder.timeline,
          {
            timestamp: nowIso,
            description: `Mengirim ${unsentCount} item ke dapur/bar`,
            operatorName: activeOperator.name,
          },
        ],
      },
      settings,
      menuItemsMap,
      discountRulesMap
    );

    const sentOk = onSendOrder(updatedOrder, newlySentLines);
    if (sentOk) {
      onShowToast(`${unsentCount} item dikirim ke dapur/bar`, 'success');
    }
  };

  const handleRecordPayment = (newPayments: PaymentRecord[]) => {
    const nowIso = new Date().toISOString();
    const updatedPayments = [...currentOrder.payments, ...newPayments];
    const desc = newPayments
      .map(
        (p) =>
          `${p.method === 'cash' ? 'Tunai' : 'Kartu / QRIS (demo)'} sebesar ${formatCents(p.amountCents)}`
      )
      .join(', ');

    // Any unsent lines are marked sent so stock is deducted and orders are committed
    const newlySentLines = currentOrder.lines.filter((l) => !l.sent && !l.voided);
    const nextLines = currentOrder.lines.map((l) =>
      !l.sent && !l.voided ? { ...l, sent: true, sentAt: nowIso } : l
    );

    const baseOrder: Order = {
      ...currentOrder,
      lines: nextLines,
      payments: updatedPayments,
      sentAt: currentOrder.sentAt || (newlySentLines.length > 0 ? nowIso : null),
      serviceStatus:
        currentOrder.serviceStatus === 'draft' && newlySentLines.length > 0
          ? 'sent'
          : currentOrder.serviceStatus,
      timeline: [
        ...currentOrder.timeline,
        {
          timestamp: nowIso,
          description: `Mencatat pembayaran ${desc}`,
          operatorName: activeOperator.name,
        },
      ],
    };

    const recalculatedOrder = recalculateOrderTotals(
      baseOrder,
      settings,
      menuItemsMap,
      discountRulesMap
    );

    const isPaidInFull = recalculatedOrder.amountPaidCents >= recalculatedOrder.totalDueCents;

    if (newlySentLines.length > 0) {
      onSendOrder(recalculatedOrder, newlySentLines);
    }

    setIsPaymentOpen(false);
    setIsMobileCartOpen(false);
    onOpenReceipt(recalculatedOrder);

    if (isPaidInFull) {
      onCloseOrder(recalculatedOrder);
    } else {
      recalcAndUpdate(recalculatedOrder);
      onShowToast('Pembayaran dicatat. Masih ada sisa tagihan.', 'info');
    }
  };

  const handleTypeChange = (type: 'dine_in' | 'takeaway') => {
    if (type === currentOrder.type) return;
    onUpdateOrder({
      ...currentOrder,
      type,
      tableNumber:
        type === 'takeaway'
          ? null
          : currentOrder.tableNumber || tables.find((t) => t.status === 'available')?.number || 1,
    });
  };

  const tileStyle = settings.registerTileStyle ?? 'photo';
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const orderTicketContent = (
    <>
      {/* Ticket Header */}
      <div className="p-3 sm:p-3.5 border-b border-slate-200 flex flex-col gap-2.5 bg-white shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[15px] sm:text-[16px] text-slate-900 tracking-tight">
              {currentOrder.orderNumber}
            </span>
            {isOrderFullyPaid && (
              <Badge variant="success" className="text-[10px] font-bold">
                LUNAS
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onCloseOrder(currentOrder);
                setIsMobileCartOpen(false);
              }}
              title="Mulai pesanan baru"
              className="h-8 px-2.5 text-xs text-slate-700 font-medium"
            >
              + Pesanan Baru
            </Button>
            <AnimatedTabs
              layoutId="register-order-type"
              value={currentOrder.type}
              onChange={handleTypeChange}
              options={[
                { id: 'dine_in', label: 'Dine In' },
                { id: 'takeaway', label: 'Takeaway' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {currentOrder.type === 'dine_in' && (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <Select
                aria-label="Pilih meja"
                value={currentOrder.tableNumber || ''}
                onChange={(e) =>
                  onUpdateOrder({
                    ...currentOrder,
                    tableNumber: Number(e.target.value) || null,
                  })
                }
                wrapperClassName="flex-1 min-w-0"
                className="h-10 text-xs bg-slate-50"
              >
                <option value="">Tanpa meja</option>
                {tables.map((t) => {
                  const occupiedByOther =
                    t.status === 'seated' &&
                    t.currentOrderId !== currentOrder.id;
                  return (
                    <option key={t.id} value={t.number} disabled={occupiedByOther}>
                      Meja {t.number} · {t.capacity} kursi · {t.area}
                      {occupiedByOther ? ' (terisi)' : ''}
                    </option>
                  );
                })}
              </Select>

              <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50 h-10 px-2 gap-1 shrink-0">
                <GuestsIcon className="w-3.5 h-3.5 text-slate-500" />
                <input
                  type="number"
                  aria-label="Jumlah tamu"
                  min={1}
                  max={20}
                  value={currentOrder.guestCount}
                  onChange={(e) =>
                    onUpdateOrder({
                      ...currentOrder,
                      guestCount: Math.max(1, parseInt(e.target.value, 10) || 1),
                    })
                  }
                  className="w-9 text-center bg-transparent font-semibold text-slate-900 tabular-nums focus:outline-none"
                />
              </div>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setCustomerSearch('');
              setIsCustomerPickerOpen(true);
            }}
            className="h-10 bg-slate-50 max-w-[180px] justify-start"
          >
            <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate">{currentOrder.customerName || 'Tamu'}</span>
          </Button>
        </div>
      </div>

      {/* Ticket Lines */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3 flex flex-col gap-2 min-h-[220px]">
        {currentOrder.lines.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mb-3">
              <ShoppingBag className="w-5 h-5 text-slate-400" />
            </div>
            <p className="font-semibold text-sm text-slate-900">Keranjang kosong</p>
            <p className="text-xs mt-1">Ketuk menu di sebelah kiri untuk menambahkan ke pesanan.</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {currentOrder.lines.map((line) => {
              const item = menuItemsMap.get(line.menuItemId);
              return (
                <motion.div
                  key={line.id}
                  layout={!shouldReduceMotion}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    'p-3 rounded-xl border transition-colors',
                    line.voided
                      ? 'bg-rose-50/50 border-rose-200 opacity-75'
                      : line.sent
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-white border-slate-300 shadow-2xs'
                  )}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    {item && (
                      <DishImage
                        item={item}
                        variant="thumb"
                        sizes="36px"
                        rounded="rounded-lg"
                        className="w-9 h-9 shrink-0"
                      />
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-bold text-sm text-slate-900 tabular-nums">
                          {line.quantity}x
                        </span>
                        <span
                          className={cn(
                            'font-semibold text-sm text-slate-900 leading-snug',
                            line.voided && 'line-through'
                          )}
                        >
                          {line.nameSnapshot}
                        </span>
                      </div>

                      {line.selectedModifiers.map((mod, i) => (
                        <span key={i} className="block text-xs text-slate-500 pl-3">
                          + {mod.optionName}{' '}
                          {mod.priceDeltaCents > 0 &&
                            `(${formatCents(mod.priceDeltaCents * line.quantity)})`}
                        </span>
                      ))}

                      {line.lineNote && (
                        <span className="block text-xs text-emerald-700 italic pl-3 mt-0.5">
                          &ldquo;{line.lineNote}&rdquo;
                        </span>
                      )}

                      {line.lineDiscountCents > 0 && !line.voided && (
                        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                          <span
                            className={cn(
                              'font-medium',
                              line.lineDiscountType === 'comp'
                                ? 'text-rose-700'
                                : 'text-emerald-700'
                            )}
                          >
                            {line.lineDiscountLabel || 'Diskon'}
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'font-semibold tabular-nums',
                                line.lineDiscountType === 'comp'
                                  ? 'text-rose-700'
                                  : 'text-emerald-700'
                              )}
                            >
                              −{formatCents(line.lineDiscountCents)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveLineDiscount(line)}
                              className="min-h-[36px] px-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      )}

                      {line.voided && (
                        <Badge variant="destructive" className="mt-1">
                          DIBATALKAN ({line.voidReason})
                        </Badge>
                      )}
                    </div>

                    <span className="font-bold text-sm text-slate-900 tabular-nums shrink-0">
                      {formatCents(line.lineTotalCents)}
                    </span>
                  </div>

                  {!line.voided && (
                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-200/70 relative">
                      <Badge
                        variant={line.sent ? 'secondary' : 'success'}
                        pulseDot={!line.sent}
                        className="text-[10px]"
                      >
                        {line.sent ? 'TERKIRIM' : 'BELUM DIKIRIM'}
                      </Badge>

                      <div className="flex items-center gap-1">
                        {!line.sent && (
                          <div className="flex items-center border border-slate-200 rounded-lg bg-white mr-1">
                            <button
                              type="button"
                              aria-label="Kurangi jumlah"
                              onClick={() => handleUpdateLineQuantity(line.id, -1)}
                              className="w-9 h-9 flex items-center justify-center text-slate-900 hover:bg-slate-100 rounded-l-lg font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <span className="px-1.5 text-xs font-bold tabular-nums text-slate-900">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Tambah jumlah"
                              onClick={() => handleUpdateLineQuantity(line.id, 1)}
                              className="w-9 h-9 flex items-center justify-center text-slate-900 hover:bg-slate-100 rounded-r-lg font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        )}

                        {!line.sent && item && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingLine(line);
                              setSelectedMenuItem(item);
                            }}
                            className="h-9 px-2.5 text-xs text-slate-600"
                          >
                            Ubah
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Aksi lainnya untuk ${line.nameSnapshot}`}
                          aria-expanded={openLineMenuId === line.id}
                          onClick={() =>
                            setOpenLineMenuId(openLineMenuId === line.id ? null : line.id)
                          }
                          className="w-9 h-9 text-slate-500"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>

                        <AnimatePresence>
                          {openLineMenuId === line.id && (
                            <motion.div
                              role="menu"
                              initial={shouldReduceMotion ? false : { opacity: 0, y: 6, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={shouldReduceMotion ? undefined : { opacity: 0, y: 4, scale: 0.96 }}
                              transition={{ duration: 0.14 }}
                              className="absolute right-0 bottom-11 z-20 w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-xl"
                            >
                              {!line.sent && item && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenLineMenuId(null);
                                    setEditingLine(line);
                                    setSelectedMenuItem(item);
                                  }}
                                  className="w-full h-10 px-3 text-left text-[13px] font-medium text-slate-800 hover:bg-slate-100"
                                >
                                  Ubah
                                </button>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenLineMenuId(null);
                                  setItemDiscKind('percent');
                                  setItemDiscVal('10');
                                  setItemDiscReason('');
                                  setItemDiscError('');
                                  setDiscountingLine(line);
                                }}
                                className="w-full h-10 px-3 text-left text-[13px] font-medium text-slate-800 hover:bg-slate-100"
                              >
                                Diskon menu…
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenLineMenuId(null);
                                  setCompReasonChoice(
                                    settings.compReasons[0] || 'Salah racik / order'
                                  );
                                  setCompOtherText('');
                                  setCompError('');
                                  setCompingLine(line);
                                }}
                                className="w-full h-10 px-3 text-left text-[13px] font-medium text-slate-800 hover:bg-slate-100"
                              >
                                Komplimen menu…
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenLineMenuId(null);
                                  if (line.sent) {
                                    setVoidingLine(line);
                                  } else {
                                    handleUpdateLineQuantity(line.id, -line.quantity);
                                  }
                                }}
                                className="w-full h-10 px-3 text-left text-[13px] font-medium text-rose-600 hover:bg-rose-50"
                              >
                                {line.sent ? 'Batalkan item…' : 'Hapus'}
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Footer Totals & Actions */}
      <div className="p-3 sm:p-3.5 border-t border-slate-200 bg-slate-50/80 flex flex-col gap-2.5 sm:gap-3 shrink-0">
        <div>
          <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Catatan Dapur / Bar (Alergi / Request)
          </label>
          <Input
            type="text"
            value={currentOrder.prepNote}
            onChange={(e) =>
              onUpdateOrder({ ...currentOrder, prepNote: e.target.value })
            }
            placeholder="cth. Es batu sedikit, tanpa gula..."
            className="h-10 text-[13px]"
          />
        </div>

        <Button
          variant="outline"
          onClick={() => setIsDiscountSheetOpen(true)}
          className="w-full justify-center"
        >
          <BadgePercent className="w-4 h-4 text-emerald-600" />
          <span>Diskon & Kupon</span>
        </Button>

        <OrderTotals order={currentOrder} settings={settings} showPaymentRows />

        {settings.kdsEnabled && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => {
                onHoldOrder(currentOrder);
                setIsMobileCartOpen(false);
              }}
              disabled={activeLines.length === 0}
              className="h-11"
            >
              <PauseCircle className="w-4 h-4 text-slate-500" />
              Tahan Draf
            </Button>

            <Button
              variant="default"
              onClick={() => {
                handleSendToKitchen();
                setIsMobileCartOpen(false);
              }}
              disabled={unsentCount === 0}
              className="h-11"
            >
              <Send className="w-4 h-4" />
              {unsentCount > 0 ? `Kirim (${unsentCount})` : 'Sudah Terkirim'}
            </Button>
          </div>
        )}

        {isOrderFullyPaid ? (
          <div className="flex flex-col gap-2.5">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-sm block">Pesanan Lunas</span>
                  <span className="text-xs text-emerald-700">Pembayaran selesai dicatat</span>
                </div>
              </div>
              <Badge variant="success" className="font-bold text-xs">LUNAS</Badge>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  onOpenReceipt(currentOrder);
                  setIsMobileCartOpen(false);
                }}
                className="flex-1"
              >
                <Printer className="w-4 h-4" />
                Cetak Struk
              </Button>
              <Button
                variant="success"
                size="lg"
                onClick={() => {
                  onCloseOrder(currentOrder);
                  setIsMobileCartOpen(false);
                }}
                className="flex-1"
              >
                <CheckCircle className="w-5 h-5" />
                Selesai & Pesanan Baru
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="success"
            size="lg"
            onClick={() => {
              if (unsentLines.length > 0) {
                const stockCheck = canSend(unsentLines, menuItems);
                if (stockCheck.ok === false) {
                  onShowToast(
                    `Stok tidak cukup: ${stockCheck.itemName} tersisa ${stockCheck.remaining} porsi.`,
                    'error'
                  );
                  return;
                }
              }
              setIsPaymentOpen(true);
              setIsMobileCartOpen(false);
            }}
            disabled={activeLines.length === 0}
            className="w-full"
          >
            <span>Bayar</span>
            <span className="tabular-nums font-bold">
              ({formatCents(remainingBalanceCents)})
            </span>
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div
      className={cn(
        'flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden bg-slate-50 relative',
        activeLines.length > 0 && 'pb-24 md:pb-0'
      )}
    >
      {/* LEFT: MENU GRID */}
      <div
        className="flex-1 flex flex-col min-w-0 p-3 sm:p-4 overflow-hidden"
      >
        {/* Happy Hour Banner */}
        <AnimatePresence>
          {liveScheduledRules.length > 0 && !hhBannerDismissed && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.2 }}
              className="mb-2.5 min-h-[42px] px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs sm:text-[13px] font-semibold text-emerald-800 shrink-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Timer className="w-4 h-4 shrink-0 text-emerald-600" />
                <span className="truncate">
                  Jam Ngopi hingga {formatHHMM(liveScheduledRules[0].endTime!)}:{' '}
                  {liveScheduledRules.map((r) => r.name).join(', ')}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sembunyikan banner Jam Ngopi"
                onClick={() => setHhBannerDismissed(true)}
                className="w-9 h-9 -mr-1.5 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900 shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search + Tile Style Toggle */}
        <div className="flex items-center gap-2 mb-3 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama menu atau kode (mis. KPI-01)..."
              className="pl-10 pr-10"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-10 h-11 absolute right-0 top-0 text-slate-400 hover:text-slate-700 flex items-center justify-center"
                aria-label="Hapus pencarian"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <AnimatedTabs
            layoutId="register-tile-tabs"
            value={tileStyle}
            onChange={(nextStyle) =>
              onSaveSettings({ ...settings, registerTileStyle: nextStyle })
            }
            options={[
              {
                id: 'photo',
                label: (
                  <span className="inline-flex items-center" title="Ubin Foto">
                    <LayoutGrid className="w-4 h-4" />
                    <span className="sr-only">Ubin Foto</span>
                  </span>
                ),
              },
              {
                id: 'compact',
                label: (
                  <span className="inline-flex items-center" title="Ubin Ringkas">
                    <Rows3 className="w-4 h-4" />
                    <span className="sr-only">Ubin Ringkas</span>
                  </span>
                ),
              },
            ]}
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 shrink-0">
          {[
            { id: 'all', name: 'Semua Menu' },
            ...visibleCategories.map((c) => ({ id: c.id, name: c.name })),
          ].map((cat) => {
            const isActive = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={cn(
                  'relative h-10 px-4 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors border shrink-0 cursor-pointer',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20',
                  isActive
                    ? 'text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100/80 hover:text-slate-900'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="register-cat-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 450, damping: 34 }
                    }
                    className="absolute inset-0 rounded-xl bg-slate-900 shadow-xs"
                  />
                )}
                <span className="relative z-10">{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* 86 Board Strip */}
        {(eightySixedItems.length > 0 || lowStockItems.length > 0) && (
          <div className="mb-2.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs shadow-2xs shrink-0">
            <div className="truncate text-slate-600">
              {eightySixedItems.length > 0 && (
                <span>
                  <strong className="text-rose-700">Habis:</strong>{' '}
                  {eightySixedItems.map((m) => m.name).join(', ')}
                </span>
              )}
              {eightySixedItems.length > 0 && lowStockItems.length > 0 && (
                <span> · </span>
              )}
              {lowStockItems.length > 0 && (
                <span>
                  <strong className="text-amber-700">Menipis:</strong>{' '}
                  {lowStockItems
                    .map((m) => `${m.name} (${m.stockOnHand})`)
                    .join(', ')}
                </span>
              )}
            </div>
            <a
              href="#/inventory"
              className="text-slate-900 font-semibold hover:underline shrink-0"
            >
              Inventori
            </a>
          </div>
        )}

        {/* Item Tile Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {filteredItems.length === 0 ? (
            <div className="h-48 rounded-xl border border-dashed border-slate-200 bg-white flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <Search className="w-7 h-7 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-900">Menu tidak ditemukan</p>
              <p className="text-xs mt-1">Coba kata kunci lain atau pilih kategori Semua Menu.</p>
            </div>
          ) : (
            <div
              className="grid gap-2.5 sm:gap-3 pb-4"
              style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}
            >
              {filteredItems.map((item, idx) => {
                const st = stockStatus(item);
                const isUnavailable = !item.available || st === 'out';
                const hhRule = scheduledRuleForItem(discountRules, item, now);
                const hasMods = item.modifierGroupIds.length > 0;

                let badgeNode: React.ReactNode = null;
                let badgeAria = '';
                if (isUnavailable) {
                  badgeNode = (
                    <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                      Habis
                    </Badge>
                  );
                  badgeAria = ', Habis';
                } else if (st === 'low') {
                  badgeNode = (
                    <Badge variant="warning" className="px-1.5 py-0 text-[10px] tabular-nums">
                      {item.stockOnHand} sisa
                    </Badge>
                  );
                  badgeAria = `, ${item.stockOnHand} tersisa`;
                } else if (hhRule) {
                  badgeNode = (
                    <Badge variant="success" className="px-1.5 py-0 text-[10px] tabular-nums">
                      {scheduledRuleBadgeText(hhRule)}
                    </Badge>
                  );
                  badgeAria = ', harga Jam Ngopi';
                } else if (hasMods) {
                  badgeNode = (
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                      Opsi
                    </Badge>
                  );
                }

                const ariaName = `${item.name}, ${formatCents(item.priceCents)}${badgeAria}`;

                if (tileStyle === 'compact') {
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      disabled={isUnavailable}
                      aria-disabled={isUnavailable}
                      aria-label={ariaName}
                      onClick={() => handleItemTileClick(item)}
                      whileHover={
                        isUnavailable || shouldReduceMotion
                          ? undefined
                          : { y: -2, transition: { duration: 0.15 } }
                      }
                      whileTap={
                        isUnavailable || shouldReduceMotion
                          ? undefined
                          : { scale: 0.97 }
                      }
                      className={cn(
                        'h-[108px] p-3 rounded-xl border text-left flex flex-col justify-between transition-colors shadow-2xs',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20',
                        isUnavailable
                          ? 'bg-slate-100 border-slate-200 cursor-not-allowed opacity-70'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md cursor-pointer'
                      )}
                    >
                      <div>
                        <span className="font-serif font-semibold text-[15px] leading-snug text-slate-900 line-clamp-2 block">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          {item.code}
                        </span>
                      </div>
                      <div className="flex items-center justify-between w-full gap-1">
                        <span className="font-bold text-[14px] text-slate-900 tabular-nums">
                          {formatCents(item.priceCents)}
                        </span>
                        {badgeNode}
                      </div>
                    </motion.button>
                  );
                }

                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    disabled={isUnavailable}
                    aria-disabled={isUnavailable}
                    aria-label={ariaName}
                    onClick={() => handleItemTileClick(item)}
                    whileHover={
                      isUnavailable || shouldReduceMotion
                        ? undefined
                        : { y: -2, transition: { duration: 0.15 } }
                    }
                    whileTap={
                      isUnavailable || shouldReduceMotion
                        ? undefined
                        : { scale: 0.97 }
                    }
                    className={cn(
                      'rounded-xl border text-left flex flex-col overflow-hidden transition-colors shadow-2xs',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20',
                      isUnavailable
                        ? 'bg-white border-slate-200 cursor-not-allowed'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md cursor-pointer'
                    )}
                  >
                    <div
                      className={cn(
                        'w-full aspect-[3/2] bg-slate-100',
                        isUnavailable && 'opacity-45 grayscale-[60%]'
                      )}
                    >
                      <DishImage
                        item={item}
                        variant="tile"
                        priority={idx < 8 ? 'high' : 'auto'}
                        sizes="(min-width: 1280px) 180px, (min-width: 768px) 200px, 48vw"
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between w-full">
                      <span className="font-serif font-semibold text-[14px] sm:text-[15px] leading-[19px] text-slate-900 line-clamp-2 min-h-[38px] block">
                        {item.name}
                      </span>
                      <div className="mt-1.5 flex items-center justify-between w-full gap-1">
                        <span className="font-bold text-[14px] leading-none text-slate-900 tabular-nums">
                          {formatCents(item.priceCents)}
                        </span>
                        {badgeNode}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* RIGHT: ORDER TICKET PANEL (DESKTOP) */}
      <div className="hidden md:flex w-[320px] lg:w-[376px] xl:w-[408px] bg-white border-l border-slate-200 flex-col min-h-0 h-full shrink-0">
        {orderTicketContent}
      </div>

      {/* FLOATING CART BAR (MOBILE) */}
      <AnimatePresence>
        {activeLines.length > 0 && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 24 }}
            className="md:hidden fixed bottom-4 left-4 right-4 z-40"
          >
            <Button
              variant="default"
              size="lg"
              onClick={() => setIsMobileCartOpen(true)}
              className={cn(
                'w-full justify-between px-4 py-3.5 shadow-xl text-white rounded-2xl border cursor-pointer',
                isOrderFullyPaid
                  ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-500'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700'
              )}
            >
              <span className="flex items-center gap-2.5">
                <div
                  className={cn(
                    'w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs',
                    isOrderFullyPaid
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-500/20 text-emerald-400'
                  )}
                >
                  {totalQtyCount}
                </div>
                <span className="font-semibold text-sm">
                  {isOrderFullyPaid ? 'Pesanan Lunas' : 'Keranjang Pesanan'}
                </span>
              </span>
              <span className="flex items-center gap-2 font-bold text-base tabular-nums">
                <span>{formatCents(currentOrder.totalDueCents)}</span>
                <span className="text-xs bg-white/20 px-2 py-1 rounded-lg font-medium">
                  {isOrderFullyPaid ? 'Struk / Selesai →' : 'Buka →'}
                </span>
              </span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE BOTTOM SHEET FOR CART */}
      <Sheet
        open={isMobileCartOpen}
        onClose={() => setIsMobileCartOpen(false)}
        side="bottom"
        className="max-h-[92dvh] rounded-t-3xl"
      >
        <div className="flex flex-col h-full max-h-[90dvh] overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
            <div>
              <h3 className="font-serif font-semibold text-base text-slate-900">
                Detail Pesanan {currentOrder.orderNumber}
              </h3>
              <p className="text-xs text-slate-500">
                {totalQtyCount} item · {formatCents(currentOrder.totalDueCents)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileCartOpen(false)}
              className="text-slate-500"
              aria-label="Tutup keranjang"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto flex flex-col min-h-0">
            {orderTicketContent}
          </div>
        </div>
      </Sheet>

      {/* Modals */}
      <ModifierDialog
        isOpen={Boolean(selectedMenuItem)}
        item={selectedMenuItem}
        editingLine={editingLine}
        maxQuantity={
          selectedMenuItem
            ? availableToAdd(selectedMenuItem, currentOrder) +
              (editingLine ? editingLine.quantity : 0)
            : Infinity
        }
        modifierGroups={modifierGroups}
        onClose={() => {
          setSelectedMenuItem(null);
          setEditingLine(null);
        }}
        onConfirm={handleConfirmModifierDialog}
      />

      <VoidDialog
        isOpen={Boolean(voidingLine)}
        line={voidingLine}
        onClose={() => setVoidingLine(null)}
        onConfirmVoid={(_lineId, reason) => handleVoidLineConfirm(reason)}
      />

      <PaymentDialog
        isOpen={isPaymentOpen}
        order={currentOrder}
        currentShift={currentShift}
        activeOperator={activeOperator}
        settings={settings}
        onClose={() => setIsPaymentOpen(false)}
        onRecordPayment={handleRecordPayment}
        onOpenReceipt={onOpenReceipt}
      />

      <DiscountSheet
        open={isDiscountSheetOpen}
        order={currentOrder}
        discountRules={discountRules}
        operators={operators}
        activeOperator={activeOperator}
        onAddOrderDiscount={(od: OrderDiscount) => {
          const nowIso = new Date().toISOString();
          recalcAndUpdate({
            ...currentOrder,
            orderDiscounts: [...currentOrder.orderDiscounts, od],
            timeline: [
              ...currentOrder.timeline,
              {
                timestamp: nowIso,
                description: `Menerapkan ${od.name} (−${formatCents(od.amountCents)}), alasan: ${od.reason}${od.approvedBy ? `, disetujui oleh ${od.approvedBy}` : ''}`,
                operatorName: activeOperator.name,
              },
            ],
          });
        }}
        onRemoveOrderDiscount={(id) => {
          recalcAndUpdate({
            ...currentOrder,
            orderDiscounts: currentOrder.orderDiscounts.filter((d) => d.id !== id),
          });
        }}
        onShowToast={onShowToast}
        onClose={() => setIsDiscountSheetOpen(false)}
      />

      {/* Customer Picker Modal */}
      <Dialog
        open={isCustomerPickerOpen}
        onClose={() => setIsCustomerPickerOpen(false)}
        titleId="cust-picker-title"
        maxWidthClass="max-w-[440px]"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <h2 id="cust-picker-title" className="font-serif font-semibold text-lg text-slate-900">
            Pilih Tamu
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsCustomerPickerOpen(false)}
            aria-label="Tutup daftar tamu"
            className="-mr-2 text-slate-500"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">
          <Input
            type="text"
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder="Cari nama atau nomor HP..."
          />
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
            {currentOrder.customerId && (
              <button
                type="button"
                onClick={() => {
                  onUpdateOrder({ ...currentOrder, customerId: null, customerName: null });
                  setIsCustomerPickerOpen(false);
                }}
                className="w-full h-11 px-3 text-left text-[13px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                Hapus tamu terpilih
              </button>
            )}
            {filteredCustomers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onUpdateOrder({ ...currentOrder, customerId: c.id, customerName: c.name });
                  setIsCustomerPickerOpen(false);
                }}
                className="w-full min-h-[48px] px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.phone}</div>
                </div>
                {currentOrder.customerId === c.id && (
                  <Check className="w-4 h-4 text-emerald-600" />
                )}
              </button>
            ))}
          </div>
        </div>
      </Dialog>

      {/* Item Discount Modal */}
      <Dialog
        open={Boolean(discountingLine)}
        onClose={() => setDiscountingLine(null)}
        titleId="item-disc-title"
        maxWidthClass="max-w-[420px]"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <h2 id="item-disc-title" className="font-serif font-semibold text-lg text-slate-900">
            Diskon {discountingLine?.nameSnapshot}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDiscountingLine(null)}
            aria-label="Tutup diskon item"
            className="-mr-2 text-slate-500"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
        <form onSubmit={handleSaveItemDiscount} className="p-5 space-y-4">
          <AnimatedTabs
            layoutId="register-item-disc-kind"
            fullWidth
            value={itemDiscKind}
            onChange={(val) => {
              setItemDiscKind(val);
              setItemDiscVal(val === 'percent' ? '10' : '5000');
            }}
            options={[
              { id: 'percent', label: 'Persentase (%)' },
              { id: 'amount', label: 'Potongan Rp / item' },
            ]}
          />
          {itemDiscKind === 'percent' && (
            <div className="grid grid-cols-3 gap-2">
              {['10', '20', '50'].map((pct) => (
                <Button
                  key={pct}
                  variant={itemDiscVal === pct ? 'default' : 'outline'}
                  onClick={() => setItemDiscVal(pct)}
                  className="tabular-nums"
                >
                  {pct}%
                </Button>
              ))}
            </div>
          )}
          <Input
            type="number"
            step={itemDiscKind === 'percent' ? '1' : '1000'}
            value={itemDiscVal}
            onChange={(e) => setItemDiscVal(e.target.value)}
            className="tabular-nums font-semibold"
          />
          <Input
            type="text"
            maxLength={60}
            value={itemDiscReason}
            onChange={(e) => setItemDiscReason(e.target.value)}
            placeholder="cth. Porsi kecil / Koreksi"
          />
          {itemDiscError && (
            <p className="text-xs font-medium text-rose-600">{itemDiscError}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDiscountingLine(null)}>
              Batal
            </Button>
            <Button type="submit" variant="default">
              Terapkan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Comp Item Modal */}
      <Dialog
        open={Boolean(compingLine)}
        onClose={() => setCompingLine(null)}
        titleId="comp-item-title"
        maxWidthClass="max-w-[420px]"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <h2 id="comp-item-title" className="font-serif font-semibold text-lg text-slate-900">
            Komplimen {compingLine?.nameSnapshot}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCompingLine(null)}
            aria-label="Tutup komplimen item"
            className="-mr-2 text-slate-500"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
        <form onSubmit={handleSaveComp} className="p-5 space-y-3 overflow-y-auto">
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {[...settings.compReasons, 'Lainnya'].map((r) => (
              <label
                key={r}
                className="min-h-[44px] px-3 flex items-center gap-2.5 text-sm text-slate-900 cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="radio"
                  name="comp-reason"
                  checked={compReasonChoice === r}
                  onChange={() => setCompReasonChoice(r)}
                  className="accent-slate-900"
                />
                <span>{r}</span>
              </label>
            ))}
          </div>
          {compReasonChoice === 'Lainnya' && (
            <Input
              type="text"
              value={compOtherText}
              onChange={(e) => setCompOtherText(e.target.value)}
              placeholder="Masukkan alasan komplimen..."
            />
          )}
          <p className="text-xs text-slate-500">
            Komplimen mengratiskan penuh harga item ini dan memerlukan PIN manajer.
            {activeOperator.role === 'manager' && ` Disetujui oleh ${activeOperator.name}.`}
          </p>
          {compError && <p className="text-xs font-medium text-rose-600">{compError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCompingLine(null)}>
              Batal
            </Button>
            <Button type="submit" variant="destructive">
              Berikan Komplimen
            </Button>
          </div>
        </form>
      </Dialog>

      <ManagerPinDialog
        open={Boolean(pinRequest)}
        actionSummary={pinRequest?.summary || ''}
        operators={operators}
        onApprove={(mgr) => pinRequest?.onApprove(mgr)}
        onCancel={() => setPinRequest(null)}
      />
    </div>
  );
}
