import {
  BodyMetricEntry,
  ExerciseDefinition,
  MuscleGroup,
  ReminderSettings,
  VO2MaxEntry,
  WorkoutSession,
  WorkoutTemplate,
} from '../types/models';
import { colors } from '../theme/appleTheme';

export const MUSCLE_GROUPS: MuscleGroup[] = ['胸', '背', '腿', '肩', '手臂', '核心', '其他'];

export const DEFAULT_EXERCISES: ExerciseDefinition[] = [
  // 胸
  { id: 'ex-bench-barbell', name: '平板杠铃卧推', muscleGroup: '胸', defaultRestSeconds: 120 },
  { id: 'ex-incline-db', name: '上斜哑铃卧推', muscleGroup: '胸', defaultRestSeconds: 90 },
  { id: 'ex-cable-fly', name: '龙门架夹胸', muscleGroup: '胸', defaultRestSeconds: 60 },
  { id: 'ex-dips', name: '双杠臂屈伸', muscleGroup: '胸', defaultRestSeconds: 90 },
  // 背
  { id: 'ex-deadlift', name: '传统杠铃硬拉', muscleGroup: '背', defaultRestSeconds: 150 },
  { id: 'ex-pullup', name: '引体向上', muscleGroup: '背', defaultRestSeconds: 90 },
  { id: 'ex-lat-pulldown', name: '宽握高位下拉', muscleGroup: '背', defaultRestSeconds: 90 },
  { id: 'ex-barbell-row', name: '俯身杠铃划船', muscleGroup: '背', defaultRestSeconds: 90 },
  { id: 'ex-seated-row', name: '坐姿绳索划船', muscleGroup: '背', defaultRestSeconds: 75 },
  // 腿
  { id: 'ex-squat', name: '杠铃深蹲', muscleGroup: '腿', defaultRestSeconds: 150 },
  { id: 'ex-leg-press', name: '倒蹬腿举', muscleGroup: '腿', defaultRestSeconds: 120 },
  { id: 'ex-rdl', name: '罗马尼亚硬拉', muscleGroup: '腿', defaultRestSeconds: 120 },
  { id: 'ex-leg-extension', name: '坐姿腿屈伸', muscleGroup: '腿', defaultRestSeconds: 60 },
  { id: 'ex-calf-raise', name: '站姿提踵', muscleGroup: '腿', defaultRestSeconds: 60 },
  // 肩
  { id: 'ex-ohp', name: '坐姿哑铃推举', muscleGroup: '肩', defaultRestSeconds: 90 },
  { id: 'ex-lateral-raise', name: '哑铃侧平举', muscleGroup: '肩', defaultRestSeconds: 60 },
  { id: 'ex-face-pull', name: '绳索面拉', muscleGroup: '肩', defaultRestSeconds: 60 },
  // 手臂
  { id: 'ex-barbell-curl', name: '杠铃二头弯举', muscleGroup: '手臂', defaultRestSeconds: 60 },
  { id: 'ex-hammer-curl', name: '哑铃锤式弯举', muscleGroup: '手臂', defaultRestSeconds: 60 },
  { id: 'ex-tricep-pushdown', name: '绳索三头下压', muscleGroup: '手臂', defaultRestSeconds: 60 },
  // 核心
  { id: 'ex-hanging-raise', name: '悬垂举腿', muscleGroup: '核心', defaultRestSeconds: 60 },
  { id: 'ex-cable-crunch', name: '跪姿绳索卷腹', muscleGroup: '核心', defaultRestSeconds: 60 },
];

export const WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-push',
    name: '推日 · 胸肩三头',
    subtitle: '卧推 / 上斜哑铃 / 推举 / 侧平举 / 绳索下压',
    accentColor: colors.blue,
    exerciseIds: ['ex-bench-barbell', 'ex-incline-db', 'ex-ohp', 'ex-lateral-raise', 'ex-tricep-pushdown'],
  },
  {
    id: 'tpl-pull',
    name: '拉日 · 背部二头',
    subtitle: '引体向上 / 高位下拉 / 杠铃划船 / 面拉 / 弯举',
    accentColor: colors.green,
    exerciseIds: ['ex-pullup', 'ex-lat-pulldown', 'ex-barbell-row', 'ex-face-pull', 'ex-barbell-curl'],
  },
  {
    id: 'tpl-legs',
    name: '下肢 · 练腿日',
    subtitle: '杠铃深蹲 / 罗马尼亚硬拉 / 腿举 / 腿屈伸 / 悬垂举腿',
    accentColor: colors.orange,
    exerciseIds: ['ex-squat', 'ex-rdl', 'ex-leg-press', 'ex-leg-extension', 'ex-hanging-raise'],
  },
  {
    id: 'tpl-full',
    name: '经典全身强化',
    subtitle: '深蹲 / 卧推 / 划船 / 推举',
    accentColor: colors.indigo,
    exerciseIds: ['ex-squat', 'ex-bench-barbell', 'ex-barbell-row', 'ex-ohp'],
  },
];

