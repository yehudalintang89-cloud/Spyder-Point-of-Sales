import { Order, RestaurantSettings } from '../types';
import { formatCents } from '../lib/totals';

interface OrderTotalsProps {
  order: Order;
  settings: Pick<RestaurantSettings, 'taxRatePercent' | 'serviceChargeEnabled' | 'serviceChargePercent'>;
  variant?: 'default' | 'receipt';
  showPaymentRows?: boolean;
}

export function OrderTotals({
  order,
  settings,
  variant = 'default',
  showPaymentRows = false,
}: OrderTotalsProps) {
  const isReceipt = variant === 'receipt';
  const rowCls = 'flex items-center justify-between text-[13px] leading-snug tabular-nums';

  const itemDiscountOnlyCents = Math.max(0, order.lineDiscountCents - order.happyHourCents);
  const remainingBalance = Math.max(0, order.totalDueCents - order.amountPaidCents);

  return (
    <div className="space-y-1.5">
      <div className={rowCls}>
        <span className="text-slate-500">Subtotal</span>
        <span className="font-medium text-slate-900">{formatCents(order.subtotalCents)}</span>
      </div>

      {order.happyHourCents > 0 && (
        <div className={rowCls}>
          <span className="text-slate-500">Promo Jam Ngopi</span>
          <span className="font-medium text-rose-600">−{formatCents(order.happyHourCents)}</span>
        </div>
      )}

      {itemDiscountOnlyCents > 0 && (
        <div className={rowCls}>
          <span className="text-slate-500">Diskon item</span>
          <span className="font-medium text-rose-600">−{formatCents(itemDiscountOnlyCents)}</span>
        </div>
      )}

      {order.compCents > 0 && (
        <div className={rowCls}>
          <span className="text-slate-500">Komplimen</span>
          <span className="font-medium text-rose-600">−{formatCents(order.compCents)}</span>
        </div>
      )}

      {order.orderDiscounts.map((od) => (
        <div key={od.id} className={rowCls}>
          <span className="text-slate-500 truncate pr-2">
            {od.name}
            {od.source === 'coupon' && od.couponCode && od.couponCode !== od.name
              ? ` (${od.couponCode})`
              : ''}
            {od.note ? ` · ${od.note}` : ''}
          </span>
          <span
            className={`font-medium shrink-0 ${
              od.amountCents > 0 ? 'text-rose-600' : 'text-amber-700'
            }`}
          >
            {od.amountCents > 0 ? `−${formatCents(od.amountCents)}` : 'Rp 0'}
          </span>
        </div>
      ))}

      {order.serviceChargeCents > 0 && (
        <div className={rowCls}>
          <span className="text-slate-500">
            Biaya layanan ({settings.serviceChargePercent}%)
          </span>
          <span className="font-medium text-slate-900">
            {formatCents(order.serviceChargeCents)}
          </span>
        </div>
      )}

      <div className={rowCls}>
        <span className="text-slate-500">Pajak PB1 ({settings.taxRatePercent}%)</span>
        <span className="font-medium text-slate-900">{formatCents(order.taxCents)}</span>
      </div>

      <div
        className={`flex items-center justify-between pt-2 mt-1.5 tabular-nums ${
          isReceipt
            ? 'border-t border-dashed border-slate-300 text-[15px] font-bold text-slate-900'
            : 'border-t border-slate-200 text-base font-bold text-slate-900'
        }`}
      >
        <span>Total tagihan</span>
        <span>{formatCents(order.totalDueCents)}</span>
      </div>

      {showPaymentRows && order.amountPaidCents > 0 && (
        <>
          <div className={rowCls}>
            <span className="text-slate-500">Sudah dibayar</span>
            <span className="font-medium text-emerald-700">
              {formatCents(order.amountPaidCents)}
            </span>
          </div>
          {remainingBalance > 0 ? (
            <div className={rowCls}>
              <span className="font-semibold text-slate-900">Sisa tagihan</span>
              <span className="font-bold text-slate-900">
                {formatCents(remainingBalance)}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg mt-1">
              <span>Status Pembayaran</span>
              <span className="font-bold">LUNAS (Rp 0)</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
