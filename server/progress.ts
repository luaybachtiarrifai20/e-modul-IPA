export interface ModuleProgress {
  currentStep: number;
  maxUnlockedStep: number;
  percent: number;
  status: string;
  hasState: boolean;
}

const TOTAL_STEPS = 10;

export function summarizeState(stateJson: string | null | undefined): ModuleProgress {
  if (!stateJson) {
    return {
      currentStep: 0,
      maxUnlockedStep: 0,
      percent: 0,
      status: 'Belum memulai',
      hasState: false,
    };
  }

  let parsed: { currentStep?: number; maxUnlockedStep?: number } = {};
  try {
    parsed = JSON.parse(stateJson) as typeof parsed;
  } catch {
    parsed = {};
  }

  const currentStep = clampStep(parsed.currentStep);
  const maxUnlockedStep = clampStep(parsed.maxUnlockedStep);
  const percent = Math.round((maxUnlockedStep / TOTAL_STEPS) * 100);

  return {
    currentStep,
    maxUnlockedStep,
    percent,
    status: resolveStatus(percent),
    hasState: true,
  };
}

function clampStep(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0;
  return Math.min(Math.max(Math.round(value), 0), TOTAL_STEPS);
}

function resolveStatus(percent: number): string {
  if (percent >= 100) return 'Tuntas (10/10)';
  if (percent >= 80) return 'Ruang Presentasi / Produk';
  if (percent >= 60) return 'Eksperimen & Analisis';
  if (percent >= 40) return 'Observasi LKPD';
  if (percent >= 20) return 'Orientasi Masalah';
  return 'Tahap Awal';
}
