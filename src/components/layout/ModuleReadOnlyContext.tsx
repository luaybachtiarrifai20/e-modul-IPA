import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

const ModuleReadOnlyContext = createContext(false);

/**
 * Menandai bahwa modul sedang dibuka oleh guru/super admin.
 *
 * Saat aktif, seluruh isian modul hanya boleh dibaca: komponen tahap tidak
 * menampilkan tombol unggah, formulir tambah/hapus data, maupun aksi lain yang
 * dapat mengubah pekerjaan siswa.
 */
export function ModuleReadOnlyProvider({
  readOnly,
  children,
}: {
  readOnly: boolean;
  children: ReactNode;
}) {
  return (
    <ModuleReadOnlyContext.Provider value={readOnly}>{children}</ModuleReadOnlyContext.Provider>
  );
}

/** `true` bila modul sedang dalam mode baca-saja (dilihat oleh guru/super admin). */
export function useModuleReadOnly(): boolean {
  return useContext(ModuleReadOnlyContext);
}
