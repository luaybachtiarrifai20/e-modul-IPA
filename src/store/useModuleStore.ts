import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  DragCheckResult,
  ExperimentLog,
  ItemPlacements,
  NewExperimentLog,
  NewObservationRow,
  ObservationRow,
  PeerProject,
  QuizAnswers,
  Role,
  Solutions3R,
  SolutionKey,
  StudentProduct,
  StudentProfile,
  TeacherGrades,
  WasteCategory,
} from '../types';
import { INITIAL_PLACEMENTS, WASTE_ITEMS } from '../lib/data/waste';
import { PEER_PROJECTS } from '../lib/data/peers';
import { QUIZ_QUESTIONS } from '../lib/data/quiz';
import { TOTAL_STEPS } from '../lib/data/learning-steps';

let toastTimer: ReturnType<typeof setTimeout> | undefined;

const DEFAULT_PROFILE: StudentProfile = {
  name: 'Nadia Putri',
  className: 'VII-A',
  groupName: 'Kelompok 4 - Hijau Lestari',
  groupMembers: 'Nadia Putri, Rafi Ahmad, Sinta Dewi, Bagas Pratama',
};

const DEFAULT_INITIAL_RESPONSE =
  'Tumpukan sampah yang tercampur di sekitar selokan dan kantin menyebabkan bau tidak sedap, menyumbat aliran air saat hujan, serta berpotensi mencemari tanah akibat sampah plastik dan baterai yang terbuang sembarangan.';

const DEFAULT_OBSERVATIONS: ObservationRow[] = [
  {
    id: 1,
    wasteName: 'Bungkus Makanan Ringan & Sedotan',
    category: 'Anorganik',
    quantity: '45 buah',
    location: 'Area Kantin Belakang',
    source: 'Aktivitas jajan siswa',
  },
  {
    id: 2,
    wasteName: 'Sisa Nasi, Sayur & Kulit Pisang',
    category: 'Organik',
    quantity: '2,5 kg',
    location: 'Tempat Sampah Dapur Kantin',
    source: 'Sisa pengolahan makanan',
  },
  {
    id: 3,
    wasteName: 'Baterai Jam Dinding & Spidol Bekas',
    category: 'B3',
    quantity: '3 buah',
    location: 'Gudang Kebersihan',
    source: 'Perlengkapan kelas rusak',
  },
];

const DEFAULT_PROBLEM_STATEMENT =
  'Bagaimana perbedaan kecepatan penguraian antara sampah organik (sisa sayuran) dan sampah anorganik (kantong plastik) di dalam tanah, serta bagaimana penerapan prinsip 3R berbasis ESD dapat mengurangi timbulan sampah di lingkungan sekolah?';

const DEFAULT_HYPOTHESIS =
  'Sampah organik (sisa sayuran) akan mengalami pelapukan dan penguraian jauh lebih cepat dalam waktu 7–14 hari karena aktivitas mikroorganisme tanah, sedangkan sampah anorganik (plastik) tidak mengalami penguraian signifikan sehingga perlu dikelola melalui strategi 3R.';

const DEFAULT_EXPERIMENT_LOGS: ExperimentLog[] = [
  {
    id: 1,
    day: 'Hari ke-1',
    organicCond: 'Warna hijau segar, tekstur keras, belum berbau menyengat.',
    plasticCond: 'Utuh, bersih, warna cerah, tidak ada perubahan massa.',
    notes: 'Sampel ditanam sedalam 10 cm pada tanah gembur lembap.',
  },
  {
    id: 2,
    day: 'Hari ke-7',
    organicCond: 'Berubah kecokelatan, tekstur melunak, menyusut ±40%, muncul mikroorganisme.',
    plasticCond: 'Tetap utuh, hanya sedikit kotor oleh tanah, tidak ada pelapukan.',
    notes: 'Penyiraman ringan dilakukan setiap 2 hari menjaga kelembapan.',
  },
  {
    id: 3,
    day: 'Hari ke-14',
    organicCond: 'Hancur menyatu dengan tanah menyerupai humus/kompos, menyusut >80%.',
    plasticCond: 'Masih 100% utuh dan tidak terurai oleh mikroba tanah.',
    notes: 'Terbukti sampah plastik bertahan sangat lama di alam.',
  },
];

