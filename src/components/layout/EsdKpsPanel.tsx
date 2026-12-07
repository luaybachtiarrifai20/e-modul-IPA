import { FlaskConical, GraduationCap, Leaf, TrendingUp, Users } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { ESD_PILLARS } from '../../lib/data/esd-pillars';
import { KPS_LIST } from '../../lib/data/kps';
import { LEARNING_STEPS } from '../../lib/data/learning-steps';
import { cn } from '../../lib/cn';
import type { EsdPillarId } from '../../types';

function PillarIcon({ id, className }: { id: EsdPillarId; className?: string }) {
  if (id === 'lingkungan') return <Leaf className={className} aria-hidden="true" />;
  if (id === 'sosial') return <Users className={className} aria-hidden="true" />;
  return <TrendingUp className={className} aria-hidden="true" />;
}

function EsdSection({ highlight }: { highlight: EsdPillarId[] }) {
  const role = useModuleStore((s) => s.role);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3 text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Leaf className="w-4 h-4 text-emerald-200" aria-hidden="true" />
          <h3 className="font-semibold text-sm tracking-wide">Komponen ESD Dikembangkan</h3>
        </div>
        <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full">3 Pilar</span>
      </div>

      <div className="p-3.5 space-y-2.5">
        {ESD_PILLARS.map((pillar) => {
          const isHighlighted = role === 'siswa' && highlight.includes(pillar.id);
          return (
            <div
              key={pillar.id}
              className={cn(
                'p-3 rounded-xl border transition-all duration-300',
                isHighlighted
                  ? `${pillar.bgClass} ring-2 ring-offset-1 ring-emerald-400 shadow-sm`
                  : 'bg-slate-50/70 border-slate-200/80 text-slate-600 opacity-75',
              )}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'w-6 h-6 rounded-lg flex items-center justify-center',
                      pillar.iconBg,
                    )}
                  >
                    <PillarIcon id={pillar.id} className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-bold text-xs uppercase tracking-wider">
                    {pillar.title}
                  </span>
                </div>
                {isHighlighted ? (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/90 text-emerald-800 border border-emerald-200">
                    Fokus Tahap Ini
                  </span>
                ) : null}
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
          );
        })}
      </div>
    </div>
  );
}

function KpsSection({ activeKps }: { activeKps: number[] }) {
  const role = useModuleStore((s) => s.role);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-700 to-purple-700 px-4 py-3 text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-indigo-200" aria-hidden="true" />
          <h3 className="font-semibold text-sm tracking-wide">Keterampilan Proses Sains (KPS)</h3>
        </div>
        <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full">12 Indikator</span>
      </div>

      <div className="p-3.5">
        <p className="text-[11px] text-slate-500 mb-2.5">
          Indikator yang menyala menunjukkan KPS yang dilatih pada tahapan aktif saat ini:
        </p>
        <div className="grid grid-cols-1 gap-1.5">
          {KPS_LIST.map((kps) => {
            const isActive = role === 'siswa' && activeKps.includes(kps.id);
            return (
              <div
                key={kps.id}
                className={cn(
                  'flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs transition-all',
                  isActive
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-semibold shadow-xs'
                    : 'bg-slate-50/60 border-slate-100 text-slate-500',
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold',
                      isActive ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600',
                    )}
                  >
                    {kps.id}
                  </span>
                  <span>{kps.name}</span>
                </div>
                {isActive ? (
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function EsdKpsPanel() {
  const role = useModuleStore((s) => s.role);
  const currentStep = useModuleStore((s) => s.currentStep);
  const teacherGuidance = useModuleStore((s) => s.teacherGuidance);

  const activeStep = LEARNING_STEPS.find((step) => step.id === currentStep) ?? LEARNING_STEPS[0];

  return (
    <div className="space-y-5">
      <EsdSection highlight={activeStep.activeEsd} />
      <KpsSection activeKps={activeStep.activeKps} />

      <div className="bg-purple-50 rounded-2xl border border-purple-200 p-4 shadow-xs">
        <div className="flex items-center gap-2 text-purple-900 font-semibold text-xs mb-1.5">
          <GraduationCap className="w-4 h-4 text-purple-700" aria-hidden="true" />
          <span>Catatan Bimbingan Guru IPA</span>
        </div>
        <p className="text-xs text-purple-800 leading-relaxed italic">
          &ldquo;{teacherGuidance}&rdquo;
        </p>
        {role === 'guru' ? (
          <p className="text-[11px] text-purple-600 mt-2">
            Ubah catatan ini melalui panel penilaian pada Mode Guru.
          </p>
        ) : null}
      </div>
    </div>
  );
}

