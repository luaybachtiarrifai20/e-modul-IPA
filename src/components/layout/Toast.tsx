import { CircleCheck } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';

export function Toast() {
  const toastMessage = useModuleStore((s) => s.toastMessage);

  if (!toastMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2.5 text-xs sm:text-sm max-w-md animate-bounce print:hidden"
    >
      <CircleCheck className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
      <span>{toastMessage}</span>
    </div>
  );
}
