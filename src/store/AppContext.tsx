import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  ActiveRestTimer,
  BodyMetricEntry,
  ExerciseDefinition,
  MuscleGroup,
  PhotoTag,
  ProgressPhoto,
  ReminderSettings,
  VO2MaxEntry,
  WorkoutExerciseEntry,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/models';
import { ParsedVoiceWorkoutResult } from '../services/voiceWorkoutParser';
import { createDemoData, DEFAULT_EXERCISES, DEFAULT_SETTINGS } from '../data/defaultExercises';
import {
  cancelScheduledNotification,
  deletePersistedPhoto,
  hapticCountdownTick,
  hapticPRCelebration,
  hapticRestComplete,
  hapticSetComplete,
  scheduleRestNotification,
  speakText,
  stopSpeech,
  syncWeeklyTrainingReminders,
} from '../services/nativeServices';

const STORAGE_KEYS = {
  WORKOUTS: 'liftlog_workouts_v1',
  ACTIVE_WORKOUT: 'liftlog_active_workout_v1',
  EXERCISES: 'liftlog_exercises_v1',
  BODY_METRICS: 'liftlog_body_metrics_v1',
  VO2MAX: 'liftlog_vo2max_v1',
  PHOTOS: 'liftlog_photos_v1',
  SETTINGS: 'liftlog_settings_v1',
};

export function estimateOneRM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export interface ExerciseBestRecord {
  maxWeight: number;
  maxWeightReps: number;
  maxOneRM: number;
  bestSetLabel: string;
  achievedDateISO: string;
  lastSetLabel?: string;
  lastDateISO?: string;
}

interface AppContextValue {
  hydrated: boolean;
  workouts: WorkoutSession[];
  activeWorkout: WorkoutSession | null;
  exercises: ExerciseDefinition[];
  bodyMetrics: BodyMetricEntry[];
  vo2MaxEntries: VO2MaxEntry[];
  photos: ProgressPhoto[];
  settings: ReminderSettings;

  // Rest timer state
  restTimer: ActiveRestTimer | null;
  restRemainingSeconds: number;
  startRestTimer: (seconds: number, exerciseName: string) => Promise<void>;
  adjustRestTimer: (deltaSeconds: number) => Promise<void>;
  cancelRestTimer: () => Promise<void>;