const DEFAULT_ANALYSIS =
  'Berdasarkan hasil eksperimen 14 hari, sampah organik terbukti mudah terurai menjadi kompos alami yang menyuburkan tanah (mendukung pilar Lingkungan & Ekonomi). Sebaliknya, sampah plastik tidak terurai sehingga wajib dikurangi penggunaannya (Reduce), digunakan kembali (Reuse), atau didaur ulang menjadi produk kreatif (Recycle).';

const DEFAULT_SOLUTIONS: Solutions3R = {
  reduce: {
    action: 'Gerakan membawa tumbler dan kotak makan guna ulang ke sekolah.',
    lingkungan: 'Mengurangi volume sampah plastik sekali pakai hingga 60%.',
    sosial: 'Membentuk budaya disiplin dan kepedulian kolektif warga kelas.',
    ekonomi: 'Siswa menghemat uang jajan karena tidak membeli air kemasan.',
  },
  reuse: {
    action: 'Memanfaatkan botol plastik bekas dan kaleng menjadi pot hidroponik & wadah alat tulis.',
    lingkungan: 'Memperpanjang usia pakai barang dan mencegah penumpukan limbah.',
    sosial: 'Kolaborasi menghias kelas bersama antar anggota kelompok.',
    ekonomi: 'Menghemat anggaran pembelian pot tanaman kelas.',
  },
  recycle: {
    action: 'Mengolah sampah organik kantin menjadi Pupuk Organik Cair (POC) & kompos kemasan.',
    lingkungan: 'Mengembalikan unsur hara ke tanah tanpa pupuk kimia sintetis.',
    sosial: 'Keterlibatan petugas kantin dan kader Adiwiyata sekolah.',
    ekonomi: 'Pupuk kompos dikemas dan dijual pada kegiatan bazar sekolah.',
  },
};

const DEFAULT_PRODUCT: StudentProduct = {
  type: 'Infografis & Prototipe Produk',
  title: 'Kompos Cair "HijauKantin" & Infografis Pemilahan Sampah 3 Warna',
  description:
    'Karya berupa infografis edukatif tentang dampak sampah serta prototipe pupuk organik cair dari fermentasi kulit buah dan sisa sayuran kantin sekolah.',
  fileName: 'https://drive.google.com/file/d/1contoh-karya-produk/view',
  submitted: true,
  likes: 17,
  comments: [
    {
      author: 'Bagas (Kelompok 1)',
      text: 'Desain infografisnya mudah dipahami! Pupuk cairnya apakah tidak berbau?',
    },
  ],
};

const DEFAULT_REFLECTION =
  'Melalui pembelajaran IPA berbasis ESD ini, saya menjadi lebih peka mengamati masalah sampah di sekitar sekolah, terampil melakukan eksperimen ilmiah, serta sadar bahwa memilah sampah dan menerapkan 3R memberikan manfaat nyata bagi lingkungan dan ekonomi.';

const DEFAULT_GUIDANCE =
  'Bagus sekali Kelompok 4! Pastikan saat mencatat data observasi di LKPD kalian juga memisahkan data sampah B3 agar penanganannya tepat. Lanjutkan ke tahap eksperimen dengan teliti.';

const DEFAULT_GRADES: TeacherGrades = {
  lkpd: 92,
  eksperimen: 90,
  produk: 95,
  presentasi: 88,
  appreciationNote:
    'Kelompok 4 menunjukkan keterampilan proses sains yang sangat baik dari tahap observasi hingga analisis 3R. Produk infografis dan konsep kompos cair sangat aplikatif dan berdampak bagi lingkungan sekolah!',
};

export interface ModuleState {
  // Navigasi & peran
  role: Role;
  currentStep: number;
  maxUnlockedStep: number;
  toastMessage: string | null;

  // Identitas & orientasi
  studentProfile: StudentProfile;
  initialResponse: string;

  // Drag & drop klasifikasi sampah
  itemPlacements: ItemPlacements;
  selectedTouchItem: string | null;
  dragCheckResult: DragCheckResult | null;

  // LKPD observasi
  joinedGroup: boolean;
  observationRows: ObservationRow[];
  obsPhotoName: string;

  // Rumusan masalah & hipotesis
  problemStatement: string;
  hypothesis: string;

  // Eksperimen & analisis
  experimentLogs: ExperimentLog[];
  expPhotoName: string;
  analysis3RConclusion: string;

