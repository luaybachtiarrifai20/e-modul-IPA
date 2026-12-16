import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Eye } from 'lucide-react';
import { GhostButton, PrimaryButton } from '../ui/primitives';
import { useModuleReadOnly } from './ModuleReadOnlyContext';
import { cn } from '../../lib/cn';

interface StepFooterProps {
  onPrev?: () => void;
  prevLabel?: string;
  onNext?: () => void;
  nextLabel?: string;
  nextIcon?: ReactNode;
  prevIcon?: ReactNode;
  className?: string;
}

export function StepFooter({
  onPrev,
  prevLabel = 'Sebelumnya',
  onNext,
  nextLabel = 'Lanjut',
  nextIcon,
  prevIcon,
  className,
}: StepFooterProps) {
  const readOnly = useModuleReadOnly();

  // Guru/super admin tidak boleh menyimpan atau melanjutkan tahap siswa.
  if (readOnly) {
    return (
      <div
        className={cn(
          'flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500',
          className,
        )}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Mode baca-saja — Anda hanya dapat melihat isian siswa pada tahap ini.</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100',
        className,
      )}
    >
      {onPrev ? (
        <GhostButton onClick={onPrev}>
          {prevIcon ?? <ArrowLeft className="w-4 h-4" />}
          <span>{prevLabel}</span>
        </GhostButton>
      ) : (
        <span />
      )}

      {onNext ? (
        <PrimaryButton onClick={onNext}>
          <span>{nextLabel}</span>
          {nextIcon ?? <ArrowRight className="w-4 h-4" />}
        </PrimaryButton>
      ) : null}
    </div>
  );
}
