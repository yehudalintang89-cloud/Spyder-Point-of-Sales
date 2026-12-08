import { useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  MenuItem,
  Category,
  ModifierGroup,
  Station,
  DEFAULT_STATION_BY_CATEGORY,
  StockChange,
} from '../types';
import { formatCents } from '../storage';
import { PHOTO_LIBRARY } from '../demoData';
import { STATIONS, stationLabel } from '../lib/stations';
import { DishImage, StationChip } from './DishImage';
import {
  AnimatedPage,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  Select,
  Switch,
  Textarea,
} from './ui';
import {
  Plus,
  Search,
  Pencil,
  Archive,
  Check,
  X,
  Layers,
  Sliders,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
} from 'lucide-react';

interface MenuViewProps {
  menuItems: MenuItem[];
  categories: Category[];
  modifierGroups: ModifierGroup[];
  onSaveMenuItem: (item: MenuItem) => void;
  onSaveCategory: (category: Category) => void;
  onSaveCategoriesBatch: (categories: Category[]) => void;
  onSaveModifierGroup: (group: ModifierGroup) => void;
  onApplyStockChanges: (changes: StockChange[]) => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error' | 'info') => void;
}

export function MenuView({
  menuItems,
  categories,
  modifierGroups,
  onSaveMenuItem,
  onSaveCategory: _onSaveCategoryOverride,
  onSaveCategoriesBatch,
  onSaveModifierGroup,
  onApplyStockChanges,
  onShowToast,
}: MenuViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<'items' | 'modifiers'>('items');
  const [itemsViewMode, setItemsViewMode] = useState<'table' | 'grid'>('table');

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Item Modal state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);

  // Item Form fields (harga dalam Rupiah bulat)
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formCategory, setFormCategory] = useState<string>('drinks');
  const [formPriceRp, setFormPriceRp] = useState('25000');
  const [formStation, setFormStation] = useState<Station>('bar');
  const [formTaxRate, setFormTaxRate] = useState<'standard' | 'exempt'>('standard');
  const [formDescription, setFormDescription] = useState('');
  const [formModifierGroupIds, setFormModifierGroupIds] = useState<string[]>([]);
  const [formAvailable, setFormAvailable] = useState(true);
  const [formImage, setFormImage] = useState<string | null>(null);
  const [formImageAlt, setFormImageAlt] = useState<string>('');
  const [formTrackStock, setFormTrackStock] = useState(false);
  const [formStockOnHand, setFormStockOnHand] = useState('0');
  const [formParLevel, setFormParLevel] = useState('16');
  const [formLowStockAt, setFormLowStockAt] = useState('4');
  const [stockError, setStockError] = useState('');

  // Photo picker state
  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [pickerImage, setPickerImage] = useState<string | null>(null);
  const [pickerAlt, setPickerAlt] = useState<string>('');

  // Modifier Group Modal State
  const [editingGroup, setEditingGroup] = useState<ModifierGroup | null>(null);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupSelectionType, setGroupSelectionType] = useState<'single' | 'multiple'>('single');
  const [groupMinRequired, setGroupMinRequired] = useState(0);
  const [groupMaxAllowed, setGroupMaxAllowed] = useState(1);
  const [groupOptions, setGroupOptions] = useState<
    { id: string; name: string; priceDeltaCents: number }[]
  >([]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  // Item count per category map
  const catItemCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of menuItems) {
      if (!item.archived) {
        counts.set(item.category, (counts.get(item.category) || 0) + 1);
      }
    }
    return counts;
  }, [menuItems]);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  // Filtered Menu Items
  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (item.archived) return false;
      const matchesCat =
        selectedCategory === 'all' || item.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  // Open Item Form
  const handleOpenItemForm = (item?: MenuItem) => {
    setStockError('');
    if (item) {
      setEditingItem(item);
      setFormName(item.name);
      setFormCode(item.code);
      setFormCategory(item.category);
      setFormPriceRp(String(Math.round(item.priceCents / 100)));
      setFormStation(item.station || DEFAULT_STATION_BY_CATEGORY[item.category] || 'bar');
      setFormTaxRate(item.taxCategory === 'exempt' ? 'exempt' : 'standard');
      setFormDescription(item.description);
      setFormModifierGroupIds([...item.modifierGroupIds]);
      setFormAvailable(item.available);
      setFormImage(item.image);
      setFormImageAlt(item.imageAlt);
      setFormTrackStock(item.trackStock);
      setFormStockOnHand(String(item.stockOnHand));
      setFormParLevel(String(item.parLevel));
      setFormLowStockAt(String(item.lowStockAt));
    } else {
      const cat = selectedCategory !== 'all' ? selectedCategory : categories[0]?.id || 'drinks';
      setEditingItem(null);
      setFormName('');
      setFormCode('');
      setFormCategory(cat);
      setFormPriceRp('25000');
      setFormStation(DEFAULT_STATION_BY_CATEGORY[cat] || 'bar');
      setFormTaxRate('standard');
      setFormDescription('');
      setFormModifierGroupIds([]);
      setFormAvailable(true);
      setFormImage(null);
      setFormImageAlt('');
      setFormTrackStock(false);
      setFormStockOnHand('0');
      setFormParLevel('16');
      setFormLowStockAt('4');
    }
    setIsItemModalOpen(true);
  };

  // Save Item
  const handleSaveItem = () => {
    if (!formName.trim()) {
      onShowToast('Nama menu wajib diisi', 'error');
      return;
    }
    const parsedCents = Math.round(parseFloat(formPriceRp || '0') * 100);
    if (isNaN(parsedCents) || parsedCents < 0) {
      onShowToast('Harga yang dimasukkan tidak valid', 'error');
      return;
    }

    const onHand = Math.max(0, Math.round(Number(formStockOnHand) || 0));
    const par = Math.max(0, Math.round(Number(formParLevel) || 0));
    const lowAt = Math.max(0, Math.round(Number(formLowStockAt) || 0));

    if (formTrackStock && lowAt > par) {
      setStockError('Batas stok menipis tidak boleh melebihi batas par.');
      return;
    }
    setStockError('');

    const prevOnHand = editingItem ? editingItem.stockOnHand : onHand;
    const itemId = editingItem ? editingItem.id : `item-${Date.now()}`;

    const itemToSave: MenuItem = {
      id: itemId,
      name: formName.trim(),
      code: formCode.trim() || `MNU-${Math.floor(Math.random() * 900 + 100)}`,
      category: formCategory,
      priceCents: parsedCents,
      description: formDescription.trim(),
      available: formTrackStock && onHand === 0 ? false : formAvailable,
      station: formStation,
      taxCategory: formTaxRate,
      ingredientsAllergens: editingItem?.ingredientsAllergens || '',
      modifierGroupIds: formModifierGroupIds,
      archived: false,
      image: formImage,
      imageAlt: formImage ? formImageAlt : '',
      trackStock: formTrackStock,
      stockOnHand: formTrackStock ? (editingItem ? prevOnHand : onHand) : 0,
      parLevel: formTrackStock ? par : 0,
      lowStockAt: formTrackStock ? lowAt : 0,
      autoEightySixed: formTrackStock && onHand === 0 ? true : editingItem?.autoEightySixed || false,
    };

    onSaveMenuItem(itemToSave);
    if (editingItem && formTrackStock && onHand !== prevOnHand) {
      onApplyStockChanges([
        {
          menuItemId: itemId,
          setTo: onHand,
          reason: 'count',
          note: 'Diubah di Pengaturan Menu',
        },
      ]);
    }
    setIsItemModalOpen(false);
    onShowToast(`${itemToSave.name} disimpan`, 'success');
  };

  // Toggle 86 / Available
  const handleToggleAvailable = (item: MenuItem) => {
    const nextAvail = !item.available;
    const updated: MenuItem = { ...item, available: nextAvail };
    onSaveMenuItem(updated);
    onShowToast(
      nextAvail ? `${item.name} kini Tersedia` : `${item.name} ditandai Habis`,
      nextAvail ? 'success' : 'warning'
    );
  };

  // Archive Item
  const handleArchiveItem = (item: MenuItem) => {
    const updated: MenuItem = { ...item, archived: true };
    onSaveMenuItem(updated);
    onShowToast(`${item.name} diarsipkan`, 'info');
  };

  // Move Category Up / Down
  const handleMoveCategory = (index: number, direction: 'up' | 'down') => {
    const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;

    const temp = sorted[index];
    sorted[index] = sorted[targetIdx];
    sorted[targetIdx] = temp;

    const updated = sorted.map((cat, idx) => ({ ...cat, sortOrder: idx + 1 }));
    onSaveCategoriesBatch(updated);
  };

  // Toggle Category Visibility
  const handleToggleCategoryVisible = (cat: Category) => {
    const updated = { ...cat, visible: !cat.visible };
    _onSaveCategoryOverride(updated);
    onShowToast(
      `Kategori ${cat.name} ${updated.visible ? 'ditampilkan' : 'disembunyikan'} di Kasir`,
      'info'
    );
  };

  // Save Modifier Group
  const handleOpenGroupModal = (group?: ModifierGroup) => {
    if (group) {
      setEditingGroup(group);
      setGroupName(group.name);
      setGroupSelectionType(group.selectionType);
      setGroupMinRequired(group.minRequired);
      setGroupMaxAllowed(group.maxAllowed);
      setGroupOptions(group.options.map((o) => ({ ...o })));
    } else {
      setEditingGroup(null);
      setGroupName('');
      setGroupSelectionType('single');
      setGroupMinRequired(0);
      setGroupMaxAllowed(1);
      setGroupOptions([
        { id: `opt-${Date.now()}-1`, name: 'Reguler', priceDeltaCents: 0 },
      ]);
    }
    setIsGroupModalOpen(true);
  };

  const handleSaveModifierGroup = () => {
    if (!groupName.trim()) {
      onShowToast('Nama grup varian wajib diisi', 'error');
      return;
    }
    if (groupOptions.length === 0) {
      onShowToast('Tambahkan minimal satu pilihan pada grup', 'error');
      return;
    }

    const group: ModifierGroup = {
      id: editingGroup ? editingGroup.id : `mg-${Date.now()}`,
      name: groupName.trim(),
      selectionType: groupSelectionType,
      minRequired: groupMinRequired,
      maxAllowed: groupSelectionType === 'single' ? 1 : groupMaxAllowed,
      options: groupOptions,
    };

    onSaveModifierGroup(group);
    setIsGroupModalOpen(false);
    onShowToast(`Grup varian ${group.name} disimpan`, 'success');
  };

  const totalActiveCount = menuItems.filter((i) => !i.archived).length;

  return (
    <AnimatedPage className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 lg:pb-4 border-b border-slate-200">
        <div className="hidden lg:block">
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-tight focus:outline-none"
          >
            Menu &amp; Varian
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Kelola daftar menu, harga, ketersediaan stok, dan grup pilihan varian
          </p>
        </div>

        {/* Top Tab Toggle: Items vs Modifiers */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <AnimatedTabs
            layoutId="menu-main-tabs"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              {
                id: 'items',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4" />
                    Daftar Menu
                  </span>
                ),
              },
              {
                id: 'modifiers',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Sliders className="w-4 h-4" />
                    Grup Varian
                  </span>
                ),
              },
            ]}
          />

          {activeTab === 'items' && (
            <Button
              onClick={() => handleOpenItemForm()}
              className="ml-auto sm:ml-0"
            >
              <Plus className="w-4 h-4" />
              Menu Baru
            </Button>
          )}

          {activeTab === 'modifiers' && (
            <Button
              onClick={() => handleOpenGroupModal()}
              className="ml-auto sm:ml-0"
            >
              <Plus className="w-4 h-4" />
              Grup Baru
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'items' ? (
        /* TWO-COLUMN MANAGEMENT INTERFACE: Categories on left, Item Table/Grid on right */
        <div className="flex flex-col md:flex-row gap-4 md:gap-6 my-4 flex-1">
          {/* Mobile Horizontal Category Chips */}
          <div className="flex md:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-1 shrink-0">
            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
              onClick={() => setSelectedCategory('all')}
              className={`h-10 px-3.5 rounded-xl text-[13px] font-semibold whitespace-nowrap border transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Semua ({totalActiveCount})
            </motion.button>
            {sortedCategories.map((cat) => (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => setSelectedCategory(cat.id)}
                className={`h-10 px-3.5 rounded-xl text-[13px] font-semibold whitespace-nowrap border transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat.name} ({catItemCounts.get(cat.id) || 0})
              </motion.button>
            ))}
          </div>

          {/* Category List Sidebar (Tablet & Desktop) */}
          <Card className="hidden md:flex w-[220px] lg:w-[248px] flex-col p-3 gap-2 shrink-0 self-start">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Kategori
              </span>
              <Badge variant="secondary">{sortedCategories.length}</Badge>
            </div>

            <div className="flex flex-col gap-1.5">
              <motion.button
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                onClick={() => setSelectedCategory('all')}
                className={`p-2.5 rounded-xl text-left text-[13px] font-semibold flex items-center justify-between border transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Semua Menu</span>
                <span
                  className={`text-[11px] tabular-nums font-medium ${
                    selectedCategory === 'all' ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {totalActiveCount}
                </span>
              </motion.button>

              {sortedCategories.map((cat, idx) => {
                const isSelected = selectedCategory === cat.id;
                const count = catItemCounts.get(cat.id) || 0;

                return (
                  <div
                    key={cat.id}
                    className={`p-2 rounded-xl text-left text-[13px] flex items-center justify-between border transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/70 text-emerald-900 border-emerald-300 font-semibold'
                        : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className="flex-1 text-left flex items-center justify-between pr-2 cursor-pointer"
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {count}
                      </span>
                    </button>

                    {/* Reorder and visibility controls */}
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMoveCategory(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 disabled:opacity-25 hover:text-slate-900 rounded cursor-pointer"
                        title="Geser kategori ke atas"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveCategory(idx, 'down')}
                        disabled={idx === sortedCategories.length - 1}
                        className="p-1 text-slate-400 disabled:opacity-25 hover:text-slate-900 rounded cursor-pointer"
                        title="Geser kategori ke bawah"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleCategoryVisible(cat)}
                        className={`p-1 rounded cursor-pointer ${
                          cat.visible ? 'text-emerald-600 hover:bg-emerald-50' : 'text-rose-600 hover:bg-rose-50'
                        }`}
                        title={
                          cat.visible
                            ? 'Ditampilkan di Kasir'
                            : 'Disembunyikan dari Kasir'
                        }
                      >
                        {cat.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Item Table / Grid (Right) */}
          <div className="flex-1 flex flex-col gap-3 min-w-0">
            {/* Search filter bar + View toggle */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama menu, kode, atau deskripsi..."
                  className="pl-9"
                />
              </div>
              <AnimatedTabs
                layoutId="menu-view-mode"
                value={itemsViewMode}
                onChange={setItemsViewMode}
                options={[
                  {
                    id: 'table',
                    label: (
                      <span aria-label="Tampilan tabel" className="inline-flex items-center">
                        <List className="w-4 h-4" />
                      </span>
                    ),
                  },
                  {
                    id: 'grid',
                    label: (
                      <span aria-label="Tampilan ubin" className="inline-flex items-center">
                        <LayoutGrid className="w-4 h-4" />
                      </span>
                    ),
                  },
                ]}
              />
            </div>

            {itemsViewMode === 'grid' ? (
              <div
                className="grid gap-3"
                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}
              >
                {filteredItems.map((item, idx) => (
                  <Card
                    key={item.id}
                    interactive
                    animateEntrance
                    delay={Math.min(idx * 0.02, 0.18)}
                    className="overflow-hidden flex flex-col"
                  >
                    <div className="relative">
                      <StationChip station={item.station} />
                      <DishImage
                        item={item}
                        variant="tile"
                        sizes="200px"
                        className={`w-full aspect-[3/2] ${!item.available ? 'opacity-45 grayscale-[60%]' : ''}`}
                      />
                    </div>
                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[15px] leading-snug text-slate-900 line-clamp-2">
                          {item.name}
                        </div>
                        <div className="mt-1 font-bold text-[15px] tabular-nums text-slate-900">
                          {formatCents(item.priceCents)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                        <Button
                          size="sm"
                          variant={item.available ? 'outline' : 'destructive'}
                          onClick={() => handleToggleAvailable(item)}
                          className={`flex-1 h-9 ${
                            item.available
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : ''
                          }`}
                        >
                          {item.available ? 'Tersedia' : 'Habis'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenItemForm(item)}
                          className="h-9"
                        >
                          Ubah
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <>
                {/* Mobile Cards View */}
                <div className="md:hidden flex flex-col gap-2.5">
                  {filteredItems.length === 0 ? (
                    <Card className="p-8 text-center text-[13px] text-slate-500">
                      Tidak ada menu yang cocok dengan filter saat ini.
                    </Card>
                  ) : (
                    filteredItems.map((item, idx) => (
                      <Card
                        key={item.id}
                        animateEntrance
                        delay={Math.min(idx * 0.02, 0.16)}
                        className="p-3 flex flex-col gap-2.5"
                      >
                        <div className="flex items-start gap-3">
                          <DishImage
                            item={item}
                            variant="thumb"
                            sizes="68px"
                            rounded="rounded-lg"
                            className="w-[68px] h-[48px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-semibold text-[15px] text-slate-900 leading-snug">
                                {item.name}
                              </div>
                              <span className="font-bold text-[14px] tabular-nums text-slate-900 shrink-0">
                                {formatCents(item.priceCents)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>{item.code}</span>
                              <span>·</span>
                              <span>{categoryNameMap.get(item.category) || item.category}</span>
                              <span>·</span>
                              <span>{stationLabel(item.station)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                          <Button
                            size="sm"
                            variant={item.available ? 'outline' : 'destructive'}
                            onClick={() => handleToggleAvailable(item)}
                            className={`flex-1 ${
                              item.available
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : ''
                            }`}
                          >
                            {item.available ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <X className="w-3.5 h-3.5" />
                            )}
                            {item.available ? 'Tersedia' : 'Habis'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenItemForm(item)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Ubah
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() => handleArchiveItem(item)}
                            aria-label={`Arsipkan ${item.name}`}
                            className="text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </Card>
                    ))
                  )}
                </div>

                {/* Desktop/Tablet Table */}
                <Card className="hidden md:flex overflow-hidden flex-col">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-[13px] border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          <th className="p-3">Nama & Kode</th>
                          <th className="p-3">Kategori</th>
                          <th className="p-3">Harga Dasar</th>
                          <th className="p-3">Stasiun</th>
                          <th className="p-3">Pajak</th>
                          <th className="p-3 text-center">Varian</th>
                          <th className="p-3">Ketersediaan</th>
                          <th className="p-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-8 text-center text-slate-500">
                              Tidak ada menu yang cocok dengan filter saat ini.
                            </td>
                          </tr>
                        ) : (
                          filteredItems.map((item) => (
                            <tr
                              key={item.id}
                              className={`hover:bg-slate-50/80 transition-colors ${
                                !item.available ? 'bg-slate-50/50' : ''
                              }`}
                            >
                              <td className="p-3">
                                <div className="flex items-center gap-3">
                                  <DishImage
                                    item={item}
                                    variant="thumb"
                                    sizes="60px"
                                    rounded="rounded-md"
                                    className="w-[60px] h-[40px] shrink-0"
                                  />
                                  <div>
                                    <span className="font-semibold text-slate-900 block leading-tight text-[14px]">
                                      {item.name}
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                      {item.code}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td className="p-3 text-slate-600">
                                {categoryNameMap.get(item.category) || item.category}
                              </td>

                              <td className="p-3 font-bold tabular-nums text-slate-900">
                                {formatCents(item.priceCents)}
                              </td>

                              <td className="p-3 text-slate-600">
                                {stationLabel(item.station)}
                              </td>

                              <td className="p-3">
                                <Badge variant={item.taxCategory === 'standard' ? 'success' : 'secondary'}>
                                  {item.taxCategory === 'standard' ? 'Standar (PB1 10%)' : 'Bebas Pajak'}
                                </Badge>
                              </td>

                              <td className="p-3 text-center tabular-nums font-semibold">
                                {item.modifierGroupIds.length > 0 ? (
                                  <Badge variant="info">
                                    {item.modifierGroupIds.length} grup
                                  </Badge>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">Tidak ada</span>
                                )}
                              </td>

                              {/* Direct Row Action: 86 / Available Toggle */}
                              <td className="p-3">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleToggleAvailable(item)}
                                  className={`h-8 px-2.5 text-xs ${
                                    item.available
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                  }`}
                                >
                                  {item.available ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      Tersedia
                                    </>
                                  ) : (
                                    <>
                                      <X className="w-3 h-3" />
                                      Habis
                                    </>
                                  )}
                                </Button>
                              </td>

                              {/* Edit / Archive actions */}
                              <td className="p-3 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => handleOpenItemForm(item)}
                                    className="h-8 w-8 text-slate-500 hover:text-slate-900"
                                    title="Ubah detail menu"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => handleArchiveItem(item)}
                                    className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                    title="Arsipkan menu"
                                  >
                                    <Archive className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>
      ) : (
        /* MODIFIER GROUPS TAB */
        <div className="my-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {modifierGroups.map((group, idx) => (
              <Card
                key={group.id}
                interactive
                animateEntrance
                delay={Math.min(idx * 0.03, 0.2)}
                className="p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between pb-2.5 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-[16px] text-slate-900">
                        {group.name}
                      </h3>
                      <span className="text-[12px] text-slate-500">
                        {group.selectionType === 'single'
                          ? 'Pilih satu'
                          : `Pilih beberapa (min ${group.minRequired}, maks ${group.maxAllowed})`}
                      </span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleOpenGroupModal(group)}
                      aria-label={`Ubah grup varian ${group.name}`}
                      className="h-8 w-8 text-slate-500 hover:text-slate-900"
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* Options List */}
                  <div className="flex flex-col gap-1 pt-2.5">
                    {group.options.map((opt) => (
                      <div
                        key={opt.id}
                        className="flex justify-between items-center text-[13px] py-1.5 border-b border-slate-100 last:border-b-0"
                      >
                        <span className="text-slate-800">{opt.name}</span>
                        <span className="font-semibold tabular-nums text-slate-600">
                          {opt.priceDeltaCents > 0
                            ? `+${formatCents(opt.priceDeltaCents)}`
                            : 'Gratis'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  {group.minRequired > 0 ? (
                    <Badge variant="success">Wajib dipilih tamu</Badge>
                  ) : (
                    <Badge variant="secondary">Tambahan opsional</Badge>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Item Create / Edit Modal */}
      <Dialog
        open={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        titleId="menu-item-modal-title"
        maxWidthClass="max-w-lg"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 id="menu-item-modal-title" className="font-semibold text-[17px] text-slate-900">
            {editingItem ? `Ubah ${editingItem.name}` : 'Menu Baru'}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsItemModalOpen(false)}
            aria-label="Tutup dialog menu"
            className="h-9 w-9 text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-3.5 text-[13px]">
          {/* Photo field */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <DishImage
              item={{
                name: formName || 'Menu Baru',
                image: formImage,
                imageAlt: formImageAlt,
                category: formCategory,
                code: formCode,
              }}
              variant="tile"
              sizes="(min-width: 640px) 220px, 90vw"
              rounded="rounded-lg"
              className="w-full sm:w-[200px] aspect-[3/2] shrink-0"
            />
            <div className="space-y-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPickerImage(formImage);
                  setPickerAlt(formImageAlt);
                  setIsPhotoPickerOpen(true);
                }}
              >
                Pilih Foto
              </Button>
              <p className="text-[12px] text-slate-500">
                Foto berasal dari pustaka bawaan Kopi Sudut POS.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Nama Menu *
              </label>
              <Input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="cth. Es Kopi Pandan"
              />
            </div>
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Kode Singkat
              </label>
              <Input
                type="text"
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder="cth. KPI-08"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Kategori *
              </label>
              <Select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Harga Dasar (Rp) *
              </label>
              <Input
                type="number"
                step="500"
                value={formPriceRp}
                onChange={(e) => setFormPriceRp(e.target.value)}
                className="font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Stasiun Pembuatan
              </label>
              <Select
                value={formStation}
                onChange={(e) => setFormStation(e.target.value as Station)}
              >
                {STATIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Pengaturan Pajak
              </label>
              <Select
                value={formTaxRate}
                onChange={(e) => setFormTaxRate(e.target.value as 'standard' | 'exempt')}
              >
                <option value="standard">Standar (PB1 10%)</option>
                <option value="exempt">Bebas Pajak</option>
              </Select>
            </div>
          </div>

          {/* Stock fieldset */}
          <fieldset className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between">
              <legend className="text-[13px] font-semibold text-slate-900">Stok</legend>
              <div className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
                <span>Lacak porsi</span>
                <Switch
                  checked={formTrackStock}
                  onCheckedChange={setFormTrackStock}
                  ariaLabel="Lacak porsi stok menu"
                />
              </div>
            </div>
            {formTrackStock && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[12px] text-slate-500 mb-1">Tersedia</label>
                  <Input
                    type="number"
                    min={0}
                    value={formStockOnHand}
                    onChange={(e) => setFormStockOnHand(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-500 mb-1">Batas Par</label>
                  <Input
                    type="number"
                    min={0}
                    value={formParLevel}
                    onChange={(e) => {
                      setFormParLevel(e.target.value);
                      setStockError('');
                    }}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-500 mb-1">Stok Menipis</label>
                  <Input
                    type="number"
                    min={0}
                    value={formLowStockAt}
                    onChange={(e) => {
                      setFormLowStockAt(e.target.value);
                      setStockError('');
                    }}
                    className="tabular-nums"
                  />
                </div>
              </div>
            )}
            {stockError && <p className="text-[12px] font-medium text-rose-600">{stockError}</p>}
          </fieldset>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Deskripsi Menu
            </label>
            <Textarea
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Komposisi bahan, catatan alergen, atau ukuran penyajian..."
            />
          </div>

          {/* Modifier Groups Assignment */}
          <div className="flex flex-col gap-1.5">
            <label className="font-medium text-slate-800 block">
              Grup Varian Terkait
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 max-h-40 overflow-y-auto">
              {modifierGroups.map((group) => {
                const isChecked = formModifierGroupIds.includes(group.id);
                return (
                  <label
                    key={group.id}
                    className={`flex items-center gap-2 text-[13px] cursor-pointer p-2 rounded-lg border transition-colors ${
                      isChecked
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {
                        if (isChecked) {
                          setFormModifierGroupIds(
                            formModifierGroupIds.filter((id) => id !== group.id)
                          );
                        } else {
                          setFormModifierGroupIds([
                            ...formModifierGroupIds,
                            group.id,
                          ]);
                        }
                      }}
                      className="accent-slate-900"
                    />
                    <span className="truncate">{group.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Immediate Availability */}
          <div className="flex items-center justify-between pt-1">
            <span className="font-medium text-slate-800">
              Menu sedang tersedia untuk dipesan
            </span>
            <Switch
              checked={formAvailable}
              onCheckedChange={setFormAvailable}
              ariaLabel="Ketersediaan menu"
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsItemModalOpen(false)}>
            Batal
          </Button>
          <Button onClick={handleSaveItem}>Simpan menu</Button>
        </div>
      </Dialog>

      {/* Modifier Group Create / Edit Modal */}
      <Dialog
        open={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        titleId="modifier-group-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 id="modifier-group-modal-title" className="font-semibold text-[17px] text-slate-900">
            {editingGroup ? `Ubah ${editingGroup.name}` : 'Grup Varian Baru'}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsGroupModalOpen(false)}
            aria-label="Tutup dialog grup varian"
            className="h-9 w-9 text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-3.5 text-[13px]">
          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Nama Grup *
            </label>
            <Input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="cth. Pilihan Susu, Level Gula"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Tipe Pilihan
              </label>
              <Select
                value={groupSelectionType}
                onChange={(e) => setGroupSelectionType(e.target.value as 'single' | 'multiple')}
              >
                <option value="single">Pilih Satu</option>
                <option value="multiple">Pilih Beberapa</option>
              </Select>
            </div>
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Min Wajib (0 = opsional)
              </label>
              <Input
                type="number"
                min="0"
                max="5"
                value={groupMinRequired}
                onChange={(e) => setGroupMinRequired(parseInt(e.target.value, 10) || 0)}
              />
            </div>
          </div>

          {groupSelectionType === 'multiple' && (
            <div>
              <label className="font-medium text-slate-800 block mb-1">
                Maksimal Pilihan
              </label>
              <Input
                type="number"
                min="1"
                max="10"
                value={groupMaxAllowed}
                onChange={(e) => setGroupMaxAllowed(parseInt(e.target.value, 10) || 1)}
              />
            </div>
          )}

          {/* Options list editor */}
          <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-900">Pilihan Varian</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setGroupOptions([
                    ...groupOptions,
                    {
                      id: `opt-${Date.now()}-${groupOptions.length + 1}`,
                      name: '',
                      priceDeltaCents: 0,
                    },
                  ])
                }
                className="text-emerald-700 hover:bg-emerald-50"
              >
                + Tambah pilihan
              </Button>
            </div>

            {groupOptions.map((opt, i) => (
              <div key={opt.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <Input
                  type="text"
                  placeholder="Nama pilihan"
                  value={opt.name}
                  onChange={(e) => {
                    const updated = [...groupOptions];
                    updated[i].name = e.target.value;
                    setGroupOptions(updated);
                  }}
                  className="flex-1 min-w-[140px]"
                />
                <div className="relative w-28 shrink-0">
                  <span className="absolute left-2.5 top-3 text-slate-500 text-[12px] pointer-events-none">
                    +Rp
                  </span>
                  <Input
                    type="number"
                    step="500"
                    placeholder="0"
                    value={Math.round(opt.priceDeltaCents / 100)}
                    onChange={(e) => {
                      const val = Math.round(parseFloat(e.target.value || '0') * 100);
                      const updated = [...groupOptions];
                      updated[i].priceDeltaCents = isNaN(val) ? 0 : val;
                      setGroupOptions(updated);
                    }}
                    className="pl-9 tabular-nums"
                  />
                </div>
                {groupOptions.length > 1 && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      setGroupOptions(groupOptions.filter((_, idx) => idx !== i))
                    }
                    aria-label="Hapus pilihan"
                    className="text-rose-600 hover:bg-rose-50 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsGroupModalOpen(false)}>
            Batal
          </Button>
          <Button onClick={handleSaveModifierGroup}>Simpan grup</Button>
        </div>
      </Dialog>

      {/* Photo Picker Modal */}
      <Dialog
        open={isPhotoPickerOpen}
        onClose={() => setIsPhotoPickerOpen(false)}
        titleId="photo-picker-title"
        maxWidthClass="max-w-[720px]"
      >
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="photo-picker-title" className="font-semibold text-[18px] text-slate-900">
            Pilih foto dari pustaka
          </h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsPhotoPickerOpen(false)}
            aria-label="Tutup pemilih foto"
            className="text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-5 overflow-y-auto">
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}
          >
            <motion.button
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
              aria-pressed={pickerImage === null}
              onClick={() => {
                setPickerImage(null);
                setPickerAlt('');
              }}
              className={`rounded-xl border p-1.5 text-left flex flex-col gap-1.5 transition-all cursor-pointer ${
                pickerImage === null
                  ? 'border-slate-900 ring-2 ring-slate-900/20 bg-slate-50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <DishImage
                item={{
                  name: formName || 'Menu Baru',
                  image: null,
                  imageAlt: '',
                  category: formCategory,
                  code: formCode,
                }}
                variant="tile"
                sizes="140px"
                rounded="rounded-lg"
                className="w-full aspect-[3/2]"
              />
              <span className="text-[12px] font-semibold text-slate-900 leading-tight">
                Tanpa foto (ubin teks)
              </span>
            </motion.button>

            {PHOTO_LIBRARY.map((entry) => {
              const src = `/images/dishes/${entry.file}`;
              const selected = pickerImage === src;
              const usedBy = menuItems.find(
                (m) => m.image === src && m.id !== editingItem?.id
              );
              const sourceItem = menuItems.find((m) => m.id === entry.sourceItemId);
              return (
                <motion.button
                  key={entry.file}
                  type="button"
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  aria-pressed={selected}
                  onClick={() => {
                    setPickerImage(src);
                    setPickerAlt(entry.alt);
                  }}
                  className={`rounded-xl border p-1.5 text-left flex flex-col gap-1.5 transition-all cursor-pointer ${
                    selected
                      ? 'border-slate-900 ring-2 ring-slate-900/20 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <DishImage
                    item={{
                      name: sourceItem?.name || entry.file,
                      image: src,
                      imageAlt: entry.alt,
                      category: sourceItem?.category || 'drinks',
                      code: '',
                    }}
                    variant="tile"
                    sizes="140px"
                    rounded="rounded-lg"
                    className="w-full aspect-[3/2]"
                  />
                  <span className="text-[12px] font-medium text-slate-900 leading-tight line-clamp-2">
                    {sourceItem?.name || entry.file}
                  </span>
                  {usedBy && (
                    <span className="text-[11px] text-slate-500 leading-tight truncate">
                      Dipakai di: {usedBy.name}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsPhotoPickerOpen(false)}>
            Batal
          </Button>
          <Button
            onClick={() => {
              setFormImage(pickerImage);
              setFormImageAlt(pickerAlt);
              setIsPhotoPickerOpen(false);
            }}
          >
            Gunakan foto
          </Button>
        </div>
      </Dialog>
    </AnimatedPage>
  );
}
