import { useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Customer, Order } from '../types';
import { formatCents, formatDateTime } from '../storage';
import {
  Search,
  Plus,
  Phone,
  Mail,
  ShoppingBag,
  FileText,
  Pencil,
  ExternalLink,
  ChevronRight,
  ArrowLeft,
  X,
} from 'lucide-react';
import {
  AnimatedPage,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  Textarea,
} from './ui';

interface CustomersViewProps {
  customers: Customer[];
  orders: Order[];
  onSaveCustomer: (customer: Customer) => void;
  onStartOrderForCustomer: (customer: Customer) => void;
  onViewOrderDetail: (order: Order) => void;
  onShowToast: (msg: string, type: 'success' | 'warning' | 'error') => void;
}

export function CustomersView({
  customers,
  orders,
  onSaveCustomer,
  onStartOrderForCustomer,
  onViewOrderDetail,
  onShowToast,
}: CustomersViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    customers.length > 0 ? customers[0].id : ''
  );
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // Customer Edit/Add Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Selected customer
  const selectedCustomer = useMemo(() => {
    return customers.find((c) => c.id === selectedCustomerId) || customers[0] || null;
  }, [customers, selectedCustomerId]);

  // Customer orders
  const customerOrders = useMemo(() => {
    if (!selectedCustomer) return [];
    return orders
      .filter((o) => o.customerId === selectedCustomer.id)
      .sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
  }, [orders, selectedCustomer]);

  // Filtered customer directory
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  // Open modal
  const handleOpenModal = (c?: Customer) => {
    if (c) {
      setEditingCustomer(c);
      setFormName(c.name);
      setFormPhone(c.phone);
      setFormEmail(c.email);
      setFormNotes(c.serviceNotes);
    } else {
      setEditingCustomer(null);
      setFormName('');
      setFormPhone('');
      setFormEmail('');
      setFormNotes('');
    }
    setIsModalOpen(true);
  };

  // Save Customer
  const handleSave = () => {
    if (!formName.trim()) {
      onShowToast('Nama pelanggan wajib diisi', 'error');
      return;
    }

    const now = new Date().toISOString();
    const customerToSave: Customer = {
      id: editingCustomer ? editingCustomer.id : `cust-${Date.now()}`,
      name: formName.trim(),
      phone: formPhone.trim(),
      email: formEmail.trim(),
      serviceNotes: formNotes.trim(),
      orderCount: editingCustomer ? (editingCustomer.orderCount ?? editingCustomer.totalOrdersCount ?? 0) : 0,
      totalOrdersCount: editingCustomer ? (editingCustomer.totalOrdersCount ?? editingCustomer.orderCount ?? 0) : 0,
      netPaidCents: editingCustomer ? (editingCustomer.netPaidCents ?? editingCustomer.totalSpendCents ?? 0) : 0,
      totalSpendCents: editingCustomer ? (editingCustomer.totalSpendCents ?? editingCustomer.netPaidCents ?? 0) : 0,
      lastVisit: editingCustomer ? (editingCustomer.lastVisit ?? editingCustomer.lastVisitAt ?? null) : null,
      lastVisitAt: editingCustomer ? (editingCustomer.lastVisitAt ?? editingCustomer.lastVisit ?? null) : null,
      createdAt: editingCustomer?.createdAt || now,
    };

    onSaveCustomer(customerToSave);
    setSelectedCustomerId(customerToSave.id);
    setIsModalOpen(false);
    onShowToast(`Pelanggan ${customerToSave.name} disimpan`, 'success');
  };

  // Quick save for service notes in profile panel
  const handleUpdateServiceNotes = (notes: string) => {
    if (!selectedCustomer) return;
    const updated: Customer = {
      ...selectedCustomer,
      serviceNotes: notes,
    };
    onSaveCustomer(updated);
  };

  return (
    <AnimatedPage className="flex-1 flex flex-col p-4 lg:p-6 max-w-[1440px] w-full mx-auto overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 lg:pb-4 border-b border-slate-200">
        <div className="hidden lg:block">
          <h1
            id="view-title"
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-tight focus:outline-none"
          >
            Pelanggan
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Direktori pelanggan, preferensi minuman, alergi, dan riwayat kunjungan
          </p>
        </div>

        <Button onClick={() => handleOpenModal()} className="shrink-0">
          <Plus className="w-4 h-4" />
          Tambah Pelanggan
        </Button>
      </div>

      {/* Two-Column Layout */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 my-4 flex-1 min-h-0 md:overflow-hidden">
        {/* Left Column: Customer Directory */}
        <div
          className={`${
            mobileShowDetail ? 'hidden md:flex' : 'flex'
          } w-full md:w-[290px] lg:w-[320px] flex-col gap-3 shrink-0 min-h-0 flex-1 md:flex-initial`}
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, telepon, email..."
              className="pl-9"
            />
          </div>

          <Card className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredCustomers.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-[13px]">
                Tidak ada pelanggan ditemukan.
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                return (
                  <motion.button
                    key={c.id}
                    type="button"
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                    onClick={() => {
                      setSelectedCustomerId(c.id);
                      setMobileShowDetail(true);
                    }}
                    className={`w-full p-3.5 text-left flex items-start justify-between transition-colors cursor-pointer relative ${
                      isSelected
                        ? 'bg-emerald-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="customer-selected-indicator"
                        className="absolute left-0 top-0 bottom-0 w-1 bg-slate-900"
                      />
                    )}
                    <div className="min-w-0 pr-2">
                      <span className="font-semibold text-[14px] text-slate-900 block truncate">
                        {c.name}
                      </span>
                      <span className="text-[12px] text-slate-500 block truncate">
                        {c.phone || c.email}
                      </span>
                      {c.serviceNotes && (
                        <span className="text-[11px] text-amber-700 italic line-clamp-1 mt-0.5 block">
                          "{c.serviceNotes}"
                        </span>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 mt-1 shrink-0" />
                  </motion.button>
                );
              })
            )}
          </Card>
        </div>

        {/* Right Column: Customer Profile & Order History */}
        {selectedCustomer ? (
          <Card
            className={`${
              mobileShowDetail ? 'flex' : 'hidden md:flex'
            } flex-1 p-4 sm:p-6 overflow-y-auto flex-col gap-5 sm:gap-6 min-h-0`}
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileShowDetail(false)}
              className="md:hidden self-start px-2 text-slate-700"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Daftar Pelanggan
            </Button>

            {/* Profile Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    {selectedCustomer.name}
                  </h2>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleOpenModal(selectedCustomer)}
                    className="h-8 w-8 text-slate-500 hover:text-slate-900"
                    title="Edit profil"
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[13px] text-slate-500 mt-1">
                  {selectedCustomer.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" />
                      {selectedCustomer.phone}
                    </span>
                  )}
                  {selectedCustomer.email && (
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      {selectedCustomer.email}
                    </span>
                  )}
                </div>
              </div>

              {/* Start Order for Customer Button */}
              <Button onClick={() => onStartOrderForCustomer(selectedCustomer)}>
                <ShoppingBag className="w-4 h-4" />
                Buat pesanan baru
              </Button>
            </div>

            {/* Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Total Belanja
                </span>
                <span className="text-[18px] sm:text-[20px] font-bold text-slate-900 tabular-nums mt-0.5 block">
                  {formatCents(selectedCustomer.totalSpendCents)}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Kunjungan / Order
                </span>
                <span className="text-[20px] font-bold text-slate-900 tabular-nums mt-0.5 block">
                  {selectedCustomer.totalOrdersCount}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Kunjungan Terakhir
                </span>
                <span className="text-[14px] font-semibold text-slate-900 mt-1 block">
                  {selectedCustomer.lastVisitAt
                    ? formatDateTime(selectedCustomer.lastVisitAt)
                    : 'Hari ini'}
                </span>
              </div>
            </div>

            {/* Service Notes Field */}
            <div className="flex flex-col gap-2 p-4 rounded-xl bg-amber-50/70 border border-amber-200">
              <label className="text-[13px] font-semibold text-amber-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                Catatan Layanan (Preferensi, Alergi, Meja Favorit)
              </label>
              <Textarea
                rows={2}
                value={selectedCustomer.serviceNotes}
                onChange={(e) => handleUpdateServiceNotes(e.target.value)}
                placeholder="Contoh: Selalu pesan oat milk, less sugar, suka duduk di teras"
                className="bg-white"
              />
              <span className="text-[11px] text-amber-800/80">
                Catatan ini tersimpan untuk setiap kunjungan dan tampil saat pelanggan dipilih di Kasir.
              </span>
            </div>

            {/* Order History */}
            <div className="flex flex-col gap-3">
              <h3 className="font-semibold text-[16px] text-slate-900">
                Riwayat Pesanan ({customerOrders.length})
              </h3>

              {customerOrders.length === 0 ? (
                <div className="p-6 text-center text-slate-500 border border-dashed border-slate-200 rounded-xl text-[13px]">
                  Belum ada riwayat pesanan untuk pelanggan ini.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                  {customerOrders.map((ord) => {
                    const itemsSummary = ord.lines
                      .filter((l) => !l.voided)
                      .map((l) => `${l.quantity}x ${l.nameSnapshot}`)
                      .join(', ');

                    return (
                      <div
                        key={ord.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex-1 min-w-0 sm:pr-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[14px] text-slate-900">
                              {ord.orderNumber}
                            </span>
                            <span className="text-[12px] text-slate-500">
                              • {formatDateTime(ord.openedAt)}
                            </span>
                            <Badge variant="secondary">
                              {ord.type === 'dine_in' ? `Meja ${ord.tableNumber}` : 'Bawa Pulang'}
                            </Badge>
                          </div>
                          <p className="text-[13px] text-slate-500 mt-1 line-clamp-1">
                            {itemsSummary || 'Tidak ada item'}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <span className="font-bold text-[15px] tabular-nums text-slate-900">
                            {formatCents(ord.totalDueCents)}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onViewOrderDetail(ord)}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Detail
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        ) : (
          <Card className="hidden md:block flex-1 p-12 text-center text-slate-500">
            Pilih pelanggan dari daftar untuk melihat detail.
          </Card>
        )}
      </div>

      {/* Customer Create/Edit Modal */}
      <Dialog
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        titleId="customer-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
          <h3 id="customer-modal-title" className="font-semibold text-[17px] text-slate-900">
            {editingCustomer ? 'Edit Pelanggan' : 'Pelanggan Baru'}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsModalOpen(false)}
            aria-label="Tutup dialog pelanggan"
            className="h-9 w-9 text-slate-500"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex flex-col gap-3.5 text-[13px]">
          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Nama Lengkap *
            </label>
            <Input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Contoh: Nadya Putri"
            />
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Nomor Telepon
            </label>
            <Input
              type="text"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="Contoh: 0812-3456-7890"
            />
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Alamat Email
            </label>
            <Input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="Contoh: nadya@email.id"
            />
          </div>

          <div>
            <label className="font-medium text-slate-800 block mb-1">
              Catatan Layanan / Preferensi / Alergi
            </label>
            <Textarea
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Contoh: Oat milk, less ice, meja sudut indoor"
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIsModalOpen(false)}>
            Batal
          </Button>
          <Button onClick={handleSave}>Simpan pelanggan</Button>
        </div>
      </Dialog>
    </AnimatedPage>
  );
}
