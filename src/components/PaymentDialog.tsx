import { useState, useEffect, useMemo } from 'react';
import { Order, Shift, Operator, RestaurantSettings, PaymentRecord } from '../types';
import { formatCents } from '../storage';
import { cn } from '../lib/cn';
import { AnimatedTabs, Badge, Button, Dialog, Input } from './ui';
import {
  CreditCard,
  Banknote,
  Split,
  AlertTriangle,
  X,
  Check,
  Minus,
  Plus,
  Trash2,
} from 'lucide-react';

interface PaymentDialogProps {
  isOpen: boolean;
  order: Order | null;
  currentShift: Shift | undefined;
  activeOperator: Operator;
  settings: RestaurantSettings;
  onClose: () => void;
  onRecordPayment: (payments: PaymentRecord[]) => void;
  onOpenReceipt: (order: Order) => void;
}

type PaymentTab = 'card_demo' | 'cash' | 'split';
type SplitMode = 'per_menu' | 'per_nominal';

export function PaymentDialog({
  isOpen,
  order,
  currentShift,
  activeOperator,
  onClose,
  onRecordPayment,
}: PaymentDialogProps) {
  const [activeTab, setActiveTab] = useState<PaymentTab>('card_demo');
  const [tenderedCents, setTenderedCents] = useState<number>(0);

  // Split bill states
  const [splitMode, setSplitMode] = useState<SplitMode>('per_menu');
  const [splitMethod, setSplitMethod] = useState<'cash' | 'card_demo'>('card_demo');
  const [splitAmountInput, setSplitAmountInput] = useState<string>('');
  const [splitTenderedCents, setSplitTenderedCents] = useState<number>(0);
  const [selectedQtyByLineId, setSelectedQtyByLineId] = useState<Record<string, number>>({});
  const [pendingPayments, setPendingPayments] = useState<PaymentRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const remainingBalanceCents = order
    ? Math.max(0, order.totalDueCents - order.amountPaidCents)
    : 0;

  const pendingPaidCents = pendingPayments.reduce((acc, p) => acc + p.amountCents, 0);
  const currentRemainingCents = Math.max(0, remainingBalanceCents - pendingPaidCents);

  useEffect(() => {
    if (isOpen && order) {
      if (remainingBalanceCents <= 0) {
        onClose();
        return;
      }
      setActiveTab('card_demo');
      setTenderedCents(remainingBalanceCents);
      setSplitMode('per_menu');
      setSplitMethod('card_demo');
      setSplitAmountInput(String(Math.round(remainingBalanceCents / 100)));
      setSplitTenderedCents(remainingBalanceCents);
      setSelectedQtyByLineId({});
      setPendingPayments([]);
      setErrorMessage(null);
    }
  }, [isOpen, order, remainingBalanceCents, onClose]);

  const isShiftOpen = Boolean(currentShift && currentShift.status === 'open');

  const activeLines = useMemo(
    () => (order ? order.lines.filter((l) => !l.voided && l.quantity > 0) : []),
    [order]
  );

  const paidQtyByLineId = useMemo(() => {
    const map: Record<string, number> = {};
    if (!order) return map;
    for (const p of order.payments) {
      if (!p.splitItems) continue;
      for (const si of p.splitItems) {
        map[si.lineId] = (map[si.lineId] || 0) + si.quantity;
      }
    }
    return map;
  }, [order]);

  const allocatedQtyByLineId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of pendingPayments) {
      if (!p.splitItems) continue;
      for (const si of p.splitItems) {
        map[si.lineId] = (map[si.lineId] || 0) + si.quantity;
      }
    }
    return map;
  }, [pendingPayments]);

  const availableQtyByLineId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of activeLines) {
      const used = (paidQtyByLineId[line.id] || 0) + (allocatedQtyByLineId[line.id] || 0);
      map[line.id] = Math.max(0, line.quantity - used);
    }
    return map;
  }, [activeLines, paidQtyByLineId, allocatedQtyByLineId]);

  const totalAvailableQty = useMemo(
    () => activeLines.reduce((sum, l) => sum + (availableQtyByLineId[l.id] || 0), 0),
    [activeLines, availableQtyByLineId]
  );

  // Net price per line (subtotal minus line-level discount)
  const lineNetCents = (line: (typeof activeLines)[number]) =>
    Math.max(0, line.lineTotalCents - line.lineDiscountCents);

  const unassignedNetCents = useMemo(() => {
    return activeLines.reduce((sum, line) => {
      const avail = availableQtyByLineId[line.id] || 0;
      if (avail <= 0) return sum;
      if (avail === line.quantity) return sum + lineNetCents(line);
      return sum + Math.round((lineNetCents(line) * avail) / line.quantity);
    }, 0);
  }, [activeLines, availableQtyByLineId]);

  const selectedSummary = useMemo(() => {
    let selectedQtyCount = 0;
    let selectedSubtotalCents = 0;
    const splitItems: Array<{ lineId: string; name: string; quantity: number }> = [];

    for (const line of activeLines) {
      const avail = availableQtyByLineId[line.id] || 0;
      const sel = Math.min(avail, Math.max(0, selectedQtyByLineId[line.id] || 0));
      if (sel <= 0) continue;
      selectedQtyCount += sel;
      const partNet =
        sel === line.quantity
          ? lineNetCents(line)
          : Math.round((lineNetCents(line) * sel) / line.quantity);
      selectedSubtotalCents += partNet;
      splitItems.push({ lineId: line.id, name: line.nameSnapshot, quantity: sel });
    }

    const isSelectingAllRemaining =
      selectedQtyCount > 0 && selectedQtyCount === totalAvailableQty;

    let selectedDueCents = 0;
    if (selectedQtyCount > 0) {
      if (isSelectingAllRemaining || totalAvailableQty === 0) {
        selectedDueCents = currentRemainingCents;
      } else if (unassignedNetCents > 0) {
        selectedDueCents = Math.min(
          currentRemainingCents,
          Math.round(((currentRemainingCents * selectedSubtotalCents) / unassignedNetCents) / 100) *
            100
        );
      }
    }

    return {
      selectedQtyCount,
      selectedSubtotalCents,
      selectedDueCents,
      isSelectingAllRemaining,
      splitItems,
    };
  }, [
    activeLines,
    availableQtyByLineId,
    selectedQtyByLineId,
    totalAvailableQty,
    currentRemainingCents,
    unassignedNetCents,
  ]);

  // Keep split cash tendered synchronized with current target amount when selection/amount changes
  const parsedSplitNominalCents = Math.max(
    0,
    Math.round((parseFloat(splitAmountInput || '0') || 0) * 100)
  );
  const splitTargetAmountCents =
    splitMode === 'per_menu' ? selectedSummary.selectedDueCents : parsedSplitNominalCents;

  useEffect(() => {
    setSplitTenderedCents(splitTargetAmountCents);
  }, [splitTargetAmountCents, splitMethod, splitMode]);

  const buildQuickAmounts = (targetCents: number) => {
    const raw = [
      { label: 'Uang Pas', value: targetCents },
      { label: 'Rp 20.000', value: 2000000 },
      { label: 'Rp 50.000', value: 5000000 },
      { label: 'Rp 100.000', value: 10000000 },
      { label: 'Rp 200.000', value: 20000000 },
      {
        label: `Bulat 10rb (${formatCents(Math.ceil(targetCents / 1000000) * 1000000)})`,
        value: Math.ceil(targetCents / 1000000) * 1000000,
      },
      {
        label: `Bulat 50rb (${formatCents(Math.ceil(targetCents / 5000000) * 5000000)})`,
        value: Math.ceil(targetCents / 5000000) * 5000000,
      },
    ].filter((a) => a.value >= targetCents && targetCents > 0);

    const seen = new Set<number>();
    return raw.filter((a) => {
      if (seen.has(a.value)) return false;
      seen.add(a.value);
      return true;
    });
  };

  const quickAmounts = buildQuickAmounts(currentRemainingCents);
  const splitQuickAmounts = buildQuickAmounts(splitTargetAmountCents);

  const handleProcessCash = () => {
    setErrorMessage(null);
    if (!isShiftOpen || !currentShift) {
      setErrorMessage(
        'Pembayaran tunai diblokir: Belum ada shift aktif. Buka shift terlebih dahulu di menu Shift.'
      );
      return;
    }
    if (tenderedCents < currentRemainingCents) {
      setErrorMessage(
        `Uang diterima minimal harus sebesar sisa tagihan (${formatCents(currentRemainingCents)})`
      );
      return;
    }

    const changeDue = tenderedCents - currentRemainingCents;
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift.id,
      method: 'cash',
      amountCents: currentRemainingCents,
      tenderedCents: tenderedCents,
      changeDueCents: changeDue,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    onRecordPayment([payment]);
  };

  const handleProcessCardDemo = () => {
    setErrorMessage(null);
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift?.id || null,
      method: 'card_demo',
      amountCents: currentRemainingCents,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    onRecordPayment([payment]);
  };

  const updateLineSelectedQty = (lineId: string, nextQty: number) => {
    const avail = availableQtyByLineId[lineId] || 0;
    const clamped = Math.max(0, Math.min(avail, nextQty));
    setErrorMessage(null);
    setSelectedQtyByLineId((prev) => ({
      ...prev,
      [lineId]: clamped,
    }));
  };

  const handleSelectAllRemaining = () => {
    setErrorMessage(null);
    const all: Record<string, number> = {};
    for (const line of activeLines) {
      const avail = availableQtyByLineId[line.id] || 0;
      if (avail > 0) all[line.id] = avail;
    }
    setSelectedQtyByLineId(all);
  };

  const buildCurrentSplitPayment = (): PaymentRecord | null => {
    setErrorMessage(null);
    const amountCents =
      splitMode === 'per_menu' ? selectedSummary.selectedDueCents : parsedSplitNominalCents;

    if (splitMode === 'per_menu' && selectedSummary.selectedQtyCount === 0) {
      setErrorMessage('Pilih minimal 1 menu untuk dibayar pada bagian ini.');
      return null;
    }

    if (isNaN(amountCents) || amountCents <= 0) {
      setErrorMessage('Masukkan nominal pembayaran yang valid dan lebih dari 0.');
      return null;
    }

    if (amountCents > currentRemainingCents) {
      setErrorMessage(
        `Nominal split tidak boleh melebihi sisa tagihan (${formatCents(currentRemainingCents)})`
      );
      return null;
    }

    if (splitMethod === 'cash') {
      if (!isShiftOpen || !currentShift) {
        setErrorMessage('Pembayaran tunai diblokir: Belum ada shift aktif.');
        return null;
      }
      if (splitTenderedCents < amountCents) {
        setErrorMessage(
          `Uang tunai diterima minimal ${formatCents(amountCents)} untuk bagian ini.`
        );
        return null;
      }
    }

    return {
      id: `pay-${Date.now()}-${pendingPayments.length}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift?.id || null,
      method: splitMethod,
      amountCents,
      ...(splitMethod === 'cash'
        ? {
            tenderedCents: splitTenderedCents,
            changeDueCents: Math.max(0, splitTenderedCents - amountCents),
          }
        : {}),
      ...(splitMode === 'per_menu' && selectedSummary.splitItems.length > 0
        ? { splitItems: selectedSummary.splitItems }
        : {}),
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };
  };

  const handleAddSplitPayment = () => {
    const newPayment = buildCurrentSplitPayment();
    if (!newPayment) return;

    const updated = [...pendingPayments, newPayment];
    setPendingPayments(updated);
    setSelectedQtyByLineId({});

    const nextRemaining = currentRemainingCents - newPayment.amountCents;
    setSplitAmountInput(String(Math.round(nextRemaining / 100)));
  };

  const handlePaySelectedPartNow = () => {
    const newPayment = buildCurrentSplitPayment();
    if (!newPayment) return;
    onRecordPayment([newPayment]);
  };

  const handleCommitSplitPayments = () => {
    setErrorMessage(null);
    if (pendingPayments.length === 0) {
      setErrorMessage('Tambahkan minimal 1 bagian pembayaran terlebih dahulu.');
      return;
    }
    onRecordPayment(pendingPayments);
  };

  const hasPriorUnattributedPayment = Boolean(
    order &&
      order.amountPaidCents > 0 &&
      order.payments.some((p) => !p.splitItems || p.splitItems.length === 0)
  );

  return (
    <Dialog
      open={isOpen && Boolean(order)}
      onClose={onClose}
      titleId="payment-dialog-title"
      maxWidthClass="max-w-[640px]"
      fullscreenOnMobileAndTablet
    >
      {order && (
        <>
          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
            <div>
              <h3 id="payment-dialog-title" className="font-display font-bold text-lg text-slate-900">
                Terima Pembayaran
              </h3>
              <p className="text-[13px] text-slate-500">
                Pesanan {order.orderNumber} •{' '}
                {order.type === 'dine_in' ? `Meja ${order.tableNumber ?? '-'}` : 'Bawa Pulang'}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="-mr-2 text-slate-500 shrink-0"
              aria-label="Tutup dialog pembayaran"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
            <div className="w-full max-w-[640px] mx-auto flex flex-col gap-4 sm:gap-5">
            {/* Balance Card */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-slate-500 block uppercase tracking-wider font-semibold">
                  Sisa Tagihan
                </span>
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCents(currentRemainingCents)}
                </span>
              </div>
              {order.amountPaidCents > 0 && (
                <Badge variant="success" className="tabular-nums">
                  Sudah dibayar: {formatCents(order.amountPaidCents)}
                </Badge>
              )}
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[13px] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <AnimatedTabs
              layoutId="payment-method-tabs"
              fullWidth
              value={activeTab}
              onChange={(val) => {
                setErrorMessage(null);
                setActiveTab(val);
              }}
              options={[
                {
                  id: 'card_demo',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 shrink-0" />
                      <span>QRIS / Kartu</span>
                    </span>
                  ),
                },
                {
                  id: 'cash',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 shrink-0" />
                      <span>Tunai</span>
                    </span>
                  ),
                },
                {
                  id: 'split',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <Split className="w-4 h-4 shrink-0" />
                      <span>Bayar Pisah</span>
                    </span>
                  ),
                },
              ]}
            />

            {activeTab === 'card_demo' && (
              <div className="flex flex-col gap-4 py-1">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] flex flex-col gap-0.5">
                  <span className="font-bold">Simulasi QRIS / Kartu — tidak memotong saldo nyata</span>
                  <span>
                    Dalam mode demo, transaksi non-tunai dicatat langsung tanpa terhubung ke mesin EDC.
                  </span>
                </div>

                <div className="flex justify-between items-center py-1 text-[15px]">
                  <span className="text-slate-600">Total Bayar:</span>
                  <span className="font-bold text-slate-900 tabular-nums text-lg">
                    {formatCents(currentRemainingCents)}
                  </span>
                </div>

                <Button variant="success" size="lg" onClick={handleProcessCardDemo} className="w-full">
                  <CreditCard className="w-5 h-5" />
                  Proses QRIS / Kartu ({formatCents(currentRemainingCents)})
                </Button>
              </div>
            )}

            {activeTab === 'cash' && (
              <div className="flex flex-col gap-4">
                {!isShiftOpen && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[13px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Pembayaran tunai diblokir karena belum ada shift yang dibuka.</span>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-slate-900">
                    Uang Tunai Diterima
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[15px] font-semibold">
                      Rp
                    </span>
                    <Input
                      type="number"
                      step="1000"
                      disabled={!isShiftOpen}
                      value={Math.round(tenderedCents / 100)}
                      onChange={(e) => {
                        const val = Math.round(parseFloat(e.target.value || '0') * 100);
                        setTenderedCents(isNaN(val) ? 0 : val);
                      }}
                      className="pl-10 text-base font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {quickAmounts.map((q, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="sm"
                      disabled={!isShiftOpen}
                      onClick={() => setTenderedCents(q.value)}
                      className="bg-slate-50"
                    >
                      {q.label}
                    </Button>
                  ))}
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex justify-between items-center">
                  <span className="text-sm font-medium text-slate-700">Kembalian:</span>
                  <span className="text-lg font-bold text-emerald-700 tabular-nums">
                    {formatCents(Math.max(0, tenderedCents - currentRemainingCents))}
                  </span>
                </div>

                <Button
                  variant="success"
                  size="lg"
                  onClick={handleProcessCash}
                  disabled={!isShiftOpen || tenderedCents < currentRemainingCents}
                  className="w-full"
                >
                  <Banknote className="w-5 h-5" />
                  Catat Pembayaran Tunai
                </Button>
              </div>
            )}

            {activeTab === 'split' && (
              <div className="flex flex-col gap-4">
                {/* Split Sub-mode Selector */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <AnimatedTabs
                    layoutId="payment-split-mode-tabs"
                    value={splitMode}
                    onChange={(val) => {
                      setErrorMessage(null);
                      setSplitMode(val);
                    }}
                    options={[
                      { id: 'per_menu', label: 'Split Per Menu' },
                      { id: 'per_nominal', label: 'Split Nominal' },
                    ]}
                  />
                  {splitMode === 'per_menu' && totalAvailableQty > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSelectAllRemaining}
                        className="h-8 text-xs"
                      >
                        Pilih Semua Sisa
                      </Button>
                      {selectedSummary.selectedQtyCount > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedQtyByLineId({})}
                          className="h-8 text-xs text-slate-500"
                        >
                          Reset
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {/* Allocated Payments Summary */}
                {pendingPayments.length > 0 && (
                  <div className="flex flex-col gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Bagian Sudah Dialokasikan ({pendingPayments.length})
                      </span>
                      <span className="text-xs font-bold text-emerald-800 tabular-nums">
                        Total: {formatCents(pendingPaidCents)}
                      </span>
                    </div>
                    <div className="divide-y divide-emerald-200/70">
                      {pendingPayments.map((p, i) => (
                        <div key={p.id} className="py-1.5 flex items-start justify-between gap-2 text-[13px]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-900">
                                {i + 1}. {p.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}
                              </span>
                              {p.tenderedCents !== undefined && (p.changeDueCents || 0) > 0 && (
                                <span className="text-[11px] text-slate-500 tabular-nums">
                                  (Terima {formatCents(p.tenderedCents)}, kembali {formatCents(p.changeDueCents || 0)})
                                </span>
                              )}
                            </div>
                            {p.splitItems && p.splitItems.length > 0 && (
                              <p className="text-[11.5px] text-slate-600 truncate">
                                {p.splitItems.map((si) => `${si.quantity}x ${si.name}`).join(', ')}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold tabular-nums text-slate-900">
                              {formatCents(p.amountCents)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const filtered = pendingPayments.filter((_, idx) => idx !== i);
                                setPendingPayments(filtered);
                                const nextRem =
                                  remainingBalanceCents -
                                  filtered.reduce((s, item) => s + item.amountCents, 0);
                                setSplitAmountInput(String(Math.round(nextRem / 100)));
                              }}
                              aria-label="Hapus bagian pembayaran"
                              className="p-1 text-rose-600 hover:bg-rose-100 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {currentRemainingCents > 0 && (
                  <>
                    {/* MODE A: SPLIT PER MENU */}
                    {splitMode === 'per_menu' && (
                      <div className="flex flex-col gap-3">
                        {hasPriorUnattributedPayment && (
                          <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-600">
                            Sebagian tagihan ({formatCents(order.amountPaidCents)}) telah dibayar sebelumnya. Nilai menu dihitung proporsional terhadap sisa tagihan.
                          </div>
                        )}

                        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden bg-white">
                          {activeLines.map((line) => {
                            const avail = availableQtyByLineId[line.id] || 0;
                            const sel = Math.min(avail, selectedQtyByLineId[line.id] || 0);
                            const unitNet = Math.round(lineNetCents(line) / line.quantity);
                            const isDone = avail === 0;
                            const isSelected = sel > 0;

                            return (
                              <div
                                key={line.id}
                                className={cn(
                                  'p-3 flex items-center justify-between gap-2.5 transition-colors',
                                  isDone
                                    ? 'bg-slate-50/80 opacity-55'
                                    : isSelected
                                    ? 'bg-emerald-50/50'
                                    : 'hover:bg-slate-50'
                                )}
                              >
                                <button
                                  type="button"
                                  disabled={isDone}
                                  onClick={() => {
                                    if (isDone) return;
                                    if (avail === 1) {
                                      updateLineSelectedQty(line.id, sel === 1 ? 0 : 1);
                                    } else {
                                      updateLineSelectedQty(line.id, sel > 0 ? 0 : avail);
                                    }
                                  }}
                                  className="flex items-start gap-2.5 flex-1 min-w-0 text-left cursor-pointer disabled:cursor-default"
                                >
                                  <span
                                    className={cn(
                                      'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors',
                                      isDone
                                        ? 'bg-slate-200 border-slate-300 text-slate-500'
                                        : isSelected
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'bg-white border-slate-300'
                                    )}
                                  >
                                    {(isSelected || isDone) && <Check className="w-3.5 h-3.5" />}
                                  </span>

                                  <div className="min-w-0 flex-1">
                                    <div className="text-[13.5px] font-semibold text-slate-900 leading-snug truncate">
                                      {line.nameSnapshot}
                                    </div>
                                    <div className="text-[11.5px] text-slate-500 tabular-nums mt-0.5">
                                      {formatCents(unitNet)} / item ·{' '}
                                      {isDone
                                        ? 'Sudah dialokasikan'
                                        : `Tersisa ${avail} dari ${line.quantity}`}
                                    </div>
                                  </div>
                                </button>

                                {!isDone && (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {avail > 1 ? (
                                      <div className="flex items-center border border-slate-200 rounded-lg bg-white">
                                        <button
                                          type="button"
                                          aria-label={`Kurangi jumlah pilih ${line.nameSnapshot}`}
                                          disabled={sel <= 0}
                                          onClick={() => updateLineSelectedQty(line.id, sel - 1)}
                                          className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-l-lg disabled:opacity-40 cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-7 text-center text-xs font-bold tabular-nums text-slate-900">
                                          {sel}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Tambah jumlah pilih ${line.nameSnapshot}`}
                                          disabled={sel >= avail}
                                          onClick={() => updateLineSelectedQty(line.id, sel + 1)}
                                          className="w-8 h-8 flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-r-lg disabled:opacity-40 cursor-pointer"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-xs font-bold tabular-nums text-slate-700 px-1.5">
                                        1x
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {selectedSummary.selectedQtyCount > 0 && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                            <div className="flex justify-between text-slate-600">
                              <span>Subtotal menu dipilih ({selectedSummary.selectedQtyCount} item):</span>
                              <span className="tabular-nums font-medium">
                                {formatCents(selectedSummary.selectedSubtotalCents)}
                              </span>
                            </div>
                            {selectedSummary.selectedDueCents !== selectedSummary.selectedSubtotalCents && (
                              <div className="flex justify-between text-slate-600">
                                <span>Pajak, layanan & diskon (proporsional):</span>
                                <span className="tabular-nums font-medium">
                                  {formatCents(
                                    selectedSummary.selectedDueCents -
                                      selectedSummary.selectedSubtotalCents
                                  )}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between pt-1 border-t border-slate-200 text-sm font-bold text-slate-900">
                              <span>Total Bagian Ini:</span>
                              <span className="tabular-nums text-emerald-700">
                                {formatCents(selectedSummary.selectedDueCents)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* MODE B: SPLIT NOMINAL */}
                    {splitMode === 'per_nominal' && (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setSplitAmountInput(String(Math.round(currentRemainingCents / 100)))
                            }
                            className="h-8 text-xs"
                          >
                            Sisa ({formatCents(currentRemainingCents)})
                          </Button>
                          {[2, 3, 4].map((divisor) => {
                            const part = Math.round(currentRemainingCents / divisor / 100);
                            return (
                              <Button
                                key={divisor}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setSplitAmountInput(String(part))}
                                className="h-8 text-xs tabular-nums"
                              >
                                Bagi {divisor} (Rp {part.toLocaleString('id-ID')})
                              </Button>
                            );
                          })}
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Nominal Pembayaran Bagian Ini (Rp)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">
                              Rp
                            </span>
                            <Input
                              type="number"
                              step="1000"
                              value={splitAmountInput}
                              onChange={(e) => setSplitAmountInput(e.target.value)}
                              className="pl-10 font-bold tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Payment Method Picker for Split Bill */}
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-3">
                      <span className="text-xs font-semibold text-slate-700 block">
                        Pilih Metode Bayar Bagian Ini
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSplitMethod('card_demo')}
                          aria-pressed={splitMethod === 'card_demo'}
                          className={cn(
                            'h-11 px-3 rounded-xl border text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer',
                            splitMethod === 'card_demo'
                              ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          )}
                        >
                          <CreditCard className="w-4 h-4 shrink-0" />
                          <span>QRIS / Kartu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSplitMethod('cash')}
                          aria-pressed={splitMethod === 'cash'}
                          className={cn(
                            'h-11 px-3 rounded-xl border text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer',
                            splitMethod === 'cash'
                              ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          )}
                        >
                          <Banknote className="w-4 h-4 shrink-0" />
                          <span>Tunai</span>
                        </button>
                      </div>

                      {splitMethod === 'cash' && (
                        <div className="space-y-2.5 pt-1">
                          {!isShiftOpen && (
                            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              <span>Shift belum dibuka. Buka shift untuk menerima tunai.</span>
                            </div>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                            <div>
                              <label className="text-[11.5px] font-medium text-slate-600 block mb-1">
                                Uang Tunai Diterima
                              </label>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs font-semibold">
                                  Rp
                                </span>
                                <Input
                                  type="number"
                                  step="1000"
                                  disabled={!isShiftOpen}
                                  value={Math.round(splitTenderedCents / 100)}
                                  onChange={(e) => {
                                    const val = Math.round(parseFloat(e.target.value || '0') * 100);
                                    setSplitTenderedCents(isNaN(val) ? 0 : val);
                                  }}
                                  className="pl-9 h-10 text-sm font-bold tabular-nums"
                                />
                              </div>
                            </div>
                            <div className="h-10 px-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                              <span className="text-slate-600">Kembalian:</span>
                              <span className="font-bold text-emerald-700 tabular-nums">
                                {formatCents(Math.max(0, splitTenderedCents - splitTargetAmountCents))}
                              </span>
                            </div>
                          </div>
                          {splitQuickAmounts.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {splitQuickAmounts.slice(0, 5).map((q, idx) => (
                                <Button
                                  key={idx}
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={!isShiftOpen}
                                  onClick={() => setSplitTenderedCents(q.value)}
                                  className="h-7 px-2.5 text-[11px] bg-slate-50"
                                >
                                  {q.label}
                                </Button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <Button
                          type="button"
                          variant="default"
                          onClick={handleAddSplitPayment}
                          disabled={
                            splitTargetAmountCents <= 0 ||
                            (splitMethod === 'cash' && (!isShiftOpen || splitTenderedCents < splitTargetAmountCents))
                          }
                          className="flex-1 h-11"
                        >
                          <Plus className="w-4 h-4" />
                          <span>
                            Tambah ke Split ({formatCents(splitTargetAmountCents)})
                          </span>
                        </Button>

                        {pendingPayments.length === 0 &&
                          splitTargetAmountCents > 0 &&
                          splitTargetAmountCents < currentRemainingCents && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={handlePaySelectedPartNow}
                              disabled={
                                splitMethod === 'cash' &&
                                (!isShiftOpen || splitTenderedCents < splitTargetAmountCents)
                              }
                              className="h-11"
                            >
                              Bayar Sebagian Sekarang
                            </Button>
                          )}
                      </div>
                    </div>
                  </>
                )}

                {pendingPayments.length > 0 && (
                  <Button
                    type="button"
                    variant={currentRemainingCents === 0 ? 'success' : 'outline'}
                    size="lg"
                    onClick={handleCommitSplitPayments}
                    className="w-full"
                  >
                    {currentRemainingCents === 0
                      ? `Selesaikan Pembayaran Pisah (${formatCents(remainingBalanceCents)})`
                      : `Catat ${pendingPayments.length} Pembayaran Terpilih (Sisa ${formatCents(currentRemainingCents)})`}
                  </Button>
                )}
              </div>
            )}
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
