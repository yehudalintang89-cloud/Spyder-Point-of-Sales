import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { RestaurantSettings, Operator } from '../types';
import { cn } from '../lib/cn';
import {
  Building2,
  ChefHat,
  Percent,
  Receipt,
  Users,
  Database,
  Download,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react';
import {
  AnimatedPage,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  Select,
  Switch,
} from './ui';

interface SettingsViewProps {
  settings: RestaurantSettings;
  operators: Operator[];
  storageBytesUsed: number;
  onSaveSettings: (settings: RestaurantSettings) => void;
  onSaveOperators: (operators: Operator[]) => void;
  onExportCSV: (type: 'orders' | 'history' | 'payments' | 'shifts' | 'menu' | 'customers') => void;
  onResetDemoData: () => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error' | 'info') => void;
}

type SettingsCategoryId = 'profil' | 'pajak_struk' | 'kasir_dapur' | 'staf' | 'data';

const ROLE_LABELS: Record<Operator['role'], string> = {
  manager: 'Manajer',
  server: 'Barista / Pramusaji',
  cashier: 'Kasir',
};

export function SettingsView({
  settings,
  operators,
  storageBytesUsed,
  onSaveSettings,
  onSaveOperators,
  onExportCSV,
  onResetDemoData,
  onShowToast,
}: SettingsViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('profil');

  const [name, setName] = useState(settings.restaurantName || settings.name || 'Kopi Sudut');
  const [address, setAddress] = useState(settings.address || '');
  const [phone, setPhone] = useState(settings.phone || '');
  const [taxRatePercent, setTaxRatePercent] = useState(settings.taxRatePercent.toString());
  const [serviceChargeEnabled, setServiceChargeEnabled] = useState(settings.serviceChargeEnabled);
  const [serviceChargePercent, setServiceChargePercent] = useState(settings.serviceChargePercent.toString());
  const [receiptHeader, setReceiptHeader] = useState(settings.receiptHeader || '');
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter || '');
  const [receiptTaxId, setReceiptTaxId] = useState(settings.receiptTaxId || '');
  const [kdsWarnMinutes, setKdsWarnMinutes] = useState(String(settings.kdsWarnMinutes ?? 8));
  const [kdsLateMinutes, setKdsLateMinutes] = useState(String(settings.kdsLateMinutes ?? 15));
  const [kdsEnabled, setKdsEnabled] = useState(settings.kdsEnabled ?? true);
  const [kdsError, setKdsError] = useState('');
  const [registerTileStyle, setRegisterTileStyle] = useState<'photo' | 'compact' | 'scroll_spy'>(
    settings.registerTileStyle ?? 'scroll_spy'
  );

  // Sync local form state when external settings change (e.g. demo reset)
  useEffect(() => {
    setName(settings.restaurantName || settings.name || 'Kopi Sudut');
    setAddress(settings.address || '');
    setPhone(settings.phone || '');
    setTaxRatePercent(settings.taxRatePercent.toString());
    setServiceChargeEnabled(settings.serviceChargeEnabled);
    setServiceChargePercent(settings.serviceChargePercent.toString());
    setReceiptHeader(settings.receiptHeader || '');
    setReceiptFooter(settings.receiptFooter || '');
    setReceiptTaxId(settings.receiptTaxId || '');
    setKdsWarnMinutes(String(settings.kdsWarnMinutes ?? 8));
    setKdsLateMinutes(String(settings.kdsLateMinutes ?? 15));
    setKdsEnabled(settings.kdsEnabled ?? true);
    setRegisterTileStyle(settings.registerTileStyle ?? 'scroll_spy');
    setKdsError('');
  }, [settings]);

  // Operator modal state
  const [isOpModalOpen, setIsOpModalOpen] = useState(false);
  const [editingOp, setEditingOp] = useState<Operator | null>(null);
  const [opName, setOpName] = useState('');
  const [opRole, setOpRole] = useState<'manager' | 'server' | 'cashier'>('server');
  const [opPin, setOpPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');

  // Reset confirmation state
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const hasUnsavedChanges =
    (name.trim() || 'Kopi Sudut') !== (settings.restaurantName || settings.name || 'Kopi Sudut') ||
    address.trim() !== (settings.address || '') ||
    phone.trim() !== (settings.phone || '') ||
    taxRatePercent !== settings.taxRatePercent.toString() ||
    serviceChargeEnabled !== settings.serviceChargeEnabled ||
    serviceChargePercent !== settings.serviceChargePercent.toString() ||
    receiptHeader.trim() !== (settings.receiptHeader || '') ||
    receiptFooter.trim() !== (settings.receiptFooter || '') ||
    receiptTaxId.trim() !== (settings.receiptTaxId || '') ||
    kdsWarnMinutes !== String(settings.kdsWarnMinutes ?? 8) ||
    kdsLateMinutes !== String(settings.kdsLateMinutes ?? 15) ||
    kdsEnabled !== (settings.kdsEnabled ?? true) ||
    registerTileStyle !== (settings.registerTileStyle ?? 'scroll_spy');

  const handleSaveAllSettings = () => {
    const parsedTax = parseFloat(taxRatePercent);
    const parsedSC = parseFloat(serviceChargePercent);
    const parsedWarn = parseInt(kdsWarnMinutes, 10);
    const parsedLate = parseInt(kdsLateMinutes, 10);

    if (isNaN(parsedTax) || parsedTax < 0) {
      setActiveCategory('pajak_struk');
      onShowToast('Masukkan persentase pajak yang valid', 'error');
      return;
    }

    if (isNaN(parsedWarn) || parsedWarn < 1 || parsedWarn > 60 || isNaN(parsedLate) || parsedLate <= parsedWarn) {
      setActiveCategory('kasir_dapur');
      setKdsError('Batas Terlambat harus lebih besar dari batas Pantau.');
      return;
    }
    setKdsError('');

    const updated: RestaurantSettings = {
      ...settings,
      name: name.trim() || 'Kopi Sudut',
      restaurantName: name.trim() || 'Kopi Sudut',
      address: address.trim(),
      phone: phone.trim(),
      taxRatePercent: parsedTax,
      serviceChargeEnabled,
      serviceChargePercent: isNaN(parsedSC) ? 0 : parsedSC,
      receiptHeader: receiptHeader.trim(),
      receiptFooter: receiptFooter.trim(),
      receiptTaxId: receiptTaxId.trim(),
      kdsWarnMinutes: parsedWarn,
      kdsLateMinutes: parsedLate,
      kdsEnabled,
      registerTileStyle,
    };

    onSaveSettings(updated);
    onShowToast('Pengaturan berhasil disimpan', 'success');
  };

  const handleOpenOpModal = (op?: Operator) => {
    if (op) {
      setEditingOp(op);
      setOpName(op.name);
      setOpRole(op.role || 'server');
      setOpPin(op.pin || '1234');
    } else {
      setEditingOp(null);
      setOpName('');
      setOpRole('server');
      setOpPin('1234');
    }
    setPinError('');
    setShowPin(false);
    setIsOpModalOpen(true);
  };

  const handleSaveOperator = () => {
    if (!opName.trim()) {
      onShowToast('Nama staf wajib diisi', 'error');
      return;
    }
    if (!/^\d{4}$/.test(opPin.trim())) {
      setPinError('PIN harus 4 digit angka.');
      return;
    }
    setPinError('');

    const words = opName.trim().split(/\s+/);
    const initials =
      words.length > 1
        ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
        : opName.trim().slice(0, 2).toUpperCase();

    let updated: Operator[];
    if (editingOp) {
      updated = operators.map((o) =>
        o.id === editingOp.id
          ? { ...o, name: opName.trim(), initials, role: opRole, pin: opPin.trim() }
          : o
      );
    } else {
      const newOp: Operator = {
        id: `op-${Date.now()}`,
        name: opName.trim(),
        initials,
        role: opRole,
        pin: opPin.trim(),
        active: true,
      };
      updated = [...operators, newOp];
    }

    onSaveOperators(updated);
    setIsOpModalOpen(false);
    onShowToast(`Staf ${opName} disimpan`, 'success');
  };

  const handleDeleteOperator = (opId: string) => {
    if (operators.length <= 1) {
      onShowToast('Tidak dapat menghapus staf terakhir', 'error');
      return;
    }
    const updated = operators.filter((o) => o.id !== opId);
    onSaveOperators(updated);
    onShowToast('Staf dihapus', 'info');
  };

  const categories: Array<{
    id: SettingsCategoryId;
    label: string;
    description: string;
    icon: typeof Store;
    badge?: string;
  }> = [
    {
      id: 'profil',
      label: 'Profil Kedai',
      description: 'Nama, alamat, telepon & zona waktu',
      icon: Store,
    },
    {
      id: 'pajak_struk',
      label: 'Pajak & Struk',
      description: 'PB1, biaya layanan & tampilan struk',
      icon: Receipt,
    },
    {
      id: 'kasir_dapur',
      label: 'Kasir & Dapur',
      description: 'Mode ubin menu & pengaturan KDS',
      icon: SlidersHorizontal,
    },
    {
      id: 'staf',
      label: 'Staf & Akses',
      description: 'Daftar kasir, peran & kode PIN',
      icon: Users,
      badge: String(operators.length),
    },
    {
      id: 'data',
      label: 'Data & Cadangan',
      description: 'Ekspor CSV, penyimpanan & reset demo',
      icon: Database,
    },
  ];

  const showSaveButton =
    activeCategory === 'profil' ||
    activeCategory === 'pajak_struk' ||
    activeCategory === 'kasir_dapur';

  return (
    <AnimatedPage className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div
        className={`flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 lg:pb-4 border-b border-slate-200 shrink-0 ${
          hasUnsavedChanges || showSaveButton ? 'flex' : 'hidden lg:flex'
        }`}
      >
        <div className="hidden lg:block">
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-tight focus:outline-none"
          >
            Pengaturan
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Kelola profil kedai, pajak, struk, operasional kasir &amp; KDS, staf, dan cadangan data
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {hasUnsavedChanges && (
            <Badge variant="warning" className="text-xs font-semibold">
              Belum disimpan
            </Badge>
          )}
          {showSaveButton && (
            <Button onClick={handleSaveAllSettings}>
              Simpan Perubahan
            </Button>
          )}
        </div>
      </div>

      {/* Responsive Category Navigation + Active Content */}
      <div className="mt-2 mb-4 lg:my-6 flex flex-col lg:flex-row gap-5 sm:gap-6 items-start">
        {/* Mobile/Tablet Category Pills */}
        <div
          role="tablist"
          aria-label="Kategori pengaturan"
          className="lg:hidden w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  'relative h-10 px-3.5 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors border shrink-0 flex items-center gap-2 cursor-pointer',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20',
                  isActive
                    ? 'text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100/80 hover:text-slate-900'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="settings-cat-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 450, damping: 34 }
                    }
                    className="absolute inset-0 rounded-xl bg-slate-900 shadow-xs"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10 shrink-0" />
                <span className="relative z-10">{cat.label}</span>
                {cat.badge && (
                  <span
                    className={cn(
                      'relative z-10 text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums',
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-700'
                    )}
                  >
                    {cat.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Desktop Category Sidebar */}
        <aside className="hidden lg:flex flex-col w-[264px] shrink-0 bg-white border border-slate-200 rounded-2xl p-2 gap-1 shadow-2xs sticky top-0">
          <div className="px-3 pt-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
            Kategori Pengaturan
          </div>
          <nav role="tablist" aria-label="Kategori pengaturan" className="flex flex-col gap-1">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-3 transition-colors cursor-pointer relative',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20',
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <Icon
                    className={cn(
                      'w-4 h-4 mt-0.5 shrink-0',
                      isActive ? 'text-emerald-400' : 'text-slate-500'
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold leading-snug truncate">
                        {cat.label}
                      </span>
                      {cat.badge && (
                        <span
                          className={cn(
                            'text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums',
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-100 text-slate-700'
                          )}
                        >
                          {cat.badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={cn(
                        'block text-[11.5px] leading-tight mt-0.5 truncate',
                        isActive ? 'text-slate-300' : 'text-slate-500'
                      )}
                    >
                      {cat.description}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Category Content */}
        <div className="flex-1 w-full min-w-0 flex flex-col gap-5 sm:gap-6">
          {activeCategory === 'profil' && (
            <Card animateEntrance delay={0} className="p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <h2 className="text-[17px] font-bold text-slate-900">
                  Identitas Kedai
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                <div>
                  <label className="font-medium text-slate-800 block mb-1">
                    Nama Kedai / Usaha
                  </label>
                  <Input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="font-medium text-slate-800 block mb-1">
                    Nomor Telepon
                  </label>
                  <Input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-medium text-slate-800 block mb-1">
                    Alamat
                  </label>
                  <Input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div>
                  <label className="font-medium text-slate-800 block mb-1">
                    Mata Uang
                  </label>
                  <Input
                    type="text"
                    disabled
                    value="IDR (Rp) - Rupiah Indonesia"
                  />
                </div>

                <div>
                  <label className="font-medium text-slate-800 block mb-1">
                    Zona Waktu Layanan
                  </label>
                  <Input
                    type="text"
                    disabled
                    value={settings.timezone}
                  />
                </div>
              </div>
            </Card>
          )}

          {activeCategory === 'pajak_struk' && (
            <>
              <Card animateEntrance delay={0} className="p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                  <Percent className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Pajak & Biaya Layanan
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                  <div>
                    <label className="font-medium text-slate-800 block mb-1">
                      Tarif Pajak Restoran / PB1 (%)
                    </label>
                    <Input
                      type="number"
                      step="0.5"
                      value={taxRatePercent}
                      onChange={(e) => setTaxRatePercent(e.target.value)}
                      className="font-bold tabular-nums"
                    />
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Diterapkan pada menu dengan kategori pajak standar.
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="font-medium text-slate-800 block">
                      Biaya Layanan (Service Charge)
                    </label>
                    <div className="flex flex-wrap items-center gap-3 min-h-[44px]">
                      <div className="flex items-center gap-2.5">
                        <Switch
                          checked={serviceChargeEnabled}
                          onCheckedChange={setServiceChargeEnabled}
                          ariaLabel="Aktifkan biaya layanan"
                        />
                        <span className="text-[13px] font-semibold text-slate-800">
                          Aktifkan biaya layanan
                        </span>
                      </div>

                      {serviceChargeEnabled && (
                        <div className="flex items-center gap-1.5">
                          <Input
                            type="number"
                            step="0.5"
                            value={serviceChargePercent}
                            onChange={(e) => setServiceChargePercent(e.target.value)}
                            className="h-9 w-20 text-center font-bold tabular-nums"
                          />
                          <span className="text-[13px] text-slate-500">%</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>

              <Card animateEntrance delay={0.04} className="p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                  <Receipt className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Kustomisasi Struk Cetak
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                  <div>
                    <label className="font-medium text-slate-800 block mb-1">
                      NPWP / Nomor Pajak Struk
                    </label>
                    <Input
                      type="text"
                      value={receiptTaxId}
                      onChange={(e) => setReceiptTaxId(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="font-medium text-slate-800 block mb-1">
                      Sapaan Header Struk
                    </label>
                    <Input
                      type="text"
                      value={receiptHeader}
                      onChange={(e) => setReceiptHeader(e.target.value)}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-medium text-slate-800 block mb-1">
                      Pesan Footer Struk
                    </label>
                    <Input
                      type="text"
                      value={receiptFooter}
                      onChange={(e) => setReceiptFooter(e.target.value)}
                    />
                  </div>
                </div>
              </Card>
            </>
          )}

          {activeCategory === 'kasir_dapur' && (
            <>
              <Card animateEntrance delay={0} className="p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                  <ChefHat className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Tampilan Bar & Dapur (KDS)
                  </h2>
                </div>

                <div className="flex items-center justify-between gap-4 py-1.5 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[14px] font-semibold text-slate-900 block">
                      Gunakan KDS / Kirim Pesanan
                    </span>
                    <span className="text-[12px] text-slate-500">
                      Aktifkan tombol Tahan Draf & Kirim Pesanan ke dapur/bar di layar kasir.
                    </span>
                  </div>
                  <Switch
                    checked={kdsEnabled}
                    onCheckedChange={setKdsEnabled}
                    ariaLabel="Gunakan KDS atau Kirim Pesanan"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="kds-warn" className="text-[13px] font-medium text-slate-800 block mb-1">
                      Tanda Pantau setelah (menit)
                    </label>
                    <Input
                      id="kds-warn"
                      type="number"
                      min={1}
                      max={60}
                      value={kdsWarnMinutes}
                      onChange={(e) => {
                        setKdsWarnMinutes(e.target.value);
                        setKdsError('');
                      }}
                      className="tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="kds-late" className="text-[13px] font-medium text-slate-800 block mb-1">
                      Tanda Terlambat setelah (menit)
                    </label>
                    <Input
                      id="kds-late"
                      type="number"
                      min={2}
                      max={120}
                      value={kdsLateMinutes}
                      onChange={(e) => {
                        setKdsLateMinutes(e.target.value);
                        setKdsError('');
                      }}
                      className="tabular-nums"
                    />
                  </div>
                </div>
                {kdsError && <p className="text-[12px] font-medium text-rose-600">{kdsError}</p>}
              </Card>

              <Card animateEntrance delay={0.04} className="p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                  <SlidersHorizontal className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Tampilan Kasir
                  </h2>
                </div>

                <div className="space-y-2">
                  <span className="text-[13px] font-medium text-slate-800 block">
                    Mode tampilan menu kasir
                  </span>
                  <AnimatedTabs
                    layoutId="settings-tile-style"
                    fullWidth
                    value={registerTileStyle}
                    onChange={setRegisterTileStyle}
                    options={[
                      { id: 'photo', label: 'Grid Foto' },
                      { id: 'compact', label: 'List Ringkas' },
                      { id: 'scroll_spy', label: 'Scroll-Spy' },
                    ]}
                  />
                  <p className="text-[12px] text-slate-500">
                    Mode Scroll-Spy menampilkan tab kategori di kiri pada desktop, tablet landscape, &amp; HP portrait, serta tab horizontal lengket di tablet portrait.
                  </p>
                </div>
              </Card>
            </>
          )}

          {activeCategory === 'staf' && (
            <Card animateEntrance delay={0} className="p-4 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Daftar Staf & Kasir ({operators.length})
                  </h2>
                </div>
                <Button size="sm" onClick={() => handleOpenOpModal()}>
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Staf
                </Button>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                {operators.map((op) => (
                  <div
                    key={op.id}
                    className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div>
                      <span className="font-bold text-[14px] text-slate-900">
                        {op.name}
                      </span>
                      <div className="flex items-center gap-2 text-[12px] text-slate-500 mt-0.5">
                        <Badge variant="secondary">{ROLE_LABELS[op.role]}</Badge>
                        <span>• PIN: ••••</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleOpenOpModal(op)}
                        className="h-9 w-9 text-slate-500 hover:text-slate-900"
                        title="Edit staf"
                        aria-label={`Edit ${op.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      {operators.length > 1 && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteOperator(op.id)}
                          className="h-9 w-9 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          title="Hapus staf"
                          aria-label={`Hapus ${op.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {activeCategory === 'data' && (
            <Card animateEntrance delay={0} className="p-4 sm:p-6 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-[17px] font-bold text-slate-900">Data & Cadangan</h2>
                </div>
                <Badge variant="secondary" className="tabular-nums self-start sm:self-auto">
                  Penyimpanan terpakai: {Math.round(storageBytesUsed / 1024).toLocaleString('id-ID')} KB dari ~5.000 KB
                </Badge>
              </div>

              <p className="text-[13px] text-slate-500">
                Seluruh catatan Kopi Sudut POS disimpan di localStorage browser ini. Menghapus data situs atau membuka browser lain akan memulai dari data awal.
              </p>

              {/* CSV Exports */}
              <div>
                <span className="text-[13px] font-bold text-slate-900 block mb-2.5">
                  Ekspor Data (Format CSV)
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => onExportCSV('orders')}>
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    Pesanan CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onExportCSV('history')}>
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    Riwayat pesanan (14 hari)
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onExportCSV('payments')}>
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    Pembayaran CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onExportCSV('shifts')}>
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    Shift CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onExportCSV('menu')}>
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    Daftar Menu CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onExportCSV('customers')}>
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    Pelanggan CSV
                  </Button>
                </div>
              </div>

              {/* Reset Demo Data */}
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <span className="font-bold text-[14px] text-rose-600 block">
                    Kembalikan ke Data Demo Awal
                  </span>
                  <span className="text-[12px] text-slate-500">
                    Mengembalikan menu kedai kopi, 12 meja, pelanggan, dan riwayat transaksi awal.
                  </span>
                </div>

                <Button
                  variant="outline"
                  onClick={() => setIsResetConfirmOpen(true)}
                  className="border-rose-300 text-rose-600 hover:bg-rose-50 hover:border-rose-400 shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Data Demo
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Operator Add/Edit Modal */}
      <Dialog
        open={isOpModalOpen}
        onClose={() => setIsOpModalOpen(false)}
        titleId="operator-modal-title"
        maxWidthClass="max-w-sm"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 id="operator-modal-title" className="font-semibold text-[17px] text-slate-900">
            {editingOp ? 'Edit Staf' : 'Staf Baru'}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsOpModalOpen(false)}
            aria-label="Tutup dialog staf"
            className="h-9 w-9 text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-3.5 text-[13px]">
          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Nama *
            </label>
            <Input
              type="text"
              value={opName}
              onChange={(e) => setOpName(e.target.value)}
              placeholder="Contoh: Reza Pahlevi"
            />
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Jabatan
            </label>
            <Select
              value={opRole}
              onChange={(e) => setOpRole(e.target.value as Operator['role'])}
            >
              <option value="server">Barista / Pramusaji</option>
              <option value="cashier">Kasir</option>
              <option value="manager">Manajer</option>
            </Select>
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Kode PIN Staf (4 digit) *
            </label>
            <div className="flex gap-2">
              <Input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={opPin}
                onChange={(e) => {
                  setOpPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError('');
                }}
                placeholder="1234"
                className="flex-1 tabular-nums"
              />
              <Button
                variant="outline"
                onClick={() => setShowPin((s) => !s)}
                className="h-11 px-3"
              >
                {showPin ? 'Sembunyi' : 'Lihat'}
              </Button>
            </div>
            {pinError && <p className="mt-1 text-[12px] font-medium text-rose-600">{pinError}</p>}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsOpModalOpen(false)}>
            Batal
          </Button>
          <Button onClick={handleSaveOperator}>Simpan staf</Button>
        </div>
      </Dialog>

      {/* Reset Confirmation Dialog */}
      <Dialog
        open={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        titleId="reset-demo-title"
        maxWidthClass="max-w-md"
      >
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 text-rose-600">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h3 id="reset-demo-title" className="font-semibold text-[17px] text-slate-900">
              Konfirmasi Reset ke Data Demo?
            </h3>
          </div>
          <p className="text-[13px] text-slate-600">
            Tindakan ini mengganti seluruh pesanan, reservasi, promo, dan stok dengan data contoh kedai kopi hari ini. Perubahan Anda akan terhapus.
          </p>
          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsResetConfirmOpen(false)}>
              Simpan data saya
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onResetDemoData();
                setIsResetConfirmOpen(false);
              }}
            >
              Reset data demo
            </Button>
          </div>
        </div>
      </Dialog>
    </AnimatedPage>
  );
}
