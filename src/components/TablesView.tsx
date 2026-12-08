import { useState, useMemo } from 'react';
import { RestaurantTable, Reservation, Order, Operator, RestaurantSettings } from '../types';
import {
  Users,
  Sparkles,
  ArrowRightLeft,
  ExternalLink,
  LayoutGrid,
  List,
  PlusCircle,
  Clock,
  CalendarClock,
  X,
} from 'lucide-react';
import { formatCents, formatTime } from '../storage';
import { dateKey, formatHHMM, parseHHMM } from '../lib/time';
import { SeatPartyDialog } from './reservations/SeatPartyDialog';
import { AnimatedTabs, Badge, Button, Card, Dialog, Select } from './ui';

interface TablesViewProps {
  tables: RestaurantTable[];
  orders: Order[];
  reservations: Reservation[];
  activeOperator: Operator;
  settings: RestaurantSettings;
  onUpdateTable: (table: RestaurantTable) => void;
  onUpdateTablesBatch: (tables: RestaurantTable[]) => void;
  onUpdateOrder: (order: Order) => void;
  onSeatParty: (params: {
    tableNumber: number;
    guestCount: number;
    customerId: string | null;
    customerName: string | null;
  }) => void;
  onOpenOrderInRegister: (order: Order) => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error') => void;
}

const SHAPE_LABELS: Record<RestaurantTable['shape'], string> = {
  round: 'bundar',
  square: 'persegi',
  booth: 'sofa / booth',
};

const SERVICE_STATUS_LABELS: Record<Order['serviceStatus'], string> = {
  draft: 'Draf',
  sent: 'Terkirim',
  preparing: 'Diproses',
  ready: 'Siap',
  served: 'Disajikan',
  closed: 'Selesai',
  canceled: 'Dibatalkan',
};