export const DEFAULT_SETTINGS: ReminderSettings = {
  enabled: false,
  weekdays: [2, 4, 6], // 周一、周三、周五
  hour: 19,
  minute: 30,
  restDefaultSeconds: 90,
  voiceCountdown: true,
  hapticsEnabled: true,
  keepAwake: true,
  dailyStepGoal: 8000,
  vaultLocked: true,
  voiceProvider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  whisperApiKey: '',
  whisperBaseUrl: 'https://api.groq.com/openai/v1',
  whisperModel: 'whisper-large-v3-turbo',
};

export function createDemoData(): {
  workouts: WorkoutSession[];
  bodyMetrics: BodyMetricEntry[];
  vo2MaxEntries: VO2MaxEntry[];
} {
  const now = new Date();
  const daysAgo = (d: number, hour = 19) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt;
  };
  const toISODate = (dt: Date) => {
    const y = dt.getFullYear();
    const m = `${dt.getMonth() + 1}`.padStart(2, '0');
    const day = `${dt.getDate()}`.padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const w1 = daysAgo(12);
  const w2 = daysAgo(9);
  const w3 = daysAgo(6);
  const w4 = daysAgo(3);
  const w5 = daysAgo(1);

  const workouts: WorkoutSession[] = [
    {
      id: 'demo-w5',
      title: '推日 · 胸肩三头',
      startedAt: w5.toISOString(),
      finishedAt: new Date(w5.getTime() + 52 * 60 * 1000).toISOString(),
      durationSeconds: 52 * 60,
      totalVolumeKg: 6680,
      totalSets: 11,
      prCount: 1,
      exercises: [
        {
          id: 'dw5-e1',
          exerciseId: 'ex-bench-barbell',
          exerciseName: '平板杠铃卧推',
          muscleGroup: '胸',
          restSeconds: 120,
          sets: [
            { id: 's1', weightKg: 60, reps: 10, completed: true },
            { id: 's2', weightKg: 70, reps: 8, completed: true },
            { id: 's3', weightKg: 75, reps: 6, completed: true },
            { id: 's4', weightKg: 77.5, reps: 6, completed: true, isPR: true },
          ],
        },
        {
          id: 'dw5-e2',
          exerciseId: 'ex-incline-db',
          exerciseName: '上斜哑铃卧推',
          muscleGroup: '胸',
          restSeconds: 90,
          sets: [
            { id: 's5', weightKg: 48, reps: 10, completed: true },
            { id: 's6', weightKg: 52, reps: 10, completed: true },
            { id: 's7', weightKg: 52, reps: 9, completed: true },
          ],
        },
        {
          id: 'dw5-e3',
          exerciseId: 'ex-ohp',
          exerciseName: '坐姿哑铃推举',
          muscleGroup: '肩',
          restSeconds: 90,
          sets: [
            { id: 's8', weightKg: 36, reps: 10, completed: true },
            { id: 's9', weightKg: 40, reps: 8, completed: true },
            { id: 's10', weightKg: 40, reps: 8, completed: true },
            { id: 's11', weightKg: 36, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-w4',
      title: '下肢 · 练腿日',
      startedAt: w4.toISOString(),
      finishedAt: new Date(w4.getTime() + 58 * 60 * 1000).toISOString(),
      durationSeconds: 58 * 60,
      totalVolumeKg: 7420,
      totalSets: 8,
      prCount: 1,
      exercises: [
        {
          id: 'dw4-e1',
          exerciseId: 'ex-squat',
          exerciseName: '杠铃深蹲',
          muscleGroup: '腿',
          restSeconds: 150,
          sets: [
            { id: 's1', weightKg: 80, reps: 8, completed: true },
            { id: 's2', weightKg: 95, reps: 6, completed: true },
            { id: 's3', weightKg: 102.5, reps: 5, completed: true, isPR: true },
            { id: 's4', weightKg: 95, reps: 6, completed: true },
          ],
        },
        {
          id: 'dw4-e2',
          exerciseId: 'ex-rdl',
          exerciseName: '罗马尼亚硬拉',
          muscleGroup: '腿',
          restSeconds: 120,
          sets: [
            { id: 's5', weightKg: 80, reps: 10, completed: true },
            { id: 's6', weightKg: 90, reps: 8, completed: true },
            { id: 's7', weightKg: 90, reps: 8, completed: true },
            { id: 's8', weightKg: 80, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-w3',
      title: '拉日 · 背部二头',
      startedAt: w3.toISOString(),
      finishedAt: new Date(w3.getTime() + 47 * 60 * 1000).toISOString(),
      durationSeconds: 47 * 60,
      totalVolumeKg: 5490,
      totalSets: 8,
      prCount: 0,
      exercises: [
        {
          id: 'dw3-e1',
          exerciseId: 'ex-lat-pulldown',
          exerciseName: '宽握高位下拉',
          muscleGroup: '背',
          restSeconds: 90,
          sets: [
            { id: 's1', weightKg: 55, reps: 12, completed: true },
            { id: 's2', weightKg: 60, reps: 10, completed: true },
            { id: 's3', weightKg: 65, reps: 8, completed: true },
            { id: 's4', weightKg: 60, reps: 10, completed: true },
          ],
        },
        {
          id: 'dw3-e2',
          exerciseId: 'ex-barbell-row',
          exerciseName: '俯身杠铃划船',
          muscleGroup: '背',
          restSeconds: 90,
          sets: [
            { id: 's5', weightKg: 65, reps: 10, completed: true },
            { id: 's6', weightKg: 70, reps: 8, completed: true },
            { id: 's7', weightKg: 70, reps: 8, completed: true },
            { id: 's8', weightKg: 65, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-w2',
      title: '推日 · 胸肩三头',
      startedAt: w2.toISOString(),
      finishedAt: new Date(w2.getTime() + 49 * 60 * 1000).toISOString(),
      durationSeconds: 49 * 60,
      totalVolumeKg: 5980,
      totalSets: 8,
      prCount: 0,
      exercises: [
        {
          id: 'dw2-e1',
          exerciseId: 'ex-bench-barbell',
          exerciseName: '平板杠铃卧推',
          muscleGroup: '胸',
          restSeconds: 120,
          sets: [
            { id: 's1', weightKg: 60, reps: 10, completed: true },
            { id: 's2', weightKg: 70, reps: 8, completed: true },
            { id: 's3', weightKg: 72.5, reps: 6, completed: true },
            { id: 's4', weightKg: 72.5, reps: 6, completed: true },
          ],
        },
        {
          id: 'dw2-e2',
          exerciseId: 'ex-incline-db',
          exerciseName: '上斜哑铃卧推',
          muscleGroup: '胸',
          restSeconds: 90,
          sets: [
            { id: 's5', weightKg: 44, reps: 10, completed: true },
            { id: 's6', weightKg: 48, reps: 10, completed: true },
            { id: 's7', weightKg: 48, reps: 9, completed: true },
            { id: 's8', weightKg: 44, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-w1',
      title: '经典全身强化',
      startedAt: w1.toISOString(),
      finishedAt: new Date(w1.getTime() + 50 * 60 * 1000).toISOString(),
      durationSeconds: 50 * 60,
      totalVolumeKg: 5120,
      totalSets: 6,
      prCount: 0,
      exercises: [
        {
          id: 'dw1-e1',
          exerciseId: 'ex-bench-barbell',
          exerciseName: '平板杠铃卧推',
          muscleGroup: '胸',
          restSeconds: 120,
          sets: [
            { id: 's1', weightKg: 60, reps: 10, completed: true },
            { id: 's2', weightKg: 67.5, reps: 8, completed: true },
            { id: 's3', weightKg: 70, reps: 6, completed: true },
          ],
        },
        {
          id: 'dw1-e2',
          exerciseId: 'ex-squat',
          exerciseName: '杠铃深蹲',
          muscleGroup: '腿',
          restSeconds: 150,
          sets: [
            { id: 's4', weightKg: 80, reps: 8, completed: true },
            { id: 's5', weightKg: 90, reps: 6, completed: true },
            { id: 's6', weightKg: 95, reps: 5, completed: true },
          ],
        },
      ],
    },
  ];

  const bodyPoints = [
    { d: 28, w: 73.6, bf: 18.8, chest: 97.5, waist: 82.8, arm: 34.4, thigh: 56.2 },
    { d: 21, w: 73.1, bf: 18.4, chest: 97.8, waist: 82.1, arm: 34.6, thigh: 56.4 },
    { d: 14, w: 72.7, bf: 17.9, chest: 98.2, waist: 81.4, arm: 34.9, thigh: 56.6 },
    { d: 7, w: 72.3, bf: 17.5, chest: 98.6, waist: 80.7, arm: 35.1, thigh: 56.9 },
    { d: 1, w: 71.9, bf: 17.1, chest: 99.0, waist: 80.2, arm: 35.4, thigh: 57.1 },
  ];

  const bodyMetrics: BodyMetricEntry[] = bodyPoints.map((p, idx) => {
    const dt = daysAgo(p.d, 8);
    return {
      id: `demo-bm-${idx}`,
      dateISO: toISODate(dt),
      recordedAt: dt.toISOString(),
      weightKg: p.w,
      bodyFatPct: p.bf,
      chestCm: p.chest,
      waistCm: p.waist,
      armCm: p.arm,
      thighCm: p.thigh,
    };
  });

  const vo2Points = [
    { d: 42, v: 44.3 },
    { d: 35, v: 44.8 },
    { d: 28, v: 45.2 },
    { d: 21, v: 45.9 },
    { d: 14, v: 46.1 },
    { d: 9, v: 46.7 },
    { d: 4, v: 47.0 },
    { d: 1, v: 47.4 },
  ];

  const vo2MaxEntries: VO2MaxEntry[] = vo2Points.map((p, idx) => {
    const dt = daysAgo(p.d, 18);
    return {
      id: `demo-vo2-${idx}`,
      dateISO: toISODate(dt),
      value: p.v,
      source: 'apple-health-shortcut',
      recordedAt: dt.toISOString(),
    };
  });

  return { workouts, bodyMetrics, vo2MaxEntries };
}