  // Solusi 3R & produk
  solutions3R: Solutions3R;
  studentProduct: StudentProduct;

  // Presentasi & galeri
  peerProjects: PeerProject[];

  // Evaluasi
  quizAnswers: QuizAnswers;
  quizSubmitted: boolean;
  reflectionText: string;

  // Panel guru
  teacherGuidance: string;
  teacherGrades: TeacherGrades;

  // Aksi navigasi
  setRole: (role: Role) => void;
  goToStep: (stepId: number) => void;
  completeAndNext: (nextStepId: number) => void;
  unlockAllSteps: () => void;
  resetAll: () => void;
  showToast: (message: string) => void;

  // Aksi identitas & orientasi
  updateStudentProfile: (patch: Partial<StudentProfile>) => void;
  setInitialResponse: (value: string) => void;

  // Aksi drag & drop
  setSelectedTouchItem: (itemId: string | null) => void;
  assignItemToCategory: (itemId: string, target: WasteCategory | 'unassigned') => void;
  handleZoneClick: (target: WasteCategory) => void;
  checkDragAndDropAnswer: () => void;
  resetDragAndDrop: () => void;

  // Aksi LKPD
  joinGroup: () => void;
  addObservationRow: (row: NewObservationRow) => void;
  removeObservationRow: (id: number) => void;
  setObsPhotoName: (name: string) => void;

  // Aksi masalah & hipotesis
  setProblemStatement: (value: string) => void;
  setHypothesis: (value: string) => void;

  // Aksi eksperimen
  addExperimentLog: (log: NewExperimentLog) => void;
  removeExperimentLog: (id: number) => void;
  setExpPhotoName: (name: string) => void;
  setAnalysis3RConclusion: (value: string) => void;

  // Aksi solusi 3R & produk
  updateSolutionCell: (principle: SolutionKey, field: keyof Solutions3RRow, value: string) => void;
  updateStudentProduct: (patch: Partial<StudentProduct>) => void;

  // Aksi presentasi
  addOwnComment: (text: string) => void;
  addPeerComment: (peerId: string, text: string) => void;
  likePeerProject: (peerId: string) => void;

  // Aksi evaluasi
  setQuizAnswer: (questionId: number, optionIndex: number) => void;
  submitQuiz: () => void;
  setReflectionText: (value: string) => void;

  // Aksi panel guru
  setTeacherGuidance: (value: string) => void;
  updateTeacherGrades: (patch: Partial<TeacherGrades>) => void;
}

type Solutions3RRow = Solutions3R[SolutionKey];

