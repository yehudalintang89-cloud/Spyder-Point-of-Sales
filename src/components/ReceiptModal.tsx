import { useEffect, useState } from 'react';
import { Order, RestaurantSettings } from '../types';
import { formatCents, formatDateTime } from '../storage';
import { Check, Printer, Share2, X } from 'lucide-react';
import { OrderTotals } from './OrderTotals';
import { Button, Dialog } from './ui';

interface ReceiptModalProps {
  order: Order | null;
  settings: RestaurantSettings;
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

function formatReceiptShareText(order: Order, settings: RestaurantSettings): string {
  const lines: string[] = [];
  lines.push(settings.name);
  if (settings.address) lines.push(settings.address);
  if (settings.phone) lines.push(settings.phone);
  lines.push('--------------------------------');
  lines.push(`Pesanan   : ${order.orderNumber}`);
  lines.push(`Tanggal   : ${formatDateTime(order.openedAt)}`);
  lines.push(
    `Layanan   : ${
      order.type === 'dine_in'
        ? `Meja ${order.tableNumber ?? '-'} (${order.guestCount} tamu)`
        : 'Bawa Pulang'
    }`
  );
  if (order.customerName) {
    lines.push(`Pelanggan : ${order.customerName}`);
  }
  lines.push(`Kasir     : ${order.operatorName}`);
  lines.push('--------------------------------');

  for (const line of order.lines.filter((l) => !l.voided)) {
    lines.push(`${line.quantity}x ${line.nameSnapshot}  ${formatCents(line.lineTotalCents)}`);
    for (const mod of line.selectedModifiers) {
      lines.push(
        `  + ${mod.optionName}${
          mod.priceDeltaCents > 0 ? ` (+${formatCents(mod.priceDeltaCents * line.quantity)})` : ''
        }`
      );
    }
    if (line.lineNote) {
      lines.push(`  Catatan: "${line.lineNote}"`);
    }
    if (line.lineDiscountCents > 0) {
      lines.push(
        `  ${line.lineDiscountLabel || 'Diskon'}: -${formatCents(line.lineDiscountCents)}`
      );
    }
  }

  lines.push('--------------------------------');
  lines.push(`Subtotal  : ${formatCents(order.subtotalCents)}`);
  if (order.discountCents > 0) {
    lines.push(`Diskon    : -${formatCents(order.discountCents)}`);
  }
  if (order.serviceChargeCents > 0) {
    lines.push(
      `Layanan (${settings.serviceChargePercent}%): ${formatCents(order.serviceChargeCents)}`
    );
  }
  lines.push(`Pajak PB1 (${settings.taxRatePercent}%): ${formatCents(order.taxCents)}`);
  lines.push(`TOTAL     : ${formatCents(order.totalDueCents)}`);

  for (const p of order.payments) {
    lines.push(
      `Bayar (${p.method === 'cash' ? 'Tunai' : 'QRIS/Kartu'}): ${formatCents(p.amountCents)}`
    );
    if (p.splitItems && p.splitItems.length > 0) {
      lines.push(`  (${p.splitItems.map((si) => `${si.quantity}x ${si.name}`).join(', ')})`);
    }
    if (p.tenderedCents && p.tenderedCents > 0) {
      lines.push(
        `  Terima ${formatCents(p.tenderedCents)} / Kembali ${formatCents(p.changeDueCents || 0)}`
      );
    }
  }

  const remaining = Math.max(0, order.totalDueCents - order.amountPaidCents);
  lines.push(`Sisa      : ${formatCents(remaining)}`);
  if (settings.receiptFooter) {
    lines.push('--------------------------------');
    lines.push(settings.receiptFooter);
  }
  return lines.join('\n');
}

export function ReceiptModal({
  order,
  settings,
  isOpen,
  onClose,
  onShowToast,
}: ReceiptModalProps) {
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCopiedJustNow(false);
    }
  }, [isOpen]);

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (!order) return;
    const shareText = formatReceiptShareText(order, settings);
    const title = `Struk ${order.orderNumber} - ${settings.name}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: shareText });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Fall through to clipboard copy if share failed
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        setCopiedJustNow(true);
        onShowToast?.('Teks struk disalin ke papan klip untuk dibagikan', 'success');
        window.setTimeout(() => setCopiedJustNow(false), 2000);
        return;
      }
    } catch {
      // Fallback below
    }

    onShowToast?.('Perangkat tidak mendukung fitur bagikan langsung', 'warning');
  };

  return (
    <Dialog
      open={isOpen && Boolean(order)}
      onClose={onClose}
      titleId="receipt-modal-title"
      maxWidthClass="max-w-[440px]"
      fullscreenOnMobileAndTablet
    >
      {order && (
        <>
          {/* Modal Header (Hidden on print) */}
          <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between gap-2 no-print bg-slate-50/70 shrink-0">
            <h3
              id="receipt-modal-title"
              className="font-display font-bold text-base text-slate-900 truncate"
            >
              Pratinjau Struk
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                className="bg-white"
                aria-label="Bagikan struk"
              >
                {copiedJustNow ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Bagikan</span>
                  </>
                )}
              </Button>
              <Button variant="default" size="sm" onClick={handlePrint}>
                <Printer className="w-4 h-4" />
                <span className="sm:hidden">Cetak</span>
                <span className="hidden sm:inline">Cetak struk</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-slate-500 -mr-1.5"
                aria-label="Tutup struk"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
          </div>

          {/* Receipt Content Body */}
          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-100/80 lg:bg-white p-3.5 sm:p-6 lg:p-0">
            <div className="w-full max-w-[440px] mx-auto bg-white rounded-2xl border border-slate-200/80 shadow-xs lg:rounded-none lg:border-0 lg:shadow-none p-4 sm:p-6 font-mono tabular-nums text-[12.5px] text-slate-900 flex flex-col gap-4 print-root">
            {/* Header */}
            <div className="text-center flex flex-col gap-1 border-b border-dashed border-slate-300 pb-4">
              <h2 className="font-bold text-lg tracking-tight font-display">{settings.name}</h2>
              <p className="text-xs text-slate-500">{settings.address}</p>
              <p className="text-xs text-slate-500">{settings.phone}</p>
            </div>

            {/* Meta */}
            <div className="flex flex-col gap-1 text-xs border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Pesanan:</span>
                <span className="font-bold">{order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal:</span>
                <span>{formatDateTime(order.openedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Layanan:</span>
                <span>
                  {order.type === 'dine_in'
                    ? `Meja ${order.tableNumber ?? '-'} (${order.guestCount} tamu)`
                    : 'Bawa Pulang'}
                </span>
              </div>
              {order.customerName && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Pelanggan:</span>
                  <span>{order.customerName}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Kasir:</span>
                <span>{order.operatorName}</span>
              </div>
            </div>

            {/* Items */}
            <div className="flex flex-col gap-2.5 border-b border-dashed border-slate-300 pb-4">
              {order.lines
                .filter((l) => !l.voided)
                .map((line) => (
                  <div key={line.id} className="flex flex-col gap-0.5">
                    <div className="flex justify-between items-start">
                      <span className="font-semibold">
                        {line.quantity}x {line.nameSnapshot}
                      </span>
                      <span className="tabular-nums">{formatCents(line.lineTotalCents)}</span>
                    </div>
                    {line.selectedModifiers.map((mod, idx) => (
                      <div key={idx} className="flex justify-between text-[11px] text-slate-500 pl-4">
                        <span>+ {mod.optionName}</span>
                        {mod.priceDeltaCents > 0 && (
                          <span className="tabular-nums">
                            +{formatCents(mod.priceDeltaCents * line.quantity)}
                          </span>
                        )}
                      </div>
                    ))}
                    {line.lineNote && (
                      <p className="text-[11px] text-slate-500 italic pl-4">&ldquo;{line.lineNote}&rdquo;</p>
                    )}
                    {line.lineDiscountCents > 0 && (
                      <div className="flex justify-between text-[11px] text-rose-600 pl-4">
                        <span>{line.lineDiscountLabel || 'Diskon'}</span>
                        <span className="tabular-nums">−{formatCents(line.lineDiscountCents)}</span>
                      </div>
                    )}
                  </div>
                ))}
            </div>

            {/* Financial Totals */}
            <div className="border-b border-dashed border-slate-300 pb-3">
              <OrderTotals order={order} settings={settings} variant="receipt" />
            </div>

            {/* Payments & Refunds */}
            <div className="flex flex-col gap-1.5 text-xs border-b border-dashed border-slate-300 pb-3">
              {order.payments.map((payment) => (
                <div key={payment.id} className="space-y-0.5">
                  <div className="flex justify-between">
                    <span>
                      Dibayar ({payment.method === 'cash' ? 'Tunai' : 'QRIS / Kartu'}):
                    </span>
                    <span className="tabular-nums font-semibold">
                      {formatCents(payment.amountCents)}
                    </span>
                  </div>
                  {payment.splitItems && payment.splitItems.length > 0 && (
                    <div className="text-[11px] text-slate-500 pl-3">
                      {payment.splitItems.map((si) => `${si.quantity}x ${si.name}`).join(', ')}
                    </div>
                  )}
                  {payment.tenderedCents !== undefined && payment.tenderedCents > 0 && (
                    <div className="flex justify-between text-slate-500 text-[11px] pl-3">
                      <span>Tunai Diterima / Kembali:</span>
                      <span className="tabular-nums">
                        {formatCents(payment.tenderedCents)} / {formatCents(payment.changeDueCents || 0)}
                      </span>
                    </div>
                  )}
                </div>
              ))}

              {order.refunds.map((refund) => (
                <div key={refund.id} className="flex justify-between text-rose-600">
                  <span>Refund ({refund.method === 'cash' ? 'Tunai' : 'QRIS/Kartu'}):</span>
                  <span className="tabular-nums">-{formatCents(refund.amountCents)}</span>
                </div>
              ))}

              <div className="flex justify-between font-bold pt-1">
                <span>Sisa Tagihan:</span>
                <span className="tabular-nums">
                  {formatCents(Math.max(0, order.totalDueCents - order.amountPaidCents))}
                </span>
              </div>
            </div>

            {/* Footer Note */}
            <div className="text-center text-xs text-slate-500 py-2">
              {order.discountCents > 0 && (
                <p className="font-semibold text-slate-900 mb-1.5">
                  Anda hemat {formatCents(order.discountCents)}
                </p>
              )}
              <p>{settings.receiptFooter}</p>
              <p className="text-[10px] mt-1 text-amber-700">[ Struk Simulasi POS ]</p>
            </div>
            </div>
          </div>

          {/* Action Button (Hidden on print) */}
          <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 no-print shrink-0">
            <div className="w-full max-w-[440px] mx-auto flex justify-end">
              <Button variant="default" onClick={onClose} className="w-full sm:w-auto">
                Selesai
              </Button>
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
