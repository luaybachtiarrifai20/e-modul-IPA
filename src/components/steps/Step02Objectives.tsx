import { Award, BookOpen, FlaskConical } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { KPS_LIST } from '../../lib/data/kps';
import { SectionCard, StepBadge, StepHeader } from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';

const TUJUAN = [
  'Mengklasifikasikan jenis sampah (Organik, Anorganik, dan B3) berdasarkan sifat dan karakteristik bahannya secara tepat.',
  'Menganalisis dampak timbulan sampah terhadap keseimbangan lingkungan, sosial, dan ekonomi (ESD).',
  'Melakukan penyelidikan sederhana mengenai perbedaan laju penguraian sampah organik dan anorganik melalui langkah ilmiah.',
  'Merancang solusi pengelolaan sampah berbasis 3R + ESD serta mengomunikasikan produk kreatif secara kolaboratif.',
];

const PETUNJUK = [
  'Ikuti setiap langkah pembelajaran secara berurutan mulai dari Orientasi Masalah hingga Evaluasi Akhir.',
  'Perhatikan panel Komponen ESD & 12 Indikator KPS di sisi kanan untuk mengetahui keterampilan sains yang sedang dilatih.',
  'Pada aktivitas Drag & Drop, sistem akan mengecek jawaban secara otomatis sebelum membuka tahap observasi kelompok.',
  'Diskusikan setiap temuan LKPD bersama kelompok dan pantau arahan dari Guru.',
];

export function Step02Objectives() {
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="Tahap Persiapan Belajar"
          badgeClassName="text-teal-700 bg-teal-50 border-teal-200"
          title="Tujuan, Petunjuk & Kompetensi Pembelajaran"
          description="Baca dengan saksama panduan berikut agar proses penyelidikan IPA dan proyek pengelolaan sampah berjalan optimal."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
              <Award className="w-5 h-5 text-emerald-600" aria-hidden="true" />
              <h3>Tujuan Pembelajaran</h3>
            </div>
            <ol className="text-xs sm:text-sm text-slate-700 space-y-2 list-decimal pl-4 leading-relaxed">
              {TUJUAN.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
              <BookOpen className="w-5 h-5 text-teal-600" aria-hidden="true" />
              <h3>Petunjuk Penggunaan E-Modul</h3>
            </div>
            <ul className="text-xs sm:text-sm text-slate-700 space-y-2.5 leading-relaxed">
              {PETUNJUK.map((item, index) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-teal-600 text-white text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-5">
          <h3 className="font-bold text-sm text-indigo-950 mb-2 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Kompetensi Keterampilan Proses Sains (KPS) yang Dicapai</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {KPS_LIST.map((kps) => (
              <span
                key={kps.id}
                className="text-xs bg-white border border-indigo-200 text-indigo-900 px-3 py-1 rounded-full font-medium"
              >
                {kps.id}. {kps.name}
              </span>
            ))}
          </div>
        </div>

        <StepFooter
          onPrev={() => goToStep(1)}
          prevLabel="Kembali"
          onNext={() => completeAndNext(3)}
          nextLabel="Mulai Pembelajaran"
        />
      </SectionCard>

      <SectionCard className="bg-amber-50/60 border-amber-200">
        <div className="flex items-start gap-3">
          <StepBadge className="text-amber-800 bg-amber-100 border-amber-300 shrink-0">
            Catatan
          </StepBadge>
          <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
            Seluruh isian pada modul ini tersimpan otomatis di perangkat Anda (localStorage),
            sehingga aman jika halaman di-refresh. Gunakan tombol reset di header bila ingin
            memulai dari awal.
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