export const useModuleStore = create<ModuleState>()(
  persist(
    (set, get) => ({
      // ===== State awal =====
      role: 'siswa',
      currentStep: 1,
      maxUnlockedStep: 1,
      toastMessage: null,

      studentProfile: DEFAULT_PROFILE,
      initialResponse: DEFAULT_INITIAL_RESPONSE,

      itemPlacements: INITIAL_PLACEMENTS,
      selectedTouchItem: null,
      dragCheckResult: null,

      joinedGroup: true,
      observationRows: DEFAULT_OBSERVATIONS,
      obsPhotoName: 'https://drive.google.com/file/d/1contoh-foto-observasi/view',

      problemStatement: DEFAULT_PROBLEM_STATEMENT,
      hypothesis: DEFAULT_HYPOTHESIS,

      experimentLogs: DEFAULT_EXPERIMENT_LOGS,
      expPhotoName: 'https://drive.google.com/file/d/1contoh-foto-eksperimen/view',
      analysis3RConclusion: DEFAULT_ANALYSIS,

      solutions3R: DEFAULT_SOLUTIONS,
      studentProduct: DEFAULT_PRODUCT,

      peerProjects: PEER_PROJECTS,

      quizAnswers: {},
      quizSubmitted: false,
      reflectionText: DEFAULT_REFLECTION,

      teacherGuidance: DEFAULT_GUIDANCE,
      teacherGrades: DEFAULT_GRADES,

      // ===== Navigasi =====
      setRole: (role) => set({ role }),

      goToStep: (stepId) => {
        const { maxUnlockedStep } = get();
        if (stepId > maxUnlockedStep) {
          get().showToast(
            'Selesaikan langkah aktif saat ini terlebih dahulu untuk membuka tahap berikutnya.',
          );
          return;
        }
        set({ currentStep: stepId });
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      },

      completeAndNext: (nextStepId) => {
        const { maxUnlockedStep } = get();
        set({
          currentStep: nextStepId,
          maxUnlockedStep: Math.max(maxUnlockedStep, nextStepId),
        });
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      },

      unlockAllSteps: () => {
        set({ maxUnlockedStep: TOTAL_STEPS });
        get().showToast('Mode Eksplorasi: Seluruh 10 tahapan pembelajaran telah dibuka.');
      },

      resetAll: () => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('e-modul-ipa-esd');
        }
        set({
          role: 'siswa',
          currentStep: 1,
          maxUnlockedStep: 1,
          toastMessage: null,
          studentProfile: DEFAULT_PROFILE,
          initialResponse: DEFAULT_INITIAL_RESPONSE,
          itemPlacements: INITIAL_PLACEMENTS,
          selectedTouchItem: null,
          dragCheckResult: null,
          joinedGroup: true,
          observationRows: DEFAULT_OBSERVATIONS,
          obsPhotoName: 'https://drive.google.com/file/d/1contoh-foto-observasi/view',
          problemStatement: DEFAULT_PROBLEM_STATEMENT,
          hypothesis: DEFAULT_HYPOTHESIS,
          experimentLogs: DEFAULT_EXPERIMENT_LOGS,
          expPhotoName: 'https://drive.google.com/file/d/1contoh-foto-eksperimen/view',
          analysis3RConclusion: DEFAULT_ANALYSIS,
          solutions3R: DEFAULT_SOLUTIONS,
          studentProduct: DEFAULT_PRODUCT,
          peerProjects: PEER_PROJECTS,
          quizAnswers: {},
          quizSubmitted: false,
          reflectionText: DEFAULT_REFLECTION,
          teacherGuidance: DEFAULT_GUIDANCE,
          teacherGrades: DEFAULT_GRADES,
        });
      },

      showToast: (message) => {
        set({ toastMessage: message });
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toastMessage: null }), 3500);
      },

      // ===== Identitas & orientasi =====
      updateStudentProfile: (patch) =>
        set((state) => ({ studentProfile: { ...state.studentProfile, ...patch } })),

      setInitialResponse: (value) => set({ initialResponse: value }),

      // ===== Drag & drop klasifikasi sampah =====
      setSelectedTouchItem: (itemId) => set({ selectedTouchItem: itemId }),

      assignItemToCategory: (itemId, target) =>
        set((state) => ({
          itemPlacements: { ...state.itemPlacements, [itemId]: target },
          selectedTouchItem: null,
          dragCheckResult: null,
        })),

      handleZoneClick: (target) => {
        const { selectedTouchItem } = get();
        if (!selectedTouchItem) return;
        get().assignItemToCategory(selectedTouchItem, target);
      },

      checkDragAndDropAnswer: () => {
        const { itemPlacements, maxUnlockedStep, showToast } = get();

        const unassigned = WASTE_ITEMS.filter(
          (item) => itemPlacements[item.id] === 'unassigned',
        );

        if (unassigned.length > 0) {
          set({
            dragCheckResult: {
              isCorrect: false,
              wrongItems: [],
              message: `Masih ada ${unassigned.length} item sampah yang belum dikelompokkan. Silakan pindahkan semua item ke kategori yang sesuai terlebih dahulu.`,
            },
          });
          return;
        }

        const wrongItems = WASTE_ITEMS.filter(
          (item) => itemPlacements[item.id] !== item.category,
        );

        if (wrongItems.length === 0) {
          set({
            dragCheckResult: {
              isCorrect: true,
              wrongItems: [],
              message:
                'Jawaban Benar (Ya)! Seluruh jenis sampah berhasil diklasifikasikan dengan tepat. Informasi karakteristik sampah dan dampak lingkungan (ESD) kini terbuka.',
            },
            maxUnlockedStep: Math.max(maxUnlockedStep, 5),
          });
          showToast('Selamat! Klasifikasi sampah 100% tepat.');
          return;
        }

        set({
          dragCheckResult: {
            isCorrect: false,
            wrongItems,
            message: `Jawaban Belum Tepat (Tidak): Terdapat ${wrongItems.length} item yang masih keliru penempatannya. Perhatikan petunjuk perbaikan di bawah ini lalu pindahkan kembali item yang salah!`,
          },
        });
      },

      resetDragAndDrop: () =>
        set({
          itemPlacements: INITIAL_PLACEMENTS,
          dragCheckResult: null,
          selectedTouchItem: null,
        }),

      // ===== LKPD observasi =====
      joinGroup: () => {
        const { studentProfile, showToast } = get();
        set({ joinedGroup: true });
        showToast(`Tergabung dalam ${studentProfile.groupName}`);
      },

      addObservationRow: (row) => {
        set((state) => ({
          observationRows: [
            ...state.observationRows,
            {
              ...row,
              id: Date.now(),
              location: row.location || 'Lingkungan Sekolah',
              source: row.source || 'Aktivitas harian',
            },
          ],
        }));
        get().showToast('Data temuan observasi ditambahkan ke LKPD Digital.');
      },

      removeObservationRow: (id) =>
        set((state) => ({
          observationRows: state.observationRows.filter((row) => row.id !== id),
        })),

      setObsPhotoName: (name) => set({ obsPhotoName: name }),

      // ===== Masalah & hipotesis =====
      setProblemStatement: (value) => set({ problemStatement: value }),

      setHypothesis: (value) => set({ hypothesis: value }),

      // ===== Eksperimen =====
      addExperimentLog: (log) => {
        set((state) => ({
          experimentLogs: [
            ...state.experimentLogs,
            {
              ...log,
              id: Date.now(),
              plasticCond: log.plasticCond || 'Tidak ada perubahan signifikan.',
              notes: log.notes || 'Diamati pada kondisi kelembapan normal.',
            },
          ],
        }));
        get().showToast('Catatan pengamatan eksperimen ditambahkan.');
      },

      removeExperimentLog: (id) =>
        set((state) => ({
          experimentLogs: state.experimentLogs.filter((log) => log.id !== id),
        })),

      setExpPhotoName: (name) => set({ expPhotoName: name }),

      setAnalysis3RConclusion: (value) => set({ analysis3RConclusion: value }),

      // ===== Solusi 3R & produk =====
      updateSolutionCell: (principle, field, value) =>
        set((state) => ({
          solutions3R: {
            ...state.solutions3R,
            [principle]: { ...state.solutions3R[principle], [field]: value },
          },
        })),

      updateStudentProduct: (patch) =>
        set((state) => ({ studentProduct: { ...state.studentProduct, ...patch } })),

      // ===== Presentasi & galeri =====
      addOwnComment: (text) => {
        const clean = text.trim();
        if (!clean) return;
        set((state) => ({
          studentProduct: {
            ...state.studentProduct,
            comments: [
              ...state.studentProduct.comments,
              { author: `${state.studentProfile.name} (Penulis)`, text: clean },
            ],
          },
        }));
        get().showToast('Tanggapan ditambahkan pada diskusi presentasi.');
      },

      addPeerComment: (peerId, text) => {
        const clean = text.trim();
        if (!clean) return;
        set((state) => ({
          peerProjects: state.peerProjects.map((peer) =>
            peer.id === peerId
              ? {
                  ...peer,
                  comments: [
                    ...peer.comments,
                    { author: state.studentProfile.name, text: clean },
                  ],
                }
              : peer,
          ),
        }));
        get().showToast('Komentar/pertanyaan terkirim ke kelompok teman.');
      },

      likePeerProject: (peerId) =>
        set((state) => ({
          peerProjects: state.peerProjects.map((peer) =>
            peer.id === peerId ? { ...peer, likes: peer.likes + 1 } : peer,
          ),
        })),

      // ===== Evaluasi =====
      setQuizAnswer: (questionId, optionIndex) => {
        if (get().quizSubmitted) return;
        set((state) => ({
          quizAnswers: { ...state.quizAnswers, [questionId]: optionIndex },
        }));
      },

      submitQuiz: () => {
        const { quizAnswers } = get();
        if (Object.keys(quizAnswers).length < QUIZ_QUESTIONS.length) {
          get().showToast('Silakan jawab seluruh pertanyaan kuis sebelum melihat hasil akhir.');
          return;
        }
        set({ quizSubmitted: true });
        get().showToast('Evaluasi & refleksi selesai! Rapor hasil akhir telah diterbitkan.');
      },

      setReflectionText: (value) => set({ reflectionText: value }),

      // ===== Panel guru =====
      setTeacherGuidance: (value) => set({ teacherGuidance: value }),

      updateTeacherGrades: (patch) =>
        set((state) => ({ teacherGrades: { ...state.teacherGrades, ...patch } })),
    }),

    {
      name: 'e-modul-ipa-esd',
      version: 1,
      partialize: (state) => selectPersistableState(state) as unknown as ModuleState,
    },
  ),
);

