import { CircleHelp, Lightbulb } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { FieldLabel, SectionCard, StepHeader, TextArea } from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';

export function Step06ProblemHypothesis() {
  const problemStatement = useModuleStore((s) => s.problemStatement);
  const hypothesis = useModuleStore((s) => s.hypothesis);
  const setProblemStatement = useModuleStore((s) => s.setProblemStatement);
  const setHypothesis = useModuleStore((s) => s.setHypothesis);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);
  const readOnly = useModuleReadOnly();

  const handleNext = () => {
    if (!problemStatement.trim() || !hypothesis.trim()) {
      showToast('Lengkapi rumusan masalah dan hipotesis terlebih dahulu.');
      return;
    }
    showToast('Rumusan masalah & hipotesis berhasil disimpan!');
    completeAndNext(7);
  };

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="KPS 4 & 5: Merumuskan Masalah & Membuat Hipotesis"
          badgeClassName="text-indigo-700 bg-indigo-50 border-indigo-200"
          title="Penyusunan Rumusan Masalah & Hipotesis Ilmiah"
          description="Berdasarkan data hasil observasi lapangan pada langkah sebelumnya, susunlah pertanyaan ilmiah dan dugaan sementara yang dapat diuji melalui eksperimen."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
              <CircleHelp className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <span>Panduan Rumusan Masalah</span>
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Gunakan kalimat tanya ilmiah (<em>Bagaimana pengaruh...</em> atau{' '}
              <em>Apakah terdapat perbedaan...</em>) yang menghubungkan variabel bebas (jenis
              sampah) dengan variabel terikat (kecepatan penguraian).
            </p>
          </div>

          <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 text-purple-600" aria-hidden="true" />
              <span>Panduan Membuat Hipotesis</span>
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Tuliskan jawaban sementara (prediksi logis) atas rumusan masalah berdasarkan
              pengetahuan awal mengenai sifat bahan organik dan anorganik.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="problem-statement">1. Rumusan Masalah Kelompok:</FieldLabel>
            <TextArea
              id="problem-statement"
              rows={3}
              value={problemStatement}
              readOnly={readOnly}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="Tuliskan rumusan masalah berdasarkan hasil observasi..."
            />
          </div>

          <div>
            <FieldLabel htmlFor="hypothesis">2. Hipotesis (Dugaan Sementara):</FieldLabel>
            <TextArea
              id="hypothesis"
              rows={3}
              value={hypothesis}
              readOnly={readOnly}
              onChange={(e) => setHypothesis(e.target.value)}
              placeholder="Tuliskan hipotesis yang akan diuji pada tahap eksperimen..."
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <h4 className="text-xs font-bold text-slate-800 mb-2">
            Variabel Penyelidikan (Pengingat)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-white rounded-xl p-3 border border-slate-200">
              <span className="block font-bold text-emerald-800 mb-0.5">Variabel Bebas</span>
              <span className="text-slate-600">Jenis sampah (organik vs anorganik)</span>
            </div>
            <div className="bg-white rounded-xl p-3 border border-slate-200">
              <span className="block font-bold text-teal-800 mb-0.5">Variabel Terikat</span>
              <span className="text-slate-600">Kecepatan penguraian (warna, tekstur, massa)</span>
            </div>
            <div className="bg-white rounded-xl p-3 border border-slate-200">
              <span className="block font-bold text-indigo-800 mb-0.5">
                Variabel Kontrol
              </span>
              <span className="text-slate-600">Jenis tanah, kedalaman, kelembapan, waktu</span>
            </div>
          </div>
        </div>

        <StepFooter
          onPrev={() => goToStep(5)}
          onNext={handleNext}
          nextLabel="Simpan & Lanjut ke Eksperimen"
        />
      </SectionCard>
    </div>
  );
}
