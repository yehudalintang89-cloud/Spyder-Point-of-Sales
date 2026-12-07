import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Category, DiscountRule, DiscountTrigger, MenuItem } from '../../types';
import { formatHHMM, parseHHMM } from '../../lib/time';
import { cn } from '../../lib/cn';
import { AnimatedTabs, Button, Dialog, Input, Select, Switch } from '../ui';

interface DiscountRuleDialogProps {
  open: boolean;
  initialTrigger: DiscountTrigger;
  editing: DiscountRule | null;
  categories: Category[];
  menuItems: MenuItem[];
  existingRules: DiscountRule[];
  onSave: (rule: DiscountRule) => void;
  onClose: () => void;
}

const TIME_OPTIONS: string[] = [];
for (let m = 7 * 60; m <= 22 * 60; m += 15) {
  TIME_OPTIONS.push(
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  );
}

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function DiscountRuleDialog({
  open,
  initialTrigger,
  editing,
  categories,
  menuItems,
  existingRules,
  onSave,
  onClose,
}: DiscountRuleDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [trigger, setTrigger] = useState<DiscountTrigger>(initialTrigger);
  const [kind, setKind] = useState<'percent' | 'amount'>('percent');
  const [valueInput, setValueInput] = useState('10');
  const [scope, setScope] = useState<'order' | 'category' | 'item'>('category');
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [itemIds, setItemIds] = useState<string[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('17:00');
  const [requiresManager, setRequiresManager] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [minDollars, setMinDollars] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [active, setActive] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setItemSearch('');
    if (editing) {
      setName(editing.name);
      setDescription(editing.description);
      setTrigger(editing.trigger);
      setKind(editing.kind);
      setValueInput(
        editing.kind === 'percent'
          ? String(editing.value)
          : String(Math.round(editing.value / 100))
      );
      setScope(editing.scope);
      setCategoryIds(editing.categoryIds);
      setItemIds(editing.itemIds);
      setDays(editing.days);
      setStartTime(editing.startTime || '14:00');
      setEndTime(editing.endTime || '17:00');
      setRequiresManager(editing.requiresManager);
      setCouponCode(editing.couponCode || '');
      setMinDollars(
        editing.minSubtotalCents > 0
          ? String(Math.round(editing.minSubtotalCents / 100))
          : ''
      );
      setExpiresOn(editing.expiresOn || '');
      setActive(editing.active);
    } else {
      setName('');
      setDescription('');
      setTrigger(initialTrigger);
      setKind('percent');
      setValueInput('15');
      setScope(initialTrigger === 'scheduled' ? 'category' : 'order');
      setCategoryIds([]);
      setItemIds([]);
      setDays(initialTrigger === 'scheduled' ? [1, 2, 3, 4, 5] : []);
      setStartTime('14:00');
      setEndTime('17:00');
      setRequiresManager(false);
      setCouponCode('');
      setMinDollars('');
      setExpiresOn('');
      setActive(true);
    }
  }, [open, editing, initialTrigger]);

  const filteredMenu = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return menuItems.filter(
      (m) => !m.archived && (!q || m.name.toLowerCase().includes(q))
    );
  }, [menuItems, itemSearch]);

  const toggleDay = (d: number) => {
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrs: Record<string, string> = {};

    if (!name.trim()) {
      nextErrs.name = 'Masukkan nama aturan promo.';
    }

    const numVal = Number(valueInput);
    if (kind === 'percent') {
      if (!Number.isFinite(numVal) || numVal < 1 || numVal > 100) {
        nextErrs.value = 'Masukkan persentase antara 1 hingga 100.';
      }
    } else {
      if (!Number.isFinite(numVal) || numVal < 1000 || numVal > 5000000) {
        nextErrs.value = 'Masukkan nominal antara Rp 1.000 hingga Rp 5.000.000.';
      }
    }

    if (trigger === 'scheduled') {
      if (parseHHMM(endTime) <= parseHHMM(startTime)) {
        nextErrs.endTime = 'Jam selesai harus setelah jam mulai.';
      }
      if (scope === 'category' && categoryIds.length === 0) {
        nextErrs.targets = 'Pilih minimal satu kategori.';
      }
      if (scope === 'item' && itemIds.length === 0) {
        nextErrs.targets = 'Pilih minimal satu menu.';
      }
    }

    const normCode = couponCode.trim().toUpperCase();
    if (trigger === 'coupon') {
      if (!/^[A-Z0-9]{4,16}$/.test(normCode)) {
        nextErrs.couponCode = 'Gunakan 4 hingga 16 huruf atau angka.';
      } else {
        const dup = existingRules.find(
          (r) =>
            r.trigger === 'coupon' &&
            r.couponCode?.toUpperCase() === normCode &&
            r.id !== editing?.id
        );
        if (dup) {
          nextErrs.couponCode = 'Kode kupon ini sudah digunakan.';
        }
      }
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      const firstKey = Object.keys(nextErrs)[0];
      document.getElementById(`rule-field-${firstKey}`)?.focus();
      return;
    }

    const valueInt =
      kind === 'percent' ? Math.round(numVal) : Math.round(numVal * 100);
    const minCents = minDollars.trim()
      ? Math.max(0, Math.round(Number(minDollars) * 100))
      : 0;

    const rule: DiscountRule = {
      id: editing ? editing.id : `rule-${Date.now()}`,
      name: name.trim(),
      description: description.trim(),
      trigger,
      scope: trigger === 'scheduled' ? (scope === 'item' ? 'item' : 'category') : 'order',
      kind,
      value: valueInt,
      categoryIds: trigger === 'scheduled' && scope === 'category' ? categoryIds : [],
      itemIds: trigger === 'scheduled' && scope === 'item' ? itemIds : [],
      days: trigger === 'manual' ? [] : days,
      startTime: trigger === 'scheduled' ? startTime : null,
      endTime: trigger === 'scheduled' ? endTime : null,
      couponCode: trigger === 'coupon' ? normCode : null,
      minSubtotalCents: trigger === 'coupon' ? minCents : 0,
      expiresOn: trigger === 'coupon' && expiresOn ? expiresOn : null,
      requiresManager: trigger === 'manual' ? requiresManager : false,
      active,
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };

    onSave(rule);
  };

  return (
    <Dialog open={open} onClose={onClose} titleId="rule-dialog-title" maxWidthClass="max-w-[540px]">
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
        <h2 id="rule-dialog-title" className="font-serif font-semibold text-lg text-slate-900">
          {editing ? 'Ubah Aturan Diskon' : 'Aturan Diskon Baru'}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Tutup dialog aturan diskon"
          className="-mr-2 text-slate-500"
        >
          <X className="w-5 h-5" />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
        <div>
          <span className="block text-[13px] font-semibold text-slate-900 mb-1.5">Tipe</span>
          <AnimatedTabs
            layoutId="rule-dialog-trigger"
            fullWidth
            value={trigger}
            onChange={(val) => {
              setTrigger(val);
              if (val === 'scheduled' && scope === 'order') setScope('category');
            }}
            options={[
              { id: 'scheduled', label: 'Jam Ngopi' },
              { id: 'manual', label: 'Diskon Staf' },
              { id: 'coupon', label: 'Kupon' },
            ]}
          />
        </div>

        <div>
          <label htmlFor="rule-field-name" className="block text-[13px] font-semibold text-slate-900 mb-1">
            Nama Promo
          </label>
          <Input
            id="rule-field-name"
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((er) => ({ ...er, name: '' }));
            }}
            aria-describedby={errors.name ? 'err-rule-name' : undefined}
          />
          {errors.name && (
            <p id="err-rule-name" className="mt-1 text-xs text-rose-600">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="rule-desc" className="block text-[13px] font-semibold text-slate-900 mb-1">
            Deskripsi (opsional)
          </label>
          <Input
            id="rule-desc"
            type="text"
            maxLength={120}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-[13px] font-semibold text-slate-900 mb-1">Jenis Potongan</span>
            <AnimatedTabs
              layoutId="rule-dialog-kind"
              fullWidth
              value={kind}
              onChange={(val) => {
                setKind(val);
                setValueInput(val === 'percent' ? '15' : '5000');
              }}
              options={[
                { id: 'percent', label: 'Persen (%)' },
                { id: 'amount', label: 'Potongan Rp' },
              ]}
            />
          </div>

          <div>
            <label htmlFor="rule-field-value" className="block text-[13px] font-semibold text-slate-900 mb-1">
              {kind === 'percent' ? 'Persen (1–100%)' : 'Nominal (Rp)'}
            </label>
            <Input
              id="rule-field-value"
              type="number"
              step={kind === 'percent' ? '1' : '1000'}
              value={valueInput}
              onChange={(e) => {
                setValueInput(e.target.value);
                setErrors((er) => ({ ...er, value: '' }));
              }}
              aria-describedby={errors.value ? 'err-rule-value' : undefined}
              className="tabular-nums font-semibold"
            />
            {errors.value && (
              <p id="err-rule-value" className="mt-1 text-xs text-rose-600">
                {errors.value}
              </p>
            )}
          </div>
        </div>

        {trigger === 'scheduled' && (
          <>
            <div>
              <span className="block text-[13px] font-semibold text-slate-900 mb-1.5">Berlaku Untuk</span>
              <div className="mb-2">
                <AnimatedTabs
                  layoutId="rule-dialog-scope"
                  fullWidth
                  value={scope === 'item' ? 'item' : 'category'}
                  onChange={setScope}
                  options={[
                    { id: 'category', label: 'Kategori' },
                    { id: 'item', label: 'Menu Tertentu' },
                  ]}
                />
              </div>

              {scope === 'category' ? (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                  {categories.map((c) => {
                    const checked = categoryIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="min-h-[44px] px-3 flex items-center gap-2.5 text-sm text-slate-900 cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCategoryIds((prev) =>
                              checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                            )
                          }
                          className="w-4 h-4 accent-slate-900"
                        />
                        <span>{c.name}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-2 border-b border-slate-200 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-5 top-1/2 -translate-y-1/2" />
                    <Input
                      type="text"
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="Cari menu..."
                      className="pl-9 h-9 text-[13px]"
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-200">
                    {filteredMenu.map((m) => {
                      const checked = itemIds.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className="min-h-[44px] px-3 flex items-center gap-2.5 text-[13px] text-slate-900 cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setItemIds((prev) =>
                                checked ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                              )
                            }
                            className="w-4 h-4 accent-slate-900"
                          />
                          <span>{m.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              {errors.targets && (
                <p className="mt-1 text-xs text-rose-600">{errors.targets}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13px] font-semibold text-slate-900">Hari</span>
                <div className="flex gap-1 text-xs">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}
                    className="h-7 px-2 text-emerald-700"
                  >
                    Setiap Hari
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDays([1, 2, 3, 4, 5])}
                    className="h-7 px-2 text-emerald-700"
                  >
                    Hari Kerja
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDays([0, 6])}
                    className="h-7 px-2 text-emerald-700"
                  >
                    Akhir Pekan
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {DAY_LABELS.map((lbl, dIdx) => {
                  const activeDay = days.includes(dIdx);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      aria-pressed={activeDay}
                      onClick={() => toggleDay(dIdx)}
                      className={cn(
                        'h-10 rounded-lg border text-xs font-semibold transition-colors cursor-pointer',
                        activeDay
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rule-start" className="block text-[13px] font-semibold text-slate-900 mb-1">
                  Jam Mulai
                </label>
                <Select
                  id="rule-start"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {formatHHMM(t)}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label htmlFor="rule-field-endTime" className="block text-[13px] font-semibold text-slate-900 mb-1">
                  Jam Selesai
                </label>
                <Select
                  id="rule-field-endTime"
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    setErrors((er) => ({ ...er, endTime: '' }));
                  }}
                  aria-describedby={errors.endTime ? 'err-rule-end' : undefined}
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {formatHHMM(t)}
                    </option>
                  ))}
                </Select>
                {errors.endTime && (
                  <p id="err-rule-end" className="mt-1 text-xs text-rose-600">
                    {errors.endTime}
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {trigger === 'manual' && (
          <div className="flex items-center justify-between py-2">
            <span className="text-sm font-medium text-slate-900">Perlu PIN Manajer</span>
            <Switch
              checked={requiresManager}
              onCheckedChange={setRequiresManager}
              ariaLabel="Perlu PIN Manajer"
            />
          </div>
        )}

        {trigger === 'coupon' && (
          <>
            <div>
              <label htmlFor="rule-field-couponCode" className="block text-[13px] font-semibold text-slate-900 mb-1">
                Kode Kupon
              </label>
              <Input
                id="rule-field-couponCode"
                type="text"
                maxLength={16}
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  setErrors((er) => ({ ...er, couponCode: '' }));
                }}
                placeholder="cth. NGOPI15"
                aria-describedby={errors.couponCode ? 'err-rule-code' : undefined}
                className="font-semibold tracking-[0.06em] uppercase"
              />
              {errors.couponCode && (
                <p id="err-rule-code" className="mt-1 text-xs text-rose-600">
                  {errors.couponCode}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rule-min" className="block text-[13px] font-semibold text-slate-900 mb-1">
                  Minimal Belanja (Rp)
                </label>
                <Input
                  id="rule-min"
                  type="number"
                  min={0}
                  step="1000"
                  value={minDollars}
                  onChange={(e) => setMinDollars(e.target.value)}
                  placeholder="0"
                  className="tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="rule-exp" className="block text-[13px] font-semibold text-slate-900 mb-1">
                  Berlaku Sampai
                </label>
                <Input
                  id="rule-exp"
                  type="date"
                  value={expiresOn}
                  onChange={(e) => setExpiresOn(e.target.value)}
                />
              </div>
            </div>

            <div>
              <span className="block text-[13px] font-semibold text-slate-900 mb-1.5">
                Hari Berlaku (kosongkan untuk setiap hari)
              </span>
              <div className="grid grid-cols-7 gap-1">
                {DAY_LABELS.map((lbl, dIdx) => {
                  const activeDay = days.includes(dIdx);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      aria-pressed={activeDay}
                      onClick={() => toggleDay(dIdx)}
                      className={cn(
                        'h-10 rounded-lg border text-xs font-semibold transition-colors cursor-pointer',
                        activeDay
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="text-sm font-medium text-slate-900">Aktif</span>
          <Switch checked={active} onCheckedChange={setActive} ariaLabel="Aktifkan aturan diskon" />
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="default">
            Simpan Aturan
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
