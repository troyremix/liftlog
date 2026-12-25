export type MuscleGroup = '胸' | '背' | '腿' | '肩' | '手臂' | '核心' | '其他';

export interface ExerciseDefinition {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  defaultRestSeconds: number;
  isCustom?: boolean;
}

export interface WorkoutSet {
  id: string;
  weightKg: number;
  reps: number;
  completed: boolean;
  completedAt?: string;
  isPR?: boolean;
}

export interface WorkoutExerciseEntry {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  restSeconds: number;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  title: string;
  startedAt: string;
  finishedAt?: string;
  durationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
  exercises: WorkoutExerciseEntry[];
  notes?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  subtitle: string;
  accentColor: string;
  exerciseIds: string[];
}

export interface BodyMetricEntry {
  id: string;
  dateISO: string; // YYYY-MM-DD
  recordedAt: string;
  weightKg: number;
  bodyFatPct?: number;
  chestCm?: number;
  waistCm?: number;
  armCm?: number;
  thighCm?: number;
  note?: string;
}

export interface VO2MaxEntry {
  id: string;
  dateISO: string; // YYYY-MM-DD
  value: number; // mL/(kg·min)
  source: 'apple-health-shortcut' | 'voice' | 'manual';
  recordedAt: string;
}

export type PhotoTag = '正面' | '侧面' | '背面' | '状态';

export interface ProgressPhoto {
  id: string;
  uri: string;
  createdAt: string;
  weightKg?: number;
  tag: PhotoTag;
  note?: string;
}

export type VoiceAIProvider = 'gemini' | 'groq' | 'openai' | 'offline';

export interface ReminderSettings {
  enabled: boolean;
  /** iOS UNCalendarNotificationTrigger weekday: 1=周日, 2=周一 ... 7=周六 */
  weekdays: number[];
  hour: number;
  minute: number;
  restDefaultSeconds: number;
  voiceCountdown: boolean;
  hapticsEnabled: boolean;
  keepAwake: boolean;
  dailyStepGoal: number;
  vaultLocked: boolean;
  // AI Voice Recording Engine (100% stored locally on device)
  voiceProvider: VoiceAIProvider;
  geminiApiKey: string;
  geminiModel: string;
  whisperApiKey: string;
  whisperBaseUrl: string;
  whisperModel: string;
}

export interface ActiveRestTimer {
  startedAt: number;
  endsAt: number;
  totalSeconds: number;
  exerciseName: string;
  notificationId?: string;
}

export type TabKey = 'overview' | 'workout' | 'body' | 'vault' | 'settings';
