/**
 * Smoke test render: memastikan seluruh halaman & tahap modul dapat dirender
 * tanpa error runtime (react-dom/server + MemoryRouter).
 */
import { renderToString } from 'react-dom/server';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { useModuleStore } from '../src/store/useModuleStore';
import { ModuleReadOnlyProvider } from '../src/components/layout/ModuleReadOnlyContext';
import { Step01Welcome } from '../src/components/steps/Step01Welcome';
import { Step02Objectives } from '../src/components/steps/Step02Objectives';
import { Step03ProblemOrientation } from '../src/components/steps/Step03ProblemOrientation';
import { Step04DragDrop } from '../src/components/steps/Step04DragDrop';
import { Step05Observation } from '../src/components/steps/Step05Observation';
import { Step06ProblemHypothesis } from '../src/components/steps/Step06ProblemHypothesis';
import { Step07Experiment } from '../src/components/steps/Step07Experiment';
import { Step08Solutions } from '../src/components/steps/Step08Solutions';
import { Step09Presentation } from '../src/components/steps/Step09Presentation';
import { Step10Evaluation } from '../src/components/steps/Step10Evaluation';
import { LoginPage } from '../src/pages/LoginPage';
import { LandingPage } from '../src/pages/LandingPage';
import { RegisterPage } from '../src/pages/RegisterPage';
import { ModulePage } from '../src/pages/ModulePage';
import { GuruPage } from '../src/pages/GuruPage';

import { GuruStudentResultPage } from '../src/pages/GuruStudentResultPage';
import { GuruReviewBar } from '../src/components/guru/GuruReviewBar';
import { GuruEsdKpsAside } from '../src/components/guru/GuruEsdKpsAside';
import { AdminOverviewPage } from '../src/pages/admin/AdminOverviewPage';
import { AdminUsersPage } from '../src/pages/admin/AdminUsersPage';
import { AdminClassesPage } from '../src/pages/admin/AdminClassesPage';
import { AdminGroupsPage } from '../src/pages/admin/AdminGroupsPage';
import { AdminSettingsPage } from '../src/pages/admin/AdminSettingsPage';
import { AdminLogsPage } from '../src/pages/admin/AdminLogsPage';

const STEP_COMPONENTS: Record<number, () => ReactElement> = {
  1: Step01Welcome,
  2: Step02Objectives,
  3: Step03ProblemOrientation,
  4: Step04DragDrop,
  5: Step05Observation,
  6: Step06ProblemHypothesis,
  7: Step07Experiment,
  8: Step08Solutions,
  9: Step09Presentation,
  10: Step10Evaluation,
};

let failures = 0;

function check(name: string, element: ReactElement) {
  try {
    const html = renderToString(element);
    if (!html || html.length < 100) {
      throw new Error(`output terlalu pendek (${html.length} char)`);
    }
    console.log(`  OK   ${name.padEnd(22)} ${html.length} chars`);
  } catch (error) {
    failures += 1;
    console.error(`  FAIL ${name}`, error);
  }
}

function withRouter(element: ReactElement, path = '/') {
  return <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>;
}

console.log('Smoke test render (modul):');
useModuleStore.setState({ role: 'siswa', currentStep: 1, maxUnlockedStep: 10 });

for (const stepId of Object.keys(STEP_COMPONENTS).map(Number)) {
  useModuleStore.setState({ currentStep: stepId });
  const StepComponent = STEP_COMPONENTS[stepId];
  check(`Step ${String(stepId).padStart(2, '0')}`, <StepComponent />);
}

console.log('\nSmoke test render (modul baca-saja guru):');
const READ_ONLY_TEXT_STEPS = new Set([1, 3, 6, 7, 8, 10]);
for (const stepId of Object.keys(STEP_COMPONENTS).map(Number)) {
  useModuleStore.setState({ currentStep: stepId });
  const StepComponent = STEP_COMPONENTS[stepId];
  try {
    const html = renderToString(
      <ModuleReadOnlyProvider readOnly>
        <StepComponent />
      </ModuleReadOnlyProvider>,
    );
    if (html.includes('type="file"')) throw new Error('masih ada input unggah file');
    if (/<form[\s>]/.test(html)) throw new Error('masih ada formulir isian');
    if (html.includes('Periksa Jawaban Klasifikasi')) {
      throw new Error('masih ada tombol periksa jawaban');
    }
    if (READ_ONLY_TEXT_STEPS.has(stepId) && !html.includes('readonly')) {
      throw new Error('isian teks belum read-only');
    }
    console.log(`  OK   Baca-saja ${String(stepId).padStart(2, '0')}       ${html.length} chars`);
  } catch (error) {
    failures += 1;
    console.error(`  FAIL Baca-saja tahap ${stepId}`, error);
  }
}

console.log('\nSmoke test render (halaman):');
check('LandingPage', withRouter(<LandingPage />, '/'));
check('RegisterPage siswa', withRouter(<RegisterPage />, '/register'));
check('RegisterPage guru', withRouter(<RegisterPage />, '/register?role=guru'));
check('LoginPage', withRouter(<LoginPage />, '/login'));
check('ModulePage', withRouter(<ModulePage />, '/modul'));
check('GuruPage', withRouter(<GuruPage />, '/guru'));
check(
  'GuruStudentResultPage',
  withRouter(<GuruStudentResultPage />, '/guru/siswa/siswa-1'),
);
check('GuruEsdKpsAside', <GuruEsdKpsAside />);
check(
  'GuruReviewBar',
  withRouter(<GuruReviewBar role="guru" onModeChange={() => {}} />, '/modul?cek=siswa-1'),
);
check('AdminOverviewPage', withRouter(<AdminOverviewPage />, '/admin'));
check('AdminUsersPage', withRouter(<AdminUsersPage />, '/admin/users'));
check('AdminClassesPage', withRouter(<AdminClassesPage />, '/admin/classes'));
check('AdminGroupsPage', withRouter(<AdminGroupsPage />, '/admin/groups'));
check('AdminSettingsPage', <AdminSettingsPage />);
check('AdminLogsPage', <AdminLogsPage />);

if (failures > 0) {
  console.error(`\n${failures} komponen gagal dirender.`);
  process.exit(1);
}
console.log('\nSemua komponen berhasil dirender.');
