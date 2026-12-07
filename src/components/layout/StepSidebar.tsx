import { Check, Lock, Sparkles } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { LEARNING_STEPS } from '../../lib/data/learning-steps';
import { cn } from '../../lib/cn';

export function StepSidebar({ className }: { className?: string }) {
  const currentStep = useModuleStore((s) => s.currentStep);
  const maxUnlockedStep = useModuleStore((s) => s.maxUnlockedStep);
  const goToStep = useModuleStore((s) => s.goToStep);
  const unlockAllSteps = useModuleStore((s) => s.unlockAllSteps);

  return (
    <aside className={cn('bg-white rounded-2xl border border-slate-200 shadow-xs p-4', className)}>
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
          Alur Pembelajaran (10 Tahap)
        </span>
        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
          {maxUnlockedStep}/10
        </span>
      </div>

      <nav className="space-y-1.5" aria-label="Alur pembelajaran">
        {LEARNING_STEPS.map((step) => {
          const isCurrent = currentStep === step.id;
          const isCompleted = step.id < maxUnlockedStep;
          const isLocked = step.id > maxUnlockedStep;

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => goToStep(step.id)}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 text-xs transition-all cursor-pointer',
                isCurrent
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : isCompleted
                    ? 'bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100/80 font-medium'
                    : 'text-slate-400 hover:bg-slate-50',
              )}
            >
              <span
                className={cn(
                  'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0',
                  isCurrent
                    ? 'bg-white text-emerald-700'
                    : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-500',
                )}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.id}
              </span>
              <span className="truncate flex-1">{step.shortTitle}</span>
              {isLocked ? (
                <span className="text-[10px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  Terkunci
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="mt-4 pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={unlockAllSteps}
          className="w-full inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 py-2 rounded-xl transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Buka Semua Tahapan (Mode Pratinjau)
        </button>
      </div>
    </aside>
  );
}
