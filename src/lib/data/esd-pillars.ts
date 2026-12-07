import type { EsdPillar } from '../../types';

export const ESD_PILLARS: EsdPillar[] = [
  {
    id: 'lingkungan',
    title: 'Lingkungan',
    color: 'emerald',
    bgClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    iconBg: 'bg-emerald-600 text-white',
    points: [
      'Menjaga kebersihan lingkungan',
      'Mengurangi pencemaran tanah, air & udara',
      'Penggunaan sumber daya alam secara bijak',
    ],
  },
  {
    id: 'sosial',
    title: 'Sosial',
    color: 'indigo',
    bgClass: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    iconBg: 'bg-indigo-600 text-white',
    points: [
      'Kerja sama dan gotong royong kelompok',
      'Tanggung jawab bersama terhadap sampah',
      'Partisipasi aktif masyarakat sekolah',
    ],
  },
  {
    id: 'ekonomi',
    title: 'Ekonomi',
    color: 'amber',
    bgClass: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    iconBg: 'bg-amber-600 text-white',
    points: [
      'Pemanfaatan sampah menjadi produk bernilai',
      'Daur ulang kreatif (upcycling)',
      'Menumbuhkan jiwa wirausaha hijau',
    ],
  },
];
