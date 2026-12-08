import {
  Category,
  Customer,
  DiscountRule,
  MenuItem,
  ModifierGroup,
  Operator,
  Order,
  OrderDiscount,
  OrderLine,
  OrderLineModifier,
  PaymentRecord,
  RefundRecord,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  RestaurantTable,
  Shift,
  Station,
  StockLogEntry,
  WaitlistEntry,
} from './types';
import { formatCents, recalculateOrderTotals } from './lib/totals';
import { addDays, dateKey } from './lib/time';

export interface PhotoLibraryEntry {
  file: string;
  alt: string;
  sourceItemId: string;
}

export const PHOTO_LIBRARY: PhotoLibraryEntry[] = [
  { file: 'item-22-nitro-cold-brew.jpg', sourceItemId: 'item-20', alt: 'Gelas es kopi susu gula aren dengan lapisan susu dan krim kopi di atas meja.' },
  { file: 'item-21-espresso-americano.jpg', sourceItemId: 'item-21', alt: 'Secangkir espresso americano hitam pekat dengan krema tebal di cangkir keramik.' },
  { file: 'item-20-drip-coffee.jpg', sourceItemId: 'item-22', alt: 'Cangkir keramik kopi seduh hangat dengan tatakan piring kecil.' },
  { file: 'item-23-iced-hibiscus-berry-tea.jpg', sourceItemId: 'item-23', alt: 'Es teh buah leci segar dengan es batu dan daun mint dalam gelas bening.' },
  { file: 'item-24-sparkling-mineral-water.jpg', sourceItemId: 'item-24', alt: 'Air mineral kemasan botol kaca hijau bersama gelas berisi es dan irisan jeruk nipis.' },
  { file: 'item-25-fresh-meyer-lemonade.jpg', sourceItemId: 'item-25', alt: 'Es lemon tea segar dengan irisan lemon dan daun herbal dalam gelas tinggi.' },
  { file: 'item-28-flourless-chocolate-cake.jpg', sourceItemId: 'item-28', alt: 'Potongan fudgy brownies cokelat panggang dengan saus karamel di atas piring.' },
  { file: 'item-29-vanilla-bean-panna-cotta.jpg', sourceItemId: 'item-29', alt: 'Basque burnt cheesecake lembut dengan taburan beri segar di atas piring.' },
  { file: 'item-30-meyer-lemon-tart.jpg', sourceItemId: 'item-30', alt: 'Meyer lemon tart renyah dengan krim lemon dan meringue panggang.' },
  { file: 'item-15-rosemary-garlic-fries.jpg', sourceItemId: 'item-15', alt: 'Kentang goreng renyah berbumbu garam laut dan bawang putih di dalam mangkuk.' },
  { file: 'item-1-wood-fired-focaccia.jpg', sourceItemId: 'item-16', alt: 'Roti panggang hangat renyah dengan olesan mentega dan topping gurih.' },
  { file: 'item-10-counter-smash-burger.jpg', sourceItemId: 'item-10', alt: 'Smash burger daging sapi panggang dengan keju leleh di roti brioche.' },
  { file: 'item-7-hand-rolled-tagliatelle.jpg', sourceItemId: 'item-7', alt: 'Pasta tagliatelle saus bolognese daging cincang dengan taburan keju.' },
  { file: 'item-5-market-caesar-salad.jpg', sourceItemId: 'item-5', alt: 'Salad romaine segar dengan keju parmesan, crouton, dan saus caesar.' },
];

const PHOTO_BY_ITEM_ID = new Map(PHOTO_LIBRARY.map((p) => [p.sourceItemId, p]));

export const initialSettings: RestaurantSettings = {
  name: 'Kopi Sudut',
  address: 'Jl. Kemang Raya No. 42, Jakarta Selatan',
  phone: '(021) 719-4820',
  receiptFooter: 'Terima kasih sudah mampir di Kopi Sudut! Nikmati harimu.',
  timezone: 'Asia/Jakarta (WIB)',
  currency: 'Rp',
  taxRatePercent: 10,
  serviceChargeEnabled: false,
  serviceChargePercent: 5,
  receiptPrefix: 'ORD-',
  nextReceiptNumber: 1650,
  kdsWarnMinutes: 8,
  kdsLateMinutes: 15,
  kdsEnabled: true,
  registerTileStyle: 'scroll_spy',
  compReasons: [
    'Salah racik / order',
    'Pesanan terlalu lama',
    'Tamu kurang puas',
    'Tamu VIP / relasi',
    'Ulang tahun',
    'Konsumsi karyawan',
  ],
};

export const initialOperators: Operator[] = [
  { id: 'op-1', name: 'Rani Wijaya', initials: 'RW', active: true, role: 'manager', pin: '1234' },
  { id: 'op-2', name: 'Bima Pratama', initials: 'BP', active: true, role: 'manager', pin: '5678' },
  { id: 'op-3', name: 'Dina Kartika', initials: 'DK', active: true, role: 'server', pin: '2468' },
  { id: 'op-4', name: 'Fajar Santoso', initials: 'FS', active: true, role: 'cashier', pin: '1357' },
];

export const initialCategories: Category[] = [
  { id: 'drinks', name: 'Kopi & Espresso', sortOrder: 1, visible: true },
  { id: 'starters', name: 'Non-Kopi & Teh', sortOrder: 2, visible: true },
  { id: 'desserts', name: 'Pastry & Kue', sortOrder: 3, visible: true },
  { id: 'sides', name: 'Roti & Camilan', sortOrder: 4, visible: true },
  { id: 'mains', name: 'Makanan Berat', sortOrder: 5, visible: true },
];

export const initialModifierGroups: ModifierGroup[] = [
  {
    id: 'mod-temp',
    name: 'Suhu Penyajian',
    selectionType: 'single',
    minRequired: 1,
    maxAllowed: 1,
    options: [
      { id: 'opt-iced', name: 'Dingin (Es)', priceDeltaCents: 0 },
      { id: 'opt-hot', name: 'Panas', priceDeltaCents: 0 },
    ],
  },
  {
    id: 'mod-sugar',
    name: 'Level Gula',
    selectionType: 'single',
    minRequired: 1,
    maxAllowed: 1,
    options: [
      { id: 'opt-normal-sugar', name: 'Normal', priceDeltaCents: 0 },
      { id: 'opt-less-sugar', name: 'Less Sugar (50%)', priceDeltaCents: 0 },
      { id: 'opt-no-sugar', name: 'Tanpa Gula', priceDeltaCents: 0 },
    ],
  },
  {
    id: 'mod-milk',
    name: 'Pilihan Susu',
    selectionType: 'single',
    minRequired: 0,
    maxAllowed: 1,
    options: [
      { id: 'opt-fresh-milk', name: 'Fresh Milk', priceDeltaCents: 0 },
      { id: 'opt-oat-milk', name: 'Oat Milk', priceDeltaCents: 800000 },
      { id: 'opt-soy-milk', name: 'Soy Milk', priceDeltaCents: 600000 },
    ],
  },
  {
    id: 'mod-coffee-extra',
    name: 'Ekstra Topping',
    selectionType: 'multiple',
    minRequired: 0,
    maxAllowed: 3,
    options: [
      { id: 'opt-extra-shot', name: 'Ekstra Espresso Shot', priceDeltaCents: 600000 },
      { id: 'opt-caramel', name: 'Saus Karamel', priceDeltaCents: 500000 },
      { id: 'opt-cream-cheese', name: 'Cheese Foam', priceDeltaCents: 700000 },
    ],
  },
  {
    id: 'mod-beans',
    name: 'Biji Kopi Single Origin',
    selectionType: 'single',
    minRequired: 1,
    maxAllowed: 1,
    options: [
      { id: 'opt-gayo', name: 'Aceh Gayo (Washed)', priceDeltaCents: 0 },
      { id: 'opt-flores', name: 'Flores Bajawa (Natural)', priceDeltaCents: 300000 },
      { id: 'opt-toraja', name: 'Toraja Sapan (Honey)', priceDeltaCents: 300000 },
    ],
  },
  {
    id: 'mod-add-ons',
    name: 'Ekstra Lauk',
    selectionType: 'multiple',
    minRequired: 0,
    maxAllowed: 3,
    options: [
      { id: 'opt-egg', name: 'Telur Mata Sapi', priceDeltaCents: 600000 },
      { id: 'opt-cheese', name: 'Keju Cheddar Leleh', priceDeltaCents: 600000 },
      { id: 'opt-chicken', name: 'Ekstra Ayam Krispi', priceDeltaCents: 1200000 },
    ],
  },
  {
    id: 'mod-spice',
    name: 'Level Pedas',
    selectionType: 'single',
    minRequired: 1,
    maxAllowed: 1,
    options: [
      { id: 'opt-mild', name: 'Tidak Pedas', priceDeltaCents: 0 },
      { id: 'opt-med-spice', name: 'Sedang', priceDeltaCents: 0 },
      { id: 'opt-hot', name: 'Pedas', priceDeltaCents: 0 },
    ],
  },
];

