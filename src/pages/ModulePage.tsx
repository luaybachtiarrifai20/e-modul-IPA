import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { GuruReviewBar } from '../components/guru/GuruReviewBar';
import type { ReviewModeInfo } from '../components/guru/GuruReviewBar';
import { ModuleReadOnlyProvider } from '../components/layout/ModuleReadOnlyContext';
import { StepSidebar } from '../components/layout/StepSidebar';
import { EsdKpsPanel } from '../components/layout/EsdKpsPanel';
import { Toast } from '../components/layout/Toast';
import { Step01Welcome } from '../components/steps/Step01Welcome';
import { Step02Objectives } from '../components/steps/Step02Objectives';
import { Step03ProblemOrientation } from '../components/steps/Step03ProblemOrientation';
import { Step04DragDrop } from '../components/steps/Step04DragDrop';
import { Step05Observation } from '../components/steps/Step05Observation';
import { Step06ProblemHypothesis } from '../components/steps/Step06ProblemHypothesis';
import { Step07Experiment } from '../components/steps/Step07Experiment';
import { Step08Solutions } from '../components/steps/Step08Solutions';
import { Step09Presentation } from '../components/steps/Step09Presentation';
import { Step10Evaluation } from '../components/steps/Step10Evaluation';
import {
  mergeRemoteState,
  selectPersistableState,
  useModuleStore,
} from '../store/useModuleStore';
import { useAuthStore } from '../store/useAuthStore';
import { api, getToken } from '../lib/api';
import { TOTAL_STEPS } from '../lib/data/learning-steps';
import type { ModuleStateResponse, MyGradesResponse } from '../lib/apiTypes';

const STEP_COMPONENTS: Record<number, () => JSX.Element> = {
  1: Step01Welcome,
  2: Step02Objectives,
  3: Step03ProblemOrientation,
  4: Step04DragDrop,
  5: Step05Observation,
  6: Step06ProblemHypothesis,
  7: Step07Experiment,
  8: Step08Solutions,
  9: Step09Presentation,
  10: Step10Evaluation,
};

const SYNC_DEBOUNCE_MS = 1200;