export function TablesView({
  tables,
  orders,
  reservations,
  activeOperator,
  onUpdateTable,
  onUpdateTablesBatch,
  onUpdateOrder,
  onSeatParty,
  onOpenOrderInRegister,
  onShowToast,
}: TablesViewProps) {
  const [viewMode, setViewMode] = useState<'plan' | 'list'>('plan');
  const [areaFilter, setAreaFilter] = useState<'all' | 'Indoor' | 'Teras'>('all');

  const [seatingTable, setSeatingTable] = useState<RestaurantTable | null>(null);
  const [transferringTable, setTransferringTable] = useState<RestaurantTable | null>(null);
  const [targetTableNumber, setTargetTableNumber] = useState<number | null>(null);

  const tableOrderMap = useMemo(() => {
    const map = new Map<number, Order>();
    for (const ord of orders) {
      if (
        ord.type === 'dine_in' &&
        ord.tableNumber !== null &&
        ord.serviceStatus !== 'closed' &&
        ord.serviceStatus !== 'canceled'
      ) {
        map.set(ord.tableNumber, ord);
      }
    }
    return map;
  }, [orders]);

  const summary = useMemo(() => {
    let availableCount = 0;
    let seatedCount = 0;
    let cleaningCount = 0;
    let totalSeatedGuests = 0;

    for (const t of tables) {
      if (t.status === 'available') availableCount++;
      else if (t.status === 'seated') {
        seatedCount++;
        totalSeatedGuests += t.currentGuestCount || t.capacity;
      } else if (t.status === 'needs_cleaning') cleaningCount++;
    }

    return {
      total: tables.length,
      available: availableCount,
      seated: seatedCount,
      needsCleaning: cleaningCount,
      seatedGuests: totalSeatedGuests,
    };
  }, [tables]);

  const filteredTables = useMemo(() => {
    if (areaFilter === 'all') return tables;
    return tables.filter((t) => t.area === areaFilter);
  }, [tables, areaFilter]);

  const handleMarkClean = (table: RestaurantTable) => {
    const updated: RestaurantTable = {
      ...table,
      status: 'available',
      currentOrderId: null,
      currentGuestCount: null,
      seatedAt: null,
    };
    onUpdateTable(updated);
    onShowToast(`Meja ${table.number} sudah dibersihkan & siap dipakai`, 'success');
  };

  const handleOpenTransferModal = (table: RestaurantTable) => {
    setTransferringTable(table);
    const firstAvail = tables.find(
      (t) => t.status === 'available' && t.number !== table.number
    );
    setTargetTableNumber(firstAvail ? firstAvail.number : null);
  };

  const handleConfirmTransfer = () => {
    if (!transferringTable || targetTableNumber === null) return;
    const target = tables.find((t) => t.number === targetTableNumber);
    if (!target) return;

    const sourceOrder = tableOrderMap.get(transferringTable.number);
    const now = new Date().toISOString();

    const updatedSource: RestaurantTable = {
      ...transferringTable,
      status: 'available',
      currentOrderId: null,
      currentGuestCount: null,
      seatedAt: null,
    };

    const updatedTarget: RestaurantTable = {
      ...target,
      status: 'seated',
      currentOrderId: sourceOrder?.id || null,
      currentGuestCount: transferringTable.currentGuestCount,
      seatedAt: transferringTable.seatedAt || now,
    };

    onUpdateTablesBatch([updatedSource, updatedTarget]);

    if (sourceOrder) {
      const updatedOrder: Order = {
        ...sourceOrder,
        tableNumber: target.number,
        timeline: [
          ...sourceOrder.timeline,
          {
            timestamp: now,
            description: `Dipindah dari Meja ${transferringTable.number} ke Meja ${target.number}`,
            operatorName: activeOperator.name,
          },
        ],
      };
      onUpdateOrder(updatedOrder);
    }

    setTransferringTable(null);
    onShowToast(
      `Pesanan dipindah dari Meja ${transferringTable.number} ke Meja ${target.number}`,
      'success'
    );
  };

  return (
    <div className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 lg:pb-4 border-b border-slate-200">
        <div className="hidden lg:block">
          <h1 id="view-title" tabIndex={-1} className="text-[24px] font-semibold text-slate-900 leading-tight focus:outline-none">
            Meja &amp; Denah Lantai
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Okupansi meja real-time, penempatan tamu, dan status kebersihan meja
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <AnimatedTabs
            layoutId="tables-area-tabs"
            value={areaFilter}
            onChange={setAreaFilter}
            options={[
              { id: 'all', label: 'Semua area' },
              { id: 'Indoor', label: 'Indoor' },
              { id: 'Teras', label: 'Teras' },
            ]}
          />

          <AnimatedTabs
            layoutId="tables-view-tabs"
            value={viewMode}
            onChange={setViewMode}
            className="ml-auto sm:ml-0"
            options={[
              { id: 'plan', label: <LayoutGrid className="w-4 h-4" /> },
              { id: 'list', label: <List className="w-4 h-4" /> },
            ]}
          />
        </div>
      </div>

      {/* Active Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 my-4">
        <Card className="p-3.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Meja
          </span>
          <div className="text-[22px] font-bold tabular-nums text-slate-900 mt-0.5">
            {summary.total}
          </div>
        </Card>

        <Card className="p-3.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Tersedia
          </span>
          <div className="text-[22px] font-bold tabular-nums text-emerald-700 mt-0.5">
            {summary.available}
          </div>
        </Card>

        <Card className="p-3.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
            Terisi
          </span>
          <div className="text-[22px] font-bold tabular-nums text-sky-700 mt-0.5">
            {summary.seated}
          </div>
        </Card>

        <Card className="p-3.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Perlu Bersih
          </span>
          <div className="text-[22px] font-bold tabular-nums text-amber-700 mt-0.5">
            {summary.needsCleaning}
          </div>
        </Card>

        <Card className="p-3.5 col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Tamu Duduk
          </span>
          <div className="text-[22px] font-bold tabular-nums text-slate-900 mt-0.5">
            {summary.seatedGuests}
          </div>
        </Card>
      </div>

      {/* Table Cards Layout */}
      {viewMode === 'plan' ? (
        <div className="flex flex-col gap-6">
          {(['Indoor', 'Teras'] as const)
            .filter((area) => areaFilter === 'all' || areaFilter === area)
            .map((areaName) => {
              const areaTables = filteredTables.filter((t) => t.area === areaName);
              if (areaTables.length === 0) return null;

              return (
                <div key={areaName} className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-slate-200">
                    <h2 className="text-[16px] font-bold text-slate-900">
                      {areaName} ({areaTables.length} meja)
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {areaTables.map((table, tIdx) => {
                      const activeOrder = tableOrderMap.get(table.number);
                      const isAvailable = table.status === 'available';
                      const isSeated = table.status === 'seated';
                      const isCleaning = table.status === 'needs_cleaning';

                      return (
                        <Card
                          key={table.id}
                          interactive
                          animateEntrance
                          delay={Math.min(tIdx * 0.02, 0.16)}
                          className={`p-4 flex flex-col justify-between ${
                            isSeated
                              ? 'border-slate-900 ring-1 ring-slate-900/10'
                              : isCleaning
                              ? 'bg-amber-50/40 border-amber-200'
                              : ''
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-[20px] font-bold text-slate-900">
                                  Meja {table.number}
                                </span>
                                <div className="flex items-center gap-1.5 text-[12px] text-slate-500 mt-0.5">
                                  <Users className="w-3.5 h-3.5" />
                                  <span>
                                    {table.capacity} kursi ({SHAPE_LABELS[table.shape]})
                                  </span>
                                </div>
                              </div>

                              <div>
                                {isAvailable && <Badge variant="success">Tersedia</Badge>}
                                {isSeated && <Badge variant="default">Terisi</Badge>}
                                {isCleaning && <Badge variant="warning">Perlu bersih</Badge>}
                              </div>
                            </div>

                            {isSeated && activeOrder && (
                              <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[12px] flex flex-col gap-1">
                                <div className="flex justify-between items-center">
                                  <span className="font-bold text-slate-900">
                                    {activeOrder.orderNumber}
                                  </span>
                                  <span className="font-semibold text-slate-900 tabular-nums">
                                    {formatCents(activeOrder.totalDueCents)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-slate-500">
                                  <span>
                                    {table.currentGuestCount || activeOrder.guestCount} tamu
                                  </span>
                                  <span>{SERVICE_STATUS_LABELS[activeOrder.serviceStatus]}</span>
                                </div>
                                {table.seatedAt && (
                                  <div className="text-[11px] text-slate-500 flex items-center gap-1 pt-0.5">
                                    <Clock className="w-3 h-3" />
                                    <span>Duduk pukul {formatTime(table.seatedAt)}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {isAvailable && (() => {
                              const now = new Date();
                              const todayStr = dateKey(now);
                              const nowM = now.getHours() * 60 + now.getMinutes();
                              const nextRes = reservations
                                .filter((r) => {
                                  if (r.date !== todayStr || r.tableId !== table.id) return false;
                                  if (r.status !== 'booked' && r.status !== 'arrived') return false;
                                  const rm = parseHHMM(r.time);
                                  return r.status === 'arrived' || (rm >= nowM - 15 && rm <= nowM + 180);
                                })
                                .sort((a, b) => a.time.localeCompare(b.time))[0];
                              if (!nextRes) return null;
                              const shortName = nextRes.guestName.trim().split(/\s+/)[0];
                              return (
                                <div
                                  className={`mt-2.5 flex items-center gap-1.5 text-[12px] font-medium ${
                                    nextRes.status === 'arrived' ? 'text-amber-700' : 'text-slate-500'
                                  }`}
                                >
                                  <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {nextRes.status === 'arrived'
                                      ? `${shortName} sudah tiba`
                                      : `Berikutnya: ${shortName} · ${nextRes.partySize} org · ${formatHHMM(nextRes.time)}`}
                                  </span>
                                </div>
                              );
                            })()}

                            {isCleaning && (
                              <div className="mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-800">
                                Pesanan selesai. Menunggu meja dirapikan & dibersihkan.
                              </div>
                            )}
                          </div>

                          <div className="pt-4 border-t border-slate-200 flex items-center gap-2 mt-4">
                            {isAvailable && (
                              <Button onClick={() => setSeatingTable(table)} className="w-full">
                                <PlusCircle className="w-4 h-4" />
                                Dudukkan tamu
                              </Button>
                            )}

                            {isSeated && (
                              <div className="flex items-center gap-1.5 w-full">
                                {activeOrder ? (
                                  <Button
                                    onClick={() => onOpenOrderInRegister(activeOrder)}
                                    className="flex-1"
                                    title="Buka pesanan aktif di Kasir"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    Lihat pesanan
                                  </Button>
                                ) : (
                                  <Button
                                    onClick={() =>
                                      onSeatParty({
                                        tableNumber: table.number,
                                        guestCount: table.currentGuestCount || 2,
                                        customerId: null,
                                        customerName: null,
                                      })
                                    }
                                    className="flex-1"
                                  >
                                    Mulai draf
                                  </Button>
                                )}

                                <Button
                                  variant="outline"
                                  size="icon"
                                  onClick={() => handleOpenTransferModal(table)}
                                  title="Pindah pesanan ke meja lain"
                                  aria-label={`Pindah Meja ${table.number}`}
                                >
                                  <ArrowRightLeft className="w-4 h-4" />
                                </Button>
                              </div>
                            )}

                            {isCleaning && (
                              <Button
                                variant="success"
                                onClick={() => handleMarkClean(table)}
                                className="w-full"
                              >
                                <Sparkles className="w-4 h-4" />
                                Tandai bersih
                              </Button>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {/* Mobile List Cards */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredTables.map((table) => {
              const activeOrder = tableOrderMap.get(table.number);
              return (
                <div key={table.id} className="p-3.5 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[15px] text-slate-900">
                        Meja {table.number}
                      </div>
                      <div className="text-[12px] text-slate-500">
                        {table.area} · {table.capacity} kursi · {SHAPE_LABELS[table.shape]}
                      </div>
                    </div>
                    <div>
                      {table.status === 'available' && <Badge variant="success">Tersedia</Badge>}
                      {table.status === 'seated' && <Badge variant="default">Terisi</Badge>}
                      {table.status === 'needs_cleaning' && <Badge variant="warning">Perlu bersih</Badge>}
                    </div>
                  </div>

                  {activeOrder && (
                    <div className="text-[12px] text-slate-700 font-medium">
                      Pesanan aktif: <strong>{activeOrder.orderNumber}</strong> ·{' '}
                      {table.currentGuestCount || activeOrder.guestCount} tamu
                    </div>
                  )}

                  <div className="pt-1">
                    {table.status === 'available' && (
                      <Button size="sm" onClick={() => setSeatingTable(table)} className="w-full">
                        Dudukkan tamu
                      </Button>
                    )}
                    {table.status === 'seated' && activeOrder && (
                      <Button size="sm" onClick={() => onOpenOrderInRegister(activeOrder)} className="w-full">
                        Lihat pesanan
                      </Button>
                    )}
                    {table.status === 'needs_cleaning' && (
                      <Button variant="success" size="sm" onClick={() => handleMarkClean(table)} className="w-full">
                        Tandai bersih
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tablet & Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[14px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="p-3.5">Meja</th>
                  <th className="p-3.5">Area</th>
                  <th className="p-3.5">Kapasitas</th>
                  <th className="p-3.5">Bentuk</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Tamu Aktif</th>
                  <th className="p-3.5">Pesanan</th>
                  <th className="p-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTables.map((table) => {
                  const activeOrder = tableOrderMap.get(table.number);
                  return (
                    <tr key={table.id} className="hover:bg-slate-50/80 transition-colors h-[54px]">
                      <td className="p-3.5 font-bold text-slate-900">Meja {table.number}</td>
                      <td className="p-3.5 text-slate-500">{table.area}</td>
                      <td className="p-3.5 tabular-nums">{table.capacity} kursi</td>
                      <td className="p-3.5 capitalize text-slate-500">{SHAPE_LABELS[table.shape]}</td>
                      <td className="p-3.5">
                        {table.status === 'available' && <Badge variant="success">Tersedia</Badge>}
                        {table.status === 'seated' && <Badge variant="default">Terisi</Badge>}
                        {table.status === 'needs_cleaning' && <Badge variant="warning">Perlu bersih</Badge>}
                      </td>
                      <td className="p-3.5 tabular-nums">
                        {table.status === 'seated' ? table.currentGuestCount || '-' : '-'}
                      </td>
                      <td className="p-3.5 font-semibold text-slate-900">
                        {activeOrder ? activeOrder.orderNumber : '-'}
                      </td>
                      <td className="p-3.5 text-right">
                        {table.status === 'available' && (
                          <Button size="sm" onClick={() => setSeatingTable(table)}>
                            Dudukkan tamu
                          </Button>
                        )}
                        {table.status === 'seated' && activeOrder && (
                          <Button size="sm" onClick={() => onOpenOrderInRegister(activeOrder)}>
                            Lihat pesanan
                          </Button>
                        )}
                        {table.status === 'needs_cleaning' && (
                          <Button variant="success" size="sm" onClick={() => handleMarkClean(table)}>
                            Tandai bersih
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Seat Guests Dialog */}
      <SeatPartyDialog
        open={Boolean(seatingTable)}
        guestName="Walk-in"
        initialPartySize={seatingTable ? Math.min(2, seatingTable.capacity) : 2}
        allowPartyEdit
        preferredTableId={seatingTable?.id || null}
        tables={tables}
        onConfirm={(tableNumber, partySize) => {
          setSeatingTable(null);
          onSeatParty({
            tableNumber,
            guestCount: partySize,
            customerId: null,
            customerName: null,
          });
        }}
        onClose={() => setSeatingTable(null)}
      />

      {/* Transfer Table Modal */}
      <Dialog
        open={Boolean(transferringTable)}
        onClose={() => setTransferringTable(null)}
        titleId="transfer-table-title"
        maxWidthClass="max-w-sm"
      >
        {transferringTable && (
          <div className="p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 id="transfer-table-title" className="font-semibold text-[17px] text-slate-900">
                Pindah Meja {transferringTable.number}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setTransferringTable(null)}
                aria-label="Tutup dialog pindah meja"
                className="-mr-2"
              >
                <X className="w-4 h-4 text-slate-500" />
              </Button>
            </div>

            <p className="text-[13px] text-slate-500">
              Pilih meja tujuan yang masih kosong untuk memindahkan pesanan dan tamu aktif.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium text-slate-900">
                Meja Tujuan
              </label>
              <Select
                value={targetTableNumber ?? ''}
                onChange={(e) => setTargetTableNumber(parseInt(e.target.value, 10))}
              >
                {tables
                  .filter((t) => t.status === 'available' && t.number !== transferringTable.number)
                  .map((t) => (
                    <option key={t.id} value={t.number}>
                      Meja {t.number} ({t.area}, {t.capacity} kursi)
                    </option>
                  ))}
              </Select>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTransferringTable(null)}>
                Batal
              </Button>
              <Button
                onClick={handleConfirmTransfer}
                disabled={targetTableNumber === null}
              >
                Konfirmasi Pindah
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
