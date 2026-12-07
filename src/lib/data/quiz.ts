import type { QuizQuestion } from '../../types';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question:
      'Mengapa baterai bekas dan lampu neon tidak boleh dibuang bercampur dengan sampah organik rumah tangga?',
    options: [
      'Karena ukurannya terlalu besar untuk tempat sampah biasa',
      'Karena mengandung zat beracun dan logam berat (B3) yang dapat mencemari tanah dan air tanah',
      'Karena baterai bekas mudah membusuk dan menimbulkan bau menyengat',
      'Karena plastik pembungkus baterai tidak dapat dibakar',
    ],
    correctIndex: 1,
    explanation:
      'Baterai bekas dan lampu neon termasuk limbah Bahan Berbahaya dan Beracun (B3) yang mengandung merkuri, timbal, dan kadmium yang berbahaya bagi ekosistem dan kesehatan manusia.',
  },
  {
    id: 2,
    question:
      'Dalam konsep Education for Sustainable Development (ESD), kegiatan mengolah sampah organik kantin menjadi pupuk kompos cair lalu menjualnya untuk kas kelas mencakup pilar...',
    options: [
      'Lingkungan saja',
      'Sosial saja',
      'Lingkungan, Sosial, dan Ekonomi secara terpadu',
      'Ekonomi tanpa dampak lingkungan',
    ],
    correctIndex: 2,
    explanation:
      'Pengomposan mengurangi pencemaran (Lingkungan), dilakukan melalui kerja sama siswa (Sosial), dan menghasilkan nilai jual produk (Ekonomi).',
  },
  {
    id: 3,
    question:
      'Siswa mencatat perubahan warna, bau, dan penyusutan massa kulit pisang dibandingkan kantong plastik selama 14 hari di dalam tanah. Keterampilan Proses Sains (KPS) utama yang sedang dilakukan adalah...',
    options: [
      'Merumuskan hipotesis awal',
      'Melakukan eksperimen dan mengumpulkan data pengamatan',
      'Mengomunikasikan poster hasil karya',
      'Mengklasifikasi jenis tempat sampah',
    ],
    correctIndex: 1,
    explanation:
      'Melakukan uji coba terkontrol dan mencatat perubahan variabel secara berkala merupakan inti dari KPS Melakukan Eksperimen dan Mengumpulkan Data.',
  },
  {
    id: 4,
    question:
      'Tindakan membawa botol minum isi ulang (tumbler) ke sekolah untuk mengurangi pembelian air minum kemasan sekali pakai merupakan penerapan prinsip...',
    options: [
      'Recycle (Daur Ulang)',
      'Replace / Reduce (Mengurangi timbulan sampah dari sumbernya)',
      'Disposal (Pembuangan akhir)',
      'Incineration (Pembakaran sampah)',
    ],
    correctIndex: 1,
    explanation:
      'Reduce berarti mengurangi potensi timbulan sampah sejak awal sebelum barang menjadi limbah.',
  },
];
