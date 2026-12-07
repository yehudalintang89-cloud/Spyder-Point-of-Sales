import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { RestaurantTable } from '../../types';
import { Modal } from '../Modal';
import { Button } from '../ui';

interface SeatPartyDialogProps {
  open: boolean;
  guestName: string;
  initialPartySize: number;
  allowPartyEdit?: boolean;
  preferredTableId?: string | null;
  tables: RestaurantTable[];
  onConfirm: (tableNumber: number, partySize: number) => void;
  onClose: () => void;
}

export function SeatPartyDialog({
  open,
  guestName,
  initialPartySize,
  allowPartyEdit = false,
  preferredTableId = null,
  tables,
  onConfirm,
  onClose,
}: SeatPartyDialogProps) {
  const shouldReduceMotion = useReducedMotion();
  const [partySize, setPartySize] = useState(initialPartySize);
  const [selectedTableNum, setSelectedTableNum] = useState<number | null>(null);
  const [occupiedNote, setOccupiedNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setPartySize(initialPartySize);
    setOccupiedNote('');

    const pref = preferredTableId
      ? tables.find((t) => t.id === preferredTableId)
      : null;

    if (pref && pref.status === 'available' && pref.capacity >= initialPartySize) {
      setSelectedTableNum(pref.number);
    } else {
      if (pref && pref.status !== 'available') {
        setOccupiedNote(`Meja ${pref.number} sedang terisi. Pilih meja lain.`);
      }
      const firstAvail = tables.find(
        (t) => t.status === 'available' && t.capacity >= initialPartySize
      );
      setSelectedTableNum(firstAvail ? firstAvail.number : null);
    }
  }, [open, initialPartySize, preferredTableId, tables]);

  return (
    <Modal open={open} onClose={onClose} titleId="seat-party-title" maxWidthClass="max-w-[540px]">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h2 id="seat-party-title" className="font-serif font-semibold text-[20px] text-slate-900">
          Dudukkan {guestName || 'tamu walk-in'}, {partySize} orang
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Tutup dialog pemilihan meja"
          className="-mr-2"
        >
          <X className="w-5 h-5 text-slate-500" />
        </Button>
      </div>

      <div className="p-5 overflow-y-auto space-y-4">
        {allowPartyEdit && (
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-slate-900">Jumlah tamu</span>
            <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden">
              <button
                type="button"
                aria-label="Kurangi jumlah tamu"
                disabled={partySize <= 1}
                onClick={() => setPartySize((p) => Math.max(1, p - 1))}
                className="w-10 h-10 flex items-center justify-center text-slate-900 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center font-semibold text-[15px] tabular-nums">{partySize}</span>
              <button
                type="button"
                aria-label="Tambah jumlah tamu"
                disabled={partySize >= 12}
                onClick={() => setPartySize((p) => Math.min(12, p + 1))}
                className="w-10 h-10 flex items-center justify-center text-slate-900 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {occupiedNote && (
          <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[13px] font-medium text-amber-800">
            {occupiedNote}
          </div>
        )}

        <div
          className="grid gap-2.5"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}
        >
          {tables.map((t) => {
            const tooSmall = t.capacity < partySize;
            const notAvail = t.status !== 'available';
            const disabled = tooSmall || notAvail;
            const selected = selectedTableNum === t.number && !disabled;

            let reason = 'Tersedia';
            if (t.status === 'seated') reason = 'Terisi';
            else if (t.status === 'needs_cleaning') reason = 'Perlu Dibersihkan';
            else if (tooSmall) reason = 'Terlalu Kecil';

            return (
              <motion.button
                key={t.id}
                type="button"
                disabled={disabled}
                whileTap={disabled || shouldReduceMotion ? undefined : { scale: 0.97 }}
                aria-pressed={selected}
                onClick={() => setSelectedTableNum(t.number)}
                className={`h-[74px] px-3 py-2 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                  disabled
                    ? 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                    : selected
                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`font-sans font-bold text-[15px] ${selected ? 'text-white' : 'text-slate-900'}`}>
                    Meja {t.number}
                  </span>
                  <span
                    className={`text-[11px] font-semibold truncate ${
                      selected
                        ? 'text-emerald-300'
                        : disabled
                        ? 'text-slate-400'
                        : 'text-emerald-700'
                    }`}
                  >
                    {reason}
                  </span>
                </div>
                <span className={`text-[11px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {t.capacity} kursi · {t.area}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 flex items-center justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button
          disabled={selectedTableNum === null}
          onClick={() => selectedTableNum !== null && onConfirm(selectedTableNum, partySize)}
        >
          Dudukkan & buka pesanan
        </Button>
      </div>
    </Modal>
  );
}
