import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MenuItem, StockChange } from '../../types';
import { DishImage } from '../DishImage';
import { Button, Dialog, Input, Select } from '../ui';

export type StockDialogMode = 'restock' | 'count' | 'waste' | 'bulk_count';

interface StockDialogProps {
  open: boolean;
  mode: StockDialogMode;
  item: MenuItem | null;
  trackedItems: MenuItem[];
  onApply: (changes: StockChange[], toastMsg: string) => void;
  onClose: () => void;
}

export function StockDialog({
  open,
  mode,
  item,
  trackedItems,
  onApply,
  onClose,
}: StockDialogProps) {
  const [amount, setAmount] = useState(1);
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('Hitung fisik');
  const [bulkCounts, setBulkCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setNote('');
    if (mode === 'restock' && item) {
      setAmount(Math.max(1, item.parLevel - item.stockOnHand));
    } else if (mode === 'count' && item) {
      setAmount(item.stockOnHand);
      setReason('Hitung fisik');
    } else if (mode === 'waste' && item) {
      setAmount(Math.min(1, item.stockOnHand));
      setReason('Tumpah / Jatuh');
    } else if (mode === 'bulk_count') {
      const map: Record<string, number> = {};
      for (const it of trackedItems) {
        map[it.id] = it.stockOnHand;
      }
      setBulkCounts(map);
    }
  }, [open, mode, item, trackedItems]);

  const title =
    mode === 'restock'
      ? 'Tambah Stok Menu'
      : mode === 'count'
      ? 'Atur Jumlah Stok'
      : mode === 'waste'
      ? 'Catat Susut / Rusak'
      : 'Hitung Stok Massal';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'bulk_count') {
      const changes: StockChange[] = [];
      for (const it of trackedItems) {
        const nextVal = Math.max(0, Math.round(bulkCounts[it.id] ?? it.stockOnHand));
        if (nextVal !== it.stockOnHand) {
          changes.push({
            menuItemId: it.id,
            setTo: nextVal,
            reason: 'count',
            note: 'Opname stok massal',
          });
        }
      }
      onApply(
        changes,
        changes.length > 0
          ? `Stok diperbarui untuk ${changes.length} menu.`
          : 'Tidak ada jumlah stok yang berubah.'
      );
      return;
    }

    if (!item) return;

    if (mode === 'restock') {
      if (amount < 1) {
        setError('Masukkan minimal 1 porsi.');
        return;
      }
      const nextOnHand = item.stockOnHand + amount;
      onApply(
        [
          {
            menuItemId: item.id,
            change: amount,
            reason: 'restock',
            note: note.trim() || 'Stok ditambahkan',
          },
        ],
        `Menambah ${amount} ${item.name}. Stok tersedia: ${nextOnHand}.`
      );
      return;
    }

    if (mode === 'count') {
      if (amount < 0) {
        setError('Jumlah stok tidak boleh negatif.');
        return;
      }
      onApply(
        [
          {
            menuItemId: item.id,
            setTo: amount,
            reason: 'count',
            note: note.trim() ? `${reason}: ${note.trim()}` : reason,
          },
        ],
        `Stok ${item.name} diperbarui menjadi ${amount}.`
      );
      return;
    }

    if (mode === 'waste') {
      if (amount < 1 || amount > item.stockOnHand) {
        setError(`Masukkan jumlah antara 1 hingga ${item.stockOnHand} porsi.`);
        return;
      }
      onApply(
        [
          {
            menuItemId: item.id,
            change: -amount,
            reason: 'waste',
            note: note.trim() ? `${reason}: ${note.trim()}` : reason,
          },
        ],
        `Mencatat ${amount} ${item.name} susut/rusak.`
      );
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId="stock-dialog-title"
      maxWidthClass={mode === 'bulk_count' ? 'max-w-[560px]' : 'max-w-[440px]'}
    >
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
        <h2 id="stock-dialog-title" className="font-serif font-semibold text-lg text-slate-900">
          {title}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Tutup dialog stok"
          className="-mr-2 text-slate-500"
        >
          <X className="w-5 h-5" />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
        {mode !== 'bulk_count' && item && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <DishImage
              item={item}
              variant="thumb"
              sizes="60px"
              rounded="rounded-lg"
              className="w-[60px] h-[40px] shrink-0"
            />
            <div className="min-w-0">
              <div className="font-serif font-semibold text-[15px] text-slate-900 truncate">
                {item.name}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                Stok saat ini: {item.stockOnHand} · Par: {item.parLevel}
              </div>
            </div>
          </div>
        )}

        {mode === 'restock' && item && (
          <>
            <div>
              <label htmlFor="stock-amount" className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Tambah porsi
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="stock-amount"
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                  className="w-28 font-semibold text-[15px] tabular-nums"
                />
                {[1, 5, 10].map((inc) => (
                  <Button
                    key={inc}
                    variant="outline"
                    onClick={() => setAmount((a) => a + inc)}
                    className="h-11"
                  >
                    +{inc}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="stock-note" className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Catatan (opsional)
              </label>
              <Input
                id="stock-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="cth. Pengiriman biji kopi & susu"
              />
            </div>

            <div className="text-[13px] font-semibold text-emerald-700 tabular-nums">
              Stok setelah ditambah: {item.stockOnHand + Math.max(0, amount)}
            </div>
          </>
        )}

        {mode === 'count' && item && (
          <>
            <div>
              <label htmlFor="stock-count" className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Jumlah fisik tersedia
              </label>
              <Input
                id="stock-count"
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                className="font-semibold text-[15px] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="count-reason" className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Alasan
              </label>
              <Select
                id="count-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                <option value="Hitung fisik">Hitung fisik</option>
                <option value="Koreksi stok">Koreksi stok</option>
              </Select>
            </div>

            <div className="text-[13px] font-semibold text-slate-900 tabular-nums">
              Perubahan:{' '}
              {amount - item.stockOnHand >= 0
                ? `+${amount - item.stockOnHand}`
                : `−${Math.abs(amount - item.stockOnHand)}`}
            </div>
          </>
        )}

        {mode === 'waste' && item && (
          <>
            <div>
              <label htmlFor="waste-amount" className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Jumlah porsi susut/rusak
              </label>
              <Input
                id="waste-amount"
                type="number"
                min={1}
                max={Math.max(1, item.stockOnHand)}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                className="font-semibold text-[15px] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="waste-reason" className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Alasan
              </label>
              <Select
                id="waste-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                <option value="Tumpah / Jatuh">Tumpah / Jatuh</option>
                <option value="Basi / Kedaluwarsa">Basi / Kedaluwarsa</option>
                <option value="Salah Buat">Salah Buat</option>
                <option value="Konsumsi Staf">Konsumsi Staf</option>
              </Select>
            </div>
          </>
        )}

        {mode === 'bulk_count' && (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Menu</th>
                  <th className="py-2.5 px-3 text-right">Saat Ini</th>
                  <th className="py-2.5 px-3 text-right">Hitungan Fisik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[13px]">
                {trackedItems.map((it) => (
                  <tr key={it.id} className="bg-white">
                    <td className="py-2 px-3 font-medium text-slate-900">{it.name}</td>
                    <td className="py-2 px-3 text-right text-slate-500 tabular-nums">{it.stockOnHand}</td>
                    <td className="py-2 px-3 text-right">
                      <Input
                        type="number"
                        min={0}
                        aria-label={`Hitungan fisik untuk ${it.name}`}
                        value={bulkCounts[it.id] ?? it.stockOnHand}
                        onChange={(e) =>
                          setBulkCounts((prev) => ({
                            ...prev,
                            [it.id]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-20 h-9 text-right font-semibold tabular-nums ml-auto"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

        <div className="pt-2 flex items-center justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant={mode === 'waste' ? 'destructive' : 'default'}>
            {mode === 'restock'
              ? 'Tambah Stok'
              : mode === 'count'
              ? 'Simpan Jumlah'
              : mode === 'waste'
              ? 'Catat Susut'
              : 'Simpan Semua'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