  // Workout actions
  startEmptyWorkout: (title?: string) => void;
  startTemplateWorkout: (template: WorkoutTemplate) => void;
  updateActiveWorkoutTitle: (title: string) => void;
  addExerciseToActiveWorkout: (exercise: ExerciseDefinition) => void;
  removeExerciseFromActiveWorkout: (entryId: string) => void;
  updateExerciseRestSeconds: (entryId: string, seconds: number) => void;
  addSetToExercise: (entryId: string) => void;
  removeSetFromExercise: (entryId: string, setId: string) => void;
  updateSetValues: (entryId: string, setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps'>>) => void;
  toggleSetCompleted: (entryId: string, setId: string) => { isPR: boolean; completed: boolean };
  finishActiveWorkout: (notes?: string) => WorkoutSession | null;
  discardActiveWorkout: () => void;
  deleteWorkoutSession: (workoutId: string) => void;

  // Exercise library
  addCustomExercise: (name: string, muscleGroup: MuscleGroup, defaultRestSeconds: number) => ExerciseDefinition;
  getExerciseBestRecord: (exerciseId: string) => ExerciseBestRecord | null;

  // Body metrics
  addBodyMetric: (entry: Omit<BodyMetricEntry, 'id' | 'recordedAt'>) => void;
  deleteBodyMetric: (id: string) => void;

  // Apple Health VO2max
  addVO2MaxEntry: (dateISO: string, value: number, source?: VO2MaxEntry['source']) => void;
  importVO2MaxBatch: (
    samples: { dateISO: string; value: number }[],
    source?: VO2MaxEntry['source']
  ) => number;
  deleteVO2MaxEntry: (id: string) => void;

  // Photos vault
  addProgressPhoto: (payload: { uri: string; weightKg?: number; tag: PhotoTag; note?: string }) => void;
  deleteProgressPhoto: (id: string) => void;

  // Settings
  updateSettings: (patch: Partial<ReminderSettings>) => Promise<{ permissionDenied?: boolean }>;

  // Voice quick-log actions
  saveVoiceParsedLog: (
    parsed: ParsedVoiceWorkoutResult,
    options?: { includeBodyMetric?: boolean }
  ) => { savedWorkout: WorkoutSession | null; savedBodyMetric: boolean; prCount: number };
  appendVoiceExercisesToActive: (parsed: ParsedVoiceWorkoutResult) => { addedCount: number; prCount: number };

  // Demo & Reset
  loadDemoData: () => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function sortWorkoutsDesc(list: WorkoutSession[]): WorkoutSession[] {
  return [...list].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}

const makeId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function summarizeWorkout(session: WorkoutSession): { totalVolumeKg: number; totalSets: number; prCount: number } {
  let totalVolumeKg = 0;
  let totalSets = 0;
  let prCount = 0;
  for (const ex of session.exercises) {
    for (const s of ex.sets) {
      if (s.completed) {
        totalSets += 1;
        totalVolumeKg += Math.round(s.weightKg * s.reps * 10) / 10;
        if (s.isPR) prCount += 1;
      }
    }
  }
  return { totalVolumeKg: Math.round(totalVolumeKg), totalSets, prCount };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [workouts, setWorkouts] = useState<WorkoutSession[]>([]);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutSession | null>(null);
  const [exercises, setExercises] = useState<ExerciseDefinition[]>(DEFAULT_EXERCISES);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetricEntry[]>([]);
  const [vo2MaxEntries, setVo2MaxEntries] = useState<VO2MaxEntry[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_SETTINGS);

  const [restTimer, setRestTimer] = useState<ActiveRestTimer | null>(null);
  const [restRemainingSeconds, setRestRemainingSeconds] = useState(0);
  const lastSpokenSecondRef = useRef<number | null>(null);
  const completedTimerStartedAtRef = useRef<number | null>(null);

  // Hydrate persisted state from AsyncStorage
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const pairs = await AsyncStorage.multiGet(Object.values(STORAGE_KEYS));
        const map = new Map(pairs);
        if (!mounted) return;

        const wRaw = map.get(STORAGE_KEYS.WORKOUTS);
        if (wRaw) setWorkouts(JSON.parse(wRaw));

        const awRaw = map.get(STORAGE_KEYS.ACTIVE_WORKOUT);
        if (awRaw) setActiveWorkout(JSON.parse(awRaw));

        const exRaw = map.get(STORAGE_KEYS.EXERCISES);
        if (exRaw) {
          const parsed: ExerciseDefinition[] = JSON.parse(exRaw);
          if (Array.isArray(parsed) && parsed.length > 0) setExercises(parsed);
        }

        const bmRaw = map.get(STORAGE_KEYS.BODY_METRICS);
        if (bmRaw) setBodyMetrics(JSON.parse(bmRaw));

        const vo2Raw = map.get(STORAGE_KEYS.VO2MAX);
        if (vo2Raw) setVo2MaxEntries(JSON.parse(vo2Raw));

        const phRaw = map.get(STORAGE_KEYS.PHOTOS);
        if (phRaw) setPhotos(JSON.parse(phRaw));

        const stRaw = map.get(STORAGE_KEYS.SETTINGS);
        if (stRaw) {
          setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(stRaw) });
        }
      } catch {
        // start with defaults if storage read fails
      } finally {
        if (mounted) setHydrated(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist slices when updated post-hydration
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEYS.WORKOUTS, JSON.stringify(workouts)).catch(() => {});
  }, [workouts, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (activeWorkout) {
      AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(activeWorkout)).catch(() => {});
    } else {
      AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT).catch(() => {});
    }
  }, [activeWorkout, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEYS.EXERCISES, JSON.stringify(exercises)).catch(() => {});
  }, [exercises, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEYS.BODY_METRICS, JSON.stringify(bodyMetrics)).catch(() => {});
  }, [bodyMetrics, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEYS.VO2MAX, JSON.stringify(vo2MaxEntries)).catch(() => {});
  }, [vo2MaxEntries, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEYS.PHOTOS, JSON.stringify(photos)).catch(() => {});
  }, [photos, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings)).catch(() => {});
  }, [settings, hydrated]);

  // Keep screen awake during active workout if enabled
  useEffect(() => {
    if (activeWorkout && settings.keepAwake) {
      activateKeepAwakeAsync('liftlog-workout').catch(() => {});
      return () => {
        deactivateKeepAwake('liftlog-workout').catch(() => {});
      };
    }
    return undefined;
  }, [Boolean(activeWorkout), settings.keepAwake]);

  // Global timestamp-based Rest Timer loop (stays exact across app backgrounding!)
  useEffect(() => {
    if (!restTimer) {
      setRestRemainingSeconds(0);
      lastSpokenSecondRef.current = null;
      return;
    }

    const tick = () => {
      const rem = Math.max(0, Math.ceil((restTimer.endsAt - Date.now()) / 1000));
      setRestRemainingSeconds(rem);

      if (rem > 0 && rem <= 3 && lastSpokenSecondRef.current !== rem) {
        lastSpokenSecondRef.current = rem;
        if (AppState.currentState === 'active') {
          hapticCountdownTick(settings.hapticsEnabled);
          if (settings.voiceCountdown) {
            speakText(`${rem}`);
          }
        }
      }

      if (rem <= 0 && completedTimerStartedAtRef.current !== restTimer.startedAt) {
        completedTimerStartedAtRef.current = restTimer.startedAt;
        if (AppState.currentState === 'active') {
          hapticRestComplete(settings.hapticsEnabled);
          if (settings.voiceCountdown) {
            speakText('休息结束，开始下一组');
          }
        }
        setRestTimer(null);
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });

    return () => {
      clearInterval(interval);
      appSub.remove();
    };
  }, [restTimer, settings.hapticsEnabled, settings.voiceCountdown]);

  const startRestTimer = useCallback(
    async (seconds: number, exerciseName: string) => {
      const safeSecs = Math.max(5, Math.round(seconds));
      const now = Date.now();
      const prevNotif = restTimer?.notificationId;
      lastSpokenSecondRef.current = null;
      completedTimerStartedAtRef.current = null;
      const notificationId = await scheduleRestNotification(safeSecs, exerciseName, prevNotif);
      setRestTimer({
        startedAt: now,
        endsAt: now + safeSecs * 1000,
        totalSeconds: safeSecs,
        exerciseName,
        notificationId,
      });
      setRestRemainingSeconds(safeSecs);
    },
    [restTimer?.notificationId]
  );

  const adjustRestTimer = useCallback(
    async (deltaSeconds: number) => {
      if (!restTimer) return;
      const currentRem = Math.max(0, Math.ceil((restTimer.endsAt - Date.now()) / 1000));
      const nextRem = Math.max(5, currentRem + deltaSeconds);
      const nextTotal = Math.max(restTimer.totalSeconds, nextRem);
      lastSpokenSecondRef.current = null;
      const notificationId = await scheduleRestNotification(
        nextRem,
        restTimer.exerciseName,
        restTimer.notificationId
      );
      setRestTimer({
        ...restTimer,
        endsAt: Date.now() + nextRem * 1000,
        totalSeconds: nextTotal,
        notificationId,
      });
      setRestRemainingSeconds(nextRem);
    },
    [restTimer]
  );

  const cancelRestTimer = useCallback(async () => {
    stopSpeech();
    if (restTimer?.notificationId) {
      await cancelScheduledNotification(restTimer.notificationId);
    }
    setRestTimer(null);
    setRestRemainingSeconds(0);
  }, [restTimer?.notificationId]);

  // Historical best records per exerciseId (tracks maxWeight, best 1RM, date achieved & most recent session)
  const bestRecordMap = useMemo(() => {
    const map = new Map<string, ExerciseBestRecord>();
    // workouts are sorted descending (newest first)
    for (const w of workouts) {
      const wDate = new Date(w.startedAt);
      const wISO = `${wDate.getFullYear()}-${`${wDate.getMonth() + 1}`.padStart(2, '0')}-${`${wDate.getDate()}`.padStart(2, '0')}`;

      for (const ex of w.exercises) {
        let sessionTopWeight = -1;
        let sessionTopReps = 0;
        for (const s of ex.sets) {
          if (!s.completed || s.reps <= 0) continue;
          if (s.weightKg > sessionTopWeight || (s.weightKg === sessionTopWeight && s.reps > sessionTopReps)) {
            sessionTopWeight = s.weightKg;
            sessionTopReps = s.reps;
          }
        }

        for (const s of ex.sets) {
          if (!s.completed || s.reps <= 0) continue;
          const orm = estimateOneRM(s.weightKg, s.reps);
          const cur = map.get(ex.exerciseId);
          if (!cur) {
            map.set(ex.exerciseId, {
              maxWeight: s.weightKg,
              maxWeightReps: s.reps,
              maxOneRM: orm,
              bestSetLabel: s.weightKg > 0 ? `${s.weightKg}kg × ${s.reps}` : `自重 × ${s.reps}`,
              achievedDateISO: wISO,
              lastSetLabel:
                sessionTopWeight > 0
                  ? `${sessionTopWeight}kg × ${sessionTopReps}`
                  : sessionTopReps > 0
                    ? `自重 × ${sessionTopReps}`
                    : undefined,
              lastDateISO: wISO,
            });
          } else {
            const isHeavier =
              s.weightKg > cur.maxWeight ||
              (s.weightKg === cur.maxWeight && s.reps > cur.maxWeightReps);
            const nextOneRM = Math.max(cur.maxOneRM, orm);
            if (isHeavier) {
              map.set(ex.exerciseId, {
                ...cur,
                maxWeight: s.weightKg,
                maxWeightReps: s.reps,
                maxOneRM: nextOneRM,
                bestSetLabel: s.weightKg > 0 ? `${s.weightKg}kg × ${s.reps}` : `自重 × ${s.reps}`,
                achievedDateISO: wISO,
              });
            } else if (nextOneRM > cur.maxOneRM) {
              map.set(ex.exerciseId, {
                ...cur,
                maxOneRM: nextOneRM,
              });
            }
          }
        }
      }
    }
    return map;
  }, [workouts]);

  const getExerciseBestRecord = useCallback(
    (exerciseId: string): ExerciseBestRecord | null => bestRecordMap.get(exerciseId) ?? null,
    [bestRecordMap]
  );

  // Get last session's sets for smart prefill
  const getLastSetsForExercise = useCallback(
    (exerciseId: string): WorkoutSet[] => {
      for (const w of workouts) {
        const found = w.exercises.find((e) => e.exerciseId === exerciseId);
        if (found && found.sets.length > 0) {
          return found.sets.slice(0, 4).map((s) => ({
            id: makeId('set'),
            weightKg: s.weightKg,
            reps: s.reps,
            completed: false,
          }));
        }
      }
      return [
        { id: makeId('set'), weightKg: 40, reps: 10, completed: false },
        { id: makeId('set'), weightKg: 40, reps: 10, completed: false },
        { id: makeId('set'), weightKg: 40, reps: 10, completed: false },
      ];
    },
    [workouts]
  );

  const startEmptyWorkout = useCallback((title?: string) => {
    const now = new Date();
    const defaultTitle = title || `${now.getMonth() + 1}月${now.getDate()}日 力量训练`;
    setActiveWorkout({
      id: makeId('wo'),
      title: defaultTitle,
      startedAt: now.toISOString(),
      durationSeconds: 0,
      totalVolumeKg: 0,
      totalSets: 0,
      prCount: 0,
      exercises: [],
    });
  }, []);

  const startTemplateWorkout = useCallback(
    (template: WorkoutTemplate) => {
      const now = new Date();
      const entries: WorkoutExerciseEntry[] = template.exerciseIds
        .map((exId) => exercises.find((e) => e.id === exId))
        .filter((e): e is ExerciseDefinition => Boolean(e))
        .map((ex) => ({
          id: makeId('we'),
          exerciseId: ex.id,
          exerciseName: ex.name,
          muscleGroup: ex.muscleGroup,
          restSeconds: ex.defaultRestSeconds || settings.restDefaultSeconds,
          sets: getLastSetsForExercise(ex.id),
        }));

      setActiveWorkout({
        id: makeId('wo'),
        title: template.name,
        startedAt: now.toISOString(),
        durationSeconds: 0,
        totalVolumeKg: 0,
        totalSets: 0,
        prCount: 0,
        exercises: entries,
      });
    },
    [exercises, getLastSetsForExercise, settings.restDefaultSeconds]
  );

  const updateActiveWorkoutTitle = useCallback((title: string) => {
    setActiveWorkout((prev) => (prev ? { ...prev, title } : prev));
  }, []);

  const addExerciseToActiveWorkout = useCallback(
    (exercise: ExerciseDefinition) => {
      setActiveWorkout((prev) => {
        if (!prev) return prev;
        const entry: WorkoutExerciseEntry = {
          id: makeId('we'),
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          muscleGroup: exercise.muscleGroup,
          restSeconds: exercise.defaultRestSeconds || settings.restDefaultSeconds,
          sets: getLastSetsForExercise(exercise.id),
        };
        return { ...prev, exercises: [...prev.exercises, entry] };
      });
    },
    [getLastSetsForExercise, settings.restDefaultSeconds]
  );

  const removeExerciseFromActiveWorkout = useCallback((entryId: string) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return { ...prev, exercises: prev.exercises.filter((e) => e.id !== entryId) };
    });
  }, []);

  const updateExerciseRestSeconds = useCallback((entryId: string, seconds: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((e) => (e.id === entryId ? { ...e, restSeconds: seconds } : e)),
      };
    });
  }, []);

  const addSetToExercise = useCallback((entryId: string) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((e) => {
          if (e.id !== entryId) return e;
          const last = e.sets[e.sets.length - 1];
          const nextSet: WorkoutSet = {
            id: makeId('set'),
            weightKg: last ? last.weightKg : 40,
            reps: last ? last.reps : 10,
            completed: false,
          };
          return { ...e, sets: [...e.sets, nextSet] };
        }),
      };
    });
  }, []);

  const removeSetFromExercise = useCallback((entryId: string, setId: string) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((e) => {
          if (e.id !== entryId) return e;
          return { ...e, sets: e.sets.filter((s) => s.id !== setId) };
        }),
      };
    });
  }, []);

  const updateSetValues = useCallback(
    (entryId: string, setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps'>>) => {
      setActiveWorkout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          exercises: prev.exercises.map((e) => {
            if (e.id !== entryId) return e;
            return {
              ...e,
              sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            };
          }),
        };
      });
    },
    []
  );

  const toggleSetCompleted = useCallback(
    (entryId: string, setId: string): { isPR: boolean; completed: boolean } => {
      let result = { isPR: false, completed: false };
      let triggerRest: { seconds: number; name: string } | null = null;

      setActiveWorkout((prev) => {
        if (!prev) return prev;
        const targetEntry = prev.exercises.find((e) => e.id === entryId);
        if (!targetEntry) return prev;
        const targetSet = targetEntry.sets.find((s) => s.id === setId);
        if (!targetSet) return prev;

        const nextCompleted = !targetSet.completed;
        let isPR = false;

        if (nextCompleted && targetSet.weightKg > 0 && targetSet.reps > 0) {
          const histBest = bestRecordMap.get(targetEntry.exerciseId);
          const thisORM = estimateOneRM(targetSet.weightKg, targetSet.reps);
          // Compare against historical best AND earlier completed sets in current session
          let sessionBestORM = histBest?.maxOneRM ?? 0;
          for (const s of targetEntry.sets) {
            if (s.id !== setId && s.completed) {
              sessionBestORM = Math.max(sessionBestORM, estimateOneRM(s.weightKg, s.reps));
            }
          }
          if (histBest && thisORM > sessionBestORM) {
            isPR = true;
          }
          triggerRest = {
            seconds: targetEntry.restSeconds || settings.restDefaultSeconds,
            name: targetEntry.exerciseName,
          };
        }

        result = { isPR, completed: nextCompleted };

        return {
          ...prev,
          exercises: prev.exercises.map((e) => {
            if (e.id !== entryId) return e;
            return {
              ...e,
              sets: e.sets.map((s) =>
                s.id === setId
                  ? {
                      ...s,
                      completed: nextCompleted,
                      completedAt: nextCompleted ? new Date().toISOString() : undefined,
                      isPR: nextCompleted ? isPR : false,
                    }
                  : s
              ),
            };
          }),
        };
      });

      if (result.completed) {
        if (result.isPR) {
          hapticPRCelebration(settings.hapticsEnabled);
        } else {
          hapticSetComplete(settings.hapticsEnabled);
        }
        if (triggerRest) {
          const rest = triggerRest as { seconds: number; name: string };
          startRestTimer(rest.seconds, rest.name).catch(() => {});
        }
      }

      return result;
    },
    [bestRecordMap, settings.hapticsEnabled, settings.restDefaultSeconds, startRestTimer]
  );

  const finishActiveWorkout = useCallback(
    (notes?: string): WorkoutSession | null => {
      if (!activeWorkout) return null;
      const finishedAt = new Date().toISOString();
      const durationSeconds = Math.max(
        60,
        Math.round((Date.now() - new Date(activeWorkout.startedAt).getTime()) / 1000)
      );
      const cleanedExercises = activeWorkout.exercises
        .map((e) => ({
          ...e,
          sets: e.sets.filter((s) => s.completed),
        }))
        .filter((e) => e.sets.length > 0);

      const summary = summarizeWorkout({ ...activeWorkout, exercises: cleanedExercises });
      const completedSession: WorkoutSession = {
        ...activeWorkout,
        finishedAt,
        durationSeconds,
        exercises: cleanedExercises,
        totalVolumeKg: summary.totalVolumeKg,
        totalSets: summary.totalSets,
        prCount: summary.prCount,
        notes: notes?.trim() || undefined,
      };

      setWorkouts((prev) => sortWorkoutsDesc([completedSession, ...prev]));
      setActiveWorkout(null);
      cancelRestTimer().catch(() => {});
      return completedSession;
    },
    [activeWorkout, cancelRestTimer]
  );

  const discardActiveWorkout = useCallback(() => {
    setActiveWorkout(null);
    cancelRestTimer().catch(() => {});
  }, [cancelRestTimer]);

  const deleteWorkoutSession = useCallback((workoutId: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
  }, []);

  const addCustomExercise = useCallback(
    (name: string, muscleGroup: MuscleGroup, defaultRestSeconds: number): ExerciseDefinition => {
      const def: ExerciseDefinition = {
        id: makeId('ex'),
        name: name.trim(),
        muscleGroup,
        defaultRestSeconds,
        isCustom: true,
      };
      setExercises((prev) => [def, ...prev]);
      return def;
    },
    []
  );

  const addBodyMetric = useCallback((entry: Omit<BodyMetricEntry, 'id' | 'recordedAt'>) => {
    const newItem: BodyMetricEntry = {
      ...entry,
      id: makeId('bm'),
      recordedAt: new Date().toISOString(),
    };
    setBodyMetrics((prev) => {
      const filtered = prev.filter((item) => item.dateISO !== entry.dateISO);
      return [...filtered, newItem].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    });
  }, []);

  const deleteBodyMetric = useCallback((id: string) => {
    setBodyMetrics((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addVO2MaxEntry = useCallback(
    (dateISO: string, value: number, source: VO2MaxEntry['source'] = 'manual') => {
      const rounded = Math.round(value * 10) / 10;
      const item: VO2MaxEntry = {
        id: makeId('vo2'),
        dateISO,
        value: rounded,
        source,
        recordedAt: new Date().toISOString(),
      };
      setVo2MaxEntries((prev) => {
        const filtered = prev.filter((e) => e.dateISO !== dateISO);
        return [...filtered, item].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
      });
    },
    []
  );

  const importVO2MaxBatch = useCallback(
    (
      samples: { dateISO: string; value: number }[],
      source: VO2MaxEntry['source'] = 'apple-health-shortcut'
    ): number => {
      if (samples.length === 0) return 0;
      const nowISO = new Date().toISOString();
      setVo2MaxEntries((prev) => {
        const map = new Map<string, VO2MaxEntry>();
        for (const e of prev) map.set(e.dateISO, e);
        for (const s of samples) {
          map.set(s.dateISO, {
            id: makeId('vo2'),
            dateISO: s.dateISO,
            value: Math.round(s.value * 10) / 10,
            source,
            recordedAt: nowISO,
          });
        }
        return Array.from(map.values()).sort((a, b) => a.dateISO.localeCompare(b.dateISO));
      });
      return samples.length;
    },
    []
  );

  const deleteVO2MaxEntry = useCallback((id: string) => {
    setVo2MaxEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const addProgressPhoto = useCallback(
    (payload: { uri: string; weightKg?: number; tag: PhotoTag; note?: string }) => {
      const item: ProgressPhoto = {
        id: makeId('ph'),
        uri: payload.uri,
        createdAt: new Date().toISOString(),
        weightKg: payload.weightKg,
        tag: payload.tag,
        note: payload.note?.trim() || undefined,
      };
      setPhotos((prev) => [item, ...prev]);
    },
    []
  );

  const deleteProgressPhoto = useCallback((id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) deletePersistedPhoto(target.uri);
      return prev.filter((p) => p.id !== id);
    });
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<ReminderSettings>): Promise<{ permissionDenied?: boolean }> => {
      const next: ReminderSettings = { ...settings, ...patch };
      setSettings(next);

      const reminderTouched =
        patch.enabled !== undefined ||
        patch.weekdays !== undefined ||
        patch.hour !== undefined ||
        patch.minute !== undefined;

      if (reminderTouched) {
        const res = await syncWeeklyTrainingReminders(next);
        if (next.enabled && !res.permissionGranted) {
          setSettings({ ...next, enabled: false });
          return { permissionDenied: true };
        }
      }
      return {};
    },
    [settings]
  );

  const saveVoiceParsedLog = useCallback(
    (
      parsed: ParsedVoiceWorkoutResult,
      options?: { includeBodyMetric?: boolean }
    ): { savedWorkout: WorkoutSession | null; savedBodyMetric: boolean; prCount: number } => {
      const includeBody = options?.includeBodyMetric ?? true;
      let savedBodyMetric = false;

      if (includeBody && parsed.bodyMetric) {
        const bm = parsed.bodyMetric;
        const latestW = bodyMetrics[bodyMetrics.length - 1]?.weightKg;
        const resolvedWeight = bm.weightKg ?? latestW;
        if (resolvedWeight && resolvedWeight > 0) {
          addBodyMetric({
            dateISO: parsed.dateISO,
            weightKg: resolvedWeight,
            bodyFatPct: bm.bodyFatPct,
            chestCm: bm.chestCm,
            waistCm: bm.waistCm,
            armCm: bm.armCm,
            thighCm: bm.thighCm,
            note: '语音快记自动归档',
          });
          savedBodyMetric = true;
        }
      }

      if (includeBody && parsed.vo2Max && parsed.vo2Max > 0) {
        addVO2MaxEntry(parsed.dateISO, parsed.vo2Max, 'voice');
        savedBodyMetric = true;
      }

      if (parsed.exercises.length === 0) {
        if (savedBodyMetric) hapticSetComplete(settings.hapticsEnabled);
        return { savedWorkout: null, savedBodyMetric, prCount: 0 };
      }

      // Register any brand-new custom exercises automatically
      const newDefs: ExerciseDefinition[] = [];
      const resolvedEntries: WorkoutExerciseEntry[] = parsed.exercises.map((draft) => {
        let exId = draft.exerciseId;
        if (!exId) {
          const existing = exercises.find(
            (e) => e.name.toLowerCase() === draft.exerciseName.trim().toLowerCase()
          );
          if (existing) {
            exId = existing.id;
          } else {
            const created: ExerciseDefinition = {
              id: makeId('ex'),
              name: draft.exerciseName.trim(),
              muscleGroup: draft.muscleGroup,
              defaultRestSeconds: draft.restSeconds || settings.restDefaultSeconds,
              isCustom: true,
            };
            newDefs.push(created);
            exId = created.id;
          }
        }

        const histBest = bestRecordMap.get(exId);
        let runningBestORM = histBest?.maxOneRM ?? 0;

        const sets: WorkoutSet[] = draft.sets.map((s) => {
          const orm = estimateOneRM(s.weightKg, s.reps);
          const isPR = Boolean(histBest && orm > runningBestORM && s.weightKg > 0 && s.reps > 0);
          if (isPR) runningBestORM = orm;
          return {
            id: makeId('set'),
            weightKg: s.weightKg,
            reps: s.reps,
            completed: true,
            completedAt: parsed.startedAtISO,
            isPR,
          };
        });

        return {
          id: makeId('we'),
          exerciseId: exId,
          exerciseName: draft.exerciseName.trim(),
          muscleGroup: draft.muscleGroup,
          restSeconds: draft.restSeconds || settings.restDefaultSeconds,
          sets,
        };
      });

      if (newDefs.length > 0) {
        setExercises((prev) => [...newDefs, ...prev]);
      }

      const totalSets = resolvedEntries.reduce((acc, e) => acc + e.sets.length, 0);
      const durationSeconds = (parsed.durationMinutes ?? Math.max(10, Math.round(totalSets * 3.5))) * 60;
      const startMs = new Date(parsed.startedAtISO).getTime();

      const draftSession: WorkoutSession = {
        id: makeId('wo'),
        title: parsed.title || `${parsed.dateLabel} 力量训练`,
        startedAt: parsed.startedAtISO,
        finishedAt: new Date(startMs + durationSeconds * 1000).toISOString(),
        durationSeconds,
        totalVolumeKg: 0,
        totalSets: 0,
        prCount: 0,
        exercises: resolvedEntries,
        notes: `语音记录：${parsed.rawText}`,
      };

      const summary = summarizeWorkout(draftSession);
      const finalSession: WorkoutSession = {
        ...draftSession,
        totalVolumeKg: summary.totalVolumeKg,
        totalSets: summary.totalSets,
        prCount: summary.prCount,
      };

      setWorkouts((prev) => sortWorkoutsDesc([finalSession, ...prev]));

      if (summary.prCount > 0) {
        hapticPRCelebration(settings.hapticsEnabled);
      } else {
        hapticSetComplete(settings.hapticsEnabled);
      }

      return { savedWorkout: finalSession, savedBodyMetric, prCount: summary.prCount };
    },
    [addBodyMetric, addVO2MaxEntry, bestRecordMap, bodyMetrics, exercises, settings.hapticsEnabled, settings.restDefaultSeconds]
  );

  const appendVoiceExercisesToActive = useCallback(
    (parsed: ParsedVoiceWorkoutResult): { addedCount: number; prCount: number } => {
      if (!activeWorkout || parsed.exercises.length === 0) {
        return { addedCount: 0, prCount: 0 };
      }

      const newDefs: ExerciseDefinition[] = [];
      let totalPRs = 0;

      const addedEntries: WorkoutExerciseEntry[] = parsed.exercises.map((draft) => {
        let exId = draft.exerciseId;
        if (!exId) {
          const existing = exercises.find(
            (e) => e.name.toLowerCase() === draft.exerciseName.trim().toLowerCase()
          );
          if (existing) {
            exId = existing.id;
          } else {
            const created: ExerciseDefinition = {
              id: makeId('ex'),
              name: draft.exerciseName.trim(),
              muscleGroup: draft.muscleGroup,
              defaultRestSeconds: draft.restSeconds || settings.restDefaultSeconds,
              isCustom: true,
            };
            newDefs.push(created);
            exId = created.id;
          }
        }

        const histBest = bestRecordMap.get(exId);
        let runningBestORM = histBest?.maxOneRM ?? 0;

        const sets: WorkoutSet[] = draft.sets.map((s) => {
          const orm = estimateOneRM(s.weightKg, s.reps);
          const isPR = Boolean(histBest && orm > runningBestORM && s.weightKg > 0 && s.reps > 0);
          if (isPR) {
            runningBestORM = orm;
            totalPRs += 1;
          }
          return {
            id: makeId('set'),
            weightKg: s.weightKg,
            reps: s.reps,
            completed: true,
            completedAt: new Date().toISOString(),
            isPR,
          };
        });

        return {
          id: makeId('we'),
          exerciseId: exId,
          exerciseName: draft.exerciseName.trim(),
          muscleGroup: draft.muscleGroup,
          restSeconds: draft.restSeconds || settings.restDefaultSeconds,
          sets,
        };
      });

      if (newDefs.length > 0) {
        setExercises((prev) => [...newDefs, ...prev]);
      }

      setActiveWorkout((prev) =>
        prev ? { ...prev, exercises: [...prev.exercises, ...addedEntries] } : prev
      );

      if (totalPRs > 0) {
        hapticPRCelebration(settings.hapticsEnabled);
      } else {
        hapticSetComplete(settings.hapticsEnabled);
      }

      return { addedCount: addedEntries.length, prCount: totalPRs };
    },
    [activeWorkout, bestRecordMap, exercises, settings.hapticsEnabled, settings.restDefaultSeconds]
  );

  const loadDemoData = useCallback(() => {
    const demo = createDemoData();
    setWorkouts(demo.workouts);
    setBodyMetrics(demo.bodyMetrics);
    setVo2MaxEntries(demo.vo2MaxEntries);
  }, []);

  const clearAllData = useCallback(() => {
    for (const p of photos) {
      deletePersistedPhoto(p.uri);
    }
    setWorkouts([]);
    setActiveWorkout(null);
    setBodyMetrics([]);
    setVo2MaxEntries([]);
    setPhotos([]);
    setExercises(DEFAULT_EXERCISES);
    cancelRestTimer().catch(() => {});
  }, [photos, cancelRestTimer]);

  const value: AppContextValue = {
    hydrated,
    workouts,
    activeWorkout,
    exercises,
    bodyMetrics,
    vo2MaxEntries,
    photos,
    settings,
    restTimer,
    restRemainingSeconds,
    startRestTimer,
    adjustRestTimer,
    cancelRestTimer,
    startEmptyWorkout,
    startTemplateWorkout,
    updateActiveWorkoutTitle,
    addExerciseToActiveWorkout,
    removeExerciseFromActiveWorkout,
    updateExerciseRestSeconds,
    addSetToExercise,
    removeSetFromExercise,
    updateSetValues,
    toggleSetCompleted,
    finishActiveWorkout,
    discardActiveWorkout,
    deleteWorkoutSession,
    addCustomExercise,
    getExerciseBestRecord,
    addBodyMetric,
    deleteBodyMetric,
    addVO2MaxEntry,
    importVO2MaxBatch,
    deleteVO2MaxEntry,
    addProgressPhoto,
    deleteProgressPhoto,
    updateSettings,
    saveVoiceParsedLog,
    appendVoiceExercisesToActive,
    loadDemoData,
    clearAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
