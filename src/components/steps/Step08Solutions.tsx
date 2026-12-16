import { FileText, Sparkles, Upload } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { FieldLabel, SectionCard, Select, StepHeader, TextInput } from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';
import type { SolutionKey } from '../../types';

const R_LIST: { key: SolutionKey; label: string; badge: string }[] = [
  { key: 'reduce', label: 'Reduce (Mengurangi)', badge: 'bg-emerald-100 text-emerald-800' },
  { key: 'reuse', label: 'Reuse (Guna Ulang)', badge: 'bg-teal-100 text-teal-800' },
  { key: 'recycle', label: 'Recycle (Daur Ulang)', badge: 'bg-amber-100 text-amber-800' },
];

const PRODUCT_TYPES = [
  'Poster Edukasi',
  'Infografis & Prototipe Produk',
  'Video Kampanye Lingkungan',
  'Slogan & Rancangan Daur Ulang',
];

export function Step08Solutions() {
  const solutions3R = useModuleStore((s) => s.solutions3R);
  const studentProduct = useModuleStore((s) => s.studentProduct);
  const updateSolutionCell = useModuleStore((s) => s.updateSolutionCell);
  const updateStudentProduct = useModuleStore((s) => s.updateStudentProduct);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);
  const readOnly = useModuleReadOnly();

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="KPS 11 & 12: Memecahkan Masalah & Menerapkan Konsep"
          title="Tabel Solusi 3R + Aspek ESD & Pengembangan Produk Kreatif"
        />

        <div className="overflow-x-auto rounded-2xl border border-slate-200 scrollbar-slim">
          <table className="w-full min-w-[820px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <th className="p-3 font-bold w-36">Prinsip 3R</th>
                <th className="p-3 font-bold">Rencana Aksi Nyata</th>
                <th className="p-3 font-bold text-emerald-800">Aspek Lingkungan</th>
                <th className="p-3 font-bold text-indigo-800">Aspek Sosial</th>
                <th className="p-3 font-bold text-amber-800">Aspek Ekonomi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {R_LIST.map((principle) => (
                <tr key={principle.key} className="align-top">
                  <td className="p-2">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg font-bold ${principle.badge}`}
                    >
                      {principle.label}
                    </span>
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={3}
                      aria-label={`Rencana aksi ${principle.label}`}
                      value={solutions3R[principle.key].action}
                      readOnly={readOnly}
                      onChange={(e) =>
                        updateSolutionCell(principle.key, 'action', e.target.value)
                      }
                      className="w-full p-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={3}
                      aria-label={`Aspek lingkungan ${principle.label}`}
                      value={solutions3R[principle.key].lingkungan}
                      readOnly={readOnly}
                      onChange={(e) =>
                        updateSolutionCell(principle.key, 'lingkungan', e.target.value)
                      }
                      className="w-full p-2 rounded-xl border border-emerald-200 bg-emerald-50/30 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={3}
                      aria-label={`Aspek sosial ${principle.label}`}
                      value={solutions3R[principle.key].sosial}
                      readOnly={readOnly}
                      onChange={(e) =>
                        updateSolutionCell(principle.key, 'sosial', e.target.value)
                      }
                      className="w-full p-2 rounded-xl border border-indigo-200 bg-indigo-50/30 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={3}
                      aria-label={`Aspek ekonomi ${principle.label}`}
                      value={solutions3R[principle.key].ekonomi}
                      readOnly={readOnly}
                      onChange={(e) =>
                        updateSolutionCell(principle.key, 'ekonomi', e.target.value)
                      }
                      className="w-full p-2 rounded-xl border border-amber-200 bg-amber-50/30 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-emerald-950 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <span>
                {readOnly
                  ? 'Pengembangan & Produk Kelompok'
                  : 'Pengembangan & Unggah Produk Kelompok'}
              </span>
            </h3>
            <span className="text-[11px] font-semibold bg-white text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Poster / Infografis / Video / Slogan / Prototipe
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="product-type">Bentuk / Jenis Produk</FieldLabel>
              {readOnly ? (
                <TextInput id="product-type" type="text" value={studentProduct.type} readOnly />
              ) : (
                <Select
                  id="product-type"
                  value={studentProduct.type}
                  onChange={(e) => updateStudentProduct({ type: e.target.value })}
                >
                  {PRODUCT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <div>
              <FieldLabel htmlFor="product-title">Judul Produk / Karya</FieldLabel>
              <input
                id="product-title"
                type="text"
                value={studentProduct.title}
                readOnly={readOnly}
                onChange={(e) => updateStudentProduct({ title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="product-desc">Deskripsi Inovasi &amp; Dampak ESD Produk</FieldLabel>
            <textarea
              id="product-desc"
              rows={3}
              value={studentProduct.description}
              readOnly={readOnly}
              onChange={(e) => updateStudentProduct({ description: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-emerald-200">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <FileText className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-slate-700 shrink-0">File Terlampir:</span>
              <span className="text-emerald-700 font-bold truncate">
                {studentProduct.fileName || 'Belum ada file produk.'}
              </span>
            </div>
            {readOnly ? null : (
              <label className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unggah File Produk</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      updateStudentProduct({ fileName: file.name, submitted: true });
                      showToast('File produk berhasil diunggah ke ruang galeri!');
                    }
                  }}
                />
              </label>
            )}
          </div>
        </div>

        <StepFooter
          onPrev={() => goToStep(7)}
          onNext={() => {
            updateStudentProduct({ submitted: true });
            showToast('Solusi 3R & Produk Kelompok berhasil dipublikasikan ke Galeri!');
            completeAndNext(9);
          }}
          nextLabel="Unggah & Masuk Ruang Presentasi"
        />

      </SectionCard>
    </div>
  );
}
