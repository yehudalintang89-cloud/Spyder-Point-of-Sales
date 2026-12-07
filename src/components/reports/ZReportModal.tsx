import { useEffect, useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import {
  Category,
  MenuItem,
  Order,
  RestaurantSettings,
  Shift,
} from '../../types';
import { buildZReport, orderBusinessDateKey } from '../../lib/reports';
import { addDaysKey, dateKey, formatDateShort } from '../../lib/time';
import { formatCents } from '../../lib/totals';
import { Button, Dialog, Select } from '../ui';
import { ZReportBody } from './ZReportBody';

interface ZReportModalProps {
  open: boolean;
  initialDateKey?: string | null;
  allOrders: Order[];
  openOrders: Order[];
  shifts: Shift[];
  menuItems: MenuItem[];
  categories: Category[];
  settings: RestaurantSettings;
  onClose: () => void;
}

export function ZReportModal({
  open,
  initialDateKey,
  allOrders,
  openOrders,
  shifts,
  menuItems,
  categories,
  settings,
  onClose,
}: ZReportModalProps) {
  const today = dateKey(new Date());
  const yesterday = addDaysKey(today, -1);

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    for (const o of allOrders) {
      if (o.serviceStatus === 'closed') {
        set.add(orderBusinessDateKey(o));
      }
    }
    set.add(yesterday);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allOrders, yesterday]);

  const defaultDate = useMemo(() => {
    if (initialDateKey && availableDates.includes(initialDateKey)) {
      return initialDateKey;
    }
    const todayHasClosed = allOrders.some(
      (o) => o.serviceStatus === 'closed' && orderBusinessDateKey(o) === today
    );
    return todayHasClosed ? today : yesterday;
  }, [initialDateKey, availableDates, allOrders, today, yesterday]);

  const [selectedDate, setSelectedDate] = useState(defaultDate);

  useEffect(() => {
    if (open) {
      setSelectedDate(defaultDate);
    }
  }, [open, defaultDate]);

  const zData = useMemo(
    () => buildZReport(selectedDate, allOrders, shifts, menuItems, categories, settings),
    [selectedDate, allOrders, shifts, menuItems, categories, settings]
  );

  const openAmount = openOrders.reduce((s, o) => s + o.totalDueCents, 0);

  return (
    <Dialog open={open} onClose={onClose} titleId="zreport-modal-title" maxWidthClass="max-w-[440px]">
      <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 no-print shrink-0">
        <h2 id="zreport-modal-title" className="font-serif font-semibold text-lg text-slate-900">
          Laporan Z
        </h2>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            <span>Cetak Laporan Z</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Tutup Laporan Z"
            className="-mr-1 text-slate-500"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-2.5 no-print shrink-0">
        <div>
          <label htmlFor="zreport-date-select" className="block text-xs font-semibold text-slate-500 mb-1">
            Tanggal usaha
          </label>
          <Select
            id="zreport-date-select"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          >
            {availableDates.map((dk) => (
              <option key={dk} value={dk}>
                {formatDateShort(dk)}
                {dk === today ? ' (hari ini)' : dk === yesterday ? ' (kemarin)' : ''}
              </option>
            ))}
          </Select>
        </div>

        {selectedDate === today && openOrders.length > 0 && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
            {openOrders.length} transaksi masih terbuka ({formatCents(openAmount)}). Belum masuk ke laporan ini hingga diselesaikan.
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-50 p-4">
        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <ZReportBody data={zData} settings={settings} />
        </div>
      </div>

      <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex justify-end no-print shrink-0">
        <Button variant="default" onClick={onClose}>
          Selesai
        </Button>
      </div>
    </Dialog>
  );
}
