import { useState, useMemo } from 'react';
import { Shift, Operator, Order } from '../types';
import { formatCents, formatDateTime, formatTime } from '../storage';
import {
  Clock,
  DollarSign,
  PlusCircle,
  Printer,
  User,
  X,
} from 'lucide-react';
import {
  AnimatedPage,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  Textarea,
} from './ui';

interface ShiftsViewProps {
  shifts: Shift[];
  currentShift: Shift | undefined;
  activeOperator: Operator;
  orders: Order[];
  onOpenShift: (openingFloatCents: number, notes: string) => void;
  onCloseShift: (countedCashCents: number, closingNotes: string) => void;
  onAddCashMovement: (type: 'paid_in' | 'paid_out', amountCents: number, reason: string) => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error') => void;
}

export function ShiftsView({
  shifts,
  currentShift,
  activeOperator,
  orders,
  onOpenShift,
  onCloseShift,
  onAddCashMovement,
  onShowToast,
}: ShiftsViewProps) {
  const [isOpenShiftModalOpen, setIsOpenShiftModalOpen] = useState(false);
  const [openingFloatDollars, setOpeningFloatDollars] = useState('500000');
  const [openingNotes, setOpeningNotes] = useState('');

  const [isCloseShiftModalOpen, setIsCloseShiftModalOpen] = useState(false);
  const [countedCashDollars, setCountedCashDollars] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [movementType, setMovementType] = useState<'paid_in' | 'paid_out'>('paid_out');
  const [movementAmountDollars, setMovementAmountDollars] = useState('50000');
  const [movementReason, setMovementReason] = useState('');

  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);

  const shiftMetrics = useMemo(() => {
    if (!currentShift || currentShift.status !== 'open') return null;

    const shiftOrders = orders.filter((o) => o.shiftId === currentShift.id);

    let cashSalesCents = 0;
    let cardSalesCents = 0;
    let totalDiscountCents = 0;
    let totalTaxCents = 0;
    let totalRefundsCents = 0;

    for (const ord of shiftOrders) {
      totalDiscountCents += ord.discountCents;
      totalTaxCents += ord.taxCents;
      totalRefundsCents += ord.refundedAmountCents;

      for (const p of ord.payments) {
        if (p.method === 'cash') cashSalesCents += p.amountCents;
        else cardSalesCents += p.amountCents;
      }
    }

    let paidInCents = 0;
    let paidOutCents = 0;
    const movementsList = currentShift.cashMovements || currentShift.movements || [];
    for (const m of movementsList) {
      if (m.type === 'paid_in') paidInCents += m.amountCents;
      else paidOutCents += m.amountCents;
    }

    const expectedDrawerCashCents =
      currentShift.openingFloatCents + cashSalesCents + paidInCents - paidOutCents;

    return {
      orderCount: shiftOrders.length,
      cashSalesCents,
      cardSalesCents,
      totalSalesCents: cashSalesCents + cardSalesCents,
      totalDiscountCents,
      totalTaxCents,
      totalRefundsCents,
      paidInCents,
      paidOutCents,
      expectedDrawerCashCents,
    };
  }, [currentShift, orders]);

  const handleConfirmOpenShift = () => {
    const parsed = Math.round(parseFloat(openingFloatDollars || '0') * 100);
    if (isNaN(parsed) || parsed < 0) {
      onShowToast('Masukkan nominal modal awal laci yang valid', 'error');
      return;
    }
    onOpenShift(parsed, openingNotes.trim());
    setIsOpenShiftModalOpen(false);
    onShowToast('Shift berhasil dibuka', 'success');
  };

  const handleConfirmCloseShift = () => {
    if (!currentShift || !shiftMetrics) return;
    const parsedCounted = Math.round(parseFloat(countedCashDollars || '0') * 100);
    if (isNaN(parsedCounted) || parsedCounted < 0) {
      onShowToast('Masukkan jumlah uang tunai yang dihitung dengan benar', 'error');
      return;
    }

    const variance = parsedCounted - shiftMetrics.expectedDrawerCashCents;
    if (variance !== 0 && !closingNotes.trim()) {
      onShowToast('Catatan tutup shift wajib diisi jika terdapat selisih kas', 'error');
      return;
    }

    onCloseShift(parsedCounted, closingNotes.trim());
    setIsCloseShiftModalOpen(false);
    onShowToast('Shift berhasil ditutup & direkonsiliasi', 'success');
  };

  const handleConfirmCashMovement = () => {
    const parsed = Math.round(parseFloat(movementAmountDollars || '0') * 100);
    if (isNaN(parsed) || parsed <= 0) {
      onShowToast('Masukkan nominal transaksi kas yang valid', 'error');
      return;
    }
    if (!movementReason.trim()) {
      onShowToast('Alasan / keterangan transaksi kas wajib diisi', 'error');
      return;
    }

    onAddCashMovement(movementType, parsed, movementReason.trim());
    setIsMovementModalOpen(false);
    onShowToast(
      `Transaksi ${movementType === 'paid_in' ? 'Kas Masuk' : 'Kas Keluar'} berhasil dicatat`,
      'success'
    );
  };

  const handlePrintReport = (_shift: Shift) => {
    window.print();
  };

  return (
    <AnimatedPage className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 lg:pb-4 border-b border-slate-200">
        <div className="hidden lg:block">
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-tight focus:outline-none"
          >
            Shift &amp; Manajemen Kas
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Pantau laci kas, kas masuk/keluar, rekonsiliasi kasir, dan audit selisih kas
          </p>
        </div>

        {currentShift && currentShift.status === 'open' ? (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={() => {
                setMovementType('paid_out');
                setMovementAmountDollars('50000');
                setMovementReason('');
                setIsMovementModalOpen(true);
              }}
            >
              <DollarSign className="w-4 h-4 text-slate-500" />
              Kas Masuk/Keluar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setCountedCashDollars(
                  shiftMetrics
                    ? String(Math.round(shiftMetrics.expectedDrawerCashCents / 100))
                    : '0'
                );
                setClosingNotes('');
                setIsCloseShiftModalOpen(true);
              }}
            >
              Tutup Shift
            </Button>
          </div>
        ) : (
          <Button
            onClick={() => {
              setOpeningFloatDollars('500000');
              setOpeningNotes('');
              setIsOpenShiftModalOpen(true);
            }}
          >
            <PlusCircle className="w-4 h-4" />
            Buka Shift Baru
          </Button>
        )}
      </div>

      {/* Active Shift Card or Banner */}
      {currentShift && currentShift.status === 'open' && shiftMetrics ? (
        <Card animateEntrance className="my-5 p-4 sm:p-5 border-emerald-200 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="success" pulseDot>
                Aktif
              </Badge>
              <h2 className="text-[18px] font-bold text-slate-900">
                Shift Aktif Berjalan
              </h2>
              <Badge variant="secondary">
                Dibuka {formatTime(currentShift.openedAt)}
              </Badge>
            </div>
            <div className="flex items-center gap-3 text-[13px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                Operator:{' '}
                <strong className="text-slate-900">
                  {currentShift.openedByOperatorName || currentShift.operatorName}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Modal Awal
              </span>
              <span className="text-[18px] font-bold text-slate-900 tabular-nums mt-0.5 block">
                {formatCents(currentShift.openingFloatCents)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Penjualan Tunai
              </span>
              <span className="text-[18px] font-bold text-slate-900 tabular-nums mt-0.5 block">
                {formatCents(shiftMetrics.cashSalesCents)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                QRIS / Kartu
              </span>
              <span className="text-[18px] font-bold text-slate-900 tabular-nums mt-0.5 block">
                {formatCents(shiftMetrics.cardSalesCents)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Kas Masuk / Keluar
              </span>
              <span className="text-[16px] sm:text-[18px] font-bold text-slate-900 tabular-nums mt-0.5 block">
                +{formatCents(shiftMetrics.paidInCents)} / -{formatCents(shiftMetrics.paidOutCents)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                Estimasi Kas Laci
              </span>
              <span className="text-[20px] font-bold text-emerald-800 tabular-nums mt-0.5 block">
                {formatCents(shiftMetrics.expectedDrawerCashCents)}
              </span>
            </div>
          </div>

          {(currentShift.cashMovements || currentShift.movements || []).length > 0 && (
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Mutasi Kas Shift ({(currentShift.cashMovements || currentShift.movements || []).length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {(currentShift.cashMovements || currentShift.movements || []).map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[12px] flex justify-between items-center"
                  >
                    <div>
                      <span
                        className={`font-semibold block ${
                          m.type === 'paid_in' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {m.type === 'paid_in' ? '+ Kas Masuk' : '- Kas Keluar'}:{' '}
                        {formatCents(m.amountCents)}
                      </span>
                      <span className="text-[11px] text-slate-500">{m.reason}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {formatTime(m.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card animateEntrance className="my-5 p-6 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-slate-900">
              Belum Ada Shift yang Dibuka
            </h2>
            <p className="text-[13px] text-slate-500 max-w-md mt-1">
              Pembayaran tunai di Kasir diblokir hingga shift dibuka dengan nominal modal awal laci.
            </p>
          </div>
          <Button
            onClick={() => {
              setOpeningFloatDollars('500000');
              setOpeningNotes('');
              setIsOpenShiftModalOpen(true);
            }}
            className="mt-1"
          >
            Buka Shift Sekarang
          </Button>
        </Card>
      )}

      {/* Shifts History Table */}
      <div className="mt-3 flex flex-col gap-3">
        <h2 className="text-[17px] font-bold text-slate-900">
          Riwayat Shift & Arsip Audit
        </h2>

        <Card className="overflow-hidden">
          {/* Mobile Shift Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {shifts.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-slate-500">
                Belum ada riwayat shift tercatat.
              </div>
            ) : (
              shifts.map((s) => {
                const isOpen = s.status === 'open';
                const variance = s.varianceCents || 0;
                const countedCash = s.closingCountedCashCents ?? s.countedCashCents;
                return (
                  <div key={s.id} className="p-3.5 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[14px] text-slate-900">
                          {s.openedByOperatorName || s.operatorName}
                        </div>
                        <div className="text-[12px] text-slate-500 tabular-nums">
                          {formatDateTime(s.openedAt)}
                        </div>
                      </div>
                      {isOpen ? (
                        <Badge variant="success" pulseDot>
                          Aktif
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Tutup</Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[12px] bg-slate-50 border border-slate-100 p-2.5 rounded-xl">
                      <div>
                        <span className="text-slate-500 block">Modal Awal</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {formatCents(s.openingFloatCents)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Total Penjualan</span>
                        <span className="font-bold tabular-nums text-slate-900">
                          {formatCents(s.totalSalesCents ?? s.cashSalesCents)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Kas Dihitung</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {countedCash !== null && countedCash !== undefined ? formatCents(countedCash) : '-'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Selisih</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            s.varianceCents === null
                              ? 'text-slate-500'
                              : variance >= 0
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {s.varianceCents !== null
                            ? variance > 0
                              ? `+${formatCents(variance)}`
                              : formatCents(variance)
                            : '-'}
                        </span>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedShift(s)}
                      className="w-full"
                    >
                      Lihat Laporan
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {/* Tablet & Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="p-3.5">Dibuka</th>
                  <th className="p-3.5">Ditutup</th>
                  <th className="p-3.5">Operator</th>
                  <th className="p-3.5 text-right">Modal Awal</th>
                  <th className="p-3.5 text-right">Kas Dihitung</th>
                  <th className="p-3.5 text-right">Selisih</th>
                  <th className="p-3.5 text-right">Total Penjualan</th>
                  <th className="p-3.5 text-center">Status</th>
                  <th className="p-3.5 text-right">Laporan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shifts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-500">
                      Belum ada riwayat shift tercatat.
                    </td>
                  </tr>
                ) : (
                  shifts.map((s) => {
                    const isOpen = s.status === 'open';
                    const variance = s.varianceCents || 0;

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors h-[52px]">
                        <td className="p-3.5 tabular-nums text-slate-900">
                          {formatDateTime(s.openedAt)}
                        </td>
                        <td className="p-3.5 tabular-nums text-slate-500">
                          {s.closedAt ? formatDateTime(s.closedAt) : 'Masih Berjalan'}
                        </td>
                        <td className="p-3.5 font-medium text-slate-900">
                          {s.openedByOperatorName || s.operatorName}
                        </td>
                        <td className="p-3.5 text-right tabular-nums text-slate-700">
                          {formatCents(s.openingFloatCents)}
                        </td>
                        <td className="p-3.5 text-right tabular-nums font-semibold text-slate-900">
                          {(s.closingCountedCashCents ?? s.countedCashCents) !== null &&
                          (s.closingCountedCashCents ?? s.countedCashCents) !== undefined
                            ? formatCents((s.closingCountedCashCents ?? s.countedCashCents)!)
                            : '-'}
                        </td>
                        <td className="p-3.5 text-right tabular-nums">
                          {s.varianceCents !== null ? (
                            <span
                              className={`font-semibold ${
                                variance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {variance > 0 ? `+${formatCents(variance)}` : formatCents(variance)}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="p-3.5 text-right tabular-nums font-bold text-slate-900">
                          {formatCents(s.totalSalesCents ?? s.cashSalesCents)}
                        </td>
                        <td className="p-3.5 text-center">
                          {isOpen ? (
                            <Badge variant="success" pulseDot>
                              Aktif
                            </Badge>
                          ) : (
                            <Badge variant="secondary">Tutup</Badge>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedShift(s)}
                          >
                            Lihat Laporan
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Open Shift Modal */}
      <Dialog
        open={isOpenShiftModalOpen}
        onClose={() => setIsOpenShiftModalOpen(false)}
        titleId="open-shift-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 id="open-shift-modal-title" className="font-semibold text-[17px] text-slate-900">
            Buka Shift Baru
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsOpenShiftModalOpen(false)}
            aria-label="Tutup dialog buka shift"
            className="h-9 w-9 text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-3.5 text-[13px]">
          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Operator Bertugas
            </label>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-semibold text-slate-900">
              {activeOperator.name} ({activeOperator.role || 'Staf'})
            </div>
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Modal Awal Laci Kas (Rp) *
            </label>
            <Input
              type="number"
              step="1000"
              value={openingFloatDollars}
              onChange={(e) => setOpeningFloatDollars(e.target.value)}
              className="text-[16px] font-bold tabular-nums"
            />
            <span className="text-[11px] text-slate-500 mt-1 block">
              Hitung uang fisik di laci kasir sebelum memulai shift.
            </span>
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Catatan Pembukaan (opsional)
            </label>
            <Input
              type="text"
              value={openingNotes}
              onChange={(e) => setOpeningNotes(e.target.value)}
              placeholder="cth. Tambahan uang pecah Rp 5.000 & Rp 2.000"
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsOpenShiftModalOpen(false)}>
            Batal
          </Button>
          <Button onClick={handleConfirmOpenShift}>Konfirmasi & Buka</Button>
        </div>
      </Dialog>

      {/* Close Shift Modal */}
      <Dialog
        open={isCloseShiftModalOpen && Boolean(currentShift && shiftMetrics)}
        onClose={() => setIsCloseShiftModalOpen(false)}
        titleId="close-shift-modal-title"
        maxWidthClass="max-w-lg"
      >
        {currentShift && shiftMetrics && (
          <>
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
              <h3 id="close-shift-modal-title" className="font-semibold text-[17px] text-slate-900">
                Tutup & Rekonsiliasi Shift
              </h3>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setIsCloseShiftModalOpen(false)}
                aria-label="Tutup dialog rekonsiliasi shift"
                className="h-9 w-9 text-slate-500"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-1.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Modal Awal:</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatCents(currentShift.openingFloatCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Penjualan Tunai:</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    +{formatCents(shiftMetrics.cashSalesCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Penjualan QRIS / Kartu:</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatCents(shiftMetrics.cardSalesCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kas Masuk / Keluar Bersih:</span>
                  <span className="tabular-nums text-slate-900">
                    {formatCents(shiftMetrics.paidInCents - shiftMetrics.paidOutCents)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-[15px] text-slate-900">
                  <span>Estimasi Kas Laci:</span>
                  <span className="tabular-nums text-emerald-700">
                    {formatCents(shiftMetrics.expectedDrawerCashCents)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-[13px]">
                <label className="font-medium text-slate-800">
                  Jumlah Uang Fisik di Laci (Rp) *
                </label>
                <Input
                  type="number"
                  step="1000"
                  value={countedCashDollars}
                  onChange={(e) => setCountedCashDollars(e.target.value)}
                  className="text-[16px] font-bold tabular-nums"
                />

                {countedCashDollars && (
                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex justify-between items-center text-[13px] mt-1">
                    <span className="text-slate-600">Selisih (Fisik vs Sistem):</span>
                    {(() => {
                      const parsed = Math.round(parseFloat(countedCashDollars || '0') * 100);
                      const diff = parsed - shiftMetrics.expectedDrawerCashCents;
                      return (
                        <span
                          className={`font-bold tabular-nums ${
                            diff >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {diff === 0
                            ? 'Pas (Rp 0)'
                            : diff > 0
                            ? `+${formatCents(diff)} (Lebih)`
                            : `-${formatCents(Math.abs(diff))} (Kurang)`}
                        </span>
                      );
                    })()}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-800 block mb-1">
                  Catatan Tutup Shift (Wajib diisi jika ada selisih)
                </label>
                <Textarea
                  rows={2}
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="cth. Kas laci sesuai; atau jelaskan penyebab selisih kurang/lebih"
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsCloseShiftModalOpen(false)}>
                Batal
              </Button>
              <Button variant="destructive" onClick={handleConfirmCloseShift}>
                Rekonsiliasi & Tutup Shift
              </Button>
            </div>
          </>
        )}
      </Dialog>

      {/* Cash Movement Modal */}
      <Dialog
        open={isMovementModalOpen}
        onClose={() => setIsMovementModalOpen(false)}
        titleId="movement-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 id="movement-modal-title" className="font-semibold text-[17px] text-slate-900">
            Catat Mutasi Kas
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsMovementModalOpen(false)}
            aria-label="Tutup dialog mutasi kas"
            className="h-9 w-9 text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-4 text-[13px]">
          <AnimatedTabs
            layoutId="shift-movement-type"
            fullWidth
            value={movementType}
            onChange={setMovementType}
            options={[
              { id: 'paid_out', label: '- Kas Keluar' },
              { id: 'paid_in', label: '+ Kas Masuk' },
            ]}
          />

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Nominal (Rp) *
            </label>
            <Input
              type="number"
              step="1000"
              value={movementAmountDollars}
              onChange={(e) => setMovementAmountDollars(e.target.value)}
              className="text-[16px] font-bold tabular-nums"
            />
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Keterangan / Alasan Wajib *
            </label>
            <Input
              type="text"
              value={movementReason}
              onChange={(e) => setMovementReason(e.target.value)}
              placeholder="cth. Beli es batu & susu UHT tambahan"
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsMovementModalOpen(false)}>
            Batal
          </Button>
          <Button onClick={handleConfirmCashMovement}>Simpan Mutasi</Button>
        </div>
      </Dialog>

      {/* Shift Report Detail Modal */}
      <Dialog
        open={Boolean(selectedShift)}
        onClose={() => setSelectedShift(null)}
        titleId="shift-detail-modal-title"
        maxWidthClass="max-w-lg"
      >
        {selectedShift && (
          <>
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
              <h3 id="shift-detail-modal-title" className="font-semibold text-[17px] text-slate-900">
                Ringkasan Laporan Shift
              </h3>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setSelectedShift(null)}
                aria-label="Tutup laporan shift"
                className="h-9 w-9 text-slate-500"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-[13px] flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Status Shift:</span>
                  <Badge variant={selectedShift.status === 'open' ? 'success' : 'secondary'}>
                    {selectedShift.status === 'open' ? 'Aktif' : 'Tutup'}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Dibuka:</span>
                  <span className="tabular-nums font-medium text-slate-900">
                    {formatDateTime(selectedShift.openedAt)}
                  </span>
                </div>
                {selectedShift.closedAt && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ditutup:</span>
                    <span className="tabular-nums font-medium text-slate-900">
                      {formatDateTime(selectedShift.closedAt)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Operator:</span>
                  <span className="font-medium text-slate-900">
                    {selectedShift.openedByOperatorName || selectedShift.operatorName}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Modal Awal:</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatCents(selectedShift.openingFloatCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Penjualan Tunai:</span>
                  <span className="tabular-nums text-slate-900">
                    {formatCents(selectedShift.cashSalesCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Penjualan QRIS / Kartu:</span>
                  <span className="tabular-nums text-slate-900">
                    {formatCents(selectedShift.cardSalesCents || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Penjualan:</span>
                  <span className="tabular-nums font-bold text-slate-900">
                    {formatCents(selectedShift.totalSalesCents ?? selectedShift.cashSalesCents)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pajak Terkumpul:</span>
                  <span className="tabular-nums text-slate-900">
                    {formatCents(selectedShift.totalTaxCents || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Diskon Diberikan:</span>
                  <span className="tabular-nums text-slate-900">
                    -{formatCents(selectedShift.totalDiscountCents || 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Refund Dikeluarkan:</span>
                  <span className="tabular-nums text-rose-600 font-medium">
                    -{formatCents(selectedShift.totalRefundsCents || 0)}
                  </span>
                </div>
                {(selectedShift.closingCountedCashCents ?? selectedShift.countedCashCents) !== null &&
                  (selectedShift.closingCountedCashCents ?? selectedShift.countedCashCents) !== undefined && (
                    <>
                      <div className="flex justify-between pt-2 border-t border-slate-200">
                        <span className="text-slate-500">Kas Dihitung:</span>
                        <span className="tabular-nums font-bold text-slate-900">
                          {formatCents((selectedShift.closingCountedCashCents ?? selectedShift.countedCashCents)!)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Selisih:</span>
                        <span
                          className={`tabular-nums font-bold ${
                            (selectedShift.varianceCents || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {formatCents(selectedShift.varianceCents || 0)}
                        </span>
                      </div>
                    </>
                  )}
                {(selectedShift.closingNotes || selectedShift.varianceNote) && (
                  <div className="pt-2 border-t border-slate-200 text-[12px] text-slate-600">
                    <strong>Catatan Tutup Shift:</strong>{' '}
                    {selectedShift.closingNotes || selectedShift.varianceNote}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
              <Button variant="outline" onClick={() => handlePrintReport(selectedShift)}>
                <Printer className="w-4 h-4" />
                Cetak Laporan
              </Button>
              <Button onClick={() => setSelectedShift(null)}>Selesai</Button>
            </div>
          </>
        )}
      </Dialog>
    </AnimatedPage>
  );
}
