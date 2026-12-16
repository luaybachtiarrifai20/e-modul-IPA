import { FlaskConical, Leaf, TrendingUp, Users } from 'lucide-react';
import { ESD_PILLARS } from '../../lib/data/esd-pillars';
import { KPS_LIST } from '../../lib/data/kps';
import { cn } from '../../lib/cn';
import type { EsdPillarId } from '../../types';

function PillarIcon({ id, className }: { id: EsdPillarId; className?: string }) {
  if (id === 'lingkungan') return <Leaf className={className} aria-hidden="true" />;
  if (id === 'sosial') return <Users className={className} aria-hidden="true" />;
  return <TrendingUp className={className} aria-hidden="true" />;
}

/**
 * Panel samping dasbor guru: tiga pilar ESD beserta 12 indikator KPS yang
 * menjadi acuan rubrik proses. Ditampilkan penuh (tanpa penyorotan tahap)
 * karena guru memantau seluruh aktivitas siswa, bukan satu tahap tertentu.
 */
export function GuruEsdKpsAside() {
  return (
    <div className="space-y-5">
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Leaf className="w-4 h-4 text-emerald-200" aria-hidden="true" />
            <h2 className="font-semibold text-sm tracking-wide">Komponen ESD Dikembangkan</h2>
          </div>
          <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full">3 Pilar</span>
        </div>

        <div className="p-3.5 space-y-2.5">
          {ESD_PILLARS.map((pillar) => (
            <div key={pillar.id} className={cn('p-3 rounded-xl border', pillar.bgClass)}>
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className={cn(
                    'w-6 h-6 rounded-lg flex items-center justify-center',
                    pillar.iconBg,
                  )}
                >
                  <PillarIcon id={pillar.id} className="w-3.5 h-3.5" />
                </span>
                <span className="font-bold text-xs uppercase tracking-wider">{pillar.title}</span>
              </div>
              <ul className="text-xs space-y-1 pl-1">
                {pillar.points.map((point) => (
                  <li key={point} className="flex items-start gap-1.5 leading-snug">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-current shrink-0 opacity-70" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-700 to-purple-700 px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-indigo-200" aria-hidden="true" />
            <h2 className="font-semibold text-sm tracking-wide">
              Keterampilan Proses Sains (KPS)
            </h2>
          </div>
          <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full">12 Indikator</span>
        </div>

        <div className="p-3.5">
          <p className="text-[11px] text-slate-500 mb-2">
            Indikator proses yang menjadi acuan rubrik penilaian aktivitas siswa:
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {KPS_LIST.map((kps) => (
              <div
                key={kps.id}
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg border bg-slate-50/60 border-slate-100 text-[11px] text-slate-600"
              >
                <span className="w-[1.125rem] h-[1.125rem] rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                  {kps.id}
                </span>
                <span className="leading-tight">{kps.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <p className="text-[11px] leading-relaxed text-slate-500">
          Kirim catatan pada panel <strong className="text-slate-700">Bimbingan &amp; Arahan</strong>{' '}
          agar tampil pada panel informasi siswa, lalu isi empat rubrik pada panel{' '}
          <strong className="text-slate-700">Penilaian Proses &amp; Hasil</strong>. Keduanya
          tersimpan permanen di server sekolah.
        </p>
      </section>
    </div>
  );
}
