import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import { Pedometer } from 'expo-sensors';
import { Directory, File, Paths } from 'expo-file-system';
import { ReminderSettings } from '../types/models';

const WEEKLY_REMINDER_DATA_TYPE = 'weekly-training-reminder';
const REST_TIMER_DATA_TYPE = 'rest-timer-complete';

// Configure how notifications appear when the app is open in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowSound: true,
        allowBadge: false,
      },
    });
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  try {
    const res = await Notifications.getPermissionsAsync();
    if (res.status === 'granted') return 'granted';
    if (res.status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function scheduleRestNotification(
  seconds: number,
  exerciseName: string,
  previousId?: string
): Promise<string | undefined> {
  if (Platform.OS === 'web' || seconds < 1) return undefined;
  try {
    if (previousId) {
      await Notifications.cancelScheduledNotificationAsync(previousId).catch(() => {});
    }
    const granted = await ensureNotificationPermission();
    if (!granted) return undefined;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: '组间休息结束',
        body: `准备好开始下一组「${exerciseName}」了吗？`,
        sound: 'default',
        interruptionLevel: 'timeSensitive',
        data: { type: REST_TIMER_DATA_TYPE, exerciseName },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        repeats: false,
      },
    });
    return id;
  } catch {
    return undefined;
  }
}

export async function cancelScheduledNotification(id?: string): Promise<void> {
  if (!id || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // ignore if already delivered or canceled
  }
}

export async function syncWeeklyTrainingReminders(settings: ReminderSettings): Promise<{
  scheduledCount: number;
  permissionGranted: boolean;
}> {
  if (Platform.OS === 'web') {
    return { scheduledCount: 0, permissionGranted: false };
  }

  try {
    const allScheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of allScheduled) {
      if (req.content.data?.type === WEEKLY_REMINDER_DATA_TYPE) {
        await Notifications.cancelScheduledNotificationAsync(req.identifier).catch(() => {});
      }
    }

    if (!settings.enabled || settings.weekdays.length === 0) {
      return { scheduledCount: 0, permissionGranted: true };
    }

    const granted = await ensureNotificationPermission();
    if (!granted) {
      return { scheduledCount: 0, permissionGranted: false };
    }

    let count = 0;
    for (const weekday of settings.weekdays) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '今天是训练日',
          body: '打开 LiftLog 开始今天的举铁计划，保持节奏！',
          sound: 'default',
          data: { type: WEEKLY_REMINDER_DATA_TYPE, weekday },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: settings.hour,
          minute: settings.minute,
        },
      });
      count += 1;
    }

    return { scheduledCount: count, permissionGranted: true };
  } catch {
    return { scheduledCount: 0, permissionGranted: false };
  }
}

export async function sendTestNotification(delaySeconds = 3): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const granted = await ensureNotificationPermission();
    if (!granted) return false;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'LiftLog 通知测试成功',
        body: '组间休息结束和训练日提醒都会像这样准时送达你的 iPhone。',
        sound: 'default',
        interruptionLevel: 'timeSensitive',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        repeats: false,
      },
    });
    return true;
  } catch {
    return false;
  }
}

// --- Speech Countdown (TTS) ---
export function speakText(text: string): void {
  if (Platform.OS === 'web') return;
  try {
    Speech.stop();
    Speech.speak(text, {
      language: 'zh-CN',
      rate: 1.05,
      pitch: 1.0,
    });
  } catch {
    // ignore speech engine failure
  }
}

export function stopSpeech(): void {
  if (Platform.OS === 'web') return;
  try {
    Speech.stop();
  } catch {
    // ignore
  }
}

// --- Taptic Engine Haptics ---
export async function hapticTap(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}
}

export async function hapticSelection(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {}
}

export async function hapticSetComplete(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {}
}

export async function hapticCountdownTick(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {}
}

export async function hapticRestComplete(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, 180);
  } catch {}
}

export async function hapticPRCelebration(enabled = true): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    }, 120);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, 260);
  } catch {}
}

// --- CoreMotion Hardware Pedometer ---
export interface DailyStepsPoint {
  label: string;
  dateISO: string;
  steps: number;
}

export interface PedometerSnapshot {
  available: boolean;
  permissionStatus: 'granted' | 'denied' | 'undetermined';
  todaySteps: number;
  last7Days: DailyStepsPoint[];
}

const WEEKDAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'];

