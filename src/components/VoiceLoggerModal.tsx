import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useApp } from '../store/AppContext';
import {
  ParsedExerciseDraft,
  ParsedVoiceWorkoutResult,
  parseVoiceWorkoutText,
} from '../services/voiceWorkoutParser';
import {
  getActiveVoiceEngineTitle,
  hasConfiguredVoiceAI,
  processRecordedAudioWithAI,
} from '../services/aiVoiceService';
import {
  isNativeSpeechAvailable,
  SpeechLocale,
  SpeechSessionController,
} from '../services/speechRecognitionService';
import { hapticSetComplete, hapticTap } from '../services/nativeServices';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

interface VoiceLoggerModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved?: (summary: string) => void;
  onOpenSettings?: () => void;
}

const EXAMPLE_PHRASES = [
  {
    tag: '中文',
    text: '今天练了平板卧推80公斤4组每组8次，上斜哑铃卧推50kg 3组10次，练了45分钟',
  },
  {
    tag: '同音容错',
    text: '昨天我推80公斤4组8次，身蹲100公斤5乘5，测平举12公斤4组15个',
  },
  {
    tag: '中英+体态',
    text: '今天体重71.6kg，腰围79.5cm，练了 bench press 175 lbs 4x6，还有引体向上4组10次',
  },
];

function shiftDateISO(dateISO: string, deltaDays: number): { dateISO: string; startedAtISO: string; label: string } {
  const [y, m, d] = dateISO.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y, m - 1, d, 18, 30, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);

  const now = new Date();
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTarget = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diff = Math.round((startNow.getTime() - startTarget.getTime()) / 86400000);

  let label = `${dt.getMonth() + 1}月${dt.getDate()}日`;
  if (diff === 0) label = '今天';
  else if (diff === 1) label = '昨天';
  else if (diff === 2) label = '前天';

  const iso = `${dt.getFullYear()}-${`${dt.getMonth() + 1}`.padStart(2, '0')}-${`${dt.getDate()}`.padStart(2, '0')}`;
  return { dateISO: iso, startedAtISO: dt.toISOString(), label };
}

