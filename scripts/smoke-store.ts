/**
 * Smoke test logika store: navigasi terkunci, klasifikasi drag & drop,
 * LKPD, kuis, dan diskusi galeri.
 */
import { useModuleStore } from '../src/store/useModuleStore';
import {
  applyReviewState,
  restoreModuleSnapshot,
  snapshotModuleState,
} from '../src/store/useModuleStore';
import { homePathForRole, resolveLandingPath } from '../src/lib/api';
import { WASTE_ITEMS } from '../src/lib/data/waste';
import { QUIZ_QUESTIONS } from '../src/lib/data/quiz';

let failures = 0;

function assert(label: string, condition: boolean, detail = '') {
  if (condition) {
    console.log(`  OK   ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${label} ${detail}`);
  }
}

const store = () => useModuleStore.getState();

// 1. Reset ke kondisi awal
store().resetAll();
assert('resetAll → tahap 1', store().currentStep === 1 && store().maxUnlockedStep === 1);

// 2. Tahap terkunci tidak bisa dibuka
store().goToStep(6);
assert('goToStep(6) diblokir saat terkunci', store().currentStep === 1);
assert('toast penolakan muncul', Boolean(store().toastMessage));

// 3. Klasifikasi drag & drop — semua belum ditempatkan
store().checkDragAndDropAnswer();
assert(
  'cek jawaban gagal bila item belum ditempatkan',
  store().dragCheckResult?.isCorrect === false &&
    (store().dragCheckResult?.wrongItems.length ?? 0) === 0,
);

// 4. Penempatan salah
WASTE_ITEMS.forEach((item) => store().assignItemToCategory(item.id, 'organik'));
store().checkDragAndDropAnswer();
assert(
  'penempatan salah terdeteksi',
  store().dragCheckResult?.isCorrect === false &&
    (store().dragCheckResult?.wrongItems.length ?? 0) === WASTE_ITEMS.length - 2,
  `wrong=${store().dragCheckResult?.wrongItems.length}`,
);

// 5. Penempatan benar → membuka tahap 5
store().resetDragAndDrop();
WASTE_ITEMS.forEach((item) => store().assignItemToCategory(item.id, item.category));
store().checkDragAndDropAnswer();
assert('klasifikasi benar diterima', store().dragCheckResult?.isCorrect === true);
assert('tahap 5 terbuka otomatis', store().maxUnlockedStep === 5);

// 6. LKPD observasi
const rowsBefore = store().observationRows.length;
store().addObservationRow({
  wasteName: 'Test Sampah',
  category: 'B3',
  quantity: '1 buah',
  location: '',
  source: '',
});
const added = store().observationRows[store().observationRows.length - 1];
assert('baris LKPD ditambahkan', store().observationRows.length === rowsBefore + 1);
assert(
  'nilai default lokasi & sumber terisi',
  added.location === 'Lingkungan Sekolah' && added.source === 'Aktivitas harian',
);
store().removeObservationRow(added.id);
assert('baris LKPD terhapus', store().observationRows.length === rowsBefore);

// 7. Kuis
store().submitQuiz();
assert('kuis ditolak bila belum lengkap', store().quizSubmitted === false);
QUIZ_QUESTIONS.forEach((question) => store().setQuizAnswer(question.id, question.correctIndex));
store().submitQuiz();
assert('kuis diterima setelah lengkap', store().quizSubmitted === true);
const correct = QUIZ_QUESTIONS.filter(
  (question) => store().quizAnswers[question.id] === question.correctIndex,
).length;
assert('skor kuis 100%', correct === QUIZ_QUESTIONS.length);

// 8. Galeri & komentar
const peer = store().peerProjects[0];
const commentsBefore = peer.comments.length;
store().addPeerComment(peer.id, 'Komentar uji coba');
assert(
  'komentar galeri tersimpan',
  store().peerProjects[0].comments.length === commentsBefore + 1,
);
store().addPeerComment(peer.id, '   ');
assert(
  'komentar kosong diabaikan',
  store().peerProjects[0].comments.length === commentsBefore + 1,
);

// 9. Solusi 3R & produk
store().updateSolutionCell('reduce', 'action', 'Aksi uji');
assert('sel tabel 3R tersimpan', store().solutions3R.reduce.action === 'Aksi uji');
store().updateStudentProduct({ fileName: 'uji.pdf' });
assert('produk tersimpan', store().studentProduct.fileName === 'uji.pdf');