export async function fetchPedometerSnapshot(requestIfNeeded = false): Promise<PedometerSnapshot> {
  if (Platform.OS === 'web') {
    return { available: false, permissionStatus: 'denied', todaySteps: 0, last7Days: [] };
  }
  try {
    const isAvailable = await Pedometer.isAvailableAsync();
    if (!isAvailable) {
      return { available: false, permissionStatus: 'denied', todaySteps: 0, last7Days: [] };
    }

    let perm = await Pedometer.getPermissionsAsync();
    if (perm.status !== 'granted' && requestIfNeeded) {
      perm = await Pedometer.requestPermissionsAsync();
    }

    if (perm.status !== 'granted') {
      return {
        available: true,
        permissionStatus: perm.status === 'denied' ? 'denied' : 'undetermined',
        todaySteps: 0,
        last7Days: [],
      };
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayRes = await Pedometer.getStepCountAsync(startOfToday, now);

    const last7Days: DailyStepsPoint[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dayStart = new Date(startOfToday);
      dayStart.setDate(dayStart.getDate() - offset);
      const dayEnd =
        offset === 0
          ? now
          : new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate(), 23, 59, 59, 999);
      try {
        const res = offset === 0 ? todayRes : await Pedometer.getStepCountAsync(dayStart, dayEnd);
        const iso = `${dayStart.getFullYear()}-${`${dayStart.getMonth() + 1}`.padStart(2, '0')}-${`${dayStart.getDate()}`.padStart(2, '0')}`;
        last7Days.push({
          label: offset === 0 ? '今' : WEEKDAY_SHORT[dayStart.getDay()],
          dateISO: iso,
          steps: res.steps,
        });
      } catch {
        const iso = `${dayStart.getFullYear()}-${`${dayStart.getMonth() + 1}`.padStart(2, '0')}-${`${dayStart.getDate()}`.padStart(2, '0')}`;
        last7Days.push({
          label: offset === 0 ? '今' : WEEKDAY_SHORT[dayStart.getDay()],
          dateISO: iso,
          steps: 0,
        });
      }
    }

    return {
      available: true,
      permissionStatus: 'granted',
      todaySteps: todayRes.steps,
      last7Days,
    };
  } catch {
    return { available: false, permissionStatus: 'undetermined', todaySteps: 0, last7Days: [] };
  }
}

export function subscribeLiveSteps(onDelta: (deltaSteps: number) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  try {
    const sub = Pedometer.watchStepCount((result) => {
      onDelta(result.steps);
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

// --- Biometrics (Face ID / Touch ID) ---
export interface BiometricInfo {
  supported: boolean;
  enrolled: boolean;
  label: string;
}

export async function getBiometricInfo(): Promise<BiometricInfo> {
  if (Platform.OS === 'web') {
    return { supported: false, enrolled: false, label: '密码' };
  }
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    let label = '生物识别';
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      label = '面容 ID';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      label = '触控 ID';
    }
    return { supported: hasHardware, enrolled, label };
  } catch {
    return { supported: false, enrolled: false, label: '生物识别' };
  }
}

export async function authenticateBiometric(reason = '解锁私密身材相册'): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: '取消',
      fallbackLabel: '使用设备密码',
      disableDeviceFallback: false,
    });
    return res.success;
  } catch {
    return false;
  }
}

// --- Progress Photo Capture & Persistent Document Storage ---
async function persistImageToVault(sourceUri: string): Promise<string> {
  if (Platform.OS === 'web') return sourceUri;
  try {
    const photosDir = new Directory(Paths.document, 'progress-photos');
    if (!photosDir.exists) {
      photosDir.create({ intermediates: true, idempotent: true });
    }
    const extMatch = sourceUri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const destFile = new File(photosDir, `liftlog_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`);
    const srcFile = new File(sourceUri);
    await srcFile.copy(destFile);
    return destFile.uri;
  } catch {
    // Fallback to source URI if copy fails on an unexpected platform path
    return sourceUri;
  }
}

export function deletePersistedPhoto(uri: string): void {
  if (Platform.OS === 'web') return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // ignore cleanup error
  }
}

export async function capturePhotoFromCamera(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new Error('CAMERA_PERMISSION_DENIED');
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.82,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }
  return persistImageToVault(result.assets[0].uri);
}

export async function pickPhotoFromLibrary(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error('LIBRARY_PERMISSION_DENIED');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.82,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }
  return persistImageToVault(result.assets[0].uri);
}