function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${`${m}`.padStart(2, '0')}:${`${s}`.padStart(2, '0')}`;
}

export const VoiceLoggerModal: React.FC<VoiceLoggerModalProps> = ({
  visible,
  onClose,
  onSaved,
  onOpenSettings,
}) => {
  const {
    exercises,
    activeWorkout,
    settings,
    saveVoiceParsedLog,
    appendVoiceExercisesToActive,
  } = useApp();

  const aiVoiceReady = useMemo(() => hasConfiguredVoiceAI(settings), [settings]);
  const nativeSpeechSupported = useMemo(() => isNativeSpeechAvailable(), []);
  const engineTitle = useMemo(() => getActiveVoiceEngineTitle(settings), [settings]);

  // Built-in expo-audio recorder (works natively in Expo Go AND standalone .ipa!)
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(recorder, 120);

  const speechCtrlRef = useRef<SpeechSessionController | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const skipNextLocalParseRef = useRef(false);

  const [locale, setLocale] = useState<SpeechLocale>('zh-CN');
  const [nativeListening, setNativeListening] = useState(false);
  const [processingAI, setProcessingAI] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [engineBadgeUsed, setEngineBadgeUsed] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [includeBodyMetric, setIncludeBodyMetric] = useState(true);

  const [draft, setDraft] = useState<ParsedVoiceWorkoutResult | null>(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;

  const isRecordingActive = recorderState.isRecording || nativeListening;

  useEffect(() => {
    if (!isRecordingActive) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 850, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isRecordingActive, pulseAnim]);

  useEffect(() => {
    if (recorderState.isRecording && typeof recorderState.metering === 'number') {
      // iOS dBFS metering typically ranges from -60 (quiet) to 0 (loud)
      const normalized = Math.max(0, Math.min(1, (recorderState.metering + 55) / 50));
      setVolumeLevel(normalized);
    }
  }, [recorderState.isRecording, recorderState.metering]);

  useEffect(() => {
    if (!visible) {
      speechCtrlRef.current?.abort();
      setNativeListening(false);
      if (recorderState.isRecording) {
        recorder.stop().catch(() => {});
        setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      }
      setSpeechError(null);
      setProcessingAI(false);
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      speechCtrlRef.current?.abort();
    };
  }, []);

  // Re-parse live whenever user manually types/edits transcript (skip when Gemini already provided rich JSON)
  useEffect(() => {
    if (skipNextLocalParseRef.current) {
      skipNextLocalParseRef.current = false;
      return;
    }
    if (!transcript.trim()) {
      setDraft(null);
      return;
    }
    const parsed = parseVoiceWorkoutText(transcript, exercises);
    setDraft(parsed);
  }, [transcript, exercises]);

  // --- Mode 1: In-App Direct Audio Recording -> Gemini / Groq / OpenAI (Works in Expo Go!) ---
  const handleToggleAudioRecording = async () => {
    hapticTap(settings.hapticsEnabled);
    setSpeechError(null);

    if (processingAI) return;

    if (recorderState.isRecording) {
      try {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const uri = recorder.uri;
        if (!uri) {
          setSpeechError('未获取到录音文件，请重试。');
          return;
        }
        setProcessingAI(true);
        const result = await processRecordedAudioWithAI({
          audioUri: uri,
          settings,
          exercises,
        });
        skipNextLocalParseRef.current = true;
        setTranscript(result.transcript);
        setDraft(result.parsed);
        setEngineBadgeUsed(result.engineLabel);
        hapticSetComplete(settings.hapticsEnabled);
      } catch (e) {
        setSpeechError(e instanceof Error ? e.message : '音频识别失败，请检查网络或 API Key。');
      } finally {
        setProcessingAI(false);
        setVolumeLevel(0);
      }
      return;
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setSpeechError('未获得麦克风权限，请在 iPhone「Settings → Expo Go / LiftLog」中开启 Microphone。');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      setSpeechError(`无法启动录音：${e instanceof Error ? e.message : '请重试'}`);
    }
  };

  // --- Mode 2: Native Apple SFSpeechRecognizer (Standalone .ipa fallback when no AI key set) ---
  const handleToggleNativeSpeech = async () => {
    hapticTap(settings.hapticsEnabled);
    setSpeechError(null);

    if (nativeListening) {
      speechCtrlRef.current?.stop();
      setNativeListening(false);
      return;
    }

    if (!speechCtrlRef.current) {
      speechCtrlRef.current = new SpeechSessionController();
    }

    const baseText = transcript.trim();
    const ok = await speechCtrlRef.current.start(locale, {
      onStart: () => setNativeListening(true),
      onEnd: () => {
        setNativeListening(false);
        setVolumeLevel(0);
      },
      onVolumeChange: (val) => {
        setVolumeLevel(Math.max(0, Math.min(1, (val + 2) / 10)));
      },
      onResult: (partialText) => {
        setTranscript(baseText ? `${baseText}，${partialText}` : partialText);
      },
      onError: (msg) => {
        setSpeechError(msg);
        setNativeListening(false);
      },
    });

    if (!ok) setNativeListening(false);
  };

  const handleMainMicPress = () => {
    if (aiVoiceReady) {
      void handleToggleAudioRecording();
      return;
    }
    if (nativeSpeechSupported) {
      void handleToggleNativeSpeech();
      return;
    }
    // No AI key configured yet & inside Expo Go -> nudge to configure free Gemini/Groq key OR focus box
    hapticTap(settings.hapticsEnabled);
    setSpeechError('尚未配置 AI 密钥：点右上角「配置引擎」填入免费 Gemini 或 Groq Key，即可在这里一键中英原声直录（无视英文系统）。');
    inputRef.current?.focus();
  };

  const handleShiftDate = (delta: number) => {
    if (!draft) return;
    hapticTap(settings.hapticsEnabled);
    const shifted = shiftDateISO(draft.dateISO, delta);
    setDraft({
      ...draft,
      dateISO: shifted.dateISO,
      dateLabel: shifted.label,
      startedAtISO: shifted.startedAtISO,
    });
  };

  const handleSetToday = () => {
    if (!draft) return;
    hapticTap(settings.hapticsEnabled);
    const now = new Date();
    const iso = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`;
    setDraft({
      ...draft,
      dateISO: iso,
      dateLabel: '今天',
      startedAtISO: now.toISOString(),
    });
  };

  const updateDraftExercise = (exIdx: number, updater: (ex: ParsedExerciseDraft) => ParsedExerciseDraft) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((e, i) => (i === exIdx ? updater(e) : e)),
      };
    });
  };

  const removeDraftExercise = (exIdx: number) => {
    hapticTap(settings.hapticsEnabled);
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.filter((_, i) => i !== exIdx),
      };
    });
  };

  const totalStats = useMemo(() => {
    if (!draft) return { sets: 0, volume: 0 };
    let sets = 0;
    let volume = 0;
    for (const ex of draft.exercises) {
      for (const s of ex.sets) {
        sets += 1;
        volume += s.weightKg * s.reps;
      }
    }
    return { sets, volume: Math.round(volume) };
  }, [draft]);

  const canSave = Boolean(
    draft && (draft.exercises.length > 0 || (includeBodyMetric && (draft.bodyMetric || draft.vo2Max)))
  );

  const handleSaveAsSession = () => {
    if (!draft || !canSave) return;
    const res = saveVoiceParsedLog(draft, { includeBodyMetric });
    const parts: string[] = [];
    if (res.savedWorkout) {
      parts.push(
        `已归档 ${draft.dateLabel}（${draft.dateISO}）的 ${res.savedWorkout.exercises.length} 个动作 / ${res.savedWorkout.totalSets} 组`
      );
      if (res.prCount > 0) parts.push(`打破 ${res.prCount} 项新 PR！`);
    }
    if (res.savedBodyMetric) {
      parts.push('已同步写入体态数据');
    }
    setTranscript('');
    setDraft(null);
    setEngineBadgeUsed(null);
    onClose();
    onSaved?.(parts.join(' · '));
  };

  const handleAppendToActive = () => {
    if (!draft || draft.exercises.length === 0) return;
    const res = appendVoiceExercisesToActive(draft);
    if (includeBodyMetric && draft.bodyMetric) {
      saveVoiceParsedLog({ ...draft, exercises: [] }, { includeBodyMetric: true });
    }
    setTranscript('');
    setDraft(null);
    setEngineBadgeUsed(null);
    onClose();
    onSaved?.(
      `已追加 ${res.addedCount} 个动作到当前训练${res.prCount > 0 ? `（含 ${res.prCount} 个新 PR！）` : ''}`
    );
  };

  const handleClear = () => {
    hapticTap(settings.hapticsEnabled);
    speechCtrlRef.current?.abort();
    setNativeListening(false);
    setTranscript('');
    setDraft(null);
    setSpeechError(null);
    setEngineBadgeUsed(null);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Apple Sheet Top Bar */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.cancelText}>关闭</Text>
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>中英语音快记</Text>
          </View>
          {transcript.trim() ? (
            <TouchableOpacity onPress={handleClear}>
              <Text style={styles.clearText}>清空</Text>
            </TouchableOpacity>
          ) : onOpenSettings ? (
            <TouchableOpacity onPress={onOpenSettings} style={styles.configTopBtn}>
              <Ionicons name="options-outline" size={16} color={colors.blue} />
              <Text style={styles.configTopText}>引擎</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 36 }} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Voice Studio Card (Deep Obsidian-Espresso + Solar Flame Orb) */}
          <LinearGradient
            colors={['#2B241F', '#1A1512', '#13100E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.voiceCard}
          >
            <View style={styles.voiceTopRow}>
              <View style={styles.modeBadge}>
                <Ionicons
                  name={aiVoiceReady ? 'sparkles' : nativeSpeechSupported ? 'mic' : 'shield-checkmark'}
                  size={13}
                  color="#FFA073"
                />
                <Text style={styles.modeBadgeText} numberOfLines={1}>
                  {engineBadgeUsed || engineTitle}
                </Text>
              </View>

              {!aiVoiceReady && nativeSpeechSupported ? (
                <View style={styles.langToggle}>
                  <TouchableOpacity
                    style={[styles.langBtn, locale === 'zh-CN' && styles.langBtnActive]}
                    onPress={() => {
                      hapticTap(settings.hapticsEnabled);
                      setLocale('zh-CN');
                    }}
                  >
                    <Text style={[styles.langText, locale === 'zh-CN' && styles.langTextActive]}>
                      中文
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.langBtn, locale === 'en-US' && styles.langBtnActive]}
                    onPress={() => {
                      hapticTap(settings.hapticsEnabled);
                      setLocale('en-US');
                    }}
                  >
                    <Text style={[styles.langText, locale === 'en-US' && styles.langTextActive]}>
                      EN
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : onOpenSettings ? (
                <TouchableOpacity onPress={onOpenSettings}>
                  <Text style={styles.switchEngineLink}>
                    {aiVoiceReady ? '切换引擎' : '配置免费 AI Key →'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Primary Solar Flame Acoustic Orb */}
            <View style={styles.micZone}>
              <View style={styles.micOrbStage}>
                {isRecordingActive && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.micPulseHalo,
                      {
                        opacity: pulseAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.42, 0.08],
                        }),
                        transform: [
                          {
                            scale: pulseAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [1, 1.56],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                )}
                <TouchableOpacity
                  activeOpacity={0.86}
                  disabled={processingAI}
                  onPress={handleMainMicPress}
                >
                  <LinearGradient
                    colors={
                      processingAI
                        ? ['#F59E0B', colors.flame]
                        : isRecordingActive
                          ? ['#FF4E7A', '#DC2626']
                          : ['#FF8C42', colors.flame, colors.berry]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                      styles.micButton,
                      isRecordingActive && {
                        transform: [{ scale: 1 + volumeLevel * 0.12 }],
                      },
                    ]}
                  >
                    {processingAI ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Ionicons name={isRecordingActive ? 'stop' : 'mic'} size={28} color="#FFFFFF" />
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {processingAI ? (
                <Text style={styles.micHintActive}>AI 正在听取原声并自动归类动作与日期…</Text>
              ) : recorderState.isRecording ? (
                <Text style={styles.micHintRecording}>
                  正在录音 {formatDurationMs(recorderState.durationMillis)} · 随便中英混说，说完点停止
                </Text>
              ) : nativeListening ? (
                <Text style={styles.micHintRecording}>
                  正在聆听（{locale === 'zh-CN' ? '中文' : 'English'}）… 点击结束
                </Text>
              ) : aiVoiceReady ? (
                <Text style={styles.micHint}>
                  点击麦克风直接录音（无视英文系统，中英混说「卧推 / Bench」一步识别）
                </Text>
              ) : (
                <Text style={styles.micHint}>
                  去「设置」填免费 Gemini / Groq Key 即可解锁一键中英原声直录；下方也支持打字与同音纠错
                </Text>
              )}
            </View>

            {speechError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{speechError}</Text>
                {!aiVoiceReady && onOpenSettings && (
                  <TouchableOpacity style={styles.errorCta} onPress={onOpenSettings}>
                    <Text style={styles.errorCtaText}>去设置配置</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            {/* Live Transcript Editor */}
            <TextInput
              ref={inputRef}
              style={styles.transcriptInput}
              value={transcript}
              onChangeText={setTranscript}
              placeholder="也可以直接输入或粘贴口述文本（已开启「我推→卧推」同音错字容错）…"
              placeholderTextColor="rgba(255, 224, 198, 0.45)"
              multiline
              textAlignVertical="top"
            />

            {/* Quick Example Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.exampleRow}
            >
              {EXAMPLE_PHRASES.map((ex, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.exampleChip}
                  onPress={() => {
                    hapticTap(settings.hapticsEnabled);
                    setEngineBadgeUsed(null);
                    setTranscript(ex.text);
                  }}
                >
                  <Text style={styles.exampleTag}>{ex.tag}示例</Text>
                  <Text style={styles.examplePreview} numberOfLines={1}>
                    {ex.text}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </LinearGradient>

          {/* Real-time Structured Parse Preview */}
          {draft && (
            <View style={styles.previewSection}>
              <Text style={styles.sectionLabel}>自动识别与归类预览（可点按微调）</Text>

              {/* Date & Title Classification Card */}
              <View style={styles.card}>
                <View style={styles.dateRow}>
                  <View style={styles.dateLeft}>
                    <View style={[styles.smallIcon, { backgroundColor: colors.blueSoft }]}>
                      <Ionicons name="calendar" size={15} color={colors.blue} />
                    </View>
                    <View>
                      <Text style={styles.dateMain}>{draft.dateLabel}</Text>
                      <Text style={styles.dateISO}>{draft.dateISO}</Text>
                    </View>
                  </View>

                  <View style={styles.dateControls}>
                    <TouchableOpacity style={styles.dateStepBtn} onPress={() => handleShiftDate(-1)}>
                      <Text style={styles.dateStepText}>-1天</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.dateStepBtn} onPress={handleSetToday}>
                      <Text style={styles.dateStepText}>今天</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.dateStepBtn} onPress={() => handleShiftDate(1)}>
                      <Text style={styles.dateStepText}>+1天</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {draft.exercises.length > 0 && (
                  <View style={styles.titleEditRow}>
                    <Text style={styles.titleEditLabel}>归类标题</Text>
                    <TextInput
                      style={styles.titleEditInput}
                      value={draft.title}
                      onChangeText={(txt) => setDraft({ ...draft, title: txt })}
                    />
                  </View>
                )}

                {draft.exercises.length > 0 && (
                  <View style={styles.summaryStrip}>
                    <Text style={styles.summaryStripText}>
                      {draft.exercises.length} 个动作 · {totalStats.sets} 组 · 总容量{' '}
                      {totalStats.volume.toLocaleString()} kg
                      {draft.durationMinutes ? ` · ${draft.durationMinutes} 分钟` : ''}
                    </Text>
                  </View>
                )}
              </View>

              {/* Body Metric / VO2max Auto-Extracted Card */}
              {(draft.bodyMetric || draft.vo2Max !== undefined) && (
                <View style={styles.card}>
                  <View style={styles.bodyHeader}>
                    <View style={styles.dateLeft}>
                      <View style={[styles.smallIcon, { backgroundColor: colors.indigoSoft }]}>
                        <Ionicons name="analytics" size={15} color={colors.indigo} />
                      </View>
                      <View>
                        <Text style={styles.cardHeading}>同时识别到健康指标</Text>
                        <Text style={styles.dateISO}>将自动归入 {draft.dateISO} 趋势曲线</Text>
                      </View>
                    </View>
                    <Switch
                      value={includeBodyMetric}
                      onValueChange={setIncludeBodyMetric}
                      trackColor={{ false: '#D1D1D6', true: colors.green }}
                    />
                  </View>
                  <View style={styles.bodyPills}>
                    {draft.vo2Max !== undefined && (
                      <View style={[styles.bodyPill, { backgroundColor: '#FFEBF0' }]}>
                        <Text style={[styles.bodyPillText, { color: '#FF2D55' }]}>
                          VO2max {draft.vo2Max} mL/kg·min
                        </Text>
                      </View>
                    )}
                    {draft.bodyMetric?.weightKg !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>体重 {draft.bodyMetric.weightKg} kg</Text>
                      </View>
                    )}
                    {draft.bodyMetric?.bodyFatPct !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>体脂 {draft.bodyMetric.bodyFatPct}%</Text>
                      </View>
                    )}
                    {draft.bodyMetric?.chestCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>胸围 {draft.bodyMetric.chestCm} cm</Text>
                      </View>
                    )}
                    {draft.bodyMetric?.waistCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>腰围 {draft.bodyMetric.waistCm} cm</Text>
                      </View>
                    )}
                    {draft.bodyMetric?.armCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>臂围 {draft.bodyMetric.armCm} cm</Text>
                      </View>
                    )}
                    {draft.bodyMetric?.thighCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>腿围 {draft.bodyMetric.thighCm} cm</Text>
                      </View>
                    )}
                  </View>
                </View>
              )}

              {/* Parsed Exercises List */}
              {draft.exercises.map((ex, exIdx) => (
                <View key={ex.id} style={styles.card}>
                  <View style={styles.exTopRow}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.exTitleLine}>
                        <Text style={styles.exName}>{ex.exerciseName}</Text>
                        <View style={styles.groupBadge}>
                          <Text style={styles.groupBadgeText}>{ex.muscleGroup}</Text>
                        </View>
                        {ex.isNewExercise && (
                          <View style={styles.newBadge}>
                            <Text style={styles.newBadgeText}>新动作</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => removeDraftExercise(exIdx)} hitSlop={8}>
                      <Ionicons name="close-circle" size={20} color={colors.quaternaryLabel} />
                    </TouchableOpacity>
                  </View>

                  {ex.sets.map((s, sIdx) => (
                    <View key={sIdx} style={styles.setEditRow}>
                      <Text style={styles.setNum}>第 {sIdx + 1} 组</Text>
                      <View style={styles.miniInputWrap}>
                        <TextInput
                          style={styles.miniInput}
                          keyboardType="decimal-pad"
                          value={String(s.weightKg)}
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9.]/g, '');
                            const v = cleaned === '' ? 0 : parseFloat(cleaned);
                            if (!Number.isNaN(v)) {
                              updateDraftExercise(exIdx, (cur) => ({
                                ...cur,
                                sets: cur.sets.map((st, idx) =>
                                  idx === sIdx ? { ...st, weightKg: v } : st
                                ),
                              }));
                            }
                          }}
                        />
                        <Text style={styles.miniUnit}>kg</Text>
                      </View>
                      <Text style={styles.timesMark}>×</Text>
                      <View style={styles.miniInputWrap}>
                        <TextInput
                          style={styles.miniInput}
                          keyboardType="number-pad"
                          value={String(s.reps)}
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9]/g, '');
                            const v = cleaned === '' ? 0 : parseInt(cleaned, 10);
                            if (!Number.isNaN(v)) {
                              updateDraftExercise(exIdx, (cur) => ({
                                ...cur,
                                sets: cur.sets.map((st, idx) =>
                                  idx === sIdx ? { ...st, reps: v } : st
                                ),
                              }));
                            }
                          }}
                        />
                        <Text style={styles.miniUnit}>次</Text>
                      </View>
                      {s.unitSource === 'lbs' && (
                        <Text style={styles.convertedTag}>磅已换算</Text>
                      )}
                    </View>
                  ))}

                  <TouchableOpacity
                    style={styles.addDraftSetBtn}
                    onPress={() => {
                      hapticTap(settings.hapticsEnabled);
                      updateDraftExercise(exIdx, (cur) => {
                        const last = cur.sets[cur.sets.length - 1] ?? { weightKg: 40, reps: 10 };
                        return { ...cur, sets: [...cur.sets, { ...last }] };
                      });
                    }}
                  >
                    <Ionicons name="add" size={14} color={colors.blue} />
                    <Text style={styles.addDraftSetText}>补加一组</Text>
                  </TouchableOpacity>
                </View>
              ))}

              {draft.exercises.length === 0 && !draft.bodyMetric && (
                <View style={styles.hintBox}>
                  <Ionicons name="help-circle-outline" size={20} color={colors.tertiaryLabel} />
                  <Text style={styles.hintBoxText}>
                    暂未识别到动作或体态数字。试试说：「今天卧推 80公斤 4组8次」或「Yesterday squats 100kg 5x5」。
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Bottom Sticky Confirm Bar */}
        <View style={styles.footerBar}>
          {activeWorkout && draft && draft.exercises.length > 0 ? (
            <View style={styles.dualBtnRow}>
              <TouchableOpacity style={styles.secondaryFooterBtn} onPress={handleSaveAsSession}>
                <Text style={styles.secondaryFooterText}>存为独立记录</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryFooterBtn} onPress={handleAppendToActive}>
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.primaryFooterText}>追加到当前训练</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.primaryFooterBtn, !canSave && styles.btnDisabled]}
              disabled={!canSave}
              onPress={handleSaveAsSession}
            >
              <Ionicons name="checkmark-circle" size={19} color="#FFFFFF" />
              <Text style={styles.primaryFooterText}>
                {canSave
                  ? `确认归档到 ${draft?.dateLabel || '今天'}`
                  : '点击上方麦克风录音或输入训练内容'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.label,
  },
  cancelText: {
    fontSize: 16,
    color: colors.secondaryLabel,
  },
  clearText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.red,
  },
  configTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  configTopText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue,
  },
  body: {
    padding: 16,
    paddingBottom: 30,
    gap: 14,
  },
  voiceCard: {
    borderRadius: radii.xl,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.obsidianRim,
    shadowColor: '#24160A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 22,
    elevation: 6,
  },
  voiceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 90, 44, 0.20)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    flexShrink: 1,
  },
  modeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFA97F',
  },
  switchEngineLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFB38A',
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: radii.pill,
    padding: 2,
  },
  langBtn: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  langBtnActive: {
    backgroundColor: colors.flame,
  },
  langText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.72)',
  },
  langTextActive: {
    color: '#FFFFFF',
  },
  micZone: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  micOrbStage: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micPulseHalo: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.flame,
  },
  micButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.flame,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.42,
    shadowRadius: 18,
    elevation: 8,
  },
  micHint: {
    fontSize: 12,
    lineHeight: 18,
    color: 'rgba(255, 232, 212, 0.72)',
    textAlign: 'center',
    paddingHorizontal: 6,
  },
  micHintRecording: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FF7A95',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  micHintActive: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FBBF24',
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: 'rgba(220, 38, 38, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.34)',
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#FCA5A5',
  },
  errorCta: {
    alignSelf: 'flex-start',
    backgroundColor: colors.flame,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  errorCtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  transcriptInput: {
    minHeight: 82,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 224, 198, 0.14)',
    borderRadius: radii.md,
    padding: 13,
    fontSize: 15,
    lineHeight: 22,
    color: '#FFFDF9',
  },
  exampleRow: {
    gap: 8,
  },
  exampleChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: radii.md,
    paddingHorizontal: 11,
    paddingVertical: 8,
    maxWidth: 215,
    borderWidth: 1,
    borderColor: 'rgba(255, 224, 198, 0.14)',
  },
  exampleTag: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFA073',
    marginBottom: 2,
  },
  examplePreview: {
    fontSize: 12,
    color: 'rgba(255, 238, 222, 0.76)',
  },
  previewSection: {
    gap: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    paddingLeft: 4,
  },
  card: {
    ...ceramicCard,
    padding: 18,
    gap: 10,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  smallIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateMain: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.label,
  },
  dateISO: {
    fontSize: 12,
    color: colors.tertiaryLabel,
  },
  dateControls: {
    flexDirection: 'row',
    gap: 6,
  },
  dateStepBtn: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.sm,
  },
  dateStepText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  titleEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    gap: 10,
  },
  titleEditLabel: {
    fontSize: 13,
    color: colors.secondaryLabel,
    fontWeight: '600',
  },
  titleEditInput: {
    flex: 1,
    textAlign: 'right',
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  summaryStrip: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.sm,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  summaryStripText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  bodyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  bodyPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bodyPill: {
    backgroundColor: colors.indigoSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  bodyPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.indigo,
  },
  exTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  exName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
  },
  groupBadge: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  groupBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.blue,
  },
  newBadge: {
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  newBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.green,
  },
  setEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  setNum: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
    width: 46,
  },
  miniInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  miniInput: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.label,
    minWidth: 36,
    textAlign: 'center',
  },
  miniUnit: {
    fontSize: 12,
    color: colors.tertiaryLabel,
  },
  timesMark: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  convertedTag: {
    fontSize: 11,
    color: colors.orange,
    fontWeight: '600',
  },
  addDraftSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 4,
  },
  addDraftSetText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.blue,
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 14,
  },
  hintBoxText: {
    flex: 1,
    fontSize: 13,
    color: colors.secondaryLabel,
    lineHeight: 19,
  },
  footerBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  dualBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryFooterBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryFooterText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  primaryFooterBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.obsidian,
    paddingVertical: 14,
    borderRadius: radii.md,
  },
  primaryFooterText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  btnDisabled: {
    backgroundColor: colors.quaternaryLabel,
  },
});
