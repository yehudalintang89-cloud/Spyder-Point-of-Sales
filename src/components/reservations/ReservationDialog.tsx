import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { Customer, Reservation, RestaurantTable } from '../../types';
import { addDaysKey, dateKey, formatHHMM, parseHHMM } from '../../lib/time';
import { Modal } from '../Modal';
import { Badge, Button, Input, Select, Textarea } from '../ui';

interface ReservationDialogProps {
  open: boolean;
  initialDate: string;
  initialTime?: string;
  initialTableId?: string | null;
  editing?: Reservation | null;
  tables: RestaurantTable[];
  customers: Customer[];
  reservations: Reservation[];
  onSave: (r: Reservation) => void;
  onClose: () => void;
}

const TIME_SLOTS: string[] = [];
for (let m = 8 * 60; m <= 21 * 60 + 30; m += 15) {
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  TIME_SLOTS.push(`${hh}:${mm}`);
}

export function ReservationDialog({
  open,
  initialDate,
  initialTime = '14:00',
  initialTableId = null,
  editing = null,
  tables,
  customers,
  reservations,
  onSave,
  onClose,
}: ReservationDialogProps) {
  const today = dateKey(new Date());
  const minDate = addDaysKey(today, -7);
  const maxDate = addDaysKey(today, 30);

  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [linkedCustomer, setLinkedCustomer] = useState<Customer | null>(null);
  const [partySize, setPartySize] = useState(2);
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [durationMin, setDurationMin] = useState<60 | 90 | 120>(90);
  const [tableId, setTableId] = useState<string>(initialTableId || '');
  const [notes, setNotes] = useState('');
  const [nameError, setNameError] = useState('');
  const [tableError, setTableError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setGuestName(editing.guestName);
      setPhone(editing.phone);
      setLinkedCustomer(
        editing.customerId
          ? customers.find((c) => c.id === editing.customerId) || null
          : null
      );
      setPartySize(editing.partySize);
      setDate(editing.date);
      setTime(editing.time);
      setDurationMin(editing.durationMin);
      setTableId(editing.tableId || '');
      setNotes(editing.notes);
    } else {
      setGuestName('');
      setPhone('');
      setLinkedCustomer(null);
      setPartySize(2);
      setDate(initialDate);
      setTime(initialTime || '14:00');
      setDurationMin(90);
      setTableId(initialTableId || '');
      setNotes('');
    }
    setCustomerSearch('');
    setNameError('');
    setTableError('');
  }, [open, editing, initialDate, initialTime, initialTableId, customers]);

  const matchingCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [customerSearch, customers]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNameError('');
    setTableError('');

    if (!guestName.trim()) {
      setNameError('Masukkan nama tamu.');
      document.getElementById('res-guest-name')?.focus();
      return;
    }

    if (tableId) {
      const startMin = parseHHMM(time);
      const endMin = startMin + durationMin;
      const overlap = reservations.find((r) => {
        if (editing && r.id === editing.id) return false;
        if (r.date !== date || r.tableId !== tableId) return false;
        if (r.status === 'cancelled' || r.status === 'no_show') return false;
        const rStart = parseHHMM(r.time);
        const rEnd = rStart + r.durationMin;
        return startMin < rEnd && endMin > rStart;
      });
      if (overlap) {
        const tbl = tables.find((t) => t.id === tableId);
        const endHHMM = `${String(Math.floor((parseHHMM(overlap.time) + overlap.durationMin) / 60)).padStart(2, '0')}:${String((parseHHMM(overlap.time) + overlap.durationMin) % 60).padStart(2, '0')}`;
        setTableError(
          `Meja ${tbl?.number ?? ''} sudah dipesan ${overlap.guestName} pukul ${formatHHMM(overlap.time)}–${formatHHMM(endHHMM)}. Pilih meja atau jam lain.`
        );
        document.getElementById('res-table-select')?.focus();
        return;
      }
    }

    const res: Reservation = editing
      ? {
          ...editing,
          guestName: guestName.trim(),
          phone: phone.trim(),
          partySize,
          date,
          time,
          durationMin,
          tableId: tableId || null,
          notes: notes.trim(),
          customerId: linkedCustomer?.id || null,
        }
      : {
          id: `res-${Date.now()}`,
          guestName: guestName.trim(),
          phone: phone.trim(),
          partySize,
          date,
          time,
          durationMin,
          tableId: tableId || null,
          status: 'booked',
          notes: notes.trim(),
          customerId: linkedCustomer?.id || null,
          createdAt: new Date().toISOString(),
          arrivedAt: null,
          seatedAt: null,
          orderId: null,
        };

    onSave(res);
  };

  return (
    <Modal open={open} onClose={onClose} titleId="res-dialog-title" maxWidthClass="max-w-[500px]">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h2 id="res-dialog-title" className="font-serif font-semibold text-[20px] text-slate-900">
          {editing ? 'Ubah Reservasi' : 'Reservasi Baru'}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Tutup dialog reservasi"
          className="-mr-2"
        >
          <X className="w-5 h-5 text-slate-500" />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
        {/* Link customer */}
        <div>
          <label htmlFor="res-customer-search" className="block text-[13px] font-semibold text-slate-900 mb-1">
            Tautkan pelanggan (opsional)
          </label>
          {linkedCustomer ? (
            <Badge variant="success" className="py-1 px-3 text-[13px] gap-2">
              <span>Terhubung: {linkedCustomer.name}</span>
              <button
                type="button"
                onClick={() => setLinkedCustomer(null)}
                aria-label="Lepas tautan pelanggan"
                className="p-0.5 rounded hover:bg-emerald-200/60 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </Badge>
          ) : (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <Input
                id="res-customer-search"
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Cari tamu berdasarkan nama atau HP..."
                className="pl-9"
              />
              {matchingCustomers.length > 0 && (
                <div className="mt-1 border border-slate-200 rounded-lg bg-white divide-y divide-slate-200 shadow-sm overflow-hidden">
                  {matchingCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setLinkedCustomer(c);
                        setGuestName(c.name);
                        setPhone(c.phone);
                        setCustomerSearch('');
                      }}
                      className="w-full min-h-[44px] px-3 py-2 text-left text-[13px] hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <span className="text-slate-500">{c.phone}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Guest name & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="res-guest-name" className="block text-[13px] font-semibold text-slate-900 mb-1">
              Nama tamu
            </label>
            <Input
              id="res-guest-name"
              type="text"
              value={guestName}
              onChange={(e) => {
                setGuestName(e.target.value);
                if (nameError) setNameError('');
              }}
              aria-describedby={nameError ? 'res-guest-name-err' : undefined}
            />
            {nameError && (
              <p id="res-guest-name-err" className="mt-1 text-[12px] text-rose-600">
                {nameError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="res-phone" className="block text-[13px] font-semibold text-slate-900 mb-1">
              Telepon
            </label>
            <Input
              id="res-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812-3456-7890"
            />
          </div>
        </div>

        {/* Party size & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-[13px] font-semibold text-slate-900 mb-1">Jumlah tamu</span>
            <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
              <button
                type="button"
                aria-label="Kurangi jumlah tamu"
                disabled={partySize <= 1}
                onClick={() => setPartySize((p) => Math.max(1, p - 1))}
                className="w-10 h-10 flex items-center justify-center text-slate-900 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span aria-live="polite" className="w-12 text-center font-semibold text-[15px] tabular-nums">
                {partySize}
              </span>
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

          <div>
            <label htmlFor="res-date" className="block text-[13px] font-semibold text-slate-900 mb-1">
              Tanggal
            </label>
            <Input
              id="res-date"
              type="date"
              min={minDate}
              max={maxDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        {/* Time & Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="res-time" className="block text-[13px] font-semibold text-slate-900 mb-1">
              Waktu
            </label>
            <Select
              id="res-time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {formatHHMM(slot)}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <span className="block text-[13px] font-semibold text-slate-900 mb-1">Durasi</span>
            <div className="grid grid-cols-3 gap-1.5">
              {([60, 90, 120] as const).map((dur) => (
                <Button
                  key={dur}
                  variant={durationMin === dur ? 'default' : 'outline'}
                  size="default"
                  aria-pressed={durationMin === dur}
                  onClick={() => setDurationMin(dur)}
                >
                  {dur}m
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Table */}
        <div>
          <label htmlFor="res-table-select" className="block text-[13px] font-semibold text-slate-900 mb-1">
            Meja
          </label>
          <Select
            id="res-table-select"
            value={tableId}
            onChange={(e) => {
              setTableId(e.target.value);
              if (tableError) setTableError('');
            }}
            aria-describedby={tableError ? 'res-table-err' : undefined}
          >
            <option value="">Tentukan nanti</option>
            {tables.map((t) => {
              const tooSmall = t.capacity < partySize;
              return (
                <option key={t.id} value={t.id} disabled={tooSmall}>
                  Meja {t.number} · {t.capacity} kursi · {t.area}
                  {tooSmall ? ' (kurang besar)' : ''}
                </option>
              );
            })}
          </Select>
          {tableError && (
            <p id="res-table-err" className="mt-1 text-[12px] text-rose-600">
              {tableError}
            </p>
          )}
        </div>

        {/* Notes */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="res-notes" className="text-[13px] font-semibold text-slate-900">
              Catatan
            </label>
            <span className="text-[11px] text-slate-500 tabular-nums">{notes.length}/200</span>
          </div>
          <Textarea
            id="res-notes"
            rows={2}
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit">
            Simpan reservasi
          </Button>
        </div>
      </form>
    </Modal>
  );
}
