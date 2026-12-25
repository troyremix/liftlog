import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export type SpeechLocale = 'zh-CN' | 'en-US';

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onResult: (transcript: string, isFinal: boolean) => void;
  onVolumeChange?: (level: number) => void;
  onError?: (message: string) => void;
}

interface NativeSpeechModule {
  isRecognitionAvailable?: () => boolean;
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  start: (options: Record<string, unknown>) => void;
  stop: () => void;
  abort?: () => void;
  addListener: (eventName: string, listener: (event: any) => void) => { remove: () => void };
}

function getNativeModule(): NativeSpeechModule | null {
  if (Platform.OS === 'web') return null;
  try {
    return requireOptionalNativeModule<NativeSpeechModule>('ExpoSpeechRecognition');
  } catch {
    return null;
  }
}

/**
 * Returns true when running in a standalone/custom native build (.ipa) that bundles
 * ExpoSpeechRecognition. Returns false cleanly in Expo Go without crashing.
 */
export function isNativeSpeechAvailable(): boolean {
  const mod = getNativeModule();
  if (!mod) return false;
  try {
    return typeof mod.isRecognitionAvailable === 'function' ? mod.isRecognitionAvailable() : true;
  } catch {
    return true;
  }
}

export class SpeechSessionController {
  private subs: { remove: () => void }[] = [];
  private active = false;

  async start(locale: SpeechLocale, callbacks: SpeechCallbacks): Promise<boolean> {
    const mod = getNativeModule();
    if (!mod) {
      callbacks.onError?.('当前处于 Expo Go 预览环境，请直接点击键盘右下角 🎤 使用 iPhone 原生中英双语语音听写。');
      return false;
    }

    try {
      const perm = await mod.requestPermissionsAsync();
      if (!perm.granted) {
        callbacks.onError?.('未获得麦克风或语音识别权限，请在 iPhone「设置 → LiftLog」中开启。');
        return false;
      }

      this.cleanup();
      this.active = true;

      this.subs.push(
        mod.addListener('start', () => {
          callbacks.onStart?.();
        })
      );

      this.subs.push(
        mod.addListener('result', (event: { isFinal?: boolean; results?: { transcript?: string }[] }) => {
          const text = event?.results?.[0]?.transcript ?? '';
          if (text) {
            callbacks.onResult(text, Boolean(event.isFinal));
          }
        })
      );

      this.subs.push(
        mod.addListener('volumechange', (event: { value?: number }) => {
          if (typeof event?.value === 'number') {
            callbacks.onVolumeChange?.(event.value);
          }
        })
      );

      this.subs.push(
        mod.addListener('error', (event: { error?: string; message?: string }) => {
          if (event?.error === 'aborted' || event?.error === 'no-speech') {
            return;
          }
          callbacks.onError?.(event?.message || '语音识别遇到问题，请重试。');
        })
      );

      this.subs.push(
        mod.addListener('end', () => {
          this.active = false;
          callbacks.onEnd?.();
          this.cleanup();
        })
      );

      mod.start({
        lang: locale,
        interimResults: true,
        continuous: true,
        addsPunctuation: true,
        volumeChangeEventOptions: {
          enabled: true,
          intervalMillis: 120,
        },
        contextualStrings: [
          '卧推',
          '杠铃卧推',
          '上斜哑铃卧推',
          '深蹲',
          '杠铃深蹲',
          '硬拉',
          '罗马尼亚硬拉',
          '引体向上',
          '高位下拉',
          '杠铃划船',
          '侧平举',
          '哑铃推举',
          '二头弯举',
          '三头下压',
          '公斤',
          '磅',
          'Bench Press',
          'Squat',
          'Deadlift',
          'RDL',
          'Pull ups',
          'Lat pulldown',
          'Overhead press',
          'Lateral raise',
        ],
      });

      return true;
    } catch {
      this.cleanup();
      callbacks.onError?.('启动原生语音识别失败，可使用系统键盘 🎤 语音输入。');
      return false;
    }
  }

  stop(): void {
    const mod = getNativeModule();
    if (mod && this.active) {
      try {
        mod.stop();
      } catch {}
    }
    this.active = false;
  }

  abort(): void {
    const mod = getNativeModule();
    if (mod && this.active) {
      try {
        if (typeof mod.abort === 'function') mod.abort();
        else mod.stop();
      } catch {}
    }
    this.active = false;
    this.cleanup();
  }

  cleanup(): void {
    for (const s of this.subs) {
      try {
        s.remove();
      } catch {}
    }
    this.subs = [];
  }
}
