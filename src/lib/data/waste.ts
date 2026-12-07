import type { ItemPlacements, WasteItem, WasteZone } from '../../types';

export const WASTE_ITEMS: WasteItem[] = [
  {
    id: 'item-1',
    name: 'Sisa Sayuran & Kulit Buah',
    category: 'organik',
    emoji: '🥬',
    hint: 'Berasal dari makhluk hidup dan mudah membusuk oleh mikroorganisme.',
  },
  {
    id: 'item-2',
    name: 'Botol Plastik Kemasan',
    category: 'anorganik',
    emoji: '🧴',
    hint: 'Terbuat dari polimer sintetis yang sulit terurai secara alami namun dapat didaur ulang.',
  },
  {
    id: 'item-3',
    name: 'Baterai Bekas & Aki Kecil',
    category: 'b3',
    emoji: '🔋',
    hint: 'Mengandung logam berat (merkuri, timbal, kadmium) yang beracun dan berbahaya bagi tanah/air.',
  },
  {
    id: 'item-4',
    name: 'Daun Kering & Ranting',
    category: 'organik',
    emoji: '🍂',
    hint: 'Serasah tumbuhan alami yang dapat diolah menjadi pupuk kompos.',
  },
  {
    id: 'item-5',
    name: 'Kaleng Minuman Aluminium',
    category: 'anorganik',
    emoji: '🥫',
    hint: 'Limbah logam non-hayati yang bernilai ekonomis tinggi jika didaur ulang.',
  },
  {
    id: 'item-6',
    name: 'Lampu Neon & Obat Kedaluwarsa',
    category: 'b3',
    emoji: '💊',
    hint: 'Mengandung uap merkuri atau zat kimia aktif yang memerlukan penanganan khusus.',
  },
];

export const WASTE_ZONES: WasteZone[] = [
  {
    id: 'organik',
    title: 'Sampah Organik',
    desc: 'Mudah membusuk / terurai alami',
    headerBg: 'bg-emerald-600',
    zoneBg: 'bg-emerald-50/70 border-emerald-300',
    badgeText: 'Tong Hijau',
  },
  {
    id: 'anorganik',
    title: 'Sampah Anorganik',
    desc: 'Sulit terurai / dapat didaur ulang',
    headerBg: 'bg-amber-500',
    zoneBg: 'bg-amber-50/70 border-amber-300',
    badgeText: 'Tong Kuning',
  },
  {
    id: 'b3',
    title: 'Sampah B3',
    desc: 'Bahan Berbahaya & Beracun',
    headerBg: 'bg-rose-600',
    zoneBg: 'bg-rose-50/70 border-rose-300',
    badgeText: 'Tong Merah',
  },
];

export const INITIAL_PLACEMENTS: ItemPlacements = WASTE_ITEMS.reduce<ItemPlacements>(
  (acc, item) => ({ ...acc, [item.id]: 'unassigned' }),
  {},
);

export const WASTE_CHARACTERISTICS = [
  {
    title: '1. Karakteristik Sampah Organik',
    body: 'Mengandung senyawa karbon alami, mudah diuraikan mikroba dalam 1–4 minggu.',
    esd: 'Jika ditimbun menghasilkan gas metana, tetapi jika dikomposkan menjadi pupuk bernilai ekonomi.',
  },
  {
    title: '2. Karakteristik Sampah Anorganik',
    body: 'Berasal dari bahan sintetis/mineral (plastik, logam, kaca), butuh puluhan hingga ratusan tahun untuk terurai.',
    esd: 'Memicu mikroplastik, namun sangat potensial didaur ulang (bank sampah).',
  },
  {
    title: '3. Karakteristik Sampah B3',
    body: 'Bersifat toksik, korosif, atau mudah meledak (baterai, lampu neon, limbah medis).',
    esd: 'Wajib dipisahkan ke dropbox khusus B3 agar tidak meracuni rantai makanan.',
  },
];
