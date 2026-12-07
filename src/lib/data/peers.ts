import type { GroupMonitoring, PeerProject } from '../../types';

export const PEER_PROJECTS: PeerProject[] = [
  {
    id: 'peer-1',
    groupName: 'Kelompok 1 - Eco-Warrior',
    members: 'Alya, Budi, Citra',
    productType: 'Poster & Eco-Brick',
    title: 'Sulap Botol Plastik Jadi Kursi Taman Sekolah (Eco-Brick)',
    summary:
      'Mengumpulkan 120 botol plastik bekas di kantin sekolah, diisi padat dengan sampah plastik kemasan bersih hingga menjadi modul kursi taman yang kokoh.',
    esdHighlight: 'Mengurangi 18 kg sampah plastik & menghemat biaya pengadaan bangku taman.',
    likes: 14,
    comments: [
      {
        author: 'Rina (Kelompok 3)',
        text: 'Keren banget idenya! Berapa lama waktu yang dibutuhkan untuk mengisi satu botol sampai padat?',
      },
    ],
  },
  {
    id: 'peer-2',
    groupName: 'Kelompok 2 - Kompos Mandiri',
    members: 'Dimas, Eka, Farhan',
    productType: 'Infografis & Pupuk Kompos',
    title: 'Komposter Ember Tumpuk untuk Limbah Daun & Sisa Kantin',
    summary:
      'Memanfaatkan ember cat bekas untuk mengolah sampah organik sekolah menjadi pupuk cair organik (POC) yang digunakan menyuburkan tanaman hidroponik sekolah.',
    esdHighlight: 'Tanaman kebun sekolah tumbuh subur tanpa pupuk kimia.',
    likes: 19,
    comments: [
      {
        author: 'Ibu Sari (Guru IPA)',
        text: 'Sangat aplikatif! Data pengamatan suhu dan kelembapan kompos kalian juga sangat rapi.',
      },
    ],
  },
];

export const OTHER_GROUPS_MONITORING: GroupMonitoring[] = [
  {
    name: 'Kelompok 1 - Eco-Warrior',
    leader: 'Alya Putri',
    progress: '100% (Tahap 10/10)',
    status: 'Tuntas & Presentasi',
    isCurrentUser: false,
  },
  {
    name: 'Kelompok 2 - Kompos Mandiri',
    leader: 'Dimas Pratama',
    progress: '90% (Tahap 9/10)',
    status: 'Ruang Presentasi',
    isCurrentUser: false,
  },
  {
    name: 'Kelompok 3 - Sahabat Bumi',
    leader: 'Rina Marlina',
    progress: '70% (Tahap 7/10)',
    status: 'Eksperimen Penguraian',
    isCurrentUser: false,
  },
];
