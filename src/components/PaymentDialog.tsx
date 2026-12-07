import { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Order, Shift, Operator, RestaurantSettings, PaymentRecord } from '../types';
import { formatCents } from '../storage';
import { cn } from '../lib/cn';
import { AnimatedTabs, Badge, Button, Dialog, Input, Select } from './ui';
import { CreditCard, Banknote, Split, AlertTriangle, X } from 'lucide-react';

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
  const [splitMethod, setSplitMethod] = useState<'cash' | 'card_demo'>('card_demo');
  const [splitAmountInput, setSplitAmountInput] = useState<string>('');
  const [pendingPayments, setPendingPayments] = useState<PaymentRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tipMode, setTipMode] = useState<'none' | '5' | '10' | '15' | 'custom'>('none');
  const [customTipRp, setCustomTipRp] = useState('');
  const shouldReduceMotion = useReducedMotion();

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
      setSplitAmountInput(String(Math.round(remainingBalanceCents / 100)));
      setPendingPayments([]);
      setErrorMessage(null);
      setTipMode('none');
      setCustomTipRp('');
    }
  }, [isOpen, order, remainingBalanceCents, onClose]);

  const isShiftOpen = currentShift && currentShift.status === 'open';

  const rawQuickAmounts = [
    { label: 'Uang Pas', value: currentRemainingCents },
    { label: 'Rp 20.000', value: 2000000 },
    { label: 'Rp 50.000', value: 5000000 },
    { label: 'Rp 100.000', value: 10000000 },
    { label: 'Rp 200.000', value: 20000000 },
    {
      label: `Bulat 10rb (${formatCents(Math.ceil(currentRemainingCents / 1000000) * 1000000)})`,
      value: Math.ceil(currentRemainingCents / 1000000) * 1000000,
    },
    {
      label: `Bulat 50rb (${formatCents(Math.ceil(currentRemainingCents / 5000000) * 5000000)})`,
      value: Math.ceil(currentRemainingCents / 5000000) * 5000000,
    },
  ].filter((a) => a.value >= currentRemainingCents);

  const seenQuickValues = new Set<number>();
  const quickAmounts = rawQuickAmounts.filter((a) => {
    if (seenQuickValues.has(a.value)) return false;
    seenQuickValues.add(a.value);
    return true;
  });

  const handleProcessCash = () => {
    setErrorMessage(null);
    if (!isShiftOpen) {
      setErrorMessage('Pembayaran tunai diblokir: Belum ada shift aktif. Buka shift terlebih dahulu di menu Shift.');
      return;
    }
    if (tenderedCents < currentRemainingCents) {
      setErrorMessage(`Uang diterima minimal harus sebesar sisa tagihan (${formatCents(currentRemainingCents)})`);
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

  const cardTipCents =
    tipMode === '5'
      ? Math.round((currentRemainingCents * 0.05) / 100) * 100
      : tipMode === '10'
      ? Math.round((currentRemainingCents * 0.1) / 100) * 100
      : tipMode === '15'
      ? Math.round((currentRemainingCents * 0.15) / 100) * 100
      : tipMode === 'custom'
      ? Math.max(0, Math.round((parseFloat(customTipRp) || 0) * 100))
      : 0;

  const handleProcessCardDemo = () => {
    setErrorMessage(null);
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift?.id || null,
      method: 'card_demo',
      amountCents: currentRemainingCents,
      tipCents: cardTipCents > 0 ? cardTipCents : undefined,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    onRecordPayment([payment]);
  };

  const handleAddSplitPayment = () => {
    setErrorMessage(null);
    const parsedAmount = Math.round(parseFloat(splitAmountInput || '0') * 100);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Masukkan nominal pembayaran yang valid dan lebih dari 0.');
      return;
    }

    if (parsedAmount > currentRemainingCents) {
      setErrorMessage(`Nominal split tidak boleh melebihi sisa tagihan (${formatCents(currentRemainingCents)})`);
      return;
    }

    if (splitMethod === 'cash' && !isShiftOpen) {
      setErrorMessage('Pembayaran tunai diblokir: Belum ada shift aktif.');
      return;
    }

    const newPayment: PaymentRecord = {
      id: `pay-${Date.now()}-${pendingPayments.length}`,
      timestamp: new Date().toISOString(),
      shiftId: currentShift?.id || null,
      method: splitMethod,
      amountCents: parsedAmount,
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
    };

    const updated = [...pendingPayments, newPayment];
    setPendingPayments(updated);

    const nextRemaining = currentRemainingCents - parsedAmount;
    setSplitAmountInput(String(Math.round(nextRemaining / 100)));
  };

  const handleCommitSplitPayments = () => {
    setErrorMessage(null);
    if (currentRemainingCents > 0) {
      setErrorMessage(`Belum lunas: masih tersisa ${formatCents(currentRemainingCents)} yang harus dialokasikan.`);
      return;
    }
    onRecordPayment(pendingPayments);
  };

  return (
    <Dialog
      open={isOpen && Boolean(order)}
      onClose={onClose}
      titleId="payment-dialog-title"
      maxWidthClass="max-w-[600px]"
    >
      {order && (
        <>
          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
            <div>
              <h3 id="payment-dialog-title" className="font-serif font-semibold text-lg text-slate-900">
                Terima Pembayaran
              </h3>
              <p className="text-[13px] text-slate-500">
                Pesanan {order.orderNumber} • {order.type === 'dine_in' ? `Meja ${order.tableNumber ?? '-'}` : 'Bawa Pulang'}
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

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-4 sm:p-6 overflow-y-auto flex flex-col gap-4 sm:gap-5 max-h-[80vh]"
          >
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
                  Dibayar: {formatCents(order.amountPaidCents)}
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
              onChange={setActiveTab}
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

                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Tip Barista (Opsional)
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {(
                      [
                        { id: 'none', label: 'Tanpa Tip', sub: 'Rp 0' },
                        { id: '5', label: '5%', sub: formatCents(Math.round((currentRemainingCents * 0.05) / 100) * 100) },
                        { id: '10', label: '10%', sub: formatCents(Math.round((currentRemainingCents * 0.1) / 100) * 100) },
                        { id: '15', label: '15%', sub: formatCents(Math.round((currentRemainingCents * 0.15) / 100) * 100) },
                        { id: 'custom', label: 'Lainnya', sub: 'Nominal' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={tipMode === opt.id}
                        onClick={() => setTipMode(opt.id)}
                        className={cn(
                          'h-16 rounded-xl border px-1 flex flex-col items-center justify-center text-center transition-colors cursor-pointer',
                          tipMode === opt.id
                            ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                        )}
                      >
                        <span className="text-xs font-semibold">{opt.label}</span>
                        <span className="text-[11px] opacity-80 tabular-nums">{opt.sub}</span>
                      </button>
                    ))}
                  </div>
                  {tipMode === 'custom' && (
                    <div className="mt-2 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[13px] font-medium">
                        Rp
                      </span>
                      <Input
                        type="number"
                        min={0}
                        step="1000"
                        aria-label="Nominal tip kustom"
                        value={customTipRp}
                        onChange={(e) => setCustomTipRp(e.target.value)}
                        placeholder="5000"
                        className="pl-9 tabular-nums"
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center py-1 text-[15px]">
                  <span className="text-slate-600">
                    Total Bayar{cardTipCents > 0 ? ' (termasuk tip)' : ''}:
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums text-lg">
                    {formatCents(currentRemainingCents + cardTipCents)}
                  </span>
                </div>

                <Button variant="success" size="lg" onClick={handleProcessCardDemo} className="w-full">
                  <CreditCard className="w-5 h-5" />
                  Proses QRIS / Kartu ({formatCents(currentRemainingCents + cardTipCents)})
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
                <div className="text-[13px] text-slate-500">
                  Masukkan rincian pembayaran secara bertahap hingga sisa tagihan mencapai Rp 0.
                </div>

                {pendingPayments.length > 0 && (
                  <div className="flex flex-col gap-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Pembayaran Dialokasikan
                    </span>
                    {pendingPayments.map((p, i) => (
                      <div key={p.id} className="flex justify-between items-center text-[13px] text-slate-900">
                        <span>
                          {i + 1}. {p.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums">
                            {formatCents(p.amountCents)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const filtered = pendingPayments.filter((_, idx) => idx !== i);
                              setPendingPayments(filtered);
                            }}
                            className="text-rose-600 hover:underline text-xs font-medium cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {currentRemainingCents > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs font-medium text-slate-500 block mb-1">
                        Metode
                      </label>
                      <Select
                        value={splitMethod}
                        onChange={(e) => setSplitMethod(e.target.value as 'cash' | 'card_demo')}
                      >
                        <option value="card_demo">QRIS / Kartu</option>
                        <option value="cash">Tunai</option>
                      </Select>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-500 block mb-1">
                        Nominal (Rp)
                      </label>
                      <Input
                        type="number"
                        step="1000"
                        value={splitAmountInput}
                        onChange={(e) => setSplitAmountInput(e.target.value)}
                        className="font-bold tabular-nums"
                      />
                    </div>

                    <div className="flex items-end">
                      <Button
                        variant="outline"
                        onClick={handleAddSplitPayment}
                        className="w-full h-11"
                      >
                        + Tambah bagian
                      </Button>
                    </div>
                  </div>
                )}

                <Button
                  variant="success"
                  size="lg"
                  onClick={handleCommitSplitPayments}
                  disabled={currentRemainingCents > 0 || pendingPayments.length === 0}
                  className="w-full"
                >
                  Selesaikan Pembayaran Pisah
                </Button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </Dialog>
  );
}
