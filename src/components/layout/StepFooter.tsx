import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GhostButton, PrimaryButton } from '../ui/primitives';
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
