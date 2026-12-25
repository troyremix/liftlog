import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { useApp } from '../store/AppContext';
import {
  ParsedExerciseDraft,
  ParsedVoiceWorkoutResult,
  parseVoiceWorkoutText,
} from '../services/voiceWorkoutParser';
import {
  isNativeSpeechAvailable,
  SpeechLocale,
  SpeechSessionController,
} from '../services/speechRecognitionService';
import { hapticTap } from '../services/nativeServices';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

interface VoiceLoggerModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved?: (summary: string) => void;
}

const EXAMPLE_PHRASES = [
  {
    tag: '中文',
    text: '今天练了平板卧推80公斤4组每组8次，上斜哑铃卧推50kg 3组10次，练了45分钟',
  },
  {
    tag: 'English',
    text: 'Yesterday I did barbell squat 100kg 5x5 and RDL 80kg 3 sets of 10 reps',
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

export const VoiceLoggerModal: React.FC<VoiceLoggerModalProps> = ({ visible, onClose, onSaved }) => {
  const {
    exercises,
    activeWorkout,
    settings,
    saveVoiceParsedLog,
    appendVoiceExercisesToActive,
  } = useApp();

  const nativeSpeechSupported = useMemo(() => isNativeSpeechAvailable(), []);
  const speechCtrlRef = useRef<SpeechSessionController | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [locale, setLocale] = useState<SpeechLocale>('zh-CN');
  const [listening, setListening] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [includeBodyMetric, setIncludeBodyMetric] = useState(true);

  // Editable draft derived from live parsing
  const [draft, setDraft] = useState<ParsedVoiceWorkoutResult | null>(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!listening) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [listening, pulseAnim]);

  useEffect(() => {
    if (!visible) {
      speechCtrlRef.current?.abort();
      setListening(false);
      setSpeechError(null);
      return;
    }
    // In Expo Go (where native speech module isn't bundled), auto-focus dictation box so iPhone keyboard 🎤 is 1 tap away
    if (!nativeSpeechSupported) {
      const t = setTimeout(() => inputRef.current?.focus(), 260);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [visible, nativeSpeechSupported]);

  useEffect(() => {
    return () => {
      speechCtrlRef.current?.abort();
    };
  }, []);

  // Re-parse live whenever transcript changes
  useEffect(() => {
    if (!transcript.trim()) {
      setDraft(null);
      return;
    }
    const parsed = parseVoiceWorkoutText(transcript, exercises);
    setDraft(parsed);
  }, [transcript, exercises]);

  const toggleListening = async () => {
    hapticTap(settings.hapticsEnabled);
    setSpeechError(null);

    if (!nativeSpeechSupported) {
      inputRef.current?.focus();
      return;
    }

    if (listening) {
      speechCtrlRef.current?.stop();
      setListening(false);
      return;
    }

    if (!speechCtrlRef.current) {
      speechCtrlRef.current = new SpeechSessionController();
    }

    const baseText = transcript.trim();
    const ok = await speechCtrlRef.current.start(locale, {
      onStart: () => setListening(true),
      onEnd: () => {
        setListening(false);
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
        setListening(false);
      },
    });

    if (!ok) setListening(false);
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
    draft && (draft.exercises.length > 0 || (includeBodyMetric && draft.bodyMetric))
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
    onClose();
    onSaved?.(
      `已追加 ${res.addedCount} 个动作到当前训练${res.prCount > 0 ? `（含 ${res.prCount} 个新 PR！）` : ''}`
    );
  };

  const handleClear = () => {
    hapticTap(settings.hapticsEnabled);
    speechCtrlRef.current?.abort();
    setListening(false);
    setTranscript('');
    setDraft(null);
    setSpeechError(null);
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
          ) : (
            <View style={{ width: 36 }} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Voice Control Card */}
          <View style={styles.voiceCard}>
            <View style={styles.voiceTopRow}>
              <View style={styles.modeBadge}>
                <Ionicons
                  name={nativeSpeechSupported ? 'mic' : 'sparkles'}
                  size={13}
                  color={colors.blue}
                />
                <Text style={styles.modeBadgeText}>
                  {nativeSpeechSupported ? '原生实时语音引擎' : 'iPhone 系统双语听写'}
                </Text>
              </View>

              {nativeSpeechSupported ? (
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
              ) : (
                <Text style={styles.bilingualTag}>支持中英混说</Text>
              )}
            </View>

            {/* Native Mic Trigger Button (active in standalone .ipa) or Dictation Focus CTA (Expo Go) */}
            {nativeSpeechSupported ? (
              <View style={styles.micZone}>
                <View style={styles.micOrbStage}>
                  {listening && (
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.micPulseHalo,
                        {
                          opacity: pulseAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.35, 0.08],
                          }),
                          transform: [
                            {
                              scale: pulseAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [1, 1.48],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                  )}
                  <TouchableOpacity activeOpacity={0.88} onPress={toggleListening}>
                    <LinearGradient
                      colors={
                        listening
                          ? ['#FF5E57', '#FF3B30']
                          : ['#30B0C7', colors.blue, '#5856D6']
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[
                        styles.micButton,
                        listening && {
                          transform: [{ scale: 1 + volumeLevel * 0.1 }],
                        },
                      ]}
                    >
                      <Ionicons name={listening ? 'stop' : 'mic'} size={28} color="#FFFFFF" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
                <Text style={styles.micHint}>
                  {listening
                    ? `正在聆听（${locale === 'zh-CN' ? '中文' : 'English'}）… 点击结束`
                    : '点击麦克风直接口述今天的动作、重量和组数'}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => inputRef.current?.focus()}
                style={styles.dictationBanner}
              >
                <View style={styles.dictationIcon}>
                  <Ionicons name="mic" size={18} color={colors.blue} />
                </View>
                <Text style={styles.dictationText}>
                  点击下方输入框，轻按 iPhone 键盘右下角 <Text style={styles.bold}>🎤 麦克风</Text> 即可中英混说，边说边自动归类
                </Text>
              </TouchableOpacity>
            )}

            {speechError ? <Text style={styles.errorText}>{speechError}</Text> : null}

            {/* Live Transcript Editor */}
            <TextInput
              ref={inputRef}
              style={styles.transcriptInput}
              value={transcript}
              onChangeText={setTranscript}
              placeholder="例如：今天练了卧推80公斤4组每组8次，引体向上3组10次…&#10;Or: Yesterday squats 100kg 5x5, RDL 80kg 3x10"
              placeholderTextColor={colors.tertiaryLabel}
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
          </View>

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

              {/* Body Metric Auto-Extracted Card */}
              {draft.bodyMetric && (
                <View style={styles.card}>
                  <View style={styles.bodyHeader}>
                    <View style={styles.dateLeft}>
                      <View style={[styles.smallIcon, { backgroundColor: colors.indigoSoft }]}>
                        <Ionicons name="analytics" size={15} color={colors.indigo} />
                      </View>
                      <View>
                        <Text style={styles.cardHeading}>同时识别到体态数据</Text>
                        <Text style={styles.dateISO}>将自动归入 {draft.dateISO} 体态曲线</Text>
                      </View>
                    </View>
                    <Switch
                      value={includeBodyMetric}
                      onValueChange={setIncludeBodyMetric}
                      trackColor={{ false: '#D1D1D6', true: colors.green }}
                    />
                  </View>
                  <View style={styles.bodyPills}>
                    {draft.bodyMetric.weightKg !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>体重 {draft.bodyMetric.weightKg} kg</Text>
                      </View>
                    )}
                    {draft.bodyMetric.bodyFatPct !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>体脂 {draft.bodyMetric.bodyFatPct}%</Text>
                      </View>
                    )}
                    {draft.bodyMetric.chestCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>胸围 {draft.bodyMetric.chestCm} cm</Text>
                      </View>
                    )}
                    {draft.bodyMetric.waistCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>腰围 {draft.bodyMetric.waistCm} cm</Text>
                      </View>
                    )}
                    {draft.bodyMetric.armCm !== undefined && (
                      <View style={styles.bodyPill}>
                        <Text style={styles.bodyPillText}>臂围 {draft.bodyMetric.armCm} cm</Text>
                      </View>
                    )}
                    {draft.bodyMetric.thighCm !== undefined && (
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
              <TouchableOpacity
                style={styles.secondaryFooterBtn}
                onPress={handleSaveAsSession}
              >
                <Text style={styles.secondaryFooterText}>存为独立记录</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryFooterBtn}
                onPress={handleAppendToActive}
              >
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
                  : '请先口述或输入训练内容'}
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
  body: {
    padding: 16,
    paddingBottom: 30,
    gap: 14,
  },
  voiceCard: {
    ...ceramicCard,
    padding: 18,
    gap: 12,
  },
  voiceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  modeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  bilingualTag: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: colors.fillSecondary,
    borderRadius: radii.pill,
    padding: 2,
  },
  langBtn: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  langBtnActive: {
    backgroundColor: colors.blue,
  },
  langText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  langTextActive: {
    color: '#FFFFFF',
  },
  micZone: {
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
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
    backgroundColor: colors.blue,
  },
  micButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.blue,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 6,
  },
  micHint: {
    fontSize: 13,
    color: colors.secondaryLabel,
    textAlign: 'center',
  },
  dictationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceTint,
    borderRadius: radii.md,
    padding: 12,
  },
  dictationIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dictationText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.label,
  },
  bold: {
    fontWeight: '700',
    color: colors.blue,
  },
  errorText: {
    fontSize: 12,
    color: colors.red,
  },
  transcriptInput: {
    minHeight: 88,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    padding: 13,
    fontSize: 15,
    lineHeight: 22,
    color: colors.label,
  },
  exampleRow: {
    gap: 8,
  },
  exampleChip: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    paddingHorizontal: 11,
    paddingVertical: 8,
    maxWidth: 215,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  exampleTag: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.blue,
    marginBottom: 2,
  },
  examplePreview: {
    fontSize: 12,
    color: colors.secondaryLabel,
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
    backgroundColor: colors.blue,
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
