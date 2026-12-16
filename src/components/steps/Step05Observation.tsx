import { useState } from 'react';
import { Image as ImageIcon, Info, Plus, Trash2, Upload, Users } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import {
  FieldLabel,
  SectionCard,
  Select,
  StepHeader,
  TextInput,
} from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';
import { cn } from '../../lib/cn';
import type { NewObservationRow, ObservationCategory } from '../../types';

const EMPTY_ROW: NewObservationRow = {
  wasteName: '',
  category: 'Organik',
  quantity: '',
  location: '',
  source: '',
};

export function Step05Observation() {
  const observationRows = useModuleStore((s) => s.observationRows);
  const joinedGroup = useModuleStore((s) => s.joinedGroup);
  const obsPhotoName = useModuleStore((s) => s.obsPhotoName);
  const studentProfile = useModuleStore((s) => s.studentProfile);
  const joinGroup = useModuleStore((s) => s.joinGroup);
  const addObservationRow = useModuleStore((s) => s.addObservationRow);
  const removeObservationRow = useModuleStore((s) => s.removeObservationRow);
  const setObsPhotoName = useModuleStore((s) => s.setObsPhotoName);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);

  const readOnly = useModuleReadOnly();
  const [newRow, setNewRow] = useState<NewObservationRow>(EMPTY_ROW);

  const countByCat = {
    Organik: observationRows.filter((row) => row.category === 'Organik').length,
    Anorganik: observationRows.filter((row) => row.category === 'Anorganik').length,
    B3: observationRows.filter((row) => row.category === 'B3').length,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRow.wasteName.trim() || !newRow.quantity.trim()) {
      showToast('Lengkapi nama sampah dan jumlah temuan terlebih dahulu.');
      return;
    }
    addObservationRow(newRow);
    setNewRow(EMPTY_ROW);
  };

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="LKPD Digital - Tahap Observasi"
          title="Kerja Kelompok & Observasi Lingkungan Sekolah"
          right={
            readOnly ? undefined : (
              <button
                type="button"
                onClick={joinGroup}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                  joinedGroup
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-indigo-600 text-white border-indigo-600',
                )}
              >
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>
                  {joinedGroup
                    ? `Aktif di ${studentProfile.groupName}`
                    : 'Gabung Kelompok Sekarang'}
                </span>
              </button>
            )
          }
        />

        <div className="bg-teal-50/70 border border-teal-200 rounded-2xl p-4 text-xs sm:text-sm text-slate-700 space-y-1.5">
          <p className="font-bold text-teal-900 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <span>Petunjuk Pengisian LKPD Digital:</span>
          </p>
          <p>
            Lakukan pengamatan langsung di beberapa titik lingkungan sekolah (kantin, halaman
            kelas, taman, gudang). Catat jenis sampah, perkiraan jumlah/berat, lokasi temuan, dan
            sumber sampah pada tabel di bawah ini.
          </p>
        </div>

        {readOnly ? null : (
          <form
            onSubmit={handleSubmit}
            className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              + Tambah Data Hasil Observasi
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <TextInput
                type="text"
                placeholder="Jenis / Nama Sampah"
                aria-label="Jenis atau nama sampah"
                value={newRow.wasteName}
                onChange={(e) => setNewRow({ ...newRow, wasteName: e.target.value })}
              />
              <Select
                aria-label="Kategori sampah"
                value={newRow.category}
                onChange={(e) =>
                  setNewRow({ ...newRow, category: e.target.value as ObservationCategory })
                }
              >
                <option value="Organik">Organik</option>
                <option value="Anorganik">Anorganik</option>
                <option value="B3">B3</option>
              </Select>
              <TextInput
                type="text"
                placeholder="Jumlah / Berat (mis: 15 bh)"
                aria-label="Jumlah atau berat"
                value={newRow.quantity}
                onChange={(e) => setNewRow({ ...newRow, quantity: e.target.value })}
              />
              <TextInput
                type="text"
                placeholder="Lokasi Temuan"
                aria-label="Lokasi temuan"
                value={newRow.location}
                onChange={(e) => setNewRow({ ...newRow, location: e.target.value })}
              />
              <TextInput
                type="text"
                placeholder="Sumber Sampah"
                aria-label="Sumber sampah"
                value={newRow.source}
                onChange={(e) => setNewRow({ ...newRow, source: e.target.value })}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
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
                <th className="p-3 font-bold">No</th>
                <th className="p-3 font-bold">Jenis Sampah</th>
                <th className="p-3 font-bold">Kategori</th>
                <th className="p-3 font-bold">Jumlah / Berat</th>
                <th className="p-3 font-bold">Lokasi</th>
                <th className="p-3 font-bold">Sumber Sampah</th>
                {readOnly ? null : <th className="p-3 font-bold text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {observationRows.map((row, index) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="p-3 font-medium text-slate-500">{index + 1}</td>
                  <td className="p-3 font-semibold text-slate-800">{row.wasteName}</td>
                  <td className="p-3">
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[11px] font-bold',
                        row.category === 'Organik'
                          ? 'bg-emerald-100 text-emerald-800'
                          : row.category === 'Anorganik'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800',
                      )}
                    >
                      {row.category}
                    </span>
                  </td>
                  <td className="p-3 text-slate-700">{row.quantity}</td>
                  <td className="p-3 text-slate-700">{row.location}</td>
                  <td className="p-3 text-slate-600">{row.source}</td>
                  {readOnly ? null : (
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeObservationRow(row.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Hapus baris"
                        aria-label={`Hapus baris ${row.wasteName}`}
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {observationRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={readOnly ? 6 : 7}
                    className="p-6 text-center text-slate-400"
                  >
                    {readOnly
                      ? 'Siswa belum menambahkan data observasi.'
                      : 'Belum ada data observasi. Tambahkan melalui formulir di atas.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-emerald-900">
              Rekap Klasifikasi Hasil Observasi (Otomatis)
            </h4>
            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="bg-white rounded-xl p-2.5 border border-emerald-200">
                <span className="block text-lg font-extrabold text-emerald-700">
                  {countByCat.Organik}
                </span>
                <span className="text-[11px] text-slate-600">Jenis Organik</span>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-amber-200">
                <span className="block text-lg font-extrabold text-amber-600">
                  {countByCat.Anorganik}
                </span>
                <span className="text-[11px] text-slate-600">Jenis Anorganik</span>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-rose-200">
                <span className="block text-lg font-extrabold text-rose-600">{countByCat.B3}</span>
                <span className="text-[11px] text-slate-600">Jenis B3</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>
                {readOnly ? 'Foto Bukti Observasi' : 'Unggah Foto Bukti Observasi (Jika Ada)'}
              </span>
            </h4>
            {readOnly ? (
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
                <span className="text-xs text-slate-700 truncate">
                  {obsPhotoName || 'Siswa belum melampirkan foto observasi.'}
                </span>
              </div>
            ) : (
              <>
                <FieldLabel htmlFor="obs-photo" className="sr-only">
                  Unggah foto bukti observasi
                </FieldLabel>
                <label
                  htmlFor="obs-photo"
                  className="flex items-center justify-between gap-2 bg-white border border-dashed border-slate-300 rounded-xl px-3.5 py-2.5 cursor-pointer hover:border-emerald-500"
                >
                  <span className="text-xs text-slate-700 truncate">
                    {obsPhotoName || 'Pilih file foto observasi (.jpg/.png)...'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unggah</span>
                  </span>
                  <input
                    id="obs-photo"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setObsPhotoName(file.name);
                        showToast('Foto dokumentasi observasi berhasil dilampirkan.');
                      }
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-500">
                  Nama file hanya dicatat sebagai bukti digital; berkas tidak diunggah ke server.
                </p>
              </>
            )}
          </div>

        </div>

        <StepFooter
          onPrev={() => goToStep(4)}
          onNext={() => {
            showToast('Data observasi LKPD tersimpan!');
            completeAndNext(6);
          }}
          nextLabel="Simpan LKPD & Lanjut"
        />

      </SectionCard>
    </div>
  );
}