export function ModulePage() {
  const user = useAuthStore((s) => s.user);
  const currentStep = useModuleStore((s) => s.currentStep);
  const goToStep = useModuleStore((s) => s.goToStep);
  const setRole = useModuleStore((s) => s.setRole);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const isStudent = user?.role === 'siswa';
  // Guru & super admin hanya boleh membaca isi modul (termasuk saat pratinjau).
  const readOnly = !isStudent;

  const [review, setReview] = useState<ReviewModeInfo>({ active: false, studentName: null });
  const contentRef = useRef<HTMLDivElement | null>(null);
  const updateTeacherGrades = useModuleStore((s) => s.updateTeacherGrades);
  const setTeacherGuidance = useModuleStore((s) => s.setTeacherGuidance);

  // Panel ESD/KPS mengikuti peran yang sedang memakai modul.
  useEffect(() => {
    setRole(isStudent ? 'siswa' : 'guru');
  }, [isStudent, setRole]);

  // Semua kontrol edit sudah dinonaktifkan/disembunyikan di tiap tahap saat guru
  // melihat modul. Penanda berikut menjaga semantik baca-saja tanpa menghalangi
  // guru menyeleksi teks atau mencetak rapor siswa.
  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;
    if (readOnly) {
      element.setAttribute('aria-readonly', 'true');
      element.setAttribute('data-readonly', 'true');
    } else {
      element.removeAttribute('aria-readonly');
      element.removeAttribute('data-readonly');
    }
  }, [readOnly]);

  // Nilai rubrik & arahan bimbingan dari server agar rapor siswa menampilkan
  // penilaian guru yang sebenarnya (bukan nilai contoh di perangkat).
  useEffect(() => {
    if (!isStudent) return;
    let cancelled = false;

    api
      .get<MyGradesResponse>('/me/grades')
      .then((response) => {
        if (cancelled) return;
        updateTeacherGrades({
          ...response.grades,
          appreciationNote: response.appreciationNote,
        });
        setTeacherGuidance(response.guidance);
      })
      .catch(() => {
        /* offline: pakai nilai yang tersimpan di perangkat */
      });

    return () => {
      cancelled = true;
    };
  }, [isStudent, updateTeacherGrades, setTeacherGuidance]);

  // Sinkronisasi progres ke backend (khusus akun siswa).
  useEffect(() => {
    const token = getToken();
    if (!token || !isStudent) return;

    let cancelled = false;
    let timer: number | undefined;

    api
      .get<ModuleStateResponse>('/module-state')
      .then((response) => {
        if (!cancelled) mergeRemoteState(response.state);
      })
      .catch(() => {
        /* offline / sesi habis: tetap pakai cache lokal */
      });

    const unsubscribe = useModuleStore.subscribe(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        api
          .put('/module-state', { state: selectPersistableState(useModuleStore.getState()) })
          .catch(() => {
            /* gagal simpan sementara: data tetap aman di localStorage */
          });
      }, SYNC_DEBOUNCE_MS);
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [isStudent]);

  // Deep link: #tahap-4 langsung membuka tahap tersebut.
  useEffect(() => {
    const match = window.location.hash.match(/^#tahap-(\d+)$/);
    if (!match) return;
    const stepId = Number(match[1]);
    if (stepId >= 1 && stepId <= TOTAL_STEPS) goToStep(stepId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const hash = `#tahap-${currentStep}`;
    if (window.location.hash !== hash) {
      // Pertahankan query string (?cek=<id>) saat memperbarui hash tahap.
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${hash}`,
      );
    }
    setMobileMenuOpen(false);
  }, [currentStep]);

  const CurrentStepComponent = STEP_COMPONENTS[currentStep] ?? Step01Welcome;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex flex-col font-sans">
      <Toast />

      <AppHeader
        mobileMenuOpen={mobileMenuOpen}
        onToggleMenu={() => setMobileMenuOpen((open) => !open)}
        mobilePanelOpen={mobilePanelOpen}
        onTogglePanel={() => setMobilePanelOpen((open) => !open)}
        showStepControls
      />

      {!isStudent && user ? <GuruReviewBar role={user.role} onModeChange={setReview} /> : null}

      <ModuleReadOnlyProvider readOnly={readOnly}>
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <StepSidebar
            className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:block lg:col-span-3 lg:sticky lg:top-22`}
          />

          <main className="lg:col-span-9 xl:col-span-6 space-y-5">
            {readOnly && !review.active ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[11px] sm:text-xs font-semibold text-amber-900 print:hidden">
                Mode Pratinjau baca-saja — Guru hanya dapat melihat isi modul. Pilih siswa pada
                bilah <strong>Mode Guru</strong> di atas untuk menampilkan jawaban siswa tertentu.
              </div>
            ) : null}

            {review.active ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[11px] sm:text-xs font-semibold text-amber-900 print:hidden">
                Mode Cek Modul aktif — menampilkan pekerjaan {review.studentName ?? 'siswa'} dalam
                mode baca-saja. Gunakan panel tahapan di kiri untuk berpindah tahap, lalu pilih
                “Selesai Cek” pada bilah di atas untuk kembali.
              </div>
            ) : null}

            <div ref={contentRef}>
              <CurrentStepComponent />
            </div>
          </main>

          <aside className="hidden xl:block xl:col-span-3 sticky top-22 print:hidden">
            <EsdKpsPanel />
          </aside>
        </div>
      </ModuleReadOnlyProvider>

      {mobilePanelOpen ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex justify-end xl:hidden">
          <div className="w-full max-w-md bg-slate-100 h-full overflow-y-auto p-5 space-y-4 shadow-2xl scrollbar-slim">
            <div className="flex items-center justify-between bg-white p-3.5 rounded-2xl border border-slate-200">
              <span className="font-bold text-sm text-slate-800">
                Integrasi ESD &amp; 12 Indikator KPS
              </span>
              <button
                type="button"
                onClick={() => setMobilePanelOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                aria-label="Tutup panel ESD & KPS"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <EsdKpsPanel />
          </div>
        </div>
      ) : null}

      <footer className="border-t border-slate-200 bg-white print:hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            E-Modul IPA Berbasis ESD • Pengelolaan Sampah &amp; Keterampilan Proses Sains
          </span>
          <span>Progres tersimpan otomatis di perangkat dan server sekolah.</span>
        </div>
      </footer>
    </div>
  );

}
