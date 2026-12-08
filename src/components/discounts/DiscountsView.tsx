import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Lock, Plus, Timer } from 'lucide-react';
import {
  Category,
  DiscountRule,
  DiscountTrigger,
  MenuItem,
  Order,
  RestaurantSettings,
} from '../../types';
import { useNow } from '../../hooks/useNow';
import {
  activeScheduledRules,
  formatDaysShort,
  nextHappyHour,
} from '../../lib/discounts';
import { dateKey, formatClock, formatHHMM, formatMonthDay, parseHHMM } from '../../lib/time';
import { formatCents } from '../../lib/totals';
import { DiscountRuleDialog } from './DiscountRuleDialog';
import {
  AnimatedPage,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
  Switch,
} from '../ui';

interface DiscountsViewProps {
  discountRules: DiscountRule[];
  categories: Category[];
  menuItems: MenuItem[];
  orders: Order[];
  orderHistory: Order[];
  settings: RestaurantSettings;
  onSaveRule: (rule: DiscountRule) => void;
  onDeleteRule: (id: string) => void;
  onSaveSettings: (s: RestaurantSettings) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const WEEKDAYS_MON_FIRST = [
  { dayIdx: 1, label: 'Sen' },
  { dayIdx: 2, label: 'Sel' },
  { dayIdx: 3, label: 'Rab' },
  { dayIdx: 4, label: 'Kam' },
  { dayIdx: 5, label: 'Jum' },
  { dayIdx: 6, label: 'Sab' },
  { dayIdx: 0, label: 'Min' },
];

export function DiscountsView({
  discountRules,
  categories,
  menuItems,
  orders,
  orderHistory,
  settings,
  onSaveRule,
  onDeleteRule,
  onSaveSettings,
  onShowToast,
}: DiscountsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const now = useNow(30000);
  const todayKey = dateKey(now);
  const [tab, setTab] = useState<'scheduled' | 'manual' | 'coupon' | 'reasons' | 'activity'>('scheduled');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<DiscountRule | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newReason, setNewReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const liveRules = useMemo(() => activeScheduledRules(discountRules, now), [discountRules, now]);
  const upcomingHH = useMemo(() => nextHappyHour(discountRules, now), [discountRules, now]);

  const scheduledRules = discountRules.filter((r) => r.trigger === 'scheduled');
  const manualRules = discountRules.filter((r) => r.trigger === 'manual');
  const couponRules = discountRules.filter((r) => r.trigger === 'coupon');

  const couponUsageMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of [...orderHistory, ...orders]) {
      for (const od of o.orderDiscounts) {
        if (od.couponCode) {
          const c = od.couponCode.toUpperCase();
          map.set(c, (map.get(c) || 0) + 1);
        }
      }
    }
    return map;
  }, [orderHistory, orders]);

  const todayActivity = useMemo(() => {
    const rows: Array<{
      id: string;
      time: string;
      orderNumber: string;
      table: string;
      type: string;
      name: string;
      amountCents: number;
      operatorName: string;
      approvedBy: string;
    }> = [];

    for (const o of orders) {
      const tbl = o.tableNumber ? `Meja ${o.tableNumber}` : 'Bawa Pulang';
      for (const l of o.lines) {
        if (l.voided || l.lineDiscountCents <= 0) continue;
        rows.push({
          id: `${o.id}-${l.id}`,
          time: l.addedAt,
          orderNumber: o.orderNumber,
          table: tbl,
          type:
            l.lineDiscountType === 'happy_hour'
              ? 'Jam Ngopi'
              : l.lineDiscountType === 'comp'
              ? 'Komplimen'
              : 'Item',
          name: l.lineDiscountLabel || l.nameSnapshot,
          amountCents: l.lineDiscountCents,
          operatorName: o.operatorName,
          approvedBy: l.approvedBy || '—',
        });
      }
      for (const od of o.orderDiscounts) {
        if (od.amountCents <= 0) continue;
        rows.push({
          id: `${o.id}-${od.id}`,
          time: od.appliedAt,
          orderNumber: o.orderNumber,
          table: tbl,
          type: od.source === 'coupon' ? 'Kupon' : 'Staf',
          name: od.name,
          amountCents: od.amountCents,
          operatorName: o.operatorName,
          approvedBy: od.approvedBy || '—',
        });
      }
    }
    return rows.sort((a, b) => b.time.localeCompare(a.time));
  }, [orders]);

  const activitySum = todayActivity.reduce((s, r) => s + r.amountCents, 0);

  const defaultTriggerForTab: DiscountTrigger =
    tab === 'manual' ? 'manual' : tab === 'coupon' ? 'coupon' : 'scheduled';

  const handleAddReason = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newReason.trim();
    if (!trimmed) {
      setReasonError('Masukkan alasan komplimen.');
      return;
    }
    if (settings.compReasons.some((r) => r.toLowerCase() === trimmed.toLowerCase())) {
      setReasonError('Alasan tersebut sudah ada.');
      return;
    }
    setReasonError('');
    onSaveSettings({
      ...settings,
      compReasons: [...settings.compReasons, trimmed],
    });
    setNewReason('');
    onShowToast(`Alasan komplimen "${trimmed}" ditambahkan.`, 'success');
  };

  const renderRuleCard = (rule: DiscountRule, idx: number) => {
    const isLive = liveRules.some((lr) => lr.id === rule.id);
    const catNames = rule.categoryIds
      .map((cid) => categories.find((c) => c.id === cid)?.name || cid)
      .join(', ');
    const targetLabel =
      rule.scope === 'category'
        ? catNames
        : rule.scope === 'item'
        ? `${rule.itemIds.length} menu`
        : 'Seluruh struk';

    return (
      <Card
        key={rule.id}
        interactive
        animateEntrance
        delay={Math.min(idx * 0.03, 0.18)}
        className="p-4 flex flex-col justify-between gap-3"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-[17px] text-slate-900">
              {rule.name}
            </h3>
            {isLive ? (
              <Badge variant="success" pulseDot>
                Sedang Aktif
              </Badge>
            ) : rule.active ? (
              <Badge variant="secondary">Terjadwal</Badge>
            ) : (
              <Badge variant="outline" className="border-dashed text-slate-500">
                Dijeda
              </Badge>
            )}
          </div>
          {rule.description && (
            <p className="mt-1 text-[13px] text-slate-500">{rule.description}</p>
          )}

          <div className="mt-3 flex flex-wrap gap-1.5 text-[12px]">
            {rule.trigger === 'scheduled' && (
              <>
                <Badge variant="secondary">{formatDaysShort(rule.days)}</Badge>
                {rule.startTime && rule.endTime && (
                  <Badge variant="secondary">
                    {formatHHMM(rule.startTime)}–{formatHHMM(rule.endTime)}
                  </Badge>
                )}
              </>
            )}
            <Badge variant="secondary">{targetLabel}</Badge>
            <Badge variant="success">
              {rule.kind === 'percent' ? `Diskon ${rule.value}%` : `Potongan ${formatCents(rule.value)}`}
            </Badge>
            {rule.requiresManager && (
              <Badge variant="warning">
                <Lock className="w-3 h-3" /> PIN Manajer
              </Badge>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <Switch
            checked={rule.active}
            onCheckedChange={(checked) => onSaveRule({ ...rule, active: checked })}
            ariaLabel={`Aktifkan/nonaktifkan ${rule.name}`}
          />

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingRule(rule);
                setDialogOpen(true);
              }}
            >
              Ubah
            </Button>
            {confirmDeleteId === rule.id ? (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    onDeleteRule(rule.id);
                    setConfirmDeleteId(null);
                    onShowToast(`Aturan "${rule.name}" dihapus.`, 'info');
                  }}
                >
                  Hapus
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmDeleteId(null)}
                >
                  Batal
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setConfirmDeleteId(rule.id)}
                className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
              >
                Hapus
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  };

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowPct = Math.max(0, Math.min(100, ((nowMin - 8 * 60) / (14 * 60)) * 100));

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
            Diskon &amp; Promo Jam Ngopi
          </h1>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Promo otomatis sesuai jadwal, diskon pilihan staf, kode kupon, dan daftar alasan komplimen.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingRule(null);
            setDialogOpen(true);
          }}
          className="self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Aturan Baru</span>
        </Button>
      </div>

      {/* Live banner */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={`my-4 min-h-[54px] px-4 py-3 rounded-xl border flex items-center gap-3 ${
          liveRules.length > 0
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-white border-slate-200 text-slate-600 shadow-2xs'
        }`}
      >
        <Timer className="w-[18px] h-[18px] shrink-0" />
        <span className="text-[13px] sm:text-[14px] font-semibold">
          {liveRules.length > 0
            ? `Promo aktif hingga pukul ${formatHHMM(liveRules[0].endTime!)}: ${liveRules
                .map((r) => r.name)
                .join(' · ')}.`
            : upcomingHH
            ? `Belum ada promo jam ngopi saat ini. Berikutnya: ${upcomingHH.dayLabel} ${upcomingHH.startTimeFormatted}, ${upcomingHH.ruleName}.`
            : 'Belum ada promo terjadwal.'}
        </span>
      </motion.div>

      {/* Tabs */}
      <AnimatedTabs
        layoutId="discounts-tabs"
        variant="underline"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'scheduled', label: 'Jam Ngopi' },
          { id: 'manual', label: 'Diskon Staf' },
          { id: 'coupon', label: 'Kupon' },
          { id: 'reasons', label: 'Alasan Komplimen' },
          { id: 'activity', label: 'Riwayat Hari Ini' },
        ]}
      />

      {/* Tab panels */}
      <div className="mt-4">
        {tab === 'scheduled' && (
          <div className="space-y-5">
            {/* Week grid >= 768 (08:00 - 22:00, 14 cols) */}
            <Card className="hidden md:block overflow-hidden">
              <div className="flex h-9 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <div className="w-[56px] shrink-0 border-r border-slate-200" />
                <div className="flex-1 grid grid-cols-14">
                  {Array.from({ length: 14 }).map((_, i) => {
                    const h = 8 + i;
                    const lbl = `${String(h).padStart(2, '0')}`;
                    return (
                      <div key={h} className="px-1.5 flex items-center border-l border-slate-200 tabular-nums">
                        {lbl}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-slate-200">
                {WEEKDAYS_MON_FIRST.map(({ dayIdx, label }) => {
                  const dayRules = scheduledRules.filter(
                    (r) => r.days.length === 0 || r.days.includes(dayIdx)
                  );
                  const isTodayRow = now.getDay() === dayIdx;
                  return (
                    <div key={dayIdx} className="flex h-10">
                      <div className="w-[56px] shrink-0 border-r border-slate-200 px-3 flex items-center text-[12px] font-semibold text-slate-800">
                        {label}
                      </div>
                      <div className="flex-1 relative grid grid-cols-14">
                        {Array.from({ length: 14 }).map((_, i) => (
                          <div key={i} className="border-l border-slate-100" />
                        ))}

                        {isTodayRow && nowMin >= 8 * 60 && nowMin <= 22 * 60 && (
                          <div
                            style={{ left: `${nowPct}%` }}
                            className="absolute top-0 bottom-0 w-0.5 bg-emerald-600 z-20"
                          />
                        )}

                        {dayRules.map((r) => {
                          if (!r.startTime || !r.endTime) return null;
                          const s = Math.max(8 * 60, parseHHMM(r.startTime));
                          const e = Math.min(22 * 60, parseHHMM(r.endTime));
                          if (e <= s) return null;
                          const leftPct = ((s - 8 * 60) / (14 * 60)) * 100;
                          const widthPct = ((e - s) / (14 * 60)) * 100;

                          return (
                            <div
                              key={r.id}
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                                top: '6px',
                                height: '28px',
                              }}
                              title={r.name}
                              className={`absolute rounded-md px-2 flex items-center text-[11px] font-semibold truncate z-10 ${
                                r.active
                                  ? 'bg-emerald-50 border border-emerald-300 text-emerald-800'
                                  : 'bg-slate-50 border border-dashed border-slate-300 text-slate-500'
                              }`}
                            >
                              <span className="truncate">{r.name}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {scheduledRules.map((r, i) => renderRuleCard(r, i))}
            </div>
          </div>
        )}

        {tab === 'manual' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {manualRules.map((r, i) => renderRuleCard(r, i))}
          </div>
        )}

        {tab === 'coupon' && (
          <div className="space-y-3">
            <Card className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-3">Diskon</th>
                    <th className="py-3 px-3">Minimal</th>
                    <th className="py-3 px-3">Hari</th>
                    <th className="py-3 px-3">Berlaku s/d</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Dipakai</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {couponRules.map((c) => {
                    const expired = Boolean(c.expiresOn && todayKey > c.expiresOn);
                    const uses = c.couponCode ? couponUsageMap.get(c.couponCode.toUpperCase()) || 0 : 0;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-bold tracking-wider text-slate-900">
                          {c.couponCode}
                        </td>
                        <td className="py-3 px-3 text-slate-800">
                          {c.kind === 'percent' ? `Diskon ${c.value}%` : `Potongan ${formatCents(c.value)}`}
                        </td>
                        <td className="py-3 px-3 text-slate-500">
                          {c.minSubtotalCents > 0 ? `Min. ${formatCents(c.minSubtotalCents)}` : 'Tanpa minimal'}
                        </td>
                        <td className="py-3 px-3 text-slate-500">{formatDaysShort(c.days)}</td>
                        <td className="py-3 px-3 text-slate-500">
                          {c.expiresOn ? formatMonthDay(c.expiresOn) : 'Selamanya'}
                        </td>
                        <td className="py-3 px-3">
                          {expired ? (
                            <Badge variant="destructive">Kedaluwarsa</Badge>
                          ) : c.active ? (
                            <Badge variant="success">Aktif</Badge>
                          ) : (
                            <Badge variant="secondary">Dijeda</Badge>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums text-slate-900">{uses}</td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingRule(c);
                              setDialogOpen(true);
                            }}
                          >
                            Ubah
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
            <p className="text-[13px] text-slate-500">
              Tamu menyebutkan kode kupon ke kasir, lalu kasir memasukkannya pada menu Diskon di pesanan.
            </p>
          </div>
        )}

        {tab === 'reasons' && (
          <div className="max-w-xl space-y-4">
            <Card className="divide-y divide-slate-100 overflow-hidden">
              {settings.compReasons.map((reason) => (
                <div key={reason} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-slate-900">{reason}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onSaveSettings({
                        ...settings,
                        compReasons: settings.compReasons.filter((r) => r !== reason),
                      })
                    }
                    className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                  >
                    Hapus
                  </Button>
                </div>
              ))}
            </Card>

            <form onSubmit={handleAddReason} className="flex gap-2">
              <Input
                type="text"
                maxLength={40}
                value={newReason}
                onChange={(e) => {
                  setNewReason(e.target.value);
                  setReasonError('');
                }}
                placeholder="Alasan komplimen baru..."
                className="flex-1"
              />
              <Button type="submit">Tambah Alasan</Button>
            </form>
            {reasonError && <p className="text-[12px] font-medium text-rose-600">{reasonError}</p>}
            <p className="text-[13px] text-slate-500">
              Setiap item komplimen wajib memilih salah satu alasan ini dan disetujui dengan PIN Manajer.
            </p>
          </div>
        )}

        {tab === 'activity' && (
          <Card className="overflow-x-auto">
            {todayActivity.length === 0 ? (
              <p className="p-8 text-center text-[14px] text-slate-500">
                Belum ada diskon yang digunakan hari ini.
              </p>
            ) : (
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-3">Pesanan</th>
                    <th className="py-3 px-3">Meja</th>
                    <th className="py-3 px-3">Tipe</th>
                    <th className="py-3 px-3">Nama / Alasan</th>
                    <th className="py-3 px-3 text-right">Nominal</th>
                    <th className="py-3 px-3">Kasir</th>
                    <th className="py-3 px-4">Disetujui Oleh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {todayActivity.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 px-4 text-slate-500 tabular-nums">{formatClock(row.time)}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{row.orderNumber}</td>
                      <td className="py-2.5 px-3 text-slate-500">{row.table}</td>
                      <td className="py-2.5 px-3">
                        <Badge variant="secondary">{row.type}</Badge>
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{row.name}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-rose-600 tabular-nums">
                        −{formatCents(row.amountCents)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{row.operatorName}</td>
                      <td className="py-2.5 px-4 text-slate-500">{row.approvedBy}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200 text-[13px] font-semibold">
                  <tr>
                    <td colSpan={5} className="py-2.5 px-4 text-slate-900">
                      Hari ini: {todayActivity.length} diskon
                    </td>
                    <td className="py-2.5 px-3 text-right text-rose-600 tabular-nums">
                      −{formatCents(activitySum)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            )}
          </Card>
        )}
      </div>

      <DiscountRuleDialog
        open={dialogOpen}
        initialTrigger={defaultTriggerForTab}
        editing={editingRule}
        categories={categories}
        menuItems={menuItems}
        existingRules={discountRules}
        onSave={(rule) => {
          onSaveRule(rule);
          setDialogOpen(false);
          onShowToast(`Aturan "${rule.name}" tersimpan.`, 'success');
        }}
        onClose={() => setDialogOpen(false)}
      />
    </AnimatedPage>
  );
}
