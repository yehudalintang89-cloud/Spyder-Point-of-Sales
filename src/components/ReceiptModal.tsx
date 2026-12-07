import { Order, RestaurantSettings } from '../types';
import { formatCents, formatDateTime } from '../storage';
import { Printer, X } from 'lucide-react';
import { OrderTotals } from './OrderTotals';
import { Button, Dialog } from './ui';

interface ReceiptModalProps {
  order: Order | null;
  settings: RestaurantSettings;
  isOpen: boolean;
  onClose: () => void;
}

export function ReceiptModal({ order, settings, isOpen, onClose }: ReceiptModalProps) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog
      open={isOpen && Boolean(order)}
      onClose={onClose}
      titleId="receipt-modal-title"
      maxWidthClass="max-w-[440px]"
    >
      {order && (
        <>
          {/* Modal Header (Hidden on print) */}
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between no-print bg-slate-50/70 shrink-0">
            <h3 id="receipt-modal-title" className="font-serif font-semibold text-base text-slate-900">
              Pratinjau Struk
            </h3>
            <div className="flex items-center gap-1.5">
              <Button variant="default" size="sm" onClick={handlePrint}>
                <Printer className="w-4 h-4" />
                Cetak struk
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-slate-500"
                aria-label="Tutup struk"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
          </div>

          {/* Receipt Content Body */}
          <div className="p-4 sm:p-6 overflow-y-auto font-sans tabular-nums text-[13px] text-slate-900 flex flex-col gap-4 print-root bg-white">
            {/* Header */}
            <div className="text-center flex flex-col gap-1 border-b border-dashed border-slate-300 pb-4">
              <h2 className="font-bold text-lg tracking-tight font-serif">{settings.name}</h2>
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
            <div className="flex flex-col gap-1 text-xs border-b border-dashed border-slate-300 pb-3">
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
                  {payment.tipCents && payment.tipCents > 0 ? (
                    <div className="flex justify-between text-[11px] text-slate-500 pl-3">
                      <span>Tip:</span>
                      <span className="tabular-nums">{formatCents(payment.tipCents)}</span>
                    </div>
                  ) : null}
                </div>
              ))}

              {order.payments.some((p) => p.tenderedCents) && (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Tunai Diterima:</span>
                  <span className="tabular-nums">
                    {formatCents(order.payments.find((p) => p.tenderedCents)?.tenderedCents || 0)}
                  </span>
                </div>
              )}

              {order.payments.some((p) => p.changeDueCents) && (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Kembalian:</span>
                  <span className="tabular-nums">
                    {formatCents(order.payments.find((p) => p.changeDueCents)?.changeDueCents || 0)}
                  </span>
                </div>
              )}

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

          {/* Action Button (Hidden on print) */}
          <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex justify-end no-print shrink-0">
            <Button variant="default" onClick={onClose}>
              Selesai
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
