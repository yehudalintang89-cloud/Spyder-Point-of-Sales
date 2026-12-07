import { RestaurantSettings } from '../../types';
import { ZReportData } from '../../lib/reports';
import { formatClock, formatMonthDay } from '../../lib/time';
import { formatCents } from '../../lib/totals';

interface ZReportBodyProps {
  data: ZReportData;
  settings: RestaurantSettings;
  compact?: boolean;
}

export function ZReportBody({ data, settings, compact = false }: ZReportBodyProps) {
  const r = data.report;
  const nowStr = `${formatMonthDay(new Date())}, ${formatClock(new Date())}`;

  return (
    <div className="print-root bg-white p-5 font-sans tabular-nums text-[13px] text-slate-900 space-y-3">
      {/* 1. Header */}
      <div className="text-center space-y-0.5 pb-3 border-b border-dashed border-slate-300">
        <div className="font-serif font-bold text-lg text-slate-900">
          {settings.name}
        </div>
        <div className="text-xs text-slate-500">{settings.address}</div>
        <div className="text-xs text-slate-500">{settings.phone}</div>
        <div className="pt-2 font-bold text-xs tracking-[0.12em] uppercase text-slate-900">
          LAPORAN Z · TUTUP HARI
        </div>
        <div className="text-xs text-slate-500">Tanggal usaha: {data.dateLabel}</div>
        {!compact && (
          <>
            <div className="text-xs text-slate-500">Dicetak: {nowStr}</div>
            <div className="text-xs text-slate-500">
              Kasir: Meja Kasir 01 · Laporan #{data.zNumber}
            </div>
          </>
        )}
      </div>

      {/* 2. Sales */}
      <div className="space-y-1 pb-3 border-b border-dashed border-slate-300">
        <div className="flex justify-between">
          <span className="text-slate-500">Penjualan kotor</span>
          <span>{formatCents(r.grossCents)}</span>
        </div>

        {compact ? (
          <div className="flex justify-between">
            <span className="text-slate-500">Diskon & komplimen</span>
            <span className={r.discountsTotalCents > 0 ? 'text-rose-600' : 'text-slate-900'}>
              {r.discountsTotalCents > 0 ? `−${formatCents(r.discountsTotalCents)}` : 'Rp 0'}
            </span>
          </div>
        ) : (
          <>
            {[
              { label: '− Jam Ngopi', cents: r.happyHourCents },
              { label: '− Diskon item', cents: r.itemDiscountCents },
              { label: '− Komplimen', cents: r.compCents },
              { label: '− Diskon staf', cents: r.staffDiscountCents },
              { label: '− Kupon', cents: r.couponDiscountCents },
            ].map((row) => (
              <div key={row.label} className="flex justify-between">
                <span className="text-slate-500">{row.label}</span>
                <span className={row.cents > 0 ? 'text-rose-600' : 'text-slate-900'}>
                  {row.cents > 0 ? `−${formatCents(row.cents)}` : 'Rp 0'}
                </span>
              </div>
            ))}
          </>
        )}

        <div className="flex justify-between font-bold pt-1 border-t border-dashed border-slate-300">
          <span>Penjualan bersih</span>
          <span>{formatCents(r.netCents)}</span>
        </div>

        {!compact && r.serviceChargeCents > 0 && (
          <div className="flex justify-between">
            <span className="text-slate-500">Biaya layanan</span>
            <span>{formatCents(r.serviceChargeCents)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span className="text-slate-500">Pajak ({settings.taxRatePercent}%)</span>
          <span>{formatCents(r.taxCents)}</span>
        </div>

        {!compact && (
          <div className="flex justify-between font-bold pt-1 border-t border-dashed border-slate-300">
            <span>Total diterima</span>
            <span>{formatCents(r.totalCollectedCents)}</span>
          </div>
        )}
      </div>

      {/* 3. Tenders */}
      <div className="space-y-1 pb-3 border-b border-dashed border-slate-300">
        <div className="flex justify-between">
          <span className="text-slate-500">Kartu / QRIS (demo): {r.cardPaymentsCount}</span>
          <span>{formatCents(r.cardPaymentsCents)}</span>
        </div>
        {r.cardTipsCents > 0 && (
          <div className="flex justify-between">
            <span className="text-slate-500">Tip kartu</span>
            <span>{formatCents(r.cardTipsCents)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-500">Tunai: {r.cashPaymentsCount}</span>
          <span>{formatCents(r.cashPaymentsCents)}</span>
        </div>
        {!compact && (
          <>
            <div className="flex justify-between">
              <span className="text-slate-500">Refund: {r.refundsCount}</span>
              <span className={r.refundsCents > 0 ? 'text-rose-600' : 'text-slate-900'}>
                {r.refundsCents > 0 ? `−${formatCents(r.refundsCents)}` : 'Rp 0'}
              </span>
            </div>
            <div className="flex justify-between font-bold pt-1 border-t border-dashed border-slate-300">
              <span>Penerimaan bersih</span>
              <span>{formatCents(r.netTendersCents)}</span>
            </div>
          </>
        )}
      </div>

      {/* 4. Checks */}
      <div className="space-y-1 pb-3 border-b border-dashed border-slate-300">
        <div className="flex justify-between">
          <span className="text-slate-500">Transaksi</span>
          <span>{r.checks}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Jumlah tamu</span>
          <span>{r.covers}</span>
        </div>
        {!compact && (
          <>
            <div className="flex justify-between">
              <span className="text-slate-500">Rata-rata transaksi</span>
              <span>{formatCents(r.avgCheckCents)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Rata-rata per tamu</span>
              <span>{formatCents(r.avgCoverCents)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Makan di Tempat / Bawa Pulang</span>
              <span>
                {r.dineInChecks} / {r.takeawayChecks}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pergantian meja</span>
              <span>{r.tableTurns}</span>
            </div>
          </>
        )}
      </div>

      {/* 5, 6, 7 (full only) */}
      {!compact && (
        <>
          <div className="space-y-1 pb-3 border-b border-dashed border-slate-300">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 mb-1">
              Kategori
            </div>
            {r.categoryMix.map((c) => (
              <div key={c.categoryId} className="flex justify-between">
                <span className="text-slate-500">
                  {c.categoryName} ({c.itemsSold})
                </span>
                <span>{formatCents(c.netCents)}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between pb-3 border-b border-dashed border-slate-300">
            <span className="text-slate-500">Item dibatalkan: {r.voidsCount}</span>
            <span>{formatCents(r.voidsCents)}</span>
          </div>

          {data.shift && (
            <div className="space-y-1 pb-3 border-b border-dashed border-slate-300">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500 mb-1">
                Laci kas
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Modal awal</span>
                <span>{formatCents(data.shift.openingFloatCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">+ Penjualan tunai</span>
                <span>{formatCents(data.shift.cashSalesCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">− Refund tunai</span>
                <span>−{formatCents(data.shift.cashRefundsCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">+ Kas masuk</span>
                <span>{formatCents(data.shift.paidInCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">− Kas keluar</span>
                <span>−{formatCents(data.shift.paidOutCents)}</span>
              </div>
              <div className="flex justify-between font-bold pt-1 border-t border-dashed border-slate-300">
                <span>Perkiraan di laci</span>
                <span>{formatCents(data.shift.expectedCashCents)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Uang terhitung</span>
                <span>
                  {data.shift.countedCashCents !== null
                    ? formatCents(data.shift.countedCashCents)
                    : 'Belum dihitung'}
                </span>
              </div>
              {data.shift.varianceCents !== null && (
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-500">Selisih</span>
                  <span
                    className={
                      data.shift.varianceCents < 0
                        ? 'text-rose-600'
                        : data.shift.varianceCents > 0
                        ? 'text-emerald-700'
                        : 'text-slate-900'
                    }
                  >
                    {data.shift.varianceCents > 0
                      ? `+${formatCents(data.shift.varianceCents)}`
                      : formatCents(data.shift.varianceCents)}
                  </span>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* 8. Footer */}
      <div className="pt-1 text-center text-[11px] text-slate-500 space-y-0.5">
        <div>Total hanya menghitung transaksi yang sudah selesai.</div>
        <div>[ Simulasi laporan POS ]</div>
      </div>
    </div>
  );
}
