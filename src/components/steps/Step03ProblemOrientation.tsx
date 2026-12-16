import { CircleHelp, Eye, MessageSquare } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { PollutionIllustration } from '../illustrations/PollutionIllustration';
import { FieldLabel, SectionCard, StepBadge, StepHeader, TextArea } from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';

export function Step03ProblemOrientation() {
  const initialResponse = useModuleStore((s) => s.initialResponse);
  const setInitialResponse = useModuleStore((s) => s.setInitialResponse);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);
  const readOnly = useModuleReadOnly();

  const handleNext = () => {
    if (initialResponse.trim().length < 15) {
      showToast('Tuliskan tanggapan awal minimal 15 karakter sebelum melanjutkan.');
      return;
    }
    completeAndNext(4);
  };

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="Fase 1: Orientasi Masalah"
          title="Fenomena Permasalahan Sampah di Sekitar Kita"
          right={
            <div className="flex gap-1.5">
              <span className="text-xs bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-lg font-medium">
                KPS 1: Mengamati
              </span>
              <span className="text-xs bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-lg font-medium">
                KPS 3: Menafsirkan
              </span>
            </div>
          }
        />

        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-orange-50 to-slate-100 p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-center">
            <div className="lg:col-span-2 bg-white rounded-2xl p-4 border border-amber-200/80 shadow-2xs flex flex-col items-center">
              <PollutionIllustration />
              <span className="text-[11px] text-slate-500 mt-2 text-center">
                Ilustrasi: Sampah organik, plastik, dan baterai tercampur menyumbat saluran air.
              </span>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-amber-800 font-bold text-xs uppercase tracking-wider">
                <Eye className="w-4 h-4" aria-hidden="true" />
                <span>Studi Kasus Lingkungan Sekolah &amp; Sekitar</span>
              </div>
              <h3 className="font-bold text-slate-900 text-base sm:text-lg">
                &ldquo;Mengapa Sampah yang Tercampur Menimbulkan Masalah Berlapis?&rdquo;
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Setiap hari, aktivitas kantin sekolah dan rumah tangga menghasilkan ratusan
                kilogram sampah. Ketika sisa makanan, plastik kemasan, dan baterai bekas dibuang
                dalam satu wadah tanpa pemilahan, air lindi beracun meresap ke tanah, selokan
                tersumbat, dan bahan yang sebenarnya bernilai ekonomi terbuang sia-sia.
              </p>
              <div className="bg-white/90 border border-amber-300 rounded-xl p-3.5 space-y-1.5">
                <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <CircleHelp className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  <span>Pertanyaan Pemantik:</span>
                </p>
                <ul className="text-xs text-slate-700 list-disc pl-4 space-y-1">
                  <li>Apa dampak langsung dan jangka panjang jika tumpukan sampah tersebut dibiarkan?</li>
                  <li>Bagaimana kaitannya dengan kesehatan masyarakat dan nilai ekonomi sampah?</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <FieldLabel htmlFor="initial-response" className="flex items-center gap-2 text-sm">
            <MessageSquare className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Tanggapan Awal Kamu Terhadap Permasalahan di Atas:</span>
          </FieldLabel>
          <TextArea
            id="initial-response"
            rows={4}
            value={initialResponse}
            readOnly={readOnly}
            onChange={(e) => setInitialResponse(e.target.value)}
            placeholder="Tuliskan hasil pengamatan dan tanggapan awalmu mengenai dampak sampah tercampur..."
          />
          <p className="text-[11px] text-slate-500">
            {initialResponse.trim().length} karakter (minimal 15 karakter).
          </p>
        </div>

        <StepFooter
          onPrev={() => goToStep(2)}
          onNext={handleNext}
          nextLabel="Lanjut ke Aktivitas Drag & Drop"
        />
      </SectionCard>

      <SectionCard className="bg-sky-50/70 border-sky-200">
        <div className="flex items-start gap-3">
          <StepBadge className="text-sky-900 bg-sky-100 border-sky-300 shrink-0">
            KPS 1 &amp; 3
          </StepBadge>
          <p className="text-xs sm:text-sm text-sky-900 leading-relaxed">
            Saat mengamati fenomena dan menafsirkan dampaknya, kamu sedang melatih keterampilan
            proses sains <strong>Mengamati</strong> dan <strong>Menafsirkan</strong>.
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