/** Bagian state yang boleh dipersistensi (tanpa toast/transien & tanpa fungsi). */
export function selectPersistableState(state: ModuleState): Record<string, unknown> {
  const { toastMessage, selectedTouchItem, ...rest } = state;
  void toastMessage;
  void selectedTouchItem;

  const plain: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (typeof value !== 'function') plain[key] = value;
  }
  return plain;
}

const MERGEABLE_KEYS: (keyof ModuleState)[] = [
  'currentStep',
  'maxUnlockedStep',
  'studentProfile',
  'initialResponse',
  'itemPlacements',
  'dragCheckResult',
  'joinedGroup',
  'observationRows',
  'obsPhotoName',
  'problemStatement',
  'hypothesis',
  'experimentLogs',
  'expPhotoName',
  'analysis3RConclusion',
  'solutions3R',
  'studentProduct',
  'peerProjects',
  'quizAnswers',
  'quizSubmitted',
  'reflectionText',
];

/**
 * Terapkan state dari server. Progres lokal yang lebih maju tidak ditimpa,
 * sehingga siswa tidak kehilangan capaian saat login di perangkat lain.
 */
export function mergeRemoteState(remote: Record<string, unknown> | null): boolean {
  if (!remote) return false;

  const current = useModuleStore.getState();
  const remoteMax = typeof remote.maxUnlockedStep === 'number' ? remote.maxUnlockedStep : 0;
  const remoteStep = typeof remote.currentStep === 'number' ? remote.currentStep : 0;

  if (remoteMax < current.maxUnlockedStep) return false;

  const patch: Record<string, unknown> = {};
  for (const key of MERGEABLE_KEYS) {
    if (remote[key] !== undefined && remote[key] !== null) patch[key as string] = remote[key];
  }
  if (remoteMax > current.maxUnlockedStep) {
    patch.maxUnlockedStep = remoteMax;
    patch.currentStep = Math.max(1, Math.min(remoteStep || remoteMax, remoteMax));
  }

  useModuleStore.setState(patch as Partial<ModuleState>);
  return true;
}