// 10. Mode guru
store().updateTeacherGrades({ lkpd: 80 });
assert('nilai guru tersimpan', store().teacherGrades.lkpd === 80);

// 11. Buka semua tahap
store().unlockAllSteps();
assert('semua tahap terbuka', store().maxUnlockedStep === 10);
store().goToStep(10);
assert('navigasi ke tahap 10 berhasil', store().currentStep === 10);

// 12. Mode Cek Modul (guru)
{
  store().updateStudentProfile({ name: 'Guru Uji' });
  const snapshot = snapshotModuleState();
  assert('snapshot menyimpan profil sebelum cek modul', snapshot.studentProfile !== undefined);

  applyReviewState(
    {
      currentStep: 3,
      maxUnlockedStep: 4,
      observationRows: [
        {
          id: 99,
          wasteName: 'Sampah Uji',
          category: 'Organik',
          quantity: '1 kg',
          location: 'Kantin',
          source: 'Uji',
        },
      ],
    },
    { name: 'Siswa Uji', className: 'VII-B' },
  );
  assert('cek modul memakai profil siswa', store().studentProfile.name === 'Siswa Uji');
  assert('cek modul memuat data siswa', store().observationRows[0]?.wasteName === 'Sampah Uji');
  assert('semua tahap dibuka saat cek modul', store().maxUnlockedStep === 10);
  assert('cek modul selalu mulai dari tahap 1', store().currentStep === 1);

  applyReviewState(null, { name: 'Siswa Baru' });
  assert(
    'siswa tanpa data modul tetap memakai profil benar',
    store().studentProfile.name === 'Siswa Baru' && store().maxUnlockedStep === 10,
  );

  restoreModuleSnapshot(snapshot);
  assert('keluar cek modul memulihkan state guru', store().studentProfile.name === 'Guru Uji');
}

// 13. Halaman pendaratan setelah login
assert('siswa mendarat di modul', homePathForRole('siswa') === '/modul');
assert('guru mendarat di dasbor fasilitator', homePathForRole('guru') === '/guru');
assert('super admin mendarat di panel admin', homePathForRole('superadmin') === '/admin');
assert(
  'super admin tidak terlempar ke modul dari "/"',
  resolveLandingPath('superadmin', '/') === '/admin',
);
assert(
  'siswa kembali ke modul bila berasal dari /modul',
  resolveLandingPath('siswa', '/modul') === '/modul',
);
assert(
  'siswa tetap di modul saat membuka cek modul lewat tautan',
  resolveLandingPath('siswa', '/modul?cek=abc') === '/modul?cek=abc',
);
assert(
  'siswa tidak diarahkan ke dasbor guru',
  resolveLandingPath('siswa', '/guru') === '/modul',
);
assert(
  'guru kembali ke modul bila berasal dari /modul',
  resolveLandingPath('guru', '/modul') === '/modul',
);
assert(
  'halaman daftar tidak dijadikan tujuan pendaratan',
  resolveLandingPath('siswa', '/register') === '/modul',
);
assert(
  'guru kembali ke dasbor penilaian bila berasal dari /guru',
  resolveLandingPath('guru', '/guru') === '/guru',
);
assert(
  'guru kembali ke halaman hasil siswa yang dituju',
  resolveLandingPath('guru', '/guru/siswa/siswa-1') === '/guru/siswa/siswa-1',
);
assert(
  'super admin kembali ke halaman admin yang dituju',
  resolveLandingPath('superadmin', '/admin/users') === '/admin/users',
);
assert(
  'super admin tidak pernah mendarat di halaman guru',
  resolveLandingPath('superadmin', '/guru') === '/admin',
);
assert(
  'super admin mendarat di konsol admin meski dari halaman modul',
  resolveLandingPath('superadmin', '/') === '/admin',
);
assert(
  'guru tidak diarahkan ke halaman admin',
  resolveLandingPath('guru', '/admin/users') === '/guru',
);
assert(
  'guru tidak mendarat di modul saat terlempar dari "/"',
  resolveLandingPath('guru', '/') === '/guru',
);

if (failures > 0) {
  console.error(`\n${failures} assertion gagal.`);
  process.exit(1);
}
console.log('\nSemua assertion store lulus.');