interface StockSeedSpec {
  station: Station;
  trackStock: boolean;
  onHand: number;
  par: number;
  lowAt: number;
}

const ITEM_SPECS: Record<string, StockSeedSpec> = {
  // Kopi & Espresso
  'item-20': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-21': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-22': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-26': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-27': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-31': { station: 'bar', trackStock: true, onHand: 18, par: 30, lowAt: 5 },
  'item-32': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  // Non-Kopi & Teh
  'item-2': { station: 'bar', trackStock: true, onHand: 14, par: 24, lowAt: 5 },
  'item-3': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-4': { station: 'bar', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-23': { station: 'cold', trackStock: true, onHand: 16, par: 24, lowAt: 4 },
  'item-25': { station: 'cold', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-24': { station: 'cold', trackStock: true, onHand: 28, par: 48, lowAt: 8 },
  // Pastry & Kue
  'item-1': { station: 'pastry', trackStock: true, onHand: 12, par: 20, lowAt: 4 },
  'item-6': { station: 'pastry', trackStock: true, onHand: 5, par: 15, lowAt: 5 },
  'item-28': { station: 'pastry', trackStock: true, onHand: 7, par: 14, lowAt: 3 },
  'item-29': { station: 'pastry', trackStock: true, onHand: 4, par: 12, lowAt: 4 },
  'item-30': { station: 'pastry', trackStock: true, onHand: 0, par: 10, lowAt: 2 },
  // Roti & Camilan
  'item-15': { station: 'fry', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-16': { station: 'grill', trackStock: true, onHand: 15, par: 24, lowAt: 4 },
  'item-17': { station: 'fry', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-18': { station: 'fry', trackStock: true, onHand: 3, par: 16, lowAt: 4 },
  'item-19': { station: 'fry', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  // Makanan Berat
  'item-12': { station: 'grill', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-11': { station: 'grill', trackStock: true, onHand: 10, par: 18, lowAt: 4 },
  'item-7': { station: 'grill', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
  'item-10': { station: 'grill', trackStock: true, onHand: 8, par: 15, lowAt: 3 },
  'item-5': { station: 'cold', trackStock: false, onHand: 0, par: 0, lowAt: 0 },
};

function makeMenuItem(
  base: Omit<
    MenuItem,
    | 'station'
    | 'image'
    | 'imageAlt'
    | 'trackStock'
    | 'stockOnHand'
    | 'parLevel'
    | 'lowStockAt'
    | 'autoEightySixed'
  >
): MenuItem {
  const spec = ITEM_SPECS[base.id];
  const photo = PHOTO_BY_ITEM_ID.get(base.id);
  return {
    ...base,
    station: spec.station,
    image: photo ? `/images/dishes/${photo.file}` : null,
    imageAlt: photo ? photo.alt : '',
    trackStock: spec.trackStock,
    stockOnHand: spec.onHand,
    parLevel: spec.par,
    lowStockAt: spec.lowAt,
    autoEightySixed: base.id === 'item-30',
  };
}

export const initialMenuItems: MenuItem[] = [
  // Kopi & Espresso (prices in IDR * 100)
  makeMenuItem({ id: 'item-20', code: 'KPI-01', name: 'Es Kopi Susu Gula Aren', category: 'drinks', description: 'Espresso house blend, susu segar, dan gula aren organik pilihan', priceCents: 2400000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein, Susu', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk', 'mod-coffee-extra'] }),
  makeMenuItem({ id: 'item-21', code: 'KPI-02', name: 'Americano', category: 'drinks', description: 'Double shot espresso house blend dengan air panas atau es batu', priceCents: 2200000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-coffee-extra'] }),
  makeMenuItem({ id: 'item-22', code: 'KPI-03', name: 'Caffè Latte', category: 'drinks', description: 'Espresso lembut dengan steamed milk creamy dan microfoam tipis', priceCents: 2800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein, Susu', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk', 'mod-coffee-extra'] }),
  makeMenuItem({ id: 'item-26', code: 'KPI-04', name: 'Cappuccino', category: 'drinks', description: 'Espresso klasik dengan susu panas dan busa susu tebal seimbang', priceCents: 2800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein, Susu', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk', 'mod-coffee-extra'] }),
  makeMenuItem({ id: 'item-27', code: 'KPI-05', name: 'Caramel Macchiato', category: 'drinks', description: 'Espresso, sirup vanila, susu segar, dan siraman saus karamel', priceCents: 3200000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein, Susu', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk'] }),
  makeMenuItem({ id: 'item-31', code: 'KPI-06', name: 'V60 Manual Brew', category: 'drinks', description: 'Seduh manual pour-over dengan pilihan biji kopi nusantara single origin', priceCents: 3000000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein', modifierGroupIds: ['mod-temp', 'mod-beans'] }),
  makeMenuItem({ id: 'item-32', code: 'KPI-07', name: 'Double Espresso', category: 'drinks', description: 'Dua shot ekstraksi espresso murni beraroma cokelat dan kacang panggang', priceCents: 1800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kafein', modifierGroupIds: [] }),

  // Non-Kopi & Teh
  makeMenuItem({ id: 'item-2', code: 'NON-01', name: 'Matcha Latte', category: 'starters', description: 'Bubuk matcha Uji Jepang autentik berpadu dengan susu segar creamy', priceCents: 3000000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Susu, Teh Hijau', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk'] }),
  makeMenuItem({ id: 'item-3', code: 'NON-02', name: 'Cokelat Signature', category: 'starters', description: 'Dark chocolate belgia pekat dengan susu segar pilihan', priceCents: 2800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Susu, Kakao', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk'] }),
  makeMenuItem({ id: 'item-4', code: 'NON-03', name: 'Red Velvet Latte', category: 'starters', description: 'Minuman red velvet lembut dengan aroma cokelat vanila dan susu', priceCents: 2900000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Susu, Kakao', modifierGroupIds: ['mod-temp', 'mod-sugar', 'mod-milk'] }),
  makeMenuItem({ id: 'item-23', code: 'NON-04', name: 'Es Teh Leci', category: 'starters', description: 'Teh melati dingin menyegarkan dengan buah leci manis dan daun mint', priceCents: 2500000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Tidak ada', modifierGroupIds: ['mod-sugar'] }),
  makeMenuItem({ id: 'item-25', code: 'NON-05', name: 'Es Lemon Tea', category: 'starters', description: 'Perasan lemon segar dengan seduhan teh hitam pilihan', priceCents: 2200000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Sitrus', modifierGroupIds: ['mod-temp', 'mod-sugar'] }),
  makeMenuItem({ id: 'item-24', code: 'NON-06', name: 'Air Mineral 600ml', category: 'starters', description: 'Air mineral murni kemasan botol dingin atau suhu ruang', priceCents: 1000000, taxCategory: 'exempt', available: true, archived: false, ingredientsAllergens: 'Tidak ada', modifierGroupIds: [] }),

  // Pastry & Kue
  makeMenuItem({ id: 'item-1', code: 'PST-01', name: 'Butter Croissant', category: 'desserts', description: 'Croissant lapis renyah dipanggang hangat dengan mentega Prancis', priceCents: 2500000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Gluten, Susu, Telur', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-6', code: 'PST-02', name: 'Pain au Chocolat', category: 'desserts', description: 'Pastry berlapis isi batang dark chocolate panggang', priceCents: 2800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Gluten, Susu, Kakao', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-28', code: 'PST-03', name: 'Fudgy Brownies Panggang', category: 'desserts', description: 'Brownies cokelat pekat tekstur fudgy dengan saus karamel asin', priceCents: 2800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Susu, Telur, Gluten', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-29', code: 'PST-04', name: 'Basque Burnt Cheesecake', category: 'desserts', description: 'Kue keju panggang karamel luar lembut lumer di dalam dengan buah beri', priceCents: 3500000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Susu, Telur', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-30', code: 'PST-05', name: 'Meyer Lemon Tart', category: 'desserts', description: 'Tartlet krim lemon segar dengan meringue panggang ringan', priceCents: 3200000, taxCategory: 'standard', available: false, archived: false, ingredientsAllergens: 'Susu, Telur, Gluten', modifierGroupIds: [] }),

  // Roti & Camilan
  makeMenuItem({ id: 'item-15', code: 'SNK-01', name: 'Kentang Goreng Bawang Putih', category: 'sides', description: 'Kentang goreng renyah bumbu bawang putih panggang, rosemary, dan garam laut', priceCents: 2600000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Tidak ada', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-16', code: 'SNK-02', name: 'Roti Bakar Cokelat Keju', category: 'sides', description: 'Roti tebal panggang mentega dengan meises cokelat melimpah dan parutan keju', priceCents: 2500000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Gluten, Susu', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-17', code: 'SNK-03', name: 'Pisang Goreng Gula Aren', category: 'sides', description: 'Pisang raja goreng krispi dengan siraman gula aren cair dan wijen sangrai', priceCents: 2400000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Gluten, Wijen', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-18', code: 'SNK-04', name: 'Cireng Bumbu Rujak', category: 'sides', description: 'Cireng renyah kenyal disajikan hangat dengan sambal rujak gula merah pedas manis', priceCents: 2200000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Cabai, Kacang', modifierGroupIds: ['mod-spice'] }),
  makeMenuItem({ id: 'item-19', code: 'SNK-05', name: 'Tahu Cabe Garam', category: 'sides', description: 'Potongan tahu sutera goreng krispi tumis bawang putih dan irisan cabai rawit', priceCents: 2400000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Kedelai, Cabai', modifierGroupIds: ['mod-spice'] }),

  // Makanan Berat
  makeMenuItem({ id: 'item-12', code: 'MKN-01', name: 'Nasi Goreng Kampung Spesial', category: 'mains', description: 'Nasi goreng bumbu rempah rumahan dengan suwiran ayam, acar, dan kerupuk', priceCents: 3800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Telur, Terasi, Kedelai', modifierGroupIds: ['mod-spice', 'mod-add-ons'] }),
  makeMenuItem({ id: 'item-11', code: 'MKN-02', name: 'Chicken Katsu Rice Bowl', category: 'mains', description: 'Nasi hangat dengan ayam fillet katsu renyah, saus teriyaki, dan coleslaw', priceCents: 4200000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Gluten, Telur, Kedelai', modifierGroupIds: ['mod-spice', 'mod-add-ons'] }),
  makeMenuItem({ id: 'item-7', code: 'MKN-03', name: 'Spaghetti Bolognese', category: 'mains', description: 'Pasta spaghetti dengan saus daging sapi tomat cincang lambat dan parmesan', priceCents: 4800000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Gluten, Susu, Daging Sapi', modifierGroupIds: [] }),
  makeMenuItem({ id: 'item-10', code: 'MKN-04', name: 'Kopi Sudut Smash Burger', category: 'mains', description: 'Double beef patty panggang, keju cheddar leleh, acar, dan roti brioche hangat', priceCents: 5200000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Daging Sapi, Susu, Telur, Gluten', modifierGroupIds: ['mod-add-ons'] }),
  makeMenuItem({ id: 'item-5', code: 'MKN-05', name: 'Caesar Salad Ayam', category: 'mains', description: 'Selada romaine segar, dada ayam panggang, crouton bawang putih, dan parutan parmesan', priceCents: 4000000, taxCategory: 'standard', available: true, archived: false, ingredientsAllergens: 'Susu, Telur, Gluten', modifierGroupIds: [] }),
];

export const initialTables: RestaurantTable[] = [
  { id: 'tbl-1', number: 1, area: 'Indoor', capacity: 2, shape: 'round', status: 'available', currentOrderId: null },
  { id: 'tbl-2', number: 2, area: 'Indoor', capacity: 2, shape: 'round', status: 'available', currentOrderId: null },
  { id: 'tbl-3', number: 3, area: 'Indoor', capacity: 4, shape: 'square', status: 'available', currentOrderId: null },
  { id: 'tbl-4', number: 4, area: 'Indoor', capacity: 4, shape: 'square', status: 'available', currentOrderId: null },
  { id: 'tbl-5', number: 5, area: 'Indoor', capacity: 6, shape: 'booth', status: 'needs_cleaning', currentOrderId: null },
  { id: 'tbl-6', number: 6, area: 'Indoor', capacity: 4, shape: 'square', status: 'available', currentOrderId: null },
  { id: 'tbl-7', number: 7, area: 'Indoor', capacity: 2, shape: 'round', status: 'available', currentOrderId: null },
  { id: 'tbl-8', number: 8, area: 'Indoor', capacity: 8, shape: 'booth', status: 'available', currentOrderId: null },
  { id: 'tbl-11', number: 11, area: 'Teras', capacity: 2, shape: 'round', status: 'available', currentOrderId: null },
  { id: 'tbl-12', number: 12, area: 'Teras', capacity: 4, shape: 'square', status: 'available', currentOrderId: null },
  { id: 'tbl-13', number: 13, area: 'Teras', capacity: 4, shape: 'square', status: 'available', currentOrderId: null },
  { id: 'tbl-14', number: 14, area: 'Teras', capacity: 6, shape: 'booth', status: 'available', currentOrderId: null },
];

const CUSTOMER_BASE: Array<Omit<Customer, 'lastVisit'> & { daysAgo: number }> = [
  { id: 'cust-1', name: 'Nadia Kusuma', phone: '0812-3456-1100', email: 'nadia.k@example.id', serviceNotes: 'Suka meja pojok dekat colokan; Es Kopi Susu less sugar', orderCount: 14, daysAgo: 2, netPaidCents: 148500000 },
  { id: 'cust-2', name: 'Bagas Prakoso', phone: '0813-8912-2300', email: 'bagas.p@kantor.id', serviceNotes: 'Sering pesan bawa pulang pagi; Americano dingin tanpa gula', orderCount: 22, daysAgo: 0, netPaidCents: 98200000 },
  { id: 'cust-3', name: 'Sinta Dewi', phone: '0811-7789-9944', email: 'sinta.dewi@gmail.com', serviceNotes: 'Selalu ganti oat milk untuk Caffè Latte', orderCount: 8, daysAgo: 4, netPaidCents: 74500000 },
  { id: 'cust-4', name: 'Reza Mahendra', phone: '0812-6671-1234', email: 'reza.m@studio.co.id', serviceNotes: 'Sering meeting klien di teras; minta struk cetak', orderCount: 11, daysAgo: 8, netPaidCents: 215000000 },
  { id: 'cust-5', name: 'Putri Ayu', phone: '0856-2234-4567', email: 'putri.ayu@outlook.com', serviceNotes: 'Tidak minum kopi; favorit Matcha Latte & Burnt Cheesecake', orderCount: 6, daysAgo: 6, netPaidCents: 54000000 },
  { id: 'cust-6', name: 'Kevin Gunawan', phone: '0818-3345-5678', email: 'kevin.g@tech.id', serviceNotes: 'WFH sore hari; sering pesan V60 Aceh Gayo', orderCount: 19, daysAgo: 1, netPaidCents: 162000000 },
  { id: 'cust-7', name: 'Riska Amelia', phone: '0817-4456-6789', email: 'riska.a@example.id', serviceNotes: 'Alergi kacang; selalu minta konfirmasi bahan camilan', orderCount: 4, daysAgo: 14, netPaidCents: 41000000 },
  { id: 'cust-8', name: 'Hendra Saputra', phone: '0812-5567-7890', email: 'hendra@agensi.id', serviceNotes: 'Pelanggan tetap akhir pekan bersama keluarga', orderCount: 15, daysAgo: 2, netPaidCents: 132000000 },
  { id: 'cust-9', name: 'Tari Wulandari', phone: '0815-6678-8901', email: 'tari.w@desain.id', serviceNotes: 'Suka duduk di teras kalau cuaca cerah', orderCount: 9, daysAgo: 7, netPaidCents: 88000000 },
  { id: 'cust-10', name: 'Arif Rahman', phone: '0813-7789-9012', email: 'arif.r@domain.id', serviceNotes: 'Favorit Nasi Goreng Kampung level pedas', orderCount: 12, daysAgo: 3, netPaidCents: 118000000 },
  { id: 'cust-11', name: 'Maya Sari', phone: '0857-8890-0123', email: 'mayasari@craft.id', serviceNotes: 'Suka Es Teh Leci dan Pisang Goreng Gula Aren', orderCount: 7, daysAgo: 11, netPaidCents: 61500000 },
  { id: 'cust-12', name: 'Dimas Aditya', phone: '0811-9901-1234', email: 'dimas.a@media.id', serviceNotes: 'Sering pesan Roti Bakar Cokelat Keju buat sharing', orderCount: 18, daysAgo: 1, netPaidCents: 175000000 },
  { id: 'cust-13', name: 'Larasati Putri', phone: '0812-1012-2345', email: 'laras@komunitas.id', serviceNotes: 'Koordinator komunitas buku bulanan di meja 8', orderCount: 5, daysAgo: 19, netPaidCents: 89000000 },
  { id: 'cust-14', name: 'Fikri Hakim', phone: '0819-2123-3456', email: 'fikri.h@firma.id', serviceNotes: 'Bawa pulang cepat pas jam istirahat siang', orderCount: 13, daysAgo: 5, netPaidCents: 72000000 },
  { id: 'cust-15', name: 'Citra Kirana', phone: '0816-3234-4567', email: 'citra.k@example.id', serviceNotes: 'Tetangga sekitar Kemang; langganan croissant pagi', orderCount: 10, daysAgo: 3, netPaidCents: 64000000 },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rng: () => number, items: Array<{ value: T; weight: number }>): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng() * total;
  for (const it of items) {
    r -= it.weight;
    if (r <= 0) return it.value;
  }
  return items[items.length - 1].value;
}

export function buildSeed(now: Date): {
  settings: RestaurantSettings;
  operators: Operator[];
  categories: Category[];
  modifierGroups: ModifierGroup[];
  menuItems: MenuItem[];
  tables: RestaurantTable[];
  customers: Customer[];
  orders: Order[];
  orderHistory: Order[];
  shifts: Shift[];
  reservations: Reservation[];
  waitlist: WaitlistEntry[];
  discountRules: DiscountRule[];
  stockLog: StockLogEntry[];
  currentRegisterOrderId: string;
} {
  const rng = mulberry32(8125);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  const at = (dayOffset: number, hhmm: string): string => {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(todayMidnight.getTime());
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };

  const atMin = (dayOffset: number, totalMin: number): string => {
    const d = new Date(todayMidnight.getTime());
    d.setDate(d.getDate() + dayOffset);
    d.setHours(Math.floor(totalMin / 60), totalMin % 60, 0, 0);
    return d.toISOString();
  };

  const ago = (minutes: number): string =>
    new Date(now.getTime() - minutes * 60000).toISOString();

  const plusMin = (iso: string, minutes: number): string =>
    new Date(new Date(iso).getTime() + minutes * 60000).toISOString();

  const customers: Customer[] = CUSTOMER_BASE.map(({ daysAgo, ...rest }) => ({
    ...rest,
    lastVisit: dateKey(addDays(todayMidnight, -daysAgo)),
  }));

  const created30 = at(-30, '08:00');
  const discountRules: DiscountRule[] = [
    {
      id: 'hh-drinks',
      name: 'Jam Ngopi Sore: Diskon 20%',
      description: 'Diskon 20% untuk semua Kopi & Espresso, Senin–Jumat pukul 14:00–17:00.',
      trigger: 'scheduled',
      scope: 'category',
      kind: 'percent',
      value: 20,
      categoryIds: ['drinks'],
      itemIds: [],
      days: [1, 2, 3, 4, 5],
      startTime: '14:00',
      endTime: '17:00',
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'hh-bites',
      name: 'Promo Camilan Sore',
      description: 'Potongan Rp 5.000 untuk Kentang Goreng, Roti Bakar & Cireng saat Jam Ngopi.',
      trigger: 'scheduled',
      scope: 'item',
      kind: 'amount',
      value: 500000,
      categoryIds: [],
      itemIds: ['item-15', 'item-16', 'item-18'],
      days: [1, 2, 3, 4, 5],
      startTime: '14:00',
      endTime: '17:00',
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'late-desserts',
      name: 'Cuci Gudang Pastry Malam',
      description: 'Diskon 30% untuk semua Pastry & Kue setelah pukul 20:00 (Kam–Sab).',
      trigger: 'scheduled',
      scope: 'category',
      kind: 'percent',
      value: 30,
      categoryIds: ['desserts'],
      itemIds: [],
      days: [4, 5, 6],
      startTime: '20:00',
      endTime: '22:00',
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'neighbor-10',
      name: 'Pelanggan Tetap 10%',
      description: 'Untuk pelanggan langganan area Kemang dan sekitarnya.',
      trigger: 'manual',
      scope: 'order',
      kind: 'percent',
      value: 10,
      categoryIds: [],
      itemIds: [],
      days: [],
      startTime: null,
      endTime: null,
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'industry-15',
      name: 'Teman Barista 15%',
      description: 'Potongan khusus rekan sesama pekerja kedai kopi / F&B.',
      trigger: 'manual',
      scope: 'order',
      kind: 'percent',
      value: 15,
      categoryIds: [],
      itemIds: [],
      days: [],
      startTime: null,
      endTime: null,
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: true,
      active: true,
      createdAt: created30,
    },
    {
      id: 'staff-50',
      name: 'Diskon Karyawan 50%',
      description: 'Jatah makan & minum staf yang bertugas per shift.',
      trigger: 'manual',
      scope: 'order',
      kind: 'percent',
      value: 50,
      categoryIds: [],
      itemIds: [],
      days: [],
      startTime: null,
      endTime: null,
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: true,
      active: true,
      createdAt: created30,
    },
    {
      id: 'five-off',
      name: 'Potongan Rp 10.000',
      description: 'Kompensasi cepat jika terjadi keterlambatan sajian.',
      trigger: 'manual',
      scope: 'order',
      kind: 'amount',
      value: 1000000,
      categoryIds: [],
      itemIds: [],
      days: [],
      startTime: null,
      endTime: null,
      couponCode: null,
      minSubtotalCents: 0,
      expiresOn: null,
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'welcome10',
      name: 'NGOPI10',
      description: 'Diskon 10% untuk transaksi minimal Rp 75.000.',
      trigger: 'coupon',
      scope: 'order',
      kind: 'percent',
      value: 10,
      categoryIds: [],
      itemIds: [],
      days: [],
      startTime: null,
      endTime: null,
      couponCode: 'NGOPI10',
      minSubtotalCents: 7500000,
      expiresOn: dateKey(addDays(todayMidnight, 30)),
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'brunch5',
      name: 'WEEKEND10K',
      description: 'Potongan Rp 10.000 khusus Sabtu & Minggu minimal Rp 50.000.',
      trigger: 'coupon',
      scope: 'order',
      kind: 'amount',
      value: 1000000,
      categoryIds: [],
      itemIds: [],
      days: [0, 6],
      startTime: null,
      endTime: null,
      couponCode: 'WEEKEND10K',
      minSubtotalCents: 5000000,
      expiresOn: null,
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
    {
      id: 'spring20',
      name: 'GRANDOPEN20',
      description: 'Promo pembukaan kedai, sudah kedaluwarsa.',
      trigger: 'coupon',
      scope: 'order',
      kind: 'percent',
      value: 20,
      categoryIds: [],
      itemIds: [],
      days: [],
      startTime: null,
      endTime: null,
      couponCode: 'GRANDOPEN20',
      minSubtotalCents: 0,
      expiresOn: dateKey(addDays(todayMidnight, -20)),
      requiresManager: false,
      active: true,
      createdAt: created30,
    },
  ];

  const menuMap = new Map(initialMenuItems.map((m) => [m.id, m]));
  const modGroupMap = new Map(initialModifierGroups.map((g) => [g.id, g]));
  const discountRuleMap = new Map(discountRules.map((r) => [r.id, r]));

  const checksByWeekday = [34, 24, 26, 28, 32, 40, 44];
  const hourWeights = [
    { value: 8, weight: 8 },
    { value: 9, weight: 12 },
    { value: 10, weight: 10 },
    { value: 11, weight: 8 },
    { value: 12, weight: 10 },
    { value: 13, weight: 11 },
    { value: 14, weight: 9 },
    { value: 15, weight: 12 },
    { value: 16, weight: 14 },
    { value: 17, weight: 11 },
    { value: 18, weight: 9 },
    { value: 19, weight: 10 },
    { value: 20, weight: 8 },
    { value: 21, weight: 4 },
  ];

  const partyWeights = [
    { value: 1, weight: 28 },
    { value: 2, weight: 42 },
    { value: 3, weight: 12 },
    { value: 4, weight: 12 },
    { value: 5, weight: 3 },
    { value: 6, weight: 3 },
  ];

  const nonCoffeeIds = [
    { value: 'item-2', weight: 16 },
    { value: 'item-3', weight: 14 },
    { value: 'item-4', weight: 8 },
    { value: 'item-23', weight: 12 },
    { value: 'item-25', weight: 9 },
    { value: 'item-24', weight: 7 },
  ];
  const mainIds = [
    { value: 'item-12', weight: 18 },
    { value: 'item-11', weight: 15 },
    { value: 'item-7', weight: 9 },
    { value: 'item-10', weight: 10 },
    { value: 'item-5', weight: 5 },
  ];
  const snackIds = [
    { value: 'item-15', weight: 18 },
    { value: 'item-16', weight: 16 },
    { value: 'item-17', weight: 14 },
    { value: 'item-18', weight: 11 },
    { value: 'item-19', weight: 9 },
  ];
  const pastryIds = [
    { value: 'item-1', weight: 16 },
    { value: 'item-6', weight: 10 },
    { value: 'item-28', weight: 12 },
    { value: 'item-29', weight: 9 },
  ];

  const coffeeWeightsForHour = (hour: number) => {
    const morningBoost = hour < 13 ? 1.5 : 1;
    return [
      { value: 'item-20', weight: 24 * morningBoost },
      { value: 'item-21', weight: 14 * morningBoost },
      { value: 'item-22', weight: 14 },
      { value: 'item-26', weight: 10 },
      { value: 'item-27', weight: 8 },
      { value: 'item-31', weight: 7 },
      { value: 'item-32', weight: 4 },
    ];
  };

  const voidReasons = [
    'Salah input pesanan',
    'Tamu ganti menu',
    'Stok habis di dapur',
    'Input ganda',
  ];

  const pickModifiersForItem = (item: MenuItem): OrderLineModifier[] => {
    const mods: OrderLineModifier[] = [];
    for (const gid of item.modifierGroupIds) {
      const grp = modGroupMap.get(gid);
      if (!grp) continue;
      if (gid === 'mod-temp') {
        const optId = item.id === 'item-20'
          ? pickWeighted(rng, [{ value: 'opt-iced', weight: 85 }, { value: 'opt-hot', weight: 15 }])
          : pickWeighted(rng, [{ value: 'opt-iced', weight: 65 }, { value: 'opt-hot', weight: 35 }]);
        const opt = grp.options.find((o) => o.id === optId)!;
        mods.push({ groupId: grp.id, groupName: grp.name, optionId: opt.id, optionName: opt.name, priceDeltaCents: opt.priceDeltaCents });
      } else if (grp.minRequired > 0) {
        const opt = grp.options[Math.floor(rng() * grp.options.length)];
        mods.push({ groupId: grp.id, groupName: grp.name, optionId: opt.id, optionName: opt.name, priceDeltaCents: opt.priceDeltaCents });
      } else if (rng() < 0.18) {
        const opt = grp.options[Math.floor(rng() * grp.options.length)];
        mods.push({ groupId: grp.id, groupName: grp.name, optionId: opt.id, optionName: opt.name, priceDeltaCents: opt.priceDeltaCents });
      }
    }
    return mods;
  };

  const createSeedLine = (
    id: string,
    item: MenuItem,
    quantity: number,
    mods: OrderLineModifier[],
    addedAtIso: string,
    sentAtIso: string,
    bumpedAtIso: string | null,
    dayOfWeek: number,
    openHour: number,
    openMin: number,
    lineNote = ''
  ): OrderLine => {
    const delta = mods.reduce((s, m) => s + m.priceDeltaCents, 0);
    const unitPrice = item.priceCents + delta;
    const totalMinutes = openHour * 60 + openMin;

    let lineDiscountType: OrderLine['lineDiscountType'] = 'none';
    let lineDiscountKind: OrderLine['lineDiscountKind'] = null;
    let lineDiscountValue = 0;
    let lineDiscountLabel: string | null = null;
    let lineDiscountRuleId: string | null = null;

    if (dayOfWeek >= 1 && dayOfWeek <= 5 && totalMinutes >= 14 * 60 && totalMinutes < 17 * 60) {
      if (item.category === 'drinks') {
        lineDiscountType = 'happy_hour';
        lineDiscountKind = 'percent';
        lineDiscountValue = 20;
        lineDiscountLabel = 'Promo Jam Ngopi 20%';
        lineDiscountRuleId = 'hh-drinks';
      } else if (item.id === 'item-15' || item.id === 'item-16' || item.id === 'item-18') {
        lineDiscountType = 'happy_hour';
        lineDiscountKind = 'amount';
        lineDiscountValue = 500000;
        lineDiscountLabel = 'Promo Camilan -Rp 5.000';
        lineDiscountRuleId = 'hh-bites';
      }
    } else if (
      (dayOfWeek === 4 || dayOfWeek === 5 || dayOfWeek === 6) &&
      totalMinutes >= 20 * 60 &&
      totalMinutes < 22 * 60 &&
      item.category === 'desserts'
    ) {
      lineDiscountType = 'happy_hour';
      lineDiscountKind = 'percent';
      lineDiscountValue = 30;
      lineDiscountLabel = 'Cuci Gudang Pastry 30%';
      lineDiscountRuleId = 'late-desserts';
    }

    return {
      id,
      menuItemId: item.id,
      nameSnapshot: item.name,
      basePriceCentsSnapshot: item.priceCents,
      quantity,
      selectedModifiers: mods,
      unitPriceCentsSnapshot: unitPrice,
      lineTotalCents: unitPrice * quantity,
      station: item.station,
      addedAt: addedAtIso,
      sent: true,
      sentAt: sentAtIso,
      bumpedAt: bumpedAtIso,
      voided: false,
      voidReason: null,
      voidedAt: null,
      lineNote,
      lineDiscountType,
      lineDiscountKind,
      lineDiscountValue,
      lineDiscountLabel,
      lineDiscountRuleId,
      lineDiscountCents: 0,
      compReason: null,
      approvedBy: null,
    };
  };

  let nextOrdNum = 1001;
  let lineCounter = 1;
  let payCounter = 1;
  let refCounter = 1;
  let discCounter = 1;
  let globalCheckSeq = 0;

  const orderHistory: Order[] = [];
  const shifts: Shift[] = [];

  const varianceCycle = [0, 0, -500000, 200000, 0, -100000, 0];

  const generateDayChecks = (dayOffset: number, maxCloseBeforeNowMin?: number): Order[] => {
    const dayDate = addDays(todayMidnight, dayOffset);
    const dow = dayDate.getDay();
    const targetCount = checksByWeekday[dow];
    const dayChecks: Array<{
      openTotalMin: number;
      closeTotalMin: number;
      isTakeaway: boolean;
      guests: number;
      tableNumber: number | null;
      hour: number;
      min: number;
    }> = [];

    for (let i = 0; i < targetCount; i++) {
      const hour = pickWeighted(rng, hourWeights);
      const min = Math.floor(rng() * 60);
      const openTotalMin = hour * 60 + min;
      const isTakeaway = rng() < 0.28;
      const guests = isTakeaway ? 1 : pickWeighted(rng, partyWeights);
      const dur = isTakeaway
        ? 8 + Math.floor(rng() * 8)
        : 35 + Math.floor(rng() * 45);
      const closeTotalMin = openTotalMin + dur;

      if (maxCloseBeforeNowMin !== undefined) {
        if (openTotalMin < 8 * 60 || closeTotalMin > maxCloseBeforeNowMin) {
          continue;
        }
      }

      let tableNumber: number | null = null;
      if (!isTakeaway) {
        const eligibleTables = initialTables.filter((t) => t.capacity >= guests);
        tableNumber = eligibleTables[Math.floor(rng() * eligibleTables.length)].number;
      }

      dayChecks.push({
        openTotalMin,
        closeTotalMin,
        isTakeaway,
        guests,
        tableNumber,
        hour,
        min,
      });
    }

    dayChecks.sort((a, b) => a.openTotalMin - b.openTotalMin);

    const compIdx = dayChecks.findIndex((c) => !c.isTakeaway);
    const dayOrders: Order[] = [];

    dayChecks.forEach((slot, idx) => {
      globalCheckSeq++;
      const ordNum = nextOrdNum++;
      const ordId = `ord-${ordNum}`;
      const orderNumber = `ORD-${ordNum}`;
      const shiftId = dayOffset < 0 ? `shift-hist-${dayOffset}` : 'shift-today';

      const openIso = atMin(dayOffset, slot.openTotalMin);
      const addedIso = atMin(dayOffset, slot.openTotalMin + 1);
      const sentIso = atMin(dayOffset, slot.openTotalMin + 2);
      const closeIso = atMin(dayOffset, slot.closeTotalMin);
      const payIso = atMin(dayOffset, slot.closeTotalMin - 1);

      const isMorning = slot.hour < 15;
      const op = isMorning
        ? idx % 2 === 0
          ? initialOperators[0]
          : initialOperators[2]
        : idx % 2 === 0
        ? initialOperators[1]
        : initialOperators[3];

      const cust = rng() < 0.24 ? customers[Math.floor(rng() * customers.length)] : null;

      const rawItems: Array<{ item: MenuItem; mods: OrderLineModifier[] }> = [];
      const cWeights = coffeeWeightsForHour(slot.hour);

      for (let g = 0; g < slot.guests; g++) {
        if (rng() < 0.72) {
          const item = menuMap.get(pickWeighted(rng, cWeights))!;
          rawItems.push({ item, mods: pickModifiersForItem(item) });
        } else {
          const item = menuMap.get(pickWeighted(rng, nonCoffeeIds))!;
          rawItems.push({ item, mods: pickModifiersForItem(item) });
        }
      }

      if (rng() < 0.45) {
        const item = menuMap.get(pickWeighted(rng, pastryIds))!;
        rawItems.push({ item, mods: pickModifiersForItem(item) });
      }
      if (rng() < 0.35) {
        const item = menuMap.get(pickWeighted(rng, snackIds))!;
        rawItems.push({ item, mods: pickModifiersForItem(item) });
      }
      if (slot.hour >= 11 && slot.hour <= 20 && rng() < 0.32) {
        const item = menuMap.get(pickWeighted(rng, mainIds))!;
        rawItems.push({ item, mods: pickModifiersForItem(item) });
      }

      const merged: OrderLine[] = [];
      const noModMap = new Map<string, OrderLine>();
      for (const entry of rawItems) {
        const bumpMin = 4 + Math.floor(rng() * 8);
        const bumpedIso = atMin(dayOffset, slot.openTotalMin + 2 + bumpMin);
        if (entry.mods.length === 0) {
          const existing = noModMap.get(entry.item.id);
          if (existing) {
            existing.quantity += 1;
            existing.lineTotalCents = existing.unitPriceCentsSnapshot * existing.quantity;
            continue;
          }
        }
        const line = createSeedLine(
          `line-${lineCounter++}`,
          entry.item,
          1,
          entry.mods,
          addedIso,
          sentIso,
          bumpedIso,
          dow,
          slot.hour,
          slot.min
        );
        if (entry.mods.length === 0) {
          noModMap.set(entry.item.id, line);
        }
        merged.push(line);
      }

      if (idx === compIdx) {
        const compCandidate =
          merged.find((l) => {
            const m = menuMap.get(l.menuItemId);
            return m && (m.category === 'drinks' || m.category === 'desserts');
          }) || merged[0];
        if (compCandidate) {
          const reason =
            initialSettings.compReasons[
              Math.floor(rng() * initialSettings.compReasons.length)
            ];
          compCandidate.lineDiscountType = 'comp';
          compCandidate.lineDiscountKind = null;
          compCandidate.lineDiscountValue = 0;
          compCandidate.lineDiscountLabel = `Komplimen: ${reason}`;
          compCandidate.compReason = reason;
          compCandidate.approvedBy = isMorning ? 'Rani Wijaya' : 'Bima Pratama';
        }
      }

      if (rng() < 0.03) {
        const vItem = menuMap.get(pickWeighted(rng, snackIds))!;
        const vLine = createSeedLine(
          `line-${lineCounter++}`,
          vItem,
          1,
          [],
          addedIso,
          sentIso,
          null,
          dow,
          slot.hour,
          slot.min
        );
        vLine.voided = true;
        vLine.voidReason = voidReasons[Math.floor(rng() * voidReasons.length)];
        vLine.voidedAt = atMin(dayOffset, slot.openTotalMin + 4);
        merged.push(vLine);
      }

      const orderDiscounts: OrderDiscount[] = [];
      const prelimSubtotal = merged
        .filter((l) => !l.voided && l.lineDiscountType !== 'comp')
        .reduce((s, l) => s + l.lineTotalCents, 0);

      const dRoll = rng();
      if (dRoll < 0.05) {
        orderDiscounts.push({
          id: `od-${discCounter++}`,
          ruleId: 'neighbor-10',
          name: 'Pelanggan Tetap 10%',
          kind: 'percent',
          value: 10,
          source: 'manual',
          couponCode: null,
          reason: 'Pelanggan Tetap',
          approvedBy: null,
          appliedAt: payIso,
          amountCents: 0,
          note: null,
        });
      } else if (dRoll < 0.065) {
        orderDiscounts.push({
          id: `od-${discCounter++}`,
          ruleId: 'industry-15',
          name: 'Teman Barista 15%',
          kind: 'percent',
          value: 15,
          source: 'manual',
          couponCode: null,
          reason: 'Rekan Barista',
          approvedBy: isMorning ? 'Rani Wijaya' : 'Bima Pratama',
          appliedAt: payIso,
          amountCents: 0,
          note: null,
        });
      } else if (dRoll < 0.095 && prelimSubtotal >= 7500000) {
        orderDiscounts.push({
          id: `od-${discCounter++}`,
          ruleId: 'welcome10',
          name: 'NGOPI10',
          kind: 'percent',
          value: 10,
          source: 'coupon',
          couponCode: 'NGOPI10',
          reason: 'Kupon NGOPI10',
          approvedBy: null,
          appliedAt: payIso,
          amountCents: 0,
          note: null,
        });
      }

      let order: Order = {
        id: ordId,
        orderNumber,
        type: slot.isTakeaway ? 'takeaway' : 'dine_in',
        tableNumber: slot.tableNumber,
        guestCount: slot.guests,
        customerId: cust ? cust.id : null,
        customerName: cust ? cust.name : null,
        operatorId: op.id,
        operatorName: op.name,
        shiftId,
        serviceStatus: 'closed',
        paymentStatus: 'paid',
        openedAt: openIso,
        sentAt: sentIso,
        closedAt: closeIso,
        lines: merged,
        prepNote: '',
        internalNote: '',
        orderDiscounts,
        subtotalCents: 0,
        lineDiscountCents: 0,
        compCents: 0,
        happyHourCents: 0,
        orderDiscountCents: 0,
        discountCents: 0,
        serviceChargeCents: 0,
        taxCents: 0,
        totalDueCents: 0,
        amountPaidCents: 0,
        refundedAmountCents: 0,
        payments: [],
        refunds: [],
        timeline: [],
        reservationId: null,
      };

      order = recalculateOrderTotals(order, initialSettings, menuMap, discountRuleMap);

      const isCash = rng() < 0.35;
      let payment: PaymentRecord;
      if (isCash) {
        const total = order.totalDueCents;
        const step = total < 5000000 ? 1000000 : 5000000;
        const tendered = Math.ceil(total / step) * step;
        payment = {
          id: `pay-${payCounter++}`,
          timestamp: payIso,
          shiftId,
          method: 'cash',
          amountCents: total,
          tenderedCents: tendered,
          changeDueCents: Math.max(0, tendered - total),
          operatorId: op.id,
          operatorName: op.name,
        };
      } else {
        payment = {
          id: `pay-${payCounter++}`,
          timestamp: payIso,
          shiftId,
          method: 'card_demo',
          amountCents: order.totalDueCents,
          operatorId: op.id,
          operatorName: op.name,
        };
      }
      order.payments.push(payment);

      if (globalCheckSeq % 90 === 0) {
        const refLine = order.lines.find((l) => !l.voided && l.lineTotalCents > 0);
        if (refLine) {
          const refAmt = Math.min(
            order.totalDueCents,
            Math.max(100000, refLine.lineTotalCents - refLine.lineDiscountCents)
          );
          const refund: RefundRecord = {
            id: `ref-${refCounter++}`,
            timestamp: closeIso,
            shiftId,
            amountCents: refAmt,
            method: 'card_demo',
            reason: 'Koreksi pesanan tamu',
            operatorId: isMorning ? 'op-1' : 'op-2',
            operatorName: isMorning ? 'Rani Wijaya' : 'Bima Pratama',
          };
          order.refunds.push(refund);
        }
      }

      const payLabel = isCash ? 'Tunai' : 'QRIS / Kartu';
      order.timeline = [
        { timestamp: openIso, description: 'Pesanan dibuka', operatorName: op.name },
        {
          timestamp: payIso,
          description: `Dibayar ${formatCents(order.totalDueCents)} via ${payLabel}`,
          operatorName: op.name,
        },
        { timestamp: closeIso, description: 'Pesanan ditutup', operatorName: op.name },
      ];

      order = recalculateOrderTotals(order, initialSettings, menuMap, discountRuleMap);
      dayOrders.push(order);
    });

    return dayOrders;
  };

  for (let dayOffset = -14; dayOffset <= -1; dayOffset++) {
    const dayOrders = generateDayChecks(dayOffset);
    orderHistory.push(...dayOrders);

    const manager = Math.abs(dayOffset) % 2 === 0 ? initialOperators[0] : initialOperators[1];
    const cashSalesCents = dayOrders.reduce(
      (s, o) => s + o.payments.filter((p) => p.method === 'cash').reduce((ps, p) => ps + p.amountCents, 0),
      0
    );
    const cashRefundsCents = dayOrders.reduce(
      (s, o) => s + o.refunds.filter((r) => r.method === 'cash').reduce((rs, r) => rs + r.amountCents, 0),
      0
    );
    const hasIcePaidOut = dayOffset === -9 || dayOffset === -3;
    const paidOutCents = hasIcePaidOut ? 4500000 : 0;
    const openingFloatCents = 50000000;
    const expectedCashCents =
      openingFloatCents + cashSalesCents - cashRefundsCents - paidOutCents;
    const variance = varianceCycle[(dayOffset + 14) % varianceCycle.length];
    const countedCashCents = expectedCashCents + variance;

    shifts.push({
      id: `shift-hist-${dayOffset}`,
      operatorId: manager.id,
      operatorName: manager.name,
      openedAt: at(dayOffset, '07:45'),
      closedAt: at(dayOffset, '22:15'),
      openingFloatCents,
      status: 'closed',
      cashSalesCents,
      cashRefundsCents,
      paidInCents: 0,
      paidOutCents,
      expectedCashCents,
      countedCashCents,
      varianceCents: variance,
      varianceNote: variance === 0 ? 'Sesuai' : 'Dihitung dua kali, selisih dicatat',
      movements: hasIcePaidOut
        ? [
            {
              id: `mov-ice-${dayOffset}`,
              timestamp: at(dayOffset, '15:15'),
              type: 'paid_out',
              amountCents: 4500000,
              reason: 'Beli es batu & susu UHT tambahan',
              operatorId: manager.id,
              operatorName: manager.name,
            },
          ]
        : [],
    });
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayClosed = generateDayChecks(0, nowMinutes - 60);

  const todayCashSales = todayClosed.reduce(
    (s, o) => s + o.payments.filter((p) => p.method === 'cash').reduce((ps, p) => ps + p.amountCents, 0),
    0
  );
  const todayShiftOpenIso =
    at(0, '07:45') < ago(45) ? at(0, '07:45') : ago(45);

  const todayShift: Shift = {
    id: 'shift-today',
    operatorId: initialOperators[0].id,
    operatorName: initialOperators[0].name,
    openedAt: todayShiftOpenIso,
    closedAt: null,
    openingFloatCents: 50000000,
    status: 'open',
    cashSalesCents: todayCashSales,
    cashRefundsCents: 0,
    paidInCents: 0,
    paidOutCents: 0,
    expectedCashCents: 50000000 + todayCashSales,
    countedCashCents: null,
    varianceCents: null,
    varianceNote: null,
    movements: [],
  };

  const makeLiveLine = (
    itemId: string,
    qty: number,
    sentAgoMin: number | null,
    bumpedAgoMin: number | null,
    mods: OrderLineModifier[] = [],
    note = ''
  ): OrderLine => {
    const item = menuMap.get(itemId)!;
    const delta = mods.reduce((s, m) => s + m.priceDeltaCents, 0);
    const unit = item.priceCents + delta;
    const sent = sentAgoMin !== null;
    const sentIso = sent ? ago(sentAgoMin) : null;
    const addedIso = sent ? ago(sentAgoMin! + 1) : ago(1);
    return {
      id: `line-live-${lineCounter++}`,
      menuItemId: item.id,
      nameSnapshot: item.name,
      basePriceCentsSnapshot: item.priceCents,
      quantity: qty,
      selectedModifiers: mods,
      unitPriceCentsSnapshot: unit,
      lineTotalCents: unit * qty,
      station: item.station,
      addedAt: addedIso,
      sent,
      sentAt: sentIso,
      bumpedAt: bumpedAgoMin !== null ? ago(bumpedAgoMin) : null,
      voided: false,
      voidReason: null,
      voidedAt: null,
      lineNote: note,
      lineDiscountType: 'none',
      lineDiscountKind: null,
      lineDiscountValue: 0,
      lineDiscountLabel: null,
      lineDiscountRuleId: null,
      lineDiscountCents: 0,
      compReason: null,
      approvedBy: null,
    };
  };

  const modOption = (groupId: string, optionId: string): OrderLineModifier => {
    const g = modGroupMap.get(groupId)!;
    const o = g.options.find((opt) => opt.id === optionId)!;
    return {
      groupId: g.id,
      groupName: g.name,
      optionId: o.id,
      optionName: o.name,
      priceDeltaCents: o.priceDeltaCents,
    };
  };

  const buildLiveOrder = (cfg: {
    tableNumber: number | null;
    type: 'dine_in' | 'takeaway';
    guests: number;
    customer: Customer | null;
    op: Operator;
    sentAgo: number;
    serviceStatus: Order['serviceStatus'];
    prepNote?: string;
    lines: OrderLine[];
    halfPaid?: boolean;
  }): Order => {
    const num = nextOrdNum++;
    const ord: Order = {
      id: `ord-${num}`,
      orderNumber: `ORD-${num}`,
      type: cfg.type,
      tableNumber: cfg.tableNumber,
      guestCount: cfg.guests,
      customerId: cfg.customer ? cfg.customer.id : null,
      customerName: cfg.customer ? cfg.customer.name : null,
      operatorId: cfg.op.id,
      operatorName: cfg.op.name,
      shiftId: 'shift-today',
      serviceStatus: cfg.serviceStatus,
      paymentStatus: 'unpaid',
      openedAt: ago(cfg.sentAgo + 3),
      sentAt: ago(cfg.sentAgo),
      closedAt: null,
      lines: cfg.lines,
      prepNote: cfg.prepNote || '',
      internalNote: '',
      orderDiscounts: [],
      subtotalCents: 0,
      lineDiscountCents: 0,
      compCents: 0,
      happyHourCents: 0,
      orderDiscountCents: 0,
      discountCents: 0,
      serviceChargeCents: 0,
      taxCents: 0,
      totalDueCents: 0,
      amountPaidCents: 0,
      refundedAmountCents: 0,
      payments: [],
      refunds: [],
      timeline: [
        { timestamp: ago(cfg.sentAgo + 3), description: 'Pesanan dibuka', operatorName: cfg.op.name },
        { timestamp: ago(cfg.sentAgo), description: 'Pesanan dikirim ke dapur/bar', operatorName: cfg.op.name },
      ],
      reservationId: null,
    };

    const calc = recalculateOrderTotals(ord, initialSettings, menuMap, discountRuleMap);
    if (cfg.halfPaid) {
      const half = Math.floor(calc.totalDueCents / 2);
      calc.payments.push({
        id: `pay-${payCounter++}`,
        timestamp: ago(20),
        shiftId: 'shift-today',
        method: 'card_demo',
        amountCents: half,
        operatorId: cfg.op.id,
        operatorName: cfg.op.name,
      });
      return recalculateOrderTotals(calc, initialSettings, menuMap, discountRuleMap);
    }
    return calc;
  };

  // L1: Meja 2
  const l1 = buildLiveOrder({
    tableNumber: 2,
    type: 'dine_in',
    guests: 2,
    customer: customers[0],
    op: initialOperators[0],
    sentAgo: 4,
    serviceStatus: 'sent',
    prepNote: 'Es batu dipisah untuk Matcha',
    lines: [
      makeLiveLine('item-20', 1, 4, null, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-less-sugar')]),
      makeLiveLine('item-2', 1, 4, null, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-normal-sugar')], 'Es sedikit saja'),
      makeLiveLine('item-1', 1, 4, null),
    ],
  });

  // L2: Meja 4
  const l2 = buildLiveOrder({
    tableNumber: 4,
    type: 'dine_in',
    guests: 4,
    customer: customers[3],
    op: initialOperators[0],
    sentAgo: 35,
    serviceStatus: 'served',
    halfPaid: true,
    lines: [
      makeLiveLine('item-10', 2, 35, 22, [modOption('mod-add-ons', 'opt-cheese')]),
      makeLiveLine('item-15', 2, 35, 22, [], 'Ekstra saus sambal'),
      makeLiveLine('item-22', 2, 35, 25, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-normal-sugar'), modOption('mod-milk', 'opt-oat-milk')]),
    ],
  });

  // L3: Meja 12 (Teras)
  const l3 = buildLiveOrder({
    tableNumber: 12,
    type: 'dine_in',
    guests: 3,
    customer: null,
    op: initialOperators[2],
    sentAgo: 11,
    serviceStatus: 'preparing',
    lines: [
      makeLiveLine('item-12', 1, 11, null, [modOption('mod-spice', 'opt-med-spice')]),
      makeLiveLine('item-16', 1, 11, 5),
      makeLiveLine('item-23', 2, 11, 5, [modOption('mod-sugar', 'opt-normal-sugar')]),
      makeLiveLine('item-21', 1, 11, 5, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-no-sugar')]),
    ],
  });

  // L4: Meja 6
  const l4 = buildLiveOrder({
    tableNumber: 6,
    type: 'dine_in',
    guests: 5,
    customer: customers[9],
    op: initialOperators[1],
    sentAgo: 17,
    serviceStatus: 'preparing',
    prepNote: 'Sedang merayakan ulang tahun, kue dikeluarkan terakhir',
    lines: [
      makeLiveLine('item-11', 2, 17, null, [modOption('mod-spice', 'opt-mild')]),
      makeLiveLine('item-7', 1, 17, null),
      makeLiveLine('item-17', 2, 17, null),
      makeLiveLine('item-28', 1, 17, null),
      makeLiveLine('item-26', 2, 17, 10, [modOption('mod-temp', 'opt-hot'), modOption('mod-sugar', 'opt-normal-sugar')]),
      makeLiveLine('item-25', 2, 17, 10, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-less-sugar')]),
    ],
  });

  // L5: Bawa Pulang
  const l5 = buildLiveOrder({
    tableNumber: null,
    type: 'takeaway',
    guests: 1,
    customer: customers[1],
    op: initialOperators[3],
    sentAgo: 2,
    serviceStatus: 'sent',
    prepNote: 'Cup holder + sedotan ekstra',
    lines: [
      makeLiveLine('item-20', 2, 2, null, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-normal-sugar')]),
      makeLiveLine('item-18', 1, 2, null, [modOption('mod-spice', 'opt-med-spice')]),
    ],
  });

  // L6: Meja 3 (Pesanan aktif di layar Kasir)
  const l6 = buildLiveOrder({
    tableNumber: 3,
    type: 'dine_in',
    guests: 2,
    customer: null,
    op: initialOperators[0],
    sentAgo: 1,
    serviceStatus: 'sent',
    lines: [
      makeLiveLine('item-20', 1, 1, null, [modOption('mod-temp', 'opt-iced'), modOption('mod-sugar', 'opt-normal-sugar')]),
      makeLiveLine('item-16', 1, null, null),
      makeLiveLine('item-22', 1, null, null, [modOption('mod-temp', 'opt-hot'), modOption('mod-sugar', 'opt-less-sugar')]),
    ],
  });

  const liveOrders = [l1, l2, l3, l4, l5, l6];
  const todayOrders = [...todayClosed, ...liveOrders];

  const liveByTable = new Map<number, Order>([
    [2, l1],
    [4, l2],
    [12, l3],
    [6, l4],
    [3, l6],
  ]);

  const tables: RestaurantTable[] = initialTables.map((t) => {
    const live = liveByTable.get(t.number);
    if (live) {
      return {
        ...t,
        status: 'seated',
        currentOrderId: live.id,
        currentGuestCount: live.guestCount,
        seatedAt: live.openedAt,
      };
    }
    return { ...t };
  });

  const soldTodayByItem = new Map<string, number>();
  for (const ord of todayOrders) {
    for (const line of ord.lines) {
      if (!line.sent || line.voided) continue;
      soldTodayByItem.set(
        line.menuItemId,
        (soldTodayByItem.get(line.menuItemId) || 0) + line.quantity
      );
    }
  }

  const stockLog: StockLogEntry[] = [];
  let logSeq = 1;
  for (const item of initialMenuItems) {
    if (!item.trackStock) continue;
    const sold = soldTodayByItem.get(item.id) || 0;
    const opening = item.stockOnHand + sold;
    stockLog.push({
      id: `slog-${logSeq++}`,
      timestamp: todayShiftOpenIso,
      menuItemId: item.id,
      itemName: item.name,
      change: opening,
      balanceAfter: opening,
      reason: 'opening',
      note: 'Stok awal buka',
      operatorName: 'Rani Wijaya',
    });
    if (sold > 0) {
      stockLog.push({
        id: `slog-${logSeq++}`,
        timestamp: ago(1),
        menuItemId: item.id,
        itemName: item.name,
        change: -sold,
        balanceAfter: item.stockOnHand,
        reason: 'sale',
        note: 'Penjualan hari ini',
        operatorName: 'Rani Wijaya',
      });
    }
    if (item.id === 'item-30') {
      stockLog.push({
        id: `slog-${logSeq++}`,
        timestamp: sold > 0 ? plusMin(ago(1), 1) : todayShiftOpenIso,
        menuItemId: item.id,
        itemName: item.name,
        change: 0,
        balanceAfter: 0,
        reason: 'auto_86',
        note: 'Stok habis: otomatis ditandai habis',
        operatorName: 'Rani Wijaya',
      });
    }
  }

  stockLog.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const todayKey = dateKey(todayMidnight);
  const tomorrowKey = dateKey(addDays(todayMidnight, 1));

  const todayResSpecs: Array<{
    time: string;
    guestName: string;
    partySize: number;
    tableId: string | null;
    notes: string;
    customerId: string | null;
    durationMin?: 60 | 90 | 120;
  }> = [
    { time: '10:00', guestName: 'Indah Permata', partySize: 2, tableId: 'tbl-7', notes: 'Dekat jendela jika kosong', customerId: null },
    { time: '11:30', guestName: 'Andi Wijaya', partySize: 3, tableId: 'tbl-13', notes: '', customerId: null },
    { time: '13:15', guestName: 'Nadia Kusuma', partySize: 2, tableId: 'tbl-1', notes: 'Meja dekat colokan', customerId: 'cust-1' },
    { time: '15:30', guestName: 'Clarissa Tan', partySize: 2, tableId: 'tbl-11', notes: 'Area Teras', customerId: null },
    { time: '16:30', guestName: 'Rama Hidayat', partySize: 4, tableId: 'tbl-3', notes: '', customerId: null },
    { time: '17:30', guestName: 'Sinta Dewi', partySize: 2, tableId: 'tbl-7', notes: 'Latte oat milk', customerId: 'cust-3' },
    { time: '18:30', guestName: 'Bayu Nugroho', partySize: 5, tableId: 'tbl-14', notes: 'Bawa stroller', customerId: null },
    { time: '19:00', guestName: 'Vina Maharani', partySize: 4, tableId: 'tbl-6', notes: 'Ulang tahun', customerId: null },
    { time: '19:30', guestName: 'Dimas Aditya', partySize: 2, tableId: 'tbl-2', notes: 'Roti bakar cokelat keju', customerId: 'cust-12' },
    { time: '20:00', guestName: 'Yuni Kartika', partySize: 6, tableId: 'tbl-8', notes: 'Non-kopi semua', customerId: null },
    { time: '20:30', guestName: 'Rizky Pratama', partySize: 2, tableId: null, notes: '', customerId: null },
    { time: '21:00', guestName: 'Larasati Putri', partySize: 6, tableId: 'tbl-14', notes: 'Klub buku bulanan', customerId: 'cust-13', durationMin: 120 },
  ];

  let arrivedAssigned = false;
  let resSeq = 1;
  const reservations: Reservation[] = todayResSpecs.map((spec, i) => {
    const startIso = at(0, spec.time);
    const startMs = new Date(startIso).getTime();
    const dur = spec.durationMin || 90;
    const endMs = startMs + dur * 60000;
    const nowMs = now.getTime();

    let status: ReservationStatus = 'booked';
    let createdAt = at(-2, '14:00');
    let notes = spec.notes;
    let arrivedAt: string | null = null;
    let seatedAt: string | null = null;

    if (spec.guestName === 'Clarissa Tan') {
      status = 'cancelled';
      createdAt = at(-3, '11:20');
      notes = 'Dibatalkan via WhatsApp';
    } else if (spec.guestName === 'Andi Wijaya' && nowMs > startMs + 30 * 60000) {
      status = 'no_show';
    } else if (endMs <= nowMs) {
      status = 'seated';
      arrivedAt = new Date(startMs + 2 * 60000).toISOString();
      seatedAt = new Date(startMs + 5 * 60000).toISOString();
    } else if (!arrivedAssigned && startMs <= nowMs + 20 * 60000 && startMs >= nowMs - 25 * 60000) {
      status = 'arrived';
      arrivedAssigned = true;
      arrivedAt = new Date(Math.min(nowMs - 3 * 60000, startMs + 2 * 60000)).toISOString();
    }

    return {
      id: `res-${resSeq++}`,
      guestName: spec.guestName,
      phone: `0812-${String(1000 + i).padStart(4, '0')}-900`,
      partySize: spec.partySize,
      date: todayKey,
      time: spec.time,
      durationMin: dur,
      tableId: spec.tableId,
      status,
      notes,
      customerId: spec.customerId,
      createdAt,
      arrivedAt,
      seatedAt,
      orderId: null,
    };
  });

  const tomorrowSpecs: Array<{
    time: string;
    guestName: string;
    partySize: number;
    customerId: string | null;
    notes: string;
  }> = [
    { time: '10:15', guestName: 'Indah Permata', partySize: 2, customerId: null, notes: '' },
    { time: '15:00', guestName: 'Kevin Gunawan', partySize: 2, customerId: 'cust-6', notes: 'V60 Single Origin' },
    { time: '17:00', guestName: 'Maya Sari', partySize: 3, customerId: 'cust-11', notes: '' },
    { time: '19:30', guestName: 'Hendra Saputra', partySize: 4, customerId: 'cust-8', notes: '' },
    { time: '20:15', guestName: 'Tari Wulandari', partySize: 2, customerId: 'cust-9', notes: 'Teras' },
  ];

  tomorrowSpecs.forEach((spec, idx) => {
    reservations.push({
      id: `res-${resSeq++}`,
      guestName: spec.guestName,
      phone: `0813-${String(2000 + idx).padStart(4, '0')}-550`,
      partySize: spec.partySize,
      date: tomorrowKey,
      time: spec.time,
      durationMin: 90,
      tableId: null,
      status: 'booked',
      notes: spec.notes,
      customerId: spec.customerId,
      createdAt: at(-1, '16:00'),
      arrivedAt: null,
      seatedAt: null,
      orderId: null,
    });
  });

  const waitlist: WaitlistEntry[] = [
    {
      id: 'wl-1',
      guestName: 'Gilang Ramadhan',
      phone: '0812-3101-1102',
      partySize: 2,
      addedAt: ago(4),
      quotedMinutes: 15,
      status: 'waiting',
      notifiedAt: null,
      seatedAt: null,
      tableId: null,
      notes: 'Meja indoor atau teras oke',
    },
    {
      id: 'wl-2',
      guestName: 'Dewi Lestari',
      phone: '0815-3104-4418',
      partySize: 4,
      addedAt: ago(11),
      quotedMinutes: 25,
      status: 'notified',
      notifiedAt: ago(2),
      seatedAt: null,
      tableId: null,
      notes: '',
    },
    {
      id: 'wl-3',
      guestName: 'Yoga Pratama',
      phone: '0819-3108-8890',
      partySize: 3,
      addedAt: ago(23),
      quotedMinutes: 20,
      status: 'waiting',
      notifiedAt: null,
      seatedAt: null,
      tableId: null,
      notes: '',
    },
  ];

  return {
    settings: {
      ...initialSettings,
      nextReceiptNumber: nextOrdNum,
    },
    operators: initialOperators,
    categories: initialCategories,
    modifierGroups: initialModifierGroups,
    menuItems: initialMenuItems,
    tables,
    customers,
    orders: todayOrders,
    orderHistory,
    shifts: [...shifts, todayShift],
    reservations,
    waitlist,
    discountRules,
    stockLog,
    currentRegisterOrderId: l6.id,
  };
}
