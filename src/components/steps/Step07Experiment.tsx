import { useState } from 'react';
import { FlaskConical, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import {
  FieldLabel,
  SectionCard,
  StepHeader,
  TextArea,
  TextInput,
} from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';
import type { NewExperimentLog } from '../../types';

const EMPTY_LOG: NewExperimentLog = {
  day: '',
  organicCond: '',
  plasticCond: '',
  notes: '',
};

export function Step07Experiment() {
  const experimentLogs = useModuleStore((s) => s.experimentLogs);
  const expPhotoName = useModuleStore((s) => s.expPhotoName);
  const analysis3RConclusion = useModuleStore((s) => s.analysis3RConclusion);
  const addExperimentLog = useModuleStore((s) => s.addExperimentLog);
  const removeExperimentLog = useModuleStore((s) => s.removeExperimentLog);
  const setExpPhotoName = useModuleStore((s) => s.setExpPhotoName);
  const setAnalysis3RConclusion = useModuleStore((s) => s.setAnalysis3RConclusion);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);

  const readOnly = useModuleReadOnly();
  const [newLog, setNewLog] = useState<NewExperimentLog>(EMPTY_LOG);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLog.day.trim() || !newLog.organicCond.trim()) {
      showToast('Isi waktu pengamatan dan kondisi sampel terlebih dahulu.');
      return;
    }
    addExperimentLog(newLog);
    setNewLog(EMPTY_LOG);
  };

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="KPS 6, 7, 8 & 9: Eksperimen, Analisis Data & Kesimpulan"
          badgeClassName="text-teal-700 bg-teal-50 border-teal-200"
          title="Penyelidikan Penguraian Sampah & Analisis Berbasis 3R + ESD"
        />

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-2 text-xs sm:text-sm text-slate-700">
          <h3 className="font-bold text-emerald-950 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Prosedur Singkat Eksperimen Penguraian Sampah:</span>
          </h3>
          <p className="leading-relaxed">
            Siapkan dua wadah berisi tanah kebun lembap. Tanam <strong>Sampel A</strong> (potongan
            sisa sayuran/kulit pisang) pada wadah pertama dan <strong>Sampel B</strong> (potongan
            kantong plastik) pada wadah kedua. Amati perubahan fisik (warna, tekstur, bau,
            penyusutan) secara berkala dan catat pada tabel pengamatan di bawah ini.
          </p>
        </div>

        {readOnly ? null : (
          <form
            onSubmit={handleSubmit}
            className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
          >
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              + Tambah Catatan Pengamatan Berkala
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <TextInput
                type="text"
                placeholder="Waktu (mis: Hari ke-21)"
                aria-label="Waktu pengamatan"
                value={newLog.day}
                onChange={(e) => setNewLog({ ...newLog, day: e.target.value })}
              />
              <TextInput
                type="text"
                placeholder="Kondisi Sampah Organik"
                aria-label="Kondisi sampah organik"
                value={newLog.organicCond}
                onChange={(e) => setNewLog({ ...newLog, organicCond: e.target.value })}
              />
              <TextInput
                type="text"
                placeholder="Kondisi Sampah Plastik"
                aria-label="Kondisi sampah plastik"
                value={newLog.plasticCond}
                onChange={(e) => setNewLog({ ...newLog, plasticCond: e.target.value })}
              />
              <TextInput
                type="text"
                placeholder="Keterangan tambahan"
                aria-label="Keterangan tambahan"
                value={newLog.notes}
                onChange={(e) => setNewLog({ ...newLog, notes: e.target.value })}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-2xl border border-slate-200 scrollbar-slim">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <th className="p-3 font-bold">Waktu</th>
                <th className="p-3 font-bold">Sampel A (Organik)</th>
                <th className="p-3 font-bold">Sampel B (Plastik/Anorganik)</th>
                <th className="p-3 font-bold">Catatan Pengamatan</th>
                {readOnly ? null : <th className="p-3 font-bold text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {experimentLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="p-3 font-bold text-teal-800 whitespace-nowrap">{log.day}</td>
                  <td className="p-3 text-slate-700">{log.organicCond}</td>
                  <td className="p-3 text-slate-700">{log.plasticCond}</td>
                  <td className="p-3 text-slate-500">{log.notes}</td>
                  {readOnly ? null : (
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeExperimentLog(log.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Hapus catatan"
                        aria-label={`Hapus catatan ${log.day}`}
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {experimentLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={readOnly ? 4 : 5}
                    className="p-6 text-center text-slate-400"
                  >
                    {readOnly
                      ? 'Siswa belum menambahkan catatan pengamatan.'
                      : 'Belum ada catatan pengamatan. Tambahkan melalui formulir di atas.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
          <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <ImageIcon className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Dokumentasi Foto Eksperimen</span>
          </h4>
          {readOnly ? (
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
              <span className="text-xs text-slate-700 truncate">
                {expPhotoName || 'Siswa belum melampirkan dokumentasi eksperimen.'}
              </span>
            </div>
          ) : (
            <>
              <FieldLabel htmlFor="exp-photo" className="sr-only">
                Unggah dokumentasi foto eksperimen
              </FieldLabel>
              <label
                htmlFor="exp-photo"
                className="flex items-center justify-between gap-2 bg-white border border-dashed border-slate-300 rounded-xl px-3.5 py-2.5 cursor-pointer hover:border-teal-500"
              >
                <span className="text-xs text-slate-700 truncate">{expPhotoName}</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg shrink-0">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unggah</span>
                </span>
                <input
                  id="exp-photo"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setExpPhotoName(file.name);
                      showToast('Dokumentasi eksperimen diperbarui.');
                    }
                  }}
                />
              </label>
            </>
          )}
        </div>

        <div className="space-y-2">
          <FieldLabel htmlFor="analysis-3r" className="text-sm">
            Analisis Data &amp; Kesimpulan Berbasis Prinsip 3R dan ESD:
          </FieldLabel>
          <p className="text-xs text-slate-500">
            Pertanyaan analisis: Mengapa laju penguraian kedua sampel berbeda jauh, dan bagaimana
            implikasinya terhadap pengelolaan sampah berbasis 3R &amp; ESD?
          </p>
          <TextArea
            id="analysis-3r"
            rows={4}
            value={analysis3RConclusion}
            readOnly={readOnly}
            onChange={(e) => setAnalysis3RConclusion(e.target.value)}
          />
        </div>

        <StepFooter
          onPrev={() => goToStep(6)}
          onNext={() => {
            showToast('Data eksperimen & hasil analisis 3R tersimpan!');
            completeAndNext(8);
          }}
          nextLabel="Simpan Analisis & Lanjut"
        />

      </SectionCard>
    </div>
  );
}