/** Salinan state modul saat ini (dipakai untuk kembali dari Mode Cek Modul). */
export function snapshotModuleState(): Record<string, unknown> {
  return selectPersistableState(useModuleStore.getState());
}

/** Kembalikan state modul ke snapshot sebelumnya. */
export function restoreModuleSnapshot(snapshot: Record<string, unknown> | null): void {
  if (!snapshot) return;
  // `role` mengikuti peran yang sedang login, bukan bagian dari data siswa.
  const { role: _role, ...rest } = snapshot;
  void _role;
  useModuleStore.setState({
    ...rest,
    role: useModuleStore.getState().role,
  } as Partial<ModuleState>);
}

/**
 * Mode Cek Modul (guru & super admin): tampilkan isi modul milik siswa tertentu.
 *
 * Berbeda dengan `mergeRemoteState`, di sini state lokal sengaja ditimpa agar guru
 * benar-benar melihat pekerjaan siswa yang dipilih. Seluruh tahap dibuka supaya
 * guru bisa menelusuri modul dari awal hingga akhir tanpa terhalang kunci tahap.
 */
export function applyReviewState(
  remote: Record<string, unknown> | null,
  profile: Partial<StudentProfile>,
): void {
  const remoteProfile = (remote?.studentProfile as Partial<StudentProfile> | undefined) ?? {};

  const patch: Record<string, unknown> = {
    currentStep: 1,
    maxUnlockedStep: TOTAL_STEPS,
    studentProfile: { ...DEFAULT_PROFILE, ...remoteProfile, ...profile },
  };

  if (remote) {
    for (const key of MERGEABLE_KEYS) {
      if (remote[key] !== undefined && remote[key] !== null) patch[key] = remote[key];
    }
    // Kunci tahap tetap dibuka penuh agar guru dapat memeriksa semua tahap.
    patch.currentStep = 1;
    patch.maxUnlockedStep = TOTAL_STEPS;
  }

  useModuleStore.setState(patch as Partial<ModuleState>);
}






