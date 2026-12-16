import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CircleCheck,
  Eye,
  Leaf,
  Loader2,
  Play,
  Plus,
  Recycle,
  RefreshCw,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { api } from '../../lib/api';
import { ESD_PILLARS } from '../../lib/data/esd-pillars';
import { FieldLabel, SectionCard, TextInput } from '../ui/primitives';
import { cn } from '../../lib/cn';
import type { DirectoryGroup, DirectoryResponse } from '../../lib/apiTypes';
import type { EsdPillarId, StudentProfile } from '../../types';

type GroupMode = 'existing' | 'new';

function PillarIcon({ id }: { id: EsdPillarId }) {
  if (id === 'lingkungan') return <Leaf className="w-4 h-4" aria-hidden="true" />;
  if (id === 'sosial') return <Users className="w-4 h-4" aria-hidden="true" />;
  return <TrendingUp className="w-4 h-4" aria-hidden="true" />;
}

function parseMembers(value: string): string[] {
  return value
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

/**
 * Tahap 1 — identitas siswa & kelompok.
 *
 * Untuk akun siswa, nama kelompok dapat dipilih dari kelompok yang sudah ada
 * (anggota terisi otomatis) atau dibuat baru, lalu anggotanya dipilih dari daftar
 * teman sekelas. Guru/super admin yang membuka modul (pratinjau / cek modul)
 * tetap melihat bentuk isian biasa karena datanya milik siswa.
 */
export function Step01Welcome() {
  const user = useAuthStore((s) => s.user);
  const studentProfile = useModuleStore((s) => s.studentProfile);
  const updateStudentProfile = useModuleStore((s) => s.updateStudentProfile);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);

  const isStudent = user?.role === 'siswa';
  const readOnly = useModuleReadOnly();
  const [mode, setMode] = useState<GroupMode>('existing');
  const [directory, setDirectory] = useState<DirectoryResponse | null>(null);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const members = useMemo(() => parseMembers(studentProfile.groupMembers), [studentProfile.groupMembers]);
  const selfName = (isStudent ? user?.name : studentProfile.name)?.trim() ?? '';

  const setMembers = (names: string[]) => {
    const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
    updateStudentProfile({ groupMembers: unique.join(', ') });
  };

  const loadDirectory = useCallback(async () => {
    if (!isStudent) return;
    setLoadingDirectory(true);
    setDirectoryError(null);
    try {
      const response = await api.get<DirectoryResponse>('/directory');
      setDirectory(response);
    } catch {
      setDirectoryError('Gagal memuat daftar kelompok. Periksa koneksi lalu muat ulang.');
    } finally {
      setLoadingDirectory(false);
    }
  }, [isStudent]);

  // Muat direktori kelompok sesuai kelas & sekolah akun siswa.
  useEffect(() => {
    if (!isStudent) return;
    const timer = window.setTimeout(() => void loadDirectory(), 500);
    return () => window.clearTimeout(timer);
  }, [isStudent, loadDirectory]);

  // Identitas siswa mengikuti akun (termasuk kelas dari kode kelas pendaftaran).
  useEffect(() => {
    if (!isStudent || !user) return;
    const patch: Partial<StudentProfile> = {};
    if (user.name && studentProfile.name !== user.name) patch.name = user.name;
    if (user.className && studentProfile.className !== user.className) {
      patch.className = user.className;
    }
    if (Object.keys(patch).length > 0) updateStudentProfile(patch);
  }, [isStudent, user, studentProfile.name, studentProfile.className, updateStudentProfile]);

  // Siswa yang login otomatis tercatat sebagai anggota kelompoknya sendiri.
  useEffect(() => {
    if (!isStudent) return;
    const current = parseMembers(useModuleStore.getState().studentProfile.groupMembers);
    if (selfName && !current.includes(selfName)) {
      updateStudentProfile({ groupMembers: [selfName, ...current].join(', ') });
    }
  }, [isStudent, selfName, updateStudentProfile]);

  const groups = useMemo(() => directory?.groups ?? [], [directory]);

  const classmates = useMemo(() => {
    const students = directory?.students ?? [];
    return students.filter((student) => !selfName || student.name !== selfName);
  }, [directory, selfName]);

  const joinExistingGroup = (group: DirectoryGroup) => {
    const names = selfName && !group.members.includes(selfName)
      ? [selfName, ...group.members]
      : group.members;
    updateStudentProfile({ groupName: group.name, groupMembers: names.join(', ') });
    showToast(`Tergabung dalam ${group.name} (${names.length} anggota).`);
  };

  const toggleMember = (name: string) => {
    if (name === selfName) return;
    setMembers(members.includes(name) ? members.filter((item) => item !== name) : [...members, name]);
  };

  const handleStart = async () => {
    if (!studentProfile.name.trim()) {
      showToast('Mohon isi Nama Lengkap Siswa terlebih dahulu.');
      return;
    }
    if (isStudent && !studentProfile.groupName.trim()) {
      showToast('Pilih kelompok yang sudah ada atau isi nama kelompok baru terlebih dahulu.');
      return;
    }
    if (isStudent) {
      try {
        await api.put('/me/profile', {
          className: studentProfile.className,
          groupName: studentProfile.groupName,
          groupMembers: studentProfile.groupMembers,
        });
      } catch {
        /* offline: data tetap tersimpan lokal & disinkronkan lewat state modul */
      }
    }
    completeAndNext(2);
  };

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 text-white p-6 sm:p-8 shadow-lg">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 px-3 py-1 rounded-full text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Media Pembelajaran IPA Interaktif Terintegrasi ESD</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight">
            E-Modul Pembelajaran IPA Berbasis ESD pada Pengelolaan Sampah
          </h1>
          <p className="text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            Dirancang sistematis untuk melatih <strong>12 Keterampilan Proses Sains (KPS)</strong>{' '}
            sekaligus menumbuhkan kesadaran berkelanjutan pada aspek{' '}
            <strong>Lingkungan, Sosial, dan Ekonomi</strong>.
          </p>
        </div>
        <div className="hidden md:flex absolute right-8 bottom-6 opacity-15 pointer-events-none">
          <Recycle className="w-44 h-44 text-emerald-200" aria-hidden="true" />
        </div>
      </div>

      <SectionCard className="space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Identitas Siswa &amp; Kelompok</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Lengkapi data berikut sebagai identitas belajar dan pelaporan LKPD digital.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="student-name">Nama Lengkap</FieldLabel>
            <TextInput
              id="student-name"
              type="text"
              value={studentProfile.name}
              readOnly={readOnly}
              onChange={(e) => updateStudentProfile({ name: e.target.value })}
              placeholder="Masukkan nama lengkap..."
            />
          </div>
          <div>
            <FieldLabel htmlFor="student-class">Kelas</FieldLabel>
            <TextInput
              id="student-class"
              type="text"
              list="student-class-options"
              value={studentProfile.className}
              readOnly={readOnly || isStudent}
              onChange={(e) => updateStudentProfile({ className: e.target.value })}
              placeholder="Contoh: VII-A"
            />
            {isStudent ? (
              <p className="text-[11px] text-slate-500 mt-1">
                Kelas mengikuti akun yang mendaftar dengan kode kelas dari guru.
              </p>
            ) : null}
            <datalist id="student-class-options">
              {(directory?.classes ?? []).map((classOption) => (
                <option key={classOption} value={classOption} />
              ))}
            </datalist>
          </div>
        </div>

        {isStudent ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <FieldLabel className="mb-0">Nama Kelompok</FieldLabel>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Gabung kelompok yang sudah ada, atau buat kelompok baru untuk kelasmu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadDirectory()}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl cursor-pointer"
                title="Muat ulang daftar kelompok"
              >
                <RefreshCw
                  className={cn('w-3.5 h-3.5', loadingDirectory && 'animate-spin')}
                  aria-hidden="true"
                />
                Muat ulang
              </button>
            </div>

            <div
              className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1"
              role="tablist"
              aria-label="Cara mengisi nama kelompok"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'existing'}
                onClick={() => setMode('existing')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                  mode === 'existing'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                <Users className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                Gabung kelompok
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'new'}
                onClick={() => setMode('new')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                  mode === 'new'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                <Plus className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                Buat kelompok baru
              </button>
            </div>

            {mode === 'existing' ? (
              <div className="space-y-2">
                {directoryError ? (
                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {directoryError}
                  </p>
                ) : null}

                {loadingDirectory && !directory ? (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Memuat daftar kelompok...
                  </p>
                ) : groups.length === 0 ? (
                  <p className="text-[11px] text-slate-500 bg-white border border-dashed border-slate-300 rounded-xl px-3 py-3">
                    Belum ada kelompok di kelas ini. Pilih{' '}
                    <strong>Buat kelompok baru</strong> untuk menjadi kelompok pertama.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {groups.map((group) => {
                      const isSelected = studentProfile.groupName.trim() === group.name;
                      return (
                        <button
                          key={`${group.className ?? '-'}-${group.name}`}
                          type="button"
                          onClick={() => joinExistingGroup(group)}
                          aria-pressed={isSelected}
                          className={cn(
                            'text-left rounded-xl border p-3 transition-colors cursor-pointer',
                            isSelected
                              ? 'border-emerald-400 ring-1 ring-emerald-300 bg-emerald-50/70'
                              : 'border-slate-200 bg-white hover:border-emerald-300',
                          )}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 truncate">
                              {group.name}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 shrink-0">
                              {group.memberCount} anggota
                            </span>
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-1">
                            {group.members.join(', ')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <FieldLabel htmlFor="student-group">Nama kelompok baru</FieldLabel>
                <TextInput
                  id="student-group"
                  type="text"
                  value={studentProfile.groupName}
                  onChange={(e) => updateStudentProfile({ groupName: e.target.value })}
                  placeholder="Contoh: Kelompok 5 - Daur Ulang"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Kelompok baru tersimpan saat kamu menekan <strong>Masuk &amp; Mulai Belajar</strong>,
                  sehingga teman sekelas dapat ikut bergabung.
                </p>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <FieldLabel className="mb-0">Anggota Kelompok</FieldLabel>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Terisi otomatis dari kelompok yang dipilih. Kamu selalu ikut terhitung.
                  </p>
                </div>
                <span className="text-[10px] font-bold text-slate-500">
                  {members.length} anggota
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 min-h-[2rem]">
                {members.length === 0 ? (
                  <span className="text-[11px] text-slate-400">Belum ada anggota dipilih.</span>
                ) : (
                  members.map((name) => {
                    const isSelf = name === selfName;
                    return (
                      <span
                        key={name}
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-semibold rounded-full border px-2.5 py-1',
                          isSelf
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 text-slate-700',
                        )}
                      >
                        {name}
                        {isSelf ? ' (kamu)' : ''}
                        {isSelf ? null : (
                          <button
                            type="button"
                            onClick={() => toggleMember(name)}
                            aria-label={`Keluarkan ${name} dari kelompok`}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold text-slate-600 mb-1.5">
                  Teman sekelas
                  {studentProfile.className ? ` (${studentProfile.className})` : ''} — ketuk untuk
                  menambah / mengeluarkan:
                </p>
                {classmates.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    Belum ada teman sekelas terdaftar. Daftar anggota tetap bisa diisi manual di
                    bawah.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto scrollbar-slim pr-1">
                    {classmates.map((student) => {
                      const chosen = members.includes(student.name);
                      return (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() => toggleMember(student.name)}
                          aria-pressed={chosen}
                          className={cn(
                            'inline-flex items-center gap-1 text-[11px] font-semibold rounded-full border px-2.5 py-1 cursor-pointer transition-colors',
                            chosen
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300',
                          )}
                        >
                          {chosen ? (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <UserPlus className="w-3 h-3" aria-hidden="true" />
                          )}
                          {student.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <FieldLabel htmlFor="student-members" className="text-[11px]">
                  Daftar anggota (dapat diedit manual)
                </FieldLabel>
                <TextInput
                  id="student-members"
                  type="text"
                  value={studentProfile.groupMembers}
                  onChange={(e) => updateStudentProfile({ groupMembers: e.target.value })}
                  placeholder="Nama anggota dipisahkan koma"
                />
              </div>
            </div>


          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="student-group-readonly">Nama Kelompok</FieldLabel>
              <TextInput
                id="student-group-readonly"
                type="text"
                value={studentProfile.groupName}
                readOnly
              />
            </div>
            <div>
              <FieldLabel htmlFor="student-members-readonly">Anggota Kelompok</FieldLabel>
              <TextInput
                id="student-members-readonly"
                type="text"
                value={studentProfile.groupMembers}
                readOnly
              />
            </div>
          </div>
        )}


        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            * Data ini otomatis tercatat pada LKPD Digital dan Sertifikat Akhir.
          </span>
          {readOnly ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Eye className="w-4 h-4" aria-hidden="true" />
              Mode baca-saja — identitas siswa tidak dapat diubah.
            </span>
          ) : (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Masuk &amp; Mulai Belajar</span>
            </button>
          )}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ESD_PILLARS.map((pillar) => (
          <div key={pillar.id} className={`rounded-2xl border p-4 ${pillar.bgClass} shadow-2xs`}>
            <div className="flex items-center gap-2.5 mb-2">
              <span className={`p-2 rounded-xl ${pillar.iconBg}`}>
                <PillarIcon id={pillar.id} />
              </span>
              <h3 className="font-bold text-sm">Pilar {pillar.title}</h3>
            </div>
            <ul className="text-xs space-y-1.5">
              {pillar.points.map((point) => (
                <li key={point} className="flex items-start gap-1.5">
                  <CircleCheck className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-80" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>


    </div>
  );
}
