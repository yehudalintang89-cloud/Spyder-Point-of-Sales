import { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { MenuItem, ModifierGroup, OrderLineModifier, OrderLine } from '../types';
import { formatCents } from '../storage';
import { cn } from '../lib/cn';
import { Badge, Button, Dialog, Input } from './ui';
import { X, Plus, Minus, AlertCircle } from 'lucide-react';

interface ModifierDialogProps {
  isOpen: boolean;
  item: MenuItem | null;
  editingLine?: OrderLine | null;
  maxQuantity?: number;
  modifierGroups: ModifierGroup[];
  onClose: () => void;
  onConfirm: (
    quantity: number,
    selectedModifiers: OrderLineModifier[],
    unitPriceCents: number,
    lineNote: string
  ) => void;
}

export function ModifierDialog({
  isOpen,
  item,
  editingLine,
  maxQuantity = Infinity,
  modifierGroups,
  onClose,
  onConfirm,
}: ModifierDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Map<string, Set<string>>>(new Map());
  const [lineNote, setLineNote] = useState('');
  const [validationErrors, setValidationErrors] = useState<Map<string, string>>(new Map());
  const shouldReduceMotion = useReducedMotion();

  const itemGroups = modifierGroups.filter((g) => item?.modifierGroupIds.includes(g.id));

  useEffect(() => {
    if (!isOpen || !item) return;

    if (editingLine) {
      setQuantity(editingLine.quantity);
      setLineNote(editingLine.lineNote || '');
      const map = new Map<string, Set<string>>();
      for (const mod of editingLine.selectedModifiers) {
        if (!map.has(mod.groupId)) {
          map.set(mod.groupId, new Set());
        }
        map.get(mod.groupId)?.add(mod.optionId);
      }
      setSelectedOptions(map);
    } else {
      setQuantity(1);
      setLineNote('');
      const map = new Map<string, Set<string>>();
      for (const grp of itemGroups) {
        if (grp.minRequired > 0 && grp.selectionType === 'single' && grp.options.length > 0) {
          map.set(grp.id, new Set([grp.options[0].id]));
        } else {
          map.set(grp.id, new Set());
        }
      }
      setSelectedOptions(map);
    }
    setValidationErrors(new Map());
  }, [isOpen, item, editingLine]);

  const handleToggleOption = (group: ModifierGroup, optionId: string) => {
    const nextMap = new Map<string, Set<string>>(selectedOptions);
    const existing = nextMap.get(group.id);
    const currentSet = new Set<string>(existing);

    if (group.selectionType === 'single') {
      currentSet.clear();
      currentSet.add(optionId);
    } else {
      if (currentSet.has(optionId)) {
        currentSet.delete(optionId);
      } else {
        if (group.maxAllowed > 0 && currentSet.size >= group.maxAllowed) {
          return;
        }
        currentSet.add(optionId);
      }
    }
    nextMap.set(group.id, currentSet);
    setSelectedOptions(nextMap);

    const errors = new Map(validationErrors);
    if (currentSet.size >= group.minRequired) {
      errors.delete(group.id);
      setValidationErrors(errors);
    }
  };

  let modifiersTotalDeltaCents = 0;
  const flatSelectedModifiers: OrderLineModifier[] = [];

  for (const group of itemGroups) {
    const selectedIds = selectedOptions.get(group.id) || new Set();
    for (const optId of selectedIds) {
      const opt = group.options.find((o) => o.id === optId);
      if (opt) {
        modifiersTotalDeltaCents += opt.priceDeltaCents;
        flatSelectedModifiers.push({
          groupId: group.id,
          groupName: group.name,
          optionId: opt.id,
          optionName: opt.name,
          priceDeltaCents: opt.priceDeltaCents,
        });
      }
    }
  }

  const unitPriceCents = (item?.priceCents || 0) + modifiersTotalDeltaCents;
  const lineTotalCents = unitPriceCents * quantity;

  const handleSubmit = () => {
    const errors = new Map<string, string>();
    for (const group of itemGroups) {
      const selectedIds = selectedOptions.get(group.id) || new Set();
      if (selectedIds.size < group.minRequired) {
        errors.set(group.id, `Wajib: pilih minimal ${group.minRequired}`);
      }
    }

    if (errors.size > 0) {
      setValidationErrors(errors);
      return;
    }

    onConfirm(quantity, flatSelectedModifiers, unitPriceCents, lineNote);
  };

  return (
    <Dialog
      open={isOpen && Boolean(item)}
      onClose={onClose}
      titleId="modifier-dialog-title"
      maxWidthClass="max-w-[520px]"
    >
      {item && (
        <>
          {/* Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
            <div>
              <h3 id="modifier-dialog-title" className="font-display font-bold text-lg text-slate-900 leading-tight">
                {item.name}
              </h3>
              <p className="text-[13px] text-slate-500 mt-0.5 tabular-nums">
                Harga dasar: {formatCents(item.priceCents)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="-mr-2 text-slate-500 shrink-0"
              aria-label="Tutup dialog"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Scrollable Form Body */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 flex flex-col gap-5 sm:gap-6">
            {/* Quantity Stepper */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <div>
                <span className="text-sm font-semibold text-slate-900 block">Jumlah</span>
                {item.trackStock && Number.isFinite(maxQuantity) && (
                  <span className="text-xs text-slate-500">Tersisa {maxQuantity}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  aria-label="Kurangi jumlah"
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <span className="text-base font-bold tabular-nums w-8 text-center text-slate-900">
                  {quantity}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={quantity >= maxQuantity}
                  onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                  aria-label="Tambah jumlah"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Modifier Groups */}
            {itemGroups.map((group) => {
              const selectedIds = selectedOptions.get(group.id) || new Set();
              const error = validationErrors.get(group.id);

              return (
                <div key={group.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {group.name}
                      </span>
                      {group.minRequired > 0 && (
                        <Badge variant="success" className="text-[10px]">
                          Wajib
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {group.selectionType === 'single'
                        ? 'Pilih 1'
                        : `Pilih maks. ${group.maxAllowed}`}
                    </span>
                  </div>

                  {error && (
                    <div className="flex items-center gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {group.options.map((option) => {
                      const isChecked = selectedIds.has(option.id);
                      return (
                        <motion.label
                          key={option.id}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                          className={cn(
                            'flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors',
                            isChecked
                              ? 'bg-emerald-50/70 border-emerald-500 text-slate-900 shadow-2xs'
                              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type={group.selectionType === 'single' ? 'radio' : 'checkbox'}
                              name={`group-${group.id}`}
                              checked={isChecked}
                              onChange={() => handleToggleOption(group, option.id)}
                              className="accent-slate-900 h-4 w-4 rounded"
                            />
                            <span className="text-sm font-medium">{option.name}</span>
                          </div>
                          {option.priceDeltaCents > 0 && (
                            <span className="text-[13px] font-semibold text-slate-600 tabular-nums">
                              +{formatCents(option.priceDeltaCents)}
                            </span>
                          )}
                        </motion.label>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Item Special Instructions / Note */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-semibold text-slate-900">
                Catatan pesanan (instruksi bar/dapur)
              </label>
              <Input
                type="text"
                value={lineNote}
                onChange={(e) => setLineNote(e.target.value)}
                placeholder="Contoh: Less ice, es dipisah, ekstra saus"
              />
            </div>
          </div>

          {/* Footer with Updated Total and Actions */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-200 bg-slate-50/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center justify-between sm:block">
              <span className="text-xs text-slate-500 sm:block">Total item</span>
              <span className="text-lg font-bold text-slate-900 tabular-nums">
                {formatCents(lineTotalCents)}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <Button variant="outline" onClick={onClose} className="flex-1 sm:flex-initial">
                Batal
              </Button>
              <Button variant="default" onClick={handleSubmit} className="flex-1 sm:flex-initial px-6">
                {editingLine ? 'Perbarui item' : 'Tambah item'}
              </Button>
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
