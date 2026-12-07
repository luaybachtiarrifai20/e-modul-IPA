import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';

export function SectionCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StepBadge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border',
        className ?? 'text-emerald-700 bg-emerald-50 border-emerald-200',
      )}
    >
      {children}
    </span>
  );
}

export function StepHeader({
  badge,
  badgeClassName,
  title,
  description,
  right,
}: {
  badge?: string;
  badgeClassName?: string;
  title: string;
  description?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        {badge ? <StepBadge className={badgeClassName}>{badge}</StepBadge> : null}
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 mt-2">{title}</h2>
        {description ? (
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {right}
    </div>
  );
}

export function PrimaryButton({
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 cursor-pointer transition-colors',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function FieldLabel({
  children,
  htmlFor,
  className,
}: {
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('block text-xs sm:text-sm font-bold text-slate-800 mb-1.5', className)}
    >
      {children}
    </label>
  );
}

const inputBase =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-shadow';

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputBase, className)} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputBase, 'leading-relaxed', className)} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn(inputBase, 'cursor-pointer', className)}>
      {children}
    </select>
  );
}

export function InfoBox({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs sm:text-sm text-slate-700 space-y-1.5',
        className,
      )}
    >
      {children}
    </div>
  );
}
