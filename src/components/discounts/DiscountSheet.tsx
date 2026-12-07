import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Lock, X } from 'lucide-react';
import { DiscountRule, Operator, Order, OrderDiscount } from '../../types';
import {
  needsManagerForOrderDiscount,
  validateCoupon,
} from '../../lib/discounts';
import { formatCents } from '../../lib/totals';
import { ManagerPinDialog } from '../ManagerPinDialog';
import { AnimatedTabs, Badge, Button, Dialog, Input } from '../ui';

interface DiscountSheetProps {
  open: boolean;
  order: Order;
  discountRules: DiscountRule[];
  operators: Operator[];
  activeOperator: Operator;
  onAddOrderDiscount: (discount: OrderDiscount) => void;
  onRemoveOrderDiscount: (discountId: string) => void;
  onShowToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onClose: () => void;
}

export function DiscountSheet({
  open,
  order,
  discountRules,
  operators,
  activeOperator,
  onAddOrderDiscount,
  onRemoveOrderDiscount,
  onShowToast,
  onClose,
}: DiscountSheetProps) {
  const [tab, setTab] = useState<'staff' | 'coupon'>('staff');
  const [customKind, setCustomKind] = useState<'percent' | 'amount'>('percent');
  const [customVal, setCustomVal] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [customError, setCustomError] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [staffError, setStaffError] = useState('');
  const [pendingPinAction, setPendingPinAction] = useState<{
    summary: string;
    onApprove: (managerName: string) => void;
  } | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const manualRules = discountRules.filter((r) => r.trigger === 'manual' && r.active);
  const nonCompLineDiscounts = order.lineDiscountCents;

  const requestApprovalOrRun = (
    needsPin: boolean,
    summary: string,
    fn: (approvedBy: string | null) => void
  ) => {
    if (!needsPin) {
      fn(null);
      return;
    }
    if (activeOperator.role === 'manager') {
      fn(activeOperator.name);
      return;
    }
    setPendingPinAction({
      summary,
      onApprove: (managerName) => {
        setPendingPinAction(null);
        fn(managerName);
      },
    });
  };

  const handleApplyRule = (rule: DiscountRule) => {
    setStaffError('');
    if (order.orderDiscounts.some((d) => d.ruleId === rule.id)) {
      setStaffError(`${rule.name} sudah diterapkan pada struk ini.`);
      return;
    }
    const label =
      rule.kind === 'percent' ? `Diskon ${rule.value}%` : `Potongan ${formatCents(rule.value)}`;
    requestApprovalOrRun(
      rule.requiresManager,
      `${rule.name} · ${label}`,
      (approvedBy) => {
        onAddOrderDiscount({
          id: `od-${Date.now()}`,
          ruleId: rule.id,
          name: rule.name,
          kind: rule.kind,
          value: rule.value,
          source: 'manual',
          couponCode: null,
          reason: rule.name,
          approvedBy,
          appliedAt: new Date().toISOString(),
          amountCents: 0,
          note: null,
        });
        onShowToast(`${rule.name} diterapkan.`, 'success');
      }
    );
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    const num = Number(customVal);
    if (!Number.isFinite(num) || num <= 0) {
      setCustomError('Masukkan nominal atau persentase diskon yang valid.');
      return;
    }
    if (customKind === 'percent' && num > 100) {
      setCustomError('Persentase diskon tidak boleh melebihi 100%.');
      return;
    }
    if (!customReason.trim()) {
      setCustomError('Masukkan alasan pemberian diskon.');
      return;
    }
    const valueInt = customKind === 'percent' ? Math.round(num) : Math.round(num * 100);
    const needsPin = needsManagerForOrderDiscount(customKind, valueInt, false);
    const label =
      customKind === 'percent' ? `Diskon ${valueInt}%` : `Potongan ${formatCents(valueInt)}`;

    requestApprovalOrRun(
      needsPin,
      `Diskon khusus · ${label} (${customReason.trim()})`,
      (approvedBy) => {
        onAddOrderDiscount({
          id: `od-${Date.now()}`,
          ruleId: null,
          name: customReason.trim(),
          kind: customKind,
          value: valueInt,
          source: 'manual',
          couponCode: null,
          reason: customReason.trim(),
          approvedBy,
          appliedAt: new Date().toISOString(),
          amountCents: 0,
          note: null,
        });
        setCustomVal('');
        setCustomReason('');
        onShowToast('Diskon khusus diterapkan.', 'success');
      }
    );
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    const res = validateCoupon(couponInput, discountRules, order, new Date());
    if (res.ok === false) {
      setCouponError(res.error);
      return;
    }
    const rule = res.rule;
    const afterLines = Math.max(
      0,
      order.subtotalCents - order.compCents - order.lineDiscountCents
    );
    const estAmt =
      rule.kind === 'percent'
        ? Math.round((afterLines * rule.value) / 100)
        : Math.min(afterLines, rule.value);

    onAddOrderDiscount({
      id: `od-${Date.now()}`,
      ruleId: rule.id,
      name: rule.name,
      kind: rule.kind,
      value: rule.value,
      source: 'coupon',
      couponCode: rule.couponCode,
      reason: `Kupon ${rule.couponCode}`,
      approvedBy: null,
      appliedAt: new Date().toISOString(),
      amountCents: estAmt,
      note: null,
    });
    setCouponInput('');
    onShowToast(`${rule.couponCode} diterapkan: −${formatCents(estAmt)}.`, 'success');
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        titleId="discount-sheet-title"
        maxWidthClass="max-w-[480px]"
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
          <h2 id="discount-sheet-title" className="font-serif font-semibold text-lg text-slate-900">
            Diskon & Kupon
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Tutup panel diskon"
            className="-mr-2 text-slate-500"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {(order.orderDiscounts.length > 0 ||
            nonCompLineDiscounts > 0 ||
            order.compCents > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Diterapkan pada Pesanan Ini
              </div>

              {order.orderDiscounts.map((od) => (
                <div
                  key={od.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900">{od.name}</div>
                    <div className="text-xs text-slate-500">
                      {od.note ? (
                        <span className="text-amber-700 font-medium">{od.note}</span>
                      ) : (
                        <>
                          {od.reason} · −{formatCents(od.amountCents)}
                        </>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onRemoveOrderDiscount(od.id)}
                    className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                  >
                    Hapus
                  </Button>
                </div>
              ))}

              {nonCompLineDiscounts > 0 && (
                <div className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-[13px]">
                  <span className="text-emerald-700 font-medium">
                    Diskon item (jam ngopi / item) · −{formatCents(nonCompLineDiscounts)}
                  </span>
                  <Badge variant="secondary">Ubah di baris menu</Badge>
                </div>
              )}

              {order.compCents > 0 && (
                <div className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-[13px]">
                  <span className="text-rose-700 font-medium">
                    Komplimen · −{formatCents(order.compCents)}
                  </span>
                  <Badge variant="secondary">Ubah di baris menu</Badge>
                </div>
              )}
            </div>
          )}

          <AnimatedTabs
            layoutId="discount-sheet-tabs"
            variant="underline"
            value={tab}
            onChange={setTab}
            options={[
              { id: 'staff', label: 'Diskon Staf' },
              { id: 'coupon', label: 'Kupon' },
            ]}
          />

          {tab === 'staff' ? (
            <div className="space-y-4">
              {staffError && (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {staffError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {manualRules.map((rule) => (
                  <motion.button
                    key={rule.id}
                    type="button"
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                    onClick={() => handleApplyRule(rule)}
                    className="h-16 px-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm text-left flex flex-col justify-center cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {rule.name}
                      </span>
                      {rule.requiresManager && (
                        <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {rule.kind === 'percent'
                        ? `Diskon ${rule.value}%`
                        : `Potongan ${formatCents(rule.value)}`}
                    </span>
                  </motion.button>
                ))}
              </div>

              <form onSubmit={handleApplyCustom} className="pt-3 border-t border-slate-200 space-y-3">
                <div className="text-[13px] font-semibold text-slate-900">Diskon Khusus</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <AnimatedTabs
                    layoutId="discount-custom-kind"
                    fullWidth
                    value={customKind}
                    onChange={setCustomKind}
                    options={[
                      { id: 'percent', label: 'Persen' },
                      { id: 'amount', label: 'Potongan Rp' },
                    ]}
                  />
                  <Input
                    type="number"
                    step={customKind === 'percent' ? '1' : '1000'}
                    aria-label="Nominal diskon khusus"
                    value={customVal}
                    onChange={(e) => setCustomVal(e.target.value)}
                    placeholder={customKind === 'percent' ? 'cth. 15' : 'cth. 10000'}
                    className="tabular-nums"
                  />
                </div>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    aria-label="Alasan diskon khusus"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Alasan (wajib diisi)"
                    className="flex-1"
                  />
                  <Button type="submit" variant="default" className="h-11">
                    Terapkan
                  </Button>
                </div>
                {customError && (
                  <p className="text-xs font-medium text-rose-600">{customError}</p>
                )}
              </form>
            </div>
          ) : (
            <form onSubmit={handleApplyCoupon} className="space-y-3">
              <label htmlFor="coupon-code-input" className="block text-[13px] font-semibold text-slate-900">
                Masukkan Kode Kupon
              </label>
              <div className="flex gap-2">
                <Input
                  id="coupon-code-input"
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    if (couponError) setCouponError('');
                  }}
                  placeholder="NGOPI10"
                  className="flex-1 h-12 font-semibold tracking-[0.06em] uppercase text-[15px]"
                />
                <Button type="submit" variant="default" size="lg">
                  Pakai Kupon
                </Button>
              </div>
              {couponError && (
                <p role="alert" className="text-[13px] font-medium text-rose-600">
                  {couponError}
                </p>
              )}
              <p className="text-xs text-slate-500">
                Coba NGOPI10 (min. Rp 75.000) atau WEEKEND10K (Sabtu & Minggu, min. Rp 50.000).
              </p>
            </form>
          )}
        </div>
      </Dialog>

      <ManagerPinDialog
        open={Boolean(pendingPinAction)}
        actionSummary={pendingPinAction?.summary || ''}
        operators={operators}
        onApprove={(mgr) => pendingPinAction?.onApprove(mgr)}
        onCancel={() => setPendingPinAction(null)}
      />
    </>
  );
}
