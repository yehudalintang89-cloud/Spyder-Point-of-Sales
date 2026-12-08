import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MoreHorizontal, Search, X } from 'lucide-react';
import { MenuItem, StockChange, StockLogEntry, StockReason } from '../../types';
import { stockStatus } from '../../lib/stock';
import { stationMeta } from '../../lib/stations';
import { dateKey, formatClock } from '../../lib/time';
import { DishImage } from '../DishImage';
import { StockDialog, StockDialogMode } from './StockDialog';
import {
  AnimatedPage,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
} from '../ui';

interface InventoryViewProps {
  menuItems: MenuItem[];
  stockLog: StockLogEntry[];
  onApplyStockChanges: (changes: StockChange[]) => void;
  onSaveMenuItem: (item: MenuItem) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const REASON_LABELS: Record<StockReason, string> = {
  sale: 'Penjualan',
  restock: 'Tambah Stok',
  count: 'Opname',
  waste: 'Susut / Rusak',
  opening: 'Stok Awal',
  auto_86: 'Habis Otomatis',
  back_in_stock: 'Tersedia Lagi',
};

export function InventoryView({
  menuItems,
  stockLog,
  onApplyStockChanges,
  onSaveMenuItem,
  onShowToast,
}: InventoryViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'below_par' | 'untracked'>('all');
  const [search, setSearch] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [dialogState, setDialogState] = useState<{
    open: boolean;
    mode: StockDialogMode;
    item: MenuItem | null;
  }>({ open: false, mode: 'restock', item: null });
  const [fillParOpen, setFillParOpen] = useState(false);
  const [logLimit, setLogLimit] = useState(50);

  const todayKey = dateKey(new Date());

  const trackedItems = useMemo(
    () => menuItems.filter((m) => m.trackStock && !m.archived),
    [menuItems]
  );

  const summary = useMemo(() => {
    let low = 0;
    let out = 0;
    let belowPar = 0;
    for (const it of trackedItems) {
      const st = stockStatus(it);
      if (st === 'low') low++;
      if (st === 'out') out++;
      if (it.stockOnHand < it.parLevel) belowPar++;
    }
    const unitsSoldToday = stockLog
      .filter((l) => l.reason === 'sale' && dateKey(new Date(l.timestamp)) === todayKey)
      .reduce((s, l) => s + Math.abs(l.change), 0);
    return {
      tracked: trackedItems.length,
      low,
      out,
      unitsSoldToday,
      belowPar,
    };
  }, [trackedItems, stockLog, todayKey]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = menuItems.filter((m) => {
      if (m.archived) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.code.toLowerCase().includes(q)) {
        return false;
      }
      if (filter === 'untracked') return !m.trackStock;
      if (!m.trackStock) return false;
      const st = stockStatus(m);
      if (filter === 'low') return st === 'low';
      if (filter === 'out') return st === 'out';
      if (filter === 'below_par') return m.stockOnHand < m.parLevel;
      return true;
    });

    const rank = (m: MenuItem) => {
      const st = stockStatus(m);
      if (st === 'out') return 0;
      if (st === 'low') return 1;
      if (m.stockOnHand < m.parLevel) return 2;
      return 3;
    };

    return list.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [menuItems, filter, search]);

  const itemsToFill = useMemo(
    () =>
      trackedItems
        .filter((it) => it.stockOnHand < it.parLevel)
        .map((it) => ({ item: it, add: it.parLevel - it.stockOnHand })),
    [trackedItems]
  );

  const handleFillToPar = () => {
    const changes: StockChange[] = itemsToFill.map(({ item, add }) => ({
      menuItemId: item.id,
      change: add,
      reason: 'restock',
      note: 'Isi ke batas par',
    }));
    onApplyStockChanges(changes);
    setFillParOpen(false);
    onShowToast(`${changes.length} menu berhasil diisi kembali ke batas par.`, 'success');
  };

  const formatLogTime = (iso: string) => {
    const d = new Date(iso);
    if (dateKey(d) === todayKey) return formatClock(d);
    return `${d.toLocaleDateString('id-ID', { month: 'short', day: 'numeric' })}, ${formatClock(d)}`;
  };

