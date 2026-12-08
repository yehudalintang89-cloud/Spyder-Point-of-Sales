import { useState } from 'react';
import { OrderLine } from '../types';
import { formatCents } from '../storage';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { Button, Dialog, Input } from './ui';

interface VoidDialogProps {
  isOpen: boolean;
  line: OrderLine | null;
  onClose: () => void;
  onConfirmVoid: (lineId: string, reason: string) => void;
}

const commonReasons = [
  'Tamu berubah pikiran',
  'Bahan di bar/dapur habis',
  'Item ganda salah input',
  'Pesanan diubah sebelum dibuat',
  'Salah pilih nomor meja',
];

export function VoidDialog({ isOpen, line, onClose, onConfirmVoid }: VoidDialogProps) {
  const [selectedReason, setSelectedReason] = useState(commonReasons[0]);
  const [customReason, setCustomReason] = useState('');

  const handleConfirm = () => {
    if (!line) return;
    const finalReason = customReason.trim() ? customReason.trim() : selectedReason;
    onConfirmVoid(line.id, finalReason);
  };

  return (
    <Dialog
      open={isOpen && Boolean(line)}
      onClose={onClose}
      titleId="void-dialog-title"
      maxWidthClass="max-w-[480px]"
    >
      {line && (
        <>
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
            <div className="flex items-center gap-2.5 text-rose-600">
              <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h3 id="void-dialog-title" className="font-semibold text-base text-slate-900">
                Batalkan Item Terkirim
              </h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Tutup pembatalan"
              className="-mr-2 text-slate-500"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <div className="p-5 flex-1 min-h-0 flex flex-col gap-4 overflow-y-auto">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[13px] text-rose-700">
              <p className="font-semibold">
                Item ini sudah dikirim ke bar/dapur.
              </p>
              <p className="mt-0.5 text-rose-600">
                Pembatalan akan dicatat di log audit dan memperbarui tiket bar/dapur.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex justify-between items-center text-sm">
              <span className="font-semibold text-slate-900">
                {line.quantity}x {line.nameSnapshot}
              </span>
              <span className="tabular-nums font-bold text-slate-600">
                {formatCents(line.lineTotalCents)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-semibold text-slate-900">
                Alasan pembatalan:
              </label>
              <div className="flex flex-col gap-1.5">
                {commonReasons.map((reason) => {
                  const active = selectedReason === reason;
                  return (
                    <label
                      key={reason}
                      className={cn(
                        'flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-[13px] transition-colors',
                        active
                          ? 'bg-slate-50 border-slate-400 text-slate-900 font-medium'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      <input
                        type="radio"
                        name="void-reason"
                        checked={active}
                        onChange={() => setSelectedReason(reason)}
                        className="accent-slate-900"
                      />
                      <span>{reason}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-500">Atau tulis alasan lain:</label>
              <Input
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Tulis keterangan khusus..."
              />
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-end gap-2.5 shrink-0">
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleConfirm}>
              Konfirmasi Batal
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
