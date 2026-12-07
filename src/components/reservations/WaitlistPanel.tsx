import React, { useMemo, useState } from 'react';
import { BellRing, Minus, Plus, Users, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { RestaurantTable, WaitlistEntry } from '../../types';
import { formatClock } from '../../lib/time';
import { Badge, Button, Card, Input } from '../ui';

interface WaitlistPanelProps {
  isToday: boolean;
  waitlist: WaitlistEntry[];
  tables: RestaurantTable[];
  now: Date;
  onGoToToday: () => void;
  onAdd: (entry: WaitlistEntry) => void;
  onNotify: (entry: WaitlistEntry) => void;
  onSeat: (entry: WaitlistEntry) => void;
  onRemove: (entry: WaitlistEntry) => void;
}

function suggestedQuoteMinutes(
  partySize: number,
  activeEntries: WaitlistEntry[],
  tables: RestaurantTable[]
): number {
  const base =
    partySize <= 2 ? 15 : partySize <= 4 ? 20 : partySize <= 6 ? 30 : 40;
  const similarWaiting = activeEntries.filter(
    (w) => Math.abs(w.partySize - partySize) <= 1
  ).length;
  const availFitting = tables.filter(
    (t) => t.status === 'available' && t.capacity >= partySize
  ).length;
  const raw = base + 5 * similarWaiting - 5 * availFitting;
  const clamped = Math.max(5, Math.min(90, raw));
  return Math.round(clamped / 5) * 5;
}

export function WaitlistPanel({
  isToday,
  waitlist,
  tables,
  now,
  onGoToToday,
  onAdd,
  onNotify,
  onSeat,
  onRemove,
}: WaitlistPanelProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeEntries = useMemo(
    () =>
      waitlist
        .filter((w) => w.status === 'waiting' || w.status === 'notified')
        .sort((a, b) => a.addedAt.localeCompare(b.addedAt)),
    [waitlist]
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [partySize, setPartySize] = useState(2);
  const suggested = useMemo(
    () => suggestedQuoteMinutes(partySize, activeEntries, tables),
    [partySize, activeEntries, tables]
  );
  const [quote, setQuote] = useState<number>(suggested);
  const [quoteEdited, setQuoteEdited] = useState(false);
  const [nameError, setNameError] = useState('');

  const displayQuote = quoteEdited ? quote : suggested;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError('Masukkan nama tamu.');
      return;
    }
    setNameError('');
    onAdd({
      id: `wl-${Date.now()}`,
      guestName: name.trim(),
      phone: phone.trim(),
      partySize,
      addedAt: new Date().toISOString(),
      quotedMinutes: displayQuote,
      status: 'waiting',
      notifiedAt: null,
      seatedAt: null,
      tableId: null,
      notes: '',
    });
    setName('');
    setPhone('');
    setPartySize(2);
    setQuoteEdited(false);
  };

  if (!isToday) {
    return (
      <Card className="p-5 flex flex-col items-start justify-center gap-3">
        <h2 className="font-sans font-semibold text-[17px] text-slate-900">Daftar Tunggu</h2>
        <p className="text-[13px] text-slate-500">Daftar tunggu hanya berlaku untuk hari ini.</p>
        <Button variant="outline" onClick={onGoToToday}>
          Kembali ke hari ini
        </Button>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h2 className="font-sans font-semibold text-[17px] text-slate-900">Daftar Tunggu</h2>
        <Badge variant="secondary" className="tabular-nums">
          {activeEntries.length}
        </Badge>
      </div>

      {/* Add form */}
      <form onSubmit={handleAdd} className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-3">
        <div>
          <label htmlFor="wl-name" className="block text-[12px] font-semibold text-slate-700 mb-1">
            Nama tamu
          </label>
          <Input
            id="wl-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError('');
            }}
            placeholder="Nama tamu walk-in"
          />
          {nameError && <p className="mt-1 text-[12px] text-rose-600">{nameError}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <span className="block text-[12px] font-semibold text-slate-700 mb-1">Tamu</span>
            <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
              <button
                type="button"
                aria-label="Kurangi jumlah tamu"
                disabled={partySize <= 1}
                onClick={() => setPartySize((p) => Math.max(1, p - 1))}
                className="w-10 h-10 flex items-center justify-center text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="flex-1 text-center font-semibold text-[14px] tabular-nums">{partySize}</span>
              <button
                type="button"
                aria-label="Tambah jumlah tamu"
                disabled={partySize >= 12}
                onClick={() => setPartySize((p) => Math.min(12, p + 1))}
                className="w-10 h-10 flex items-center justify-center text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <span className="block text-[12px] font-semibold text-slate-700 mb-1">Estimasi (mnt)</span>
            <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
              <button
                type="button"
                aria-label="Kurangi estimasi tunggu"
                disabled={displayQuote <= 5}
                onClick={() => {
                  setQuoteEdited(true);
                  setQuote(Math.max(5, displayQuote - 5));
                }}
                className="w-10 h-10 flex items-center justify-center text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="flex-1 text-center font-semibold text-[14px] tabular-nums">{displayQuote}</span>
              <button
                type="button"
                aria-label="Tambah estimasi tunggu"
                disabled={displayQuote >= 90}
                onClick={() => {
                  setQuoteEdited(true);
                  setQuote(Math.min(90, displayQuote + 5));
                }}
                className="w-10 h-10 flex items-center justify-center text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[12px] text-slate-500">
          <span>Disarankan: {suggested} mnt</span>
          <Input
            type="tel"
            aria-label="Telepon tamu (opsional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Telepon (opsional)"
            className="w-36 h-9 text-[13px]"
          />
        </div>

        <Button type="submit" className="w-full">
          Tambah ke Daftar Tunggu
        </Button>
      </form>

      {/* Entries */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
        {activeEntries.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-slate-500">
            Belum ada yang menunggu. Tambahkan tamu di atas.
          </p>
        ) : (
          <AnimatePresence initial={false}>
            {activeEntries.map((entry) => {
              const waitedMin = Math.max(
                0,
                Math.round((now.getTime() - new Date(entry.addedAt).getTime()) / 60000)
              );
              const ratio = entry.quotedMinutes > 0 ? waitedMin / entry.quotedMinutes : 1;
              const overMin = waitedMin - entry.quotedMinutes;
              const isOver = overMin > 0;
              const barColor = isOver
                ? 'bg-rose-600'
                : ratio >= 0.8
                ? 'bg-amber-600'
                : 'bg-emerald-600';

              return (
                <motion.div
                  key={entry.id}
                  layout={!shouldReduceMotion}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[15px] text-slate-900">
                          {entry.guestName}
                        </span>
                        <Badge variant="secondary" className="tabular-nums">
                          <Users className="w-3 h-3 text-slate-500" />
                          {entry.partySize}
                        </Badge>
                      </div>
                      <div className="text-[12px] text-slate-500 tabular-nums mt-0.5">
                        Menunggu {waitedMin} mnt · estimasi {entry.quotedMinutes} mnt
                      </div>
                    </div>
                    {entry.status === 'notified' && entry.notifiedAt && (
                      <Badge variant="success" className="shrink-0">
                        Dipanggil {formatClock(entry.notifiedAt)}
                      </Badge>
                    )}
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }}
                    />
                  </div>

                  {isOver && (
                    <div className="text-[12px] font-semibold text-rose-700 tabular-nums">
                      Lewat {overMin} mnt dari estimasi
                    </div>
                  )}

                  {entry.notes && (
                    <div className="text-[12px] text-slate-500 italic">{entry.notes}</div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={entry.status === 'notified'}
                      onClick={() => onNotify(entry)}
                      className="flex-1"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>{entry.status === 'notified' ? 'Sudah Dipanggil' : 'Panggil'}</span>
                    </Button>
                    <Button size="sm" onClick={() => onSeat(entry)} className="flex-1">
                      Dudukkan
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Hapus ${entry.guestName} dari daftar tunggu`}
                      onClick={() => onRemove(entry)}
                      className="text-slate-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </Card>
  );
}