  return (
    <AnimatedPage className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="pb-3 lg:pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="hidden lg:block">
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight leading-tight text-slate-900 focus:outline-none"
          >
            Inventori &amp; Stok
          </h1>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Stok porsi yang tersedia untuk menu terlacak. Mengirim pesanan otomatis mengurangi stok dan menandai habis saat nol.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={() => setDialogState({ open: true, mode: 'bulk_count', item: null })}
          >
            Hitung Stok
          </Button>
          <Button
            variant="default"
            disabled={itemsToFill.length === 0}
            onClick={() => setFillParOpen(true)}
          >
            Isi Semua ke Par
          </Button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card animateEntrance delay={0} className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Menu Terlacak
          </div>
          <div className="mt-1 font-bold text-2xl text-slate-900 tabular-nums">
            {summary.tracked}
          </div>
        </Card>
        <Card animateEntrance delay={0.03} className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Menipis
          </div>
          <div className="mt-1 font-bold text-2xl text-amber-600 tabular-nums">
            {summary.low}
          </div>
        </Card>
        <Card animateEntrance delay={0.06} className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Habis
          </div>
          <div className="mt-1 font-bold text-2xl text-rose-600 tabular-nums">
            {summary.out}
          </div>
        </Card>
        <Card animateEntrance delay={0.09} className="p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Terjual Hari Ini
          </div>
          <div className="mt-1 font-bold text-2xl text-slate-900 tabular-nums">
            {summary.unitsSoldToday}
          </div>
        </Card>
        <Card animateEntrance delay={0.12} className="col-span-2 sm:col-span-1 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Di Bawah Par
          </div>
          <div className="mt-1 font-bold text-2xl text-slate-900 tabular-nums">
            {summary.belowPar}
          </div>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <AnimatedTabs
          layoutId="inventory-filter-tabs"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'Semua Terlacak' },
            { id: 'low', label: 'Menipis' },
            { id: 'out', label: 'Habis' },
            { id: 'below_par', label: 'Di Bawah Par' },
            { id: 'untracked', label: 'Tidak Terlacak' },
          ]}
        />

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            aria-label="Cari item inventori"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari menu atau kode..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Items table */}
      <Card className="mt-3 overflow-x-auto shrink-0">
        {filteredItems.length === 0 ? (
          <p className="p-8 text-center text-[14px] text-slate-500">
            Tidak ada menu yang cocok dengan filter ini.
          </p>
        ) : (
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 py-3 px-4">Menu</th>
                <th className="py-3 px-3">Stasiun</th>
                <th className="py-3 px-3 text-right">Tersedia</th>
                <th className="py-3 px-3 text-right">Par</th>
                <th className="py-3 px-3">Level Stok</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[14px]">
              {filteredItems.map((it) => {
                const st = stockStatus(it);
                const sMeta = stationMeta(it.station);
                const SIcon = sMeta.icon;
                const ratio = it.parLevel > 0 ? Math.min(1, it.stockOnHand / it.parLevel) : 0;
                const barColor =
                  st === 'out'
                    ? 'bg-rose-600'
                    : st === 'low'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600';

                return (
                  <tr key={it.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="sticky left-0 bg-white py-3 px-4">
                      <div className="flex items-center gap-3">
                        <DishImage
                          item={it}
                          variant="thumb"
                          sizes="60px"
                          rounded="rounded-md"
                          className="w-[60px] h-[40px] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[14px] text-slate-900">
                            {it.name}
                          </div>
                          <div className="text-[11px] text-slate-500">{it.code}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-700">
                        <SIcon className="w-3.5 h-3.5 text-slate-400" />
                        {sMeta.label}
                      </span>
                    </td>

                    <td
                      className={`py-3 px-3 text-right font-bold text-[18px] tabular-nums ${
                        st === 'out'
                          ? 'text-rose-600'
                          : st === 'low'
                          ? 'text-amber-600'
                          : 'text-slate-900'
                      }`}
                    >
                      {it.trackStock ? it.stockOnHand : '—'}
                    </td>

                    <td className="py-3 px-3 text-right text-[14px] text-slate-500 tabular-nums">
                      {it.trackStock ? it.parLevel : '—'}
                    </td>

                    <td className="py-3 px-3">
                      {it.trackStock ? (
                        <div className="w-[120px] h-2 rounded-full bg-slate-100 overflow-hidden">
                          <motion.div
                            initial={shouldReduceMotion ? false : { width: 0 }}
                            animate={{ width: `${Math.round(ratio * 100)}%` }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                            className={`h-full rounded-full ${barColor}`}
                          />
                          <span className="sr-only">
                            {it.stockOnHand} dari {it.parLevel}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12px] text-slate-400">Tidak terlacak</span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      {!it.trackStock ? (
                        <Badge variant="secondary">Tidak Terlacak</Badge>
                      ) : st === 'out' ? (
                        <Badge variant="destructive">
                          Habis{it.autoEightySixed ? ' · otomatis' : ''}
                        </Badge>
                      ) : !it.available ? (
                        <Badge variant="destructive">Habis (manual)</Badge>
                      ) : st === 'low' ? (
                        <Badge variant="warning">Menipis</Badge>
                      ) : (
                        <Badge variant="success">Tersedia</Badge>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      {!it.trackStock ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            onSaveMenuItem({
                              ...it,
                              trackStock: true,
                              stockOnHand: 12,
                              parLevel: 16,
                              lowStockAt: 4,
                              autoEightySixed: false,
                            });
                            onShowToast(`Mulai melacak stok ${it.name}.`, 'info');
                          }}
                        >
                          Mulai Lacak
                        </Button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 relative">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setDialogState({ open: true, mode: 'restock', item: it })
                            }
                          >
                            Tambah Stok
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            aria-label={`Aksi lainnya untuk ${it.name}`}
                            aria-expanded={openMenuId === it.id}
                            onClick={() =>
                              setOpenMenuId(openMenuId === it.id ? null : it.id)
                            }
                            className="h-9 w-9"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>

                          <AnimatePresence>
                            {openMenuId === it.id && (
                              <motion.div
                                role="menu"
                                initial={
                                  shouldReduceMotion
                                    ? false
                                    : { opacity: 0, scale: 0.95, y: -4 }
                                }
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={
                                  shouldReduceMotion
                                    ? undefined
                                    : { opacity: 0, scale: 0.95, y: -4 }
                                }
                                transition={{ duration: 0.14 }}
                                className="absolute right-0 top-11 z-20 w-48 rounded-xl border border-slate-200 bg-white py-1.5 text-left shadow-xl"
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDialogState({ open: true, mode: 'count', item: it });
                                  }}
                                  className="w-full h-10 px-3 text-[13px] font-medium text-slate-800 hover:bg-slate-50 text-left cursor-pointer"
                                >
                                  Atur Jumlah Stok
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDialogState({ open: true, mode: 'waste', item: it });
                                  }}
                                  className="w-full h-10 px-3 text-[13px] font-medium text-rose-600 hover:bg-rose-50 text-left cursor-pointer"
                                >
                                  Catat Susut / Rusak
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onSaveMenuItem({
                                      ...it,
                                      trackStock: false,
                                      autoEightySixed: false,
                                    });
                                    onShowToast(`Berhenti melacak stok ${it.name}.`, 'info');
                                  }}
                                  className="w-full h-10 px-3 text-[13px] font-medium text-slate-500 hover:bg-slate-50 text-left cursor-pointer"
                                >
                                  Hentikan Pelacakan
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {/* Stock log (full width below table) */}
      <Card className="mt-6 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold text-[16px] text-slate-900">Riwayat Mutasi Stok</h2>
          <Badge variant="secondary" className="tabular-nums">
            Menampilkan {Math.min(logLimit, stockLog.length)} dari {stockLog.length}
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-3">Menu</th>
                <th className="py-2.5 px-3 text-right">Perubahan</th>
                <th className="py-2.5 px-3">Keterangan</th>
                <th className="py-2.5 px-3 text-right">Saldo</th>
                <th className="py-2.5 px-3">Catatan</th>
                <th className="py-2.5 px-4">Operator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {stockLog.slice(0, logLimit).map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-2.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                    {formatLogTime(entry.timestamp)}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{entry.itemName}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                      entry.change > 0
                        ? 'text-emerald-600'
                        : entry.change < 0
                        ? 'text-rose-600'
                        : 'text-slate-500'
                    }`}
                  >
                    {entry.change > 0
                      ? `+${entry.change}`
                      : entry.change < 0
                      ? `−${Math.abs(entry.change)}`
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{REASON_LABELS[entry.reason]}</td>
                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-slate-900">
                    {entry.balanceAfter}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500">{entry.note}</td>
                  <td className="py-2.5 px-4 text-slate-500">{entry.operatorName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {stockLog.length > logLimit && (
          <div className="p-3 border-t border-slate-200 text-center">
            <Button
              variant="outline"
              onClick={() => setLogLimit((l) => l + 50)}
            >
              Tampilkan 50 Lagi
            </Button>
          </div>
        )}
      </Card>

      {/* StockDialog */}
      <StockDialog
        open={dialogState.open}
        mode={dialogState.mode}
        item={dialogState.item}
        trackedItems={trackedItems}
        onApply={(changes, msg) => {
          onApplyStockChanges(changes);
          setDialogState((s) => ({ ...s, open: false }));
          onShowToast(msg, 'success');
        }}
        onClose={() => setDialogState((s) => ({ ...s, open: false }))}
      />

      {/* Fill all to par confirm Modal */}
      <Dialog
        open={fillParOpen}
        onClose={() => setFillParOpen(false)}
        titleId="fill-par-title"
        maxWidthClass="max-w-[460px]"
      >
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="fill-par-title" className="font-semibold text-[18px] text-slate-900">
            Isi Semua ke Batas Par
          </h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setFillParOpen(false)}
            aria-label="Tutup dialog isi stok ke par"
            className="text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="p-5 overflow-y-auto space-y-3">
          <p className="text-[13px] text-slate-600">
            Tindakan ini akan mengisi ulang stok {itemsToFill.length} menu kembali ke batas par masing-masing:
          </p>
          <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {itemsToFill.map(({ item, add }) => (
              <li key={item.id} className="px-3.5 py-2.5 flex items-center justify-between text-[13px]">
                <span className="font-medium text-slate-900">{item.name}</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  +{add} (menjadi {item.parLevel})
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setFillParOpen(false)}>
            Batal
          </Button>
          <Button variant="success" onClick={handleFillToPar}>
            Isi ke Par
          </Button>
        </div>
      </Dialog>
    </AnimatedPage>
  );
}
