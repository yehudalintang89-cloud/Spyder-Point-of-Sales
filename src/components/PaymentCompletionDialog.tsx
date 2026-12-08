import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Order, PaymentRecord, RestaurantSettings } from '../types';
import { formatCents, formatDateTime } from '../storage';
import { formatClock } from '../lib/time';
import { stationLabel } from '../lib/stations';
import { OrderTotals } from './OrderTotals';
import { Badge, Button, Dialog } from './ui';
import {
  Banknote,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Eye,
  PlusCircle,
  Printer,
  ShoppingBag,
  X,
} from 'lucide-react';

export interface PaymentCompletionData {
  order: Order;
  recordedPayments: PaymentRecord[];
  isPaidInFull: boolean;
}

interface PaymentCompletionDialogProps {
  data: PaymentCompletionData | null;
  settings: RestaurantSettings;
  onClose: () => void;
  onOpenReceipt: (order: Order) => void;
  onContinuePayment?: () => void;
}

type DirectPrintMode = 'customer' | 'kitchen' | null;

export function PaymentCompletionDialog({
  data,
  settings,
  onClose,
  onOpenReceipt,
  onContinuePayment,
}: PaymentCompletionDialogProps) {
  const shouldReduceMotion = useReducedMotion();
  const [cachedData, setCachedData] = useState<PaymentCompletionData | null>(data);
  const [printMode, setPrintMode] = useState<DirectPrintMode>(null);

  useEffect(() => {
    if (data) {
      setCachedData(data);
    }
  }, [data]);

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintMode(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const activeData = data ?? cachedData;

  if (!activeData) {
    return null;
  }

  const { order, recordedPayments, isPaidInFull } = activeData;
  const paidThisTimeCents = recordedPayments.reduce((s, p) => s + p.amountCents, 0);
  const totalChangeDueCents = recordedPayments.reduce(
    (s, p) => s + (p.changeDueCents || 0),
    0
  );
  const remainingCents = Math.max(0, order.totalDueCents - order.amountPaidCents);
  const activeLines = order.lines.filter((l) => !l.voided && l.quantity > 0);
  const activeQtyCount = activeLines.reduce((s, l) => s + l.quantity, 0);

  const serviceLabel =
    order.type === 'dine_in'
      ? order.tableNumber !== null
        ? `Meja ${order.tableNumber}`
        : 'Dine In'
      : 'Bawa Pulang';

  const triggerDirectPrint = (mode: 'customer' | 'kitchen') => {
    flushSync(() => {
      setPrintMode(mode);
    });
    window.print();
  };

  return (
    <>
      <Dialog
        open={Boolean(data)}
        onClose={onClose}
        titleId="completion-dialog-title"
        maxWidthClass="max-w-[500px]"
        fullscreenOnMobileAndTablet
      >
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200/80 bg-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded-md">
              {order.orderNumber}
            </span>
            <span className="text-xs font-medium text-slate-500 truncate">
              {serviceLabel}
              {order.customerName ? ` · ${order.customerName}` : ''} · {formatClock(new Date())}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Tutup layar selesai"
            className="-mr-2 text-slate-500 shrink-0"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Scrollable Body */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 overflow-y-auto flex-1 min-h-0 flex flex-col bg-slate-50/50">
          <div className="w-full max-w-[460px] mx-auto my-auto flex flex-col gap-3.5">
            {/* Hero Status Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 text-center shadow-2xs">
              <div className="flex flex-col items-center">
                <motion.div
                  initial={shouldReduceMotion ? false : { scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.16, ease: [0.2, 0.9, 0.25, 1] }}
                  className={
                    isPaidInFull
                      ? 'w-12 h-12 rounded-full bg-emerald-100 border-4 border-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5'
                      : 'w-12 h-12 rounded-full bg-amber-100 border-4 border-amber-50 text-amber-600 flex items-center justify-center mb-2.5'
                  }
                >
                  <CheckCircle2 className="w-6 h-6" />
                </motion.div>

                <div className="flex items-center gap-2">
                  <h2
                    id="completion-dialog-title"
                    className="font-display font-bold text-lg sm:text-xl text-slate-900 tracking-tight"
                  >
                    {isPaidInFull ? 'Pembayaran Berhasil' : 'Pembayaran Sebagian'}
                  </h2>
                  <Badge variant={isPaidInFull ? 'success' : 'warning'} className="text-[10px]">
                    {isPaidInFull ? 'LUNAS' : 'PARSIAL'}
                  </Badge>
                </div>
              </div>

              {/* Primary Hero Amount */}
              {totalChangeDueCents > 0 ? (
                <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
                    Kembalian Tunai
                  </span>
                  <span className="text-3xl sm:text-4xl font-extrabold text-emerald-700 tabular-nums tracking-tight block mt-0.5">
                    {formatCents(totalChangeDueCents)}
                  </span>
                  <span className="text-xs text-emerald-800/80 tabular-nums mt-1 block">
                    Dibayar {formatCents(paidThisTimeCents)} · Total tagihan{' '}
                    {formatCents(order.totalDueCents)}
                  </span>
                </div>
              ) : !isPaidInFull ? (
                <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200/80">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">
                    Sisa Tagihan
                  </span>
                  <span className="text-3xl font-extrabold text-amber-800 tabular-nums tracking-tight block mt-0.5">
                    {formatCents(remainingCents)}
                  </span>
                  <span className="text-xs text-amber-800/80 tabular-nums mt-1 block">
                    Dibayar kali ini {formatCents(paidThisTimeCents)} dari{' '}
                    {formatCents(order.totalDueCents)}
                  </span>
                </div>
              ) : (
                <div className="mt-3.5 pt-3.5 border-t border-slate-100">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Total Dibayar
                  </span>
                  <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums tracking-tight block mt-0.5">
                    {formatCents(paidThisTimeCents)}
                  </span>
                </div>
              )}
            </div>

            {/* Payment Method Breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Rincian Pembayaran
                </span>
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  {recordedPayments.length} metode
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {recordedPayments.map((p) => (
                  <div key={p.id} className="py-2 first:pt-1 last:pb-0 space-y-0.5">
                    <div className="flex items-center justify-between text-xs sm:text-[13px] text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        {p.method === 'cash' ? (
                          <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <CreditCard className="w-4 h-4 text-slate-600 shrink-0" />
                        )}
                        {p.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}
                        {p.tenderedCents ? (
                          <span className="font-normal text-slate-500 text-xs">
                            (Terima {formatCents(p.tenderedCents)})
                          </span>
                        ) : null}
                      </span>
                      <span className="font-bold tabular-nums text-slate-900">
                        {formatCents(p.amountCents)}
                      </span>
                    </div>
                    {p.splitItems && p.splitItems.length > 0 && (
                      <p className="text-[11px] text-slate-500 pl-5.5">
                        {p.splitItems.map((si) => `${si.quantity}x ${si.name}`).join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Compact Ordered Items Summary (helps verify before Print Dapur) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Ringkasan Menu
                </span>
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  {activeQtyCount} item
                </span>
              </div>

              <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                {activeLines.map((line) => (
                  <div key={line.id} className="text-xs text-slate-700 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 tabular-nums mr-1.5">
                        {line.quantity}x
                      </span>
                      <span className="font-medium text-slate-800">{line.nameSnapshot}</span>
                      {(line.selectedModifiers.length > 0 || line.lineNote) && (
                        <p className="text-[11px] text-slate-500 pl-5 truncate">
                          {[
                            ...line.selectedModifiers.map((m) => m.optionName),
                            line.lineNote ? `"${line.lineNote}"` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400 shrink-0">
                      {stationLabel(line.station)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Print & Receipt Action Grid */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onOpenReceipt(order);
                  onClose();
                }}
                className="min-h-[62px] px-2 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-1 text-center cursor-pointer shadow-2xs"
              >
                <Eye className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-semibold text-slate-900 leading-tight">
                  Preview Struk
                </span>
              </button>

              <button
                type="button"
                onClick={() => triggerDirectPrint('customer')}
                className="min-h-[62px] px-2 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-1 text-center cursor-pointer shadow-2xs"
              >
                <Printer className="w-4 h-4 text-slate-900" />
                <span className="text-xs font-semibold text-slate-900 leading-tight">
                  Print
                </span>
              </button>

              <button
                type="button"
                onClick={() => triggerDirectPrint('kitchen')}
                className="min-h-[62px] px-2 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer shadow-2xs"
              >
                <ChefHat className="w-4 h-4 text-emerald-700 mb-0.5" />
                <span className="text-xs font-semibold text-slate-900 leading-tight">
                  Print Dapur
                </span>
                <span className="text-[10px] font-medium text-slate-500 leading-none">
                  Tanpa harga
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Primary Action Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-white shrink-0">
          <div className="w-full max-w-[460px] mx-auto flex flex-col gap-2">
            {isPaidInFull && (
              <p className="text-[11.5px] text-center text-slate-500">
                {order.type === 'dine_in' && order.tableNumber !== null
                  ? `Meja ${order.tableNumber} ditandai perlu dibersihkan & kasir siap untuk pesanan berikutnya.`
                  : 'Keranjang dibersihkan & kasir siap untuk pesanan berikutnya.'}
              </p>
            )}

            {isPaidInFull ? (
              <Button
                variant="success"
                size="lg"
                onClick={onClose}
                className="w-full h-12 text-[15px]"
              >
                <PlusCircle className="w-5 h-5" />
                <span>Pesanan Baru</span>
              </Button>
            ) : (
              <Button
                variant="success"
                size="lg"
                onClick={() => {
                  onClose();
                  onContinuePayment?.();
                }}
                className="w-full h-12 text-[15px]"
              >
                <CreditCard className="w-5 h-5" />
                <span>Bayar Sisa ({formatCents(remainingCents)})</span>
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      {/* Direct Print Portal (Customer Receipt OR Kitchen Docket without prices) */}
      {Boolean(data) &&
        printMode !== null &&
        createPortal(
          <div className="hidden print:block print-root font-mono tabular-nums text-[12px] text-slate-900 bg-white">
            {printMode === 'customer' ? (
              <div className="flex flex-col gap-3">
                <div className="text-center flex flex-col gap-0.5 border-b border-dashed border-slate-400 pb-3">
                  <h2 className="font-bold text-base tracking-tight font-display">
                    {settings.name}
                  </h2>
                  <p className="text-[11px] text-slate-600">{settings.address}</p>
                  <p className="text-[11px] text-slate-600">{settings.phone}</p>
                </div>

                <div className="flex flex-col gap-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5">
                  <div className="flex justify-between">
                    <span>Pesanan:</span>
                    <span className="font-bold">{order.orderNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tanggal:</span>
                    <span>{formatDateTime(order.openedAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Layanan:</span>
                    <span>
                      {order.type === 'dine_in'
                        ? `Meja ${order.tableNumber ?? '-'} (${order.guestCount} tamu)`
                        : 'Bawa Pulang'}
                    </span>
                  </div>
                  {order.customerName && (
                    <div className="flex justify-between">
                      <span>Pelanggan:</span>
                      <span>{order.customerName}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Kasir:</span>
                    <span>{order.operatorName}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-b border-dashed border-slate-400 pb-3">
                  {activeLines.map((line) => (
                    <div key={line.id} className="flex flex-col gap-0.5">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-semibold">
                          {line.quantity}x {line.nameSnapshot}
                        </span>
                        <span>{formatCents(line.lineTotalCents)}</span>
                      </div>
                      {line.selectedModifiers.map((mod, idx) => (
                        <div key={idx} className="flex justify-between text-[10.5px] text-slate-600 pl-3">
                          <span>+ {mod.optionName}</span>
                          {mod.priceDeltaCents > 0 && (
                            <span>+{formatCents(mod.priceDeltaCents * line.quantity)}</span>
                          )}
                        </div>
                      ))}
                      {line.lineNote && (
                        <p className="text-[10.5px] italic text-slate-600 pl-3">
                          &ldquo;{line.lineNote}&rdquo;
                        </p>
                      )}
                      {line.lineDiscountCents > 0 && (
                        <div className="flex justify-between text-[10.5px] pl-3">
                          <span>{line.lineDiscountLabel || 'Diskon'}</span>
                          <span>−{formatCents(line.lineDiscountCents)}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="border-b border-dashed border-slate-400 pb-2.5">
                  <OrderTotals order={order} settings={settings} variant="receipt" />
                </div>

                <div className="flex flex-col gap-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5">
                  {order.payments.map((payment) => (
                    <div key={payment.id} className="space-y-0.5">
                      <div className="flex justify-between">
                        <span>
                          Dibayar ({payment.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}):
                        </span>
                        <span className="font-semibold">{formatCents(payment.amountCents)}</span>
                      </div>
                      {payment.splitItems && payment.splitItems.length > 0 && (
                        <div className="text-[10px] text-slate-600 pl-2">
                          {payment.splitItems.map((si) => `${si.quantity}x ${si.name}`).join(', ')}
                        </div>
                      )}
                      {payment.tenderedCents !== undefined && payment.tenderedCents > 0 && (
                        <div className="flex justify-between text-[10.5px] text-slate-600 pl-2">
                          <span>Tunai / Kembali:</span>
                          <span>
                            {formatCents(payment.tenderedCents)} /{' '}
                            {formatCents(payment.changeDueCents || 0)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="flex justify-between font-bold pt-1">
                    <span>Sisa Tagihan:</span>
                    <span>{formatCents(remainingCents)}</span>
                  </div>
                </div>

                <div className="text-center text-[11px] text-slate-600 pt-1">
                  {order.discountCents > 0 && (
                    <p className="font-semibold text-slate-900 mb-1">
                      Anda hemat {formatCents(order.discountCents)}
                    </p>
                  )}
                  <p>{settings.receiptFooter}</p>
                </div>
              </div>
            ) : (
              /* KITCHEN / BARISTA DOCKET — STRICTLY NO PRICES */
              <div className="flex flex-col gap-3">
                <div className="text-center border-b-2 border-slate-900 pb-2.5">
                  <p className="font-display font-extrabold text-sm tracking-widest uppercase">
                    TIKET DAPUR / BARISTA
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">{settings.name}</p>
                </div>

                <div className="border-b border-dashed border-slate-400 pb-2.5 space-y-1 text-[11.5px]">
                  <div className="flex justify-between items-baseline">
                    <span className="font-bold text-base">{order.orderNumber}</span>
                    <span className="font-bold uppercase">
                      {order.type === 'dine_in'
                        ? `Meja ${order.tableNumber ?? '-'}`
                        : 'Bawa Pulang'}
                    </span>
                  </div>
                  {order.type === 'dine_in' && (
                    <div className="flex justify-between">
                      <span>Tamu:</span>
                      <span>{order.guestCount} orang</span>
                    </div>
                  )}
                  {order.customerName && (
                    <div className="flex justify-between">
                      <span>Pelanggan:</span>
                      <span className="font-semibold">{order.customerName}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Kasir:</span>
                    <span>{order.operatorName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Waktu:</span>
                    <span>{formatDateTime(new Date().toISOString())}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 border-b-2 border-slate-900 pb-3">
                  {activeLines.map((line) => (
                    <div key={line.id} className="flex flex-col gap-0.5">
                      <div className="flex items-start justify-between gap-2 text-[13px] font-bold">
                        <span>
                          {line.quantity}x {line.nameSnapshot}
                        </span>
                        <span className="text-[10px] uppercase border border-slate-900 px-1 py-0.5 shrink-0">
                          {stationLabel(line.station)}
                        </span>
                      </div>
                      {line.selectedModifiers.map((mod, idx) => (
                        <div key={idx} className="text-[11.5px] pl-3">
                          + {mod.optionName}
                        </div>
                      ))}
                      {line.lineNote && (
                        <p className="text-[11.5px] font-semibold italic pl-3">
                          Catatan: &ldquo;{line.lineNote}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="text-center text-[11.5px] space-y-0.5 pt-0.5">
                  <p className="font-bold uppercase">Total Porsi: {activeQtyCount} item</p>
                  <p className="text-[10px] text-slate-600">
                    --- Salinan Dapur (Tanpa Harga) ---
                  </p>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
