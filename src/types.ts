export type Role = 'siswa' | 'guru';

export type WasteCategory = 'organik' | 'anorganik' | 'b3';

/** Nilai penempatan item hasil drag & drop (kategori atau belum ditempatkan). */
export type PlacementValue = WasteCategory | 'unassigned';

export type EsdPillarId = 'lingkungan' | 'sosial' | 'ekonomi';

export type ObservationCategory = 'Organik' | 'Anorganik' | 'B3';

export interface EsdPillar {
  id: EsdPillarId;
  title: string;
  color: string;
  bgClass: string;
  badgeClass: string;
  iconBg: string;
  points: string[];
}

export interface Kps {
  id: number;
  name: string;
}

export interface LearningStep {
  id: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  activeKps: number[];
  activeEsd: EsdPillarId[];
}

export interface WasteItem {
  id: string;
  name: string;
  category: WasteCategory;
  emoji: string;
  hint: string;
}

export interface WasteZone {
  id: WasteCategory;
  title: string;
  desc: string;
  headerBg: string;
  zoneBg: string;
  badgeText: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ProjectComment {
  author: string;
  text: string;
}

export interface PeerProject {
  id: string;
  groupName: string;
  members: string;
  productType: string;
  title: string;
  summary: string;
  esdHighlight: string;
  likes: number;
  comments: ProjectComment[];
}

export interface StudentProfile {
  name: string;
  className: string;
  groupName: string;
  groupMembers: string;
}

export interface ObservationRow {
  id: number;
  wasteName: string;
  category: ObservationCategory;
  quantity: string;
  location: string;
  source: string;
}

export type NewObservationRow = Omit<ObservationRow, 'id'>;

export interface ExperimentLog {
  id: number;
  day: string;
  organicCond: string;
  plasticCond: string;
  notes: string;
}

export type NewExperimentLog = Omit<ExperimentLog, 'id'>;

export interface SolutionRow {
  action: string;
  lingkungan: string;
  sosial: string;
  ekonomi: string;
}

export type SolutionKey = 'reduce' | 'reuse' | 'recycle';

export type Solutions3R = Record<SolutionKey, SolutionRow>;

export interface StudentProduct {
  type: string;
  title: string;
  description: string;
  /** Tautan (link) file produk; nama field dipertahankan agar kompatibel dengan data lama. */
  fileName: string;
  submitted: boolean;
  likes: number;
  comments: ProjectComment[];
}

export interface TeacherGrades {
  lkpd: number;
  eksperimen: number;
  produk: number;
  presentasi: number;
  appreciationNote: string;
}

export interface DragCheckResult {
  isCorrect: boolean;
  wrongItems: WasteItem[];
  message: string;
}

export type QuizAnswers = Record<number, number>;

export type ItemPlacements = Record<string, PlacementValue>;

export interface GroupMonitoring {
  name: string;
  leader: string;
  progress: string;
  status: string;
  isCurrentUser: boolean;
}
