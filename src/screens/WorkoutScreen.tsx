import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { MUSCLE_GROUPS, WORKOUT_TEMPLATES } from '../data/defaultExercises';
import { AppleLineChart, ChartPoint } from '../components/AppleLineChart';
import { WorkoutDetailModal } from '../components/WorkoutDetailModal';
import { LiquidGlassView } from '../components/LiquidGlassSurface';
import { ScalePressable } from '../components/ScalePressable';
import { useAdaptiveLayout } from '../hooks/useAdaptiveLayout';
import { hapticTap } from '../services/nativeServices';
import { MuscleGroup, WorkoutSession } from '../types/models';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

const REST_PRESETS = [60, 90, 120, 150, 180];

const TEMPLATE_GRADIENTS: Record<string, { bg: [string, string]; border: string }> = {
  'tpl-push': { bg: ['#FFF2E5', '#FFDEC4'], border: 'rgba(255, 90, 44, 0.22)' },
  'tpl-pull': { bg: ['#EBFBF3', '#D2F3E3'], border: 'rgba(15, 157, 110, 0.22)' },
  'tpl-legs': { bg: ['#FFF7E2', '#FCE4B6'], border: 'rgba(217, 119, 6, 0.22)' },
  'tpl-full': { bg: ['#FFF0F5', '#FFD7E6'], border: 'rgba(225, 29, 90, 0.22)' },
};

function formatElapsed(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${`${m}`.padStart(2, '0')}:${`${s}`.padStart(2, '0')}`;
  }
  return `${`${m}`.padStart(2, '0')}:${`${s}`.padStart(2, '0')}`;
}

interface WorkoutScreenProps {
  onOpenVoice: () => void;
}

export const WorkoutScreen: React.FC<WorkoutScreenProps> = ({ onOpenVoice }) => {
  const {
    workouts,
    activeWorkout,
    exercises,
    settings,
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
    startRestTimer,
  } = useApp();

  const [elapsedSec, setElapsedSec] = useState(0);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<'全部' | MuscleGroup>('全部');

  // Create custom exercise form state inside picker modal
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customGroup, setCustomGroup] = useState<MuscleGroup>('胸');
  const [customRest, setCustomRest] = useState(90);

  // Finish workout modal
  const [finishModalVisible, setFinishModalVisible] = useState(false);
  const [finishNotes, setFinishNotes] = useState('');
  const [summaryWorkout, setSummaryWorkout] = useState<WorkoutSession | null>(null);
  const [inspectWorkout, setInspectWorkout] = useState<WorkoutSession | null>(null);
  const layout = useAdaptiveLayout();

  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSec(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(activeWorkout.startedAt).getTime()) / 1000));
      setElapsedSec(diff);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [activeWorkout?.startedAt]);

  const activeStats = useMemo(() => {
    if (!activeWorkout) return { doneSets: 0, volume: 0, prs: 0 };
    let doneSets = 0;
    let volume = 0;
    let prs = 0;
    for (const ex of activeWorkout.exercises) {
      for (const s of ex.sets) {
        if (s.completed) {
          doneSets += 1;
          volume += s.weightKg * s.reps;
          if (s.isPR) prs += 1;
        }
      }
    }
    return { doneSets, volume: Math.round(volume), prs };
  }, [activeWorkout]);

  const volumeChartData: ChartPoint[] = useMemo(() => {
    return [...workouts]
      .reverse()
      .slice(-10)
      .map((w) => {
        const d = new Date(w.startedAt);
        return {
          label: `${d.getMonth() + 1}/${d.getDate()}`,
          sublabel: `${d.getMonth() + 1}月${d.getDate()}日 · ${w.title}`,
          value: w.totalVolumeKg,
        };
      });
  }, [workouts]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const matchGroup = selectedGroup === '全部' || ex.muscleGroup === selectedGroup;
      const matchQuery =
        !searchQuery.trim() || ex.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      return matchGroup && matchQuery;
    });
  }, [exercises, selectedGroup, searchQuery]);

  const handleCycleRest = (entryId: string, current: number) => {
    hapticTap(settings.hapticsEnabled);
    const idx = REST_PRESETS.indexOf(current);
    const next = REST_PRESETS[(idx + 1) % REST_PRESETS.length];
    updateExerciseRestSeconds(entryId, next);
  };

  const handleCreateCustomExercise = () => {
    if (!customName.trim()) {
      Alert.alert('请输入动作名称');
      return;
    }
    const created = addCustomExercise(customName, customGroup, customRest);
    addExerciseToActiveWorkout(created);
    setCustomName('');
    setCreatingCustom(false);
    setPickerVisible(false);
    hapticTap(settings.hapticsEnabled);
  };

  const handleConfirmFinish = () => {
    if (activeStats.doneSets === 0) {
      Alert.alert('还没有完成的组数', '请至少勾选一组已完成的训练，或者选择放弃本次训练。');
      return;
    }
    const saved = finishActiveWorkout(finishNotes);
    setFinishNotes('');
    setFinishModalVisible(false);
    if (saved) setSummaryWorkout(saved);
  };

  const handleDiscard = () => {
    Alert.alert('放弃当前训练？', '本次尚未保存的组数将被清除。', [
      { text: '继续训练', style: 'cancel' },
      {
        text: '放弃',
        style: 'destructive',
        onPress: () => discardActiveWorkout(),
      },
    ]);
  };

  // --- ACTIVE WORKOUT VIEW ---
  if (activeWorkout) {
    return (
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Floating Translucent Liquid Glass Session Top Bar */}
        <View
          style={[
            styles.sessionTopWrap,
            layout.isSplitLayout && styles.activeCenteredWrap,
          ]}
        >
          <LiquidGlassView borderRadius={26} glassEffectStyle="regular" isInteractive={false} elevated={false}>
            <View style={styles.sessionTopBar}>
              <TouchableOpacity onPress={handleDiscard} style={styles.discardBtn}>
                <Text style={styles.discardBtnText}>放弃</Text>
              </TouchableOpacity>
              <View style={styles.sessionTimerCenter}>
                <Text style={styles.sessionTimerText}>{formatElapsed(elapsedSec)}</Text>
                <Text style={styles.sessionTimerSub}>
                  {activeStats.doneSets} 组 · {activeStats.volume.toLocaleString()} kg
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  setFinishModalVisible(true);
                }}
                style={styles.finishBtn}
              >
                <Text style={styles.finishBtnText}>完成</Text>
              </TouchableOpacity>
            </View>
          </LiquidGlassView>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.activeScroll,
            { paddingHorizontal: layout.horizontalPadding },
            layout.isSplitLayout && styles.activeScrollWide,
          ]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={layout.isSplitLayout ? styles.activeCenteredColumn : styles.fullColumn}>
          {/* Editable Session Title */}
          <TextInput
            style={styles.sessionTitleInput}
            value={activeWorkout.title}
            onChangeText={updateActiveWorkoutTitle}
            placeholder="输入本次训练名称"
            placeholderTextColor={colors.tertiaryLabel}
          />

          {activeWorkout.exercises.length === 0 ? (
            <View style={styles.emptyWorkoutCard}>
              <Ionicons name="add-circle-outline" size={34} color={colors.blue} />
              <Text style={styles.emptyWorkoutTitle}>添加第一个训练动作</Text>
              <Text style={styles.emptyWorkoutSub}>
                每次完成一组并点击右侧 ✓ 后，会自动开始组间休息倒计时并预约锁屏提醒。
              </Text>
            </View>
          ) : (
            activeWorkout.exercises.map((entry) => {
              const best = getExerciseBestRecord(entry.exerciseId);
              return (
                <View key={entry.id} style={styles.exerciseCard}>
                  <View style={styles.exerciseHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.exNameLine}>
                        <Text style={styles.exerciseName}>{entry.exerciseName}</Text>
                        <View style={styles.muscleBadge}>
                          <Text style={styles.muscleBadgeText}>{entry.muscleGroup}</Text>
                        </View>
                      </View>
                      {best ? (
                        <Text style={styles.bestHint}>历史最佳 {best.bestSetLabel}（估 1RM {best.maxOneRM}kg）</Text>
                      ) : (
                        <Text style={styles.bestHint}>首次记录该动作</Text>
                      )}
                    </View>
                    <TouchableOpacity
                      style={styles.restPill}
                      onPress={() => handleCycleRest(entry.id, entry.restSeconds)}
                      onLongPress={() => startRestTimer(entry.restSeconds, entry.exerciseName)}
                    >
                      <Ionicons name="timer-outline" size={14} color={colors.blue} />
                      <Text style={styles.restPillText}>{entry.restSeconds}s</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.removeExBtn}
                      onPress={() => removeExerciseFromActiveWorkout(entry.id)}
                      hitSlop={8}
                    >
                      <Ionicons name="ellipsis-horizontal" size={18} color={colors.tertiaryLabel} />
                    </TouchableOpacity>
                  </View>

                  {/* Table Columns Header */}
                  <View style={styles.setHeaderRow}>
                    <Text style={[styles.colHeader, { width: 34 }]}>组</Text>
                    <Text style={[styles.colHeader, { flex: 1 }]}>重量 (kg)</Text>
                    <Text style={[styles.colHeader, { flex: 1 }]}>次数</Text>
                    <Text style={[styles.colHeader, { width: 52, textAlign: 'center' }]}>完成</Text>
                  </View>

                  {entry.sets.map((s, idx) => (
                    <View
                      key={s.id}
                      style={[styles.setRow, s.completed && styles.setRowCompleted]}
                    >
                      <TouchableOpacity
                        style={styles.setIdxCell}
                        onLongPress={() => {
                          if (entry.sets.length > 1) {
                            hapticTap(settings.hapticsEnabled);
                            removeSetFromExercise(entry.id, s.id);
                          }
                        }}
                      >
                        <Text style={[styles.setIdxText, s.completed && { color: colors.green }]}>
                          {idx + 1}
                        </Text>
                      </TouchableOpacity>

                      <View style={styles.inputCell}>
                        <TextInput
                          style={[styles.numInput, s.completed && styles.numInputDone]}
                          keyboardType="decimal-pad"
                          value={s.weightKg === 0 ? '' : String(s.weightKg)}
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9.]/g, '');
                            const parsed = cleaned === '' ? 0 : parseFloat(cleaned);
                            if (!Number.isNaN(parsed)) {
                              updateSetValues(entry.id, s.id, { weightKg: parsed });
                            }
                          }}
                          placeholder="0"
                          placeholderTextColor={colors.quaternaryLabel}
                        />
                      </View>

                      <View style={styles.inputCell}>
                        <TextInput
                          style={[styles.numInput, s.completed && styles.numInputDone]}
                          keyboardType="number-pad"
                          value={s.reps === 0 ? '' : String(s.reps)}
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9]/g, '');
                            const parsed = cleaned === '' ? 0 : parseInt(cleaned, 10);
                            if (!Number.isNaN(parsed)) {
                              updateSetValues(entry.id, s.id, { reps: parsed });
                            }
                          }}
                          placeholder="0"
                          placeholderTextColor={colors.quaternaryLabel}
                        />
                      </View>

                      <View style={styles.checkCell}>
                        <TouchableOpacity
                          style={[styles.checkBtn, s.completed && styles.checkBtnDone]}
                          activeOpacity={0.75}
                          onPress={() => toggleSetCompleted(entry.id, s.id)}
                        >
                          <Ionicons
                            name="checkmark"
                            size={18}
                            color={s.completed ? '#FFFFFF' : colors.tertiaryLabel}
                          />
                        </TouchableOpacity>
                        {s.isPR && (
                          <View style={styles.prMiniTag}>
                            <Text style={styles.prMiniText}>PR</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  ))}

                  <View style={styles.cardFooterRow}>
                    <TouchableOpacity
                      style={styles.addSetBtn}
                      onPress={() => {
                        hapticTap(settings.hapticsEnabled);
                        addSetToExercise(entry.id);
                      }}
                    >
                      <Ionicons name="add" size={16} color={colors.blue} />
                      <Text style={styles.addSetText}>添加一组</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.manualRestBtn}
                      onPress={() => {
                        hapticTap(settings.hapticsEnabled);
                        startRestTimer(entry.restSeconds, entry.exerciseName);
                      }}
                    >
                      <Ionicons name="play-circle-outline" size={15} color={colors.secondaryLabel} />
                      <Text style={styles.manualRestText}>手动休息 {entry.restSeconds}s</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          <View style={styles.activeBottomActions}>
            <TouchableOpacity
              style={styles.addExerciseBigBtn}
              onPress={() => {
                hapticTap(settings.hapticsEnabled);
                setCreatingCustom(false);
                setPickerVisible(true);
              }}
            >
              <Ionicons name="add-circle" size={20} color={colors.blue} />
              <Text style={styles.addExerciseBigText}>添加动作</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.voiceAppendBtn}
              onPress={() => {
                hapticTap(settings.hapticsEnabled);
                onOpenVoice();
              }}
            >
              <Ionicons name="mic" size={18} color={colors.flame} />
              <Text style={styles.voiceAppendText}>语音追加</Text>
            </TouchableOpacity>
          </View>
          </View>
        </ScrollView>

        {/* Exercise Picker Sheet Modal */}
        <Modal
          visible={pickerVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setPickerVisible(false)}
        >
          <View style={styles.modalRoot}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <Text style={styles.modalCancel}>关闭</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {creatingCustom ? '新建自定义动作' : '选择训练动作'}
              </Text>
              <TouchableOpacity onPress={() => setCreatingCustom((v) => !v)}>
                <Text style={styles.modalAction}>
                  {creatingCustom ? '返回列表' : '+ 自定义'}
                </Text>
              </TouchableOpacity>
            </View>

            {creatingCustom ? (
              <View style={styles.customForm}>
                <Text style={styles.fieldLabel}>动作名称</Text>
                <TextInput
                  style={styles.textField}
                  placeholder="例如：史密斯上斜卧推"
                  placeholderTextColor={colors.tertiaryLabel}
                  value={customName}
                  onChangeText={setCustomName}
                  autoFocus
                />

                <Text style={styles.fieldLabel}>目标肌群</Text>
                <View style={styles.chipWrap}>
                  {MUSCLE_GROUPS.map((g) => (
                    <TouchableOpacity
                      key={g}
                      style={[styles.groupChip, customGroup === g && styles.groupChipActive]}
                      onPress={() => setCustomGroup(g)}
                    >
                      <Text
                        style={[styles.groupChipText, customGroup === g && styles.groupChipTextActive]}
                      >
                        {g}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.fieldLabel}>默认组间休息</Text>
                <View style={styles.chipWrap}>
                  {REST_PRESETS.map((sec) => (
                    <TouchableOpacity
                      key={sec}
                      style={[styles.groupChip, customRest === sec && styles.groupChipActive]}
                      onPress={() => setCustomRest(sec)}
                    >
                      <Text
                        style={[styles.groupChipText, customRest === sec && styles.groupChipTextActive]}
                      >
                        {sec} 秒
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity style={styles.primaryModalBtn} onPress={handleCreateCustomExercise}>
                  <Text style={styles.primaryModalBtnText}>保存并添加到本次训练</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.searchWrap}>
                  <Ionicons name="search" size={16} color={colors.tertiaryLabel} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="搜索动作名称…"
                    placeholderTextColor={colors.tertiaryLabel}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.filterBar}
                  contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
                >
                  {(['全部', ...MUSCLE_GROUPS] as const).map((g) => (
                    <TouchableOpacity
                      key={g}
                      style={[styles.groupChip, selectedGroup === g && styles.groupChipActive]}
                      onPress={() => setSelectedGroup(g)}
                    >
                      <Text
                        style={[
                          styles.groupChipText,
                          selectedGroup === g && styles.groupChipTextActive,
                        ]}
                      >
                        {g}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <ScrollView contentContainerStyle={styles.pickerList}>
                  {filteredExercises.map((ex) => (
                    <TouchableOpacity
                      key={ex.id}
                      style={styles.pickerRow}
                      onPress={() => {
                        hapticTap(settings.hapticsEnabled);
                        addExerciseToActiveWorkout(ex);
                        setPickerVisible(false);
                      }}
                    >
                      <View>
                        <Text style={styles.pickerRowName}>{ex.name}</Text>
                        <Text style={styles.pickerRowSub}>
                          {ex.muscleGroup} · 建议休息 {ex.defaultRestSeconds}s
                        </Text>
                      </View>
                      <Ionicons name="add-circle-outline" size={22} color={colors.blue} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
        </Modal>

        {/* Finish Confirmation Modal */}
        <Modal
          visible={finishModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setFinishModalVisible(false)}
        >
          <View style={styles.overlayBackdrop}>
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>完成本次训练</Text>
              <Text style={styles.confirmSub}>
                用时 {formatElapsed(elapsedSec)} · 共 {activeStats.doneSets} 组 · 总容量{' '}
                {activeStats.volume.toLocaleString()} kg
                {activeStats.prs > 0 ? ` · 打破 ${activeStats.prs} 项 PR！` : ''}
              </Text>
              <TextInput
                style={styles.noteInput}
                placeholder="写一句今天的训练感受（选填）"
                placeholderTextColor={colors.tertiaryLabel}
                value={finishNotes}
                onChangeText={setFinishNotes}
                multiline
              />
              <View style={styles.confirmBtns}>
                <TouchableOpacity
                  style={styles.confirmCancel}
                  onPress={() => setFinishModalVisible(false)}
                >
                  <Text style={styles.confirmCancelText}>继续练</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmSave} onPress={handleConfirmFinish}>
                  <Text style={styles.confirmSaveText}>保存记录</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    );
  }

  // --- IDLE WORKOUT HUB ---
  const templateTileWidth = layout.isWideLandscape ? '23.6%' : '48.3%';

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.hubContent,
          { paddingHorizontal: layout.horizontalPadding },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.adaptiveContainer,
            layout.isSplitLayout && { maxWidth: layout.maxContentWidth },
          ]}
        >
        <Text style={styles.largeTitle}>力量训练</Text>

        <View style={layout.isSplitLayout ? styles.heroSplitRow : styles.heroStack}>
        <ScalePressable
          style={layout.isSplitLayout ? styles.splitFlex : undefined}
          scaleTo={0.97}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            startEmptyWorkout();
          }}
        >
          <LinearGradient
            colors={['#FF884D', colors.flame, '#C83B12']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.startHeroBtn}
          >
            <View style={styles.startHeroIcon}>
              <Ionicons name="add" size={24} color={colors.flame} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.startHeroTitle}>开始自由力量训练</Text>
              <Text style={styles.startHeroSub}>自动触发组间休息锁屏通知与 3-2-1 语音读秒</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.88)" />
          </LinearGradient>
        </ScalePressable>

        <ScalePressable
          style={layout.isSplitLayout ? styles.splitFlex : undefined}
          scaleTo={0.97}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            onOpenVoice();
          }}
        >
          <LinearGradient
            colors={['#2B241F', '#181310']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.voiceHeroCard}
          >
            <View style={styles.voiceHeroIcon}>
              <Ionicons name="mic" size={19} color="#FFFDF9" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.voiceHeroTitle}>一句话中英语音快记</Text>
              <Text style={styles.voiceHeroSub}>口述日期、动作和重量，自动归类并算 PR</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color="rgba(255, 224, 198, 0.65)" />
          </LinearGradient>
        </ScalePressable>
        </View>

        {/* Split Templates */}
        <Text style={styles.sectionLabel}>精选分化模板</Text>
        <View style={styles.templateGrid}>
          {WORKOUT_TEMPLATES.map((tpl) => {
            const theme = TEMPLATE_GRADIENTS[tpl.id] ?? {
              bg: ['#FFFDF9', '#F5ECE0'] as [string, string],
              border: colors.ceramicBorder,
            };
            return (
              <ScalePressable
                key={tpl.id}
                style={[styles.templateWrap, { width: templateTileWidth }]}
                scaleTo={0.96}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  startTemplateWorkout(tpl);
                }}
              >
                <LinearGradient
                  colors={theme.bg}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.templateCard, { borderColor: theme.border }]}
                >
                  <View style={[styles.tplColorBar, { backgroundColor: tpl.accentColor }]} />
                  <Text style={styles.tplCardTitle}>{tpl.name}</Text>
                  <Text style={styles.tplCardSub} numberOfLines={2}>
                    {tpl.subtitle}
                  </Text>
                  <View style={styles.tplCardFoot}>
                    <Text style={[styles.tplStartLink, { color: tpl.accentColor }]}>立即开练</Text>
                    <Ionicons name="arrow-forward" size={13} color={tpl.accentColor} />
                  </View>
                </LinearGradient>
              </ScalePressable>
            );
          })}
        </View>

        {/* Volume Curve + History split cleanly on iPhone Duo unfolded & iPad mini 8 */}
        <View style={layout.isSplitLayout ? styles.bottomSplitRow : styles.heroStack}>
        {/* Volume Curve Card */}
        <View style={[styles.card, layout.isSplitLayout && styles.splitFlex]}>
          <Text style={styles.cardTitle}>训练容量曲线</Text>
          <Text style={styles.cardSubtitle}>每次力量训练总负荷（重量 × 次数）</Text>
          <View style={{ marginTop: 12 }}>
            <AppleLineChart
              data={volumeChartData}
              unit="kg"
              accentColor={colors.blue}
              emptyText="完成 2 次力量训练后，这里将绘制你的容量进步曲线"
            />
          </View>
        </View>

        {/* Full History List */}
        <View style={[styles.card, layout.isSplitLayout && styles.splitFlex]}>
          <Text style={styles.cardTitle}>全部历史记录（{workouts.length}）</Text>
          {workouts.length === 0 ? (
            <Text style={styles.emptyListHint}>尚未保存任何训练记录</Text>
          ) : (
            workouts.map((w, idx) => {
              const d = new Date(w.startedAt);
              return (
                <TouchableOpacity
                  key={w.id}
                  style={[styles.histRow, idx > 0 && styles.histRowBorder]}
                  onPress={() => setInspectWorkout(w)}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.exNameLine}>
                      <Text style={styles.histTitle}>{w.title}</Text>
                      {w.prCount > 0 && (
                        <View style={styles.prMiniTag}>
                          <Text style={styles.prMiniText}>{w.prCount} PR</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.histMeta}>
                      {d.getMonth() + 1}月{d.getDate()}日 · {w.exercises.length} 个动作 · {w.totalSets} 组
                    </Text>
                  </View>
                  <Text style={styles.histVol}>{w.totalVolumeKg.toLocaleString()} kg</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.quaternaryLabel} />
                </TouchableOpacity>
              );
            })
          )}
        </View>
        </View>
        </View>
      </ScrollView>

      <WorkoutDetailModal
        workout={inspectWorkout || summaryWorkout}
        onClose={() => {
          setInspectWorkout(null);
          setSummaryWorkout(null);
        }}
        onDelete={deleteWorkoutSession}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  hubContent: {
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 40 : 120,
    alignItems: 'center',
  },
  adaptiveContainer: {
    width: '100%',
    gap: 14,
  },
  heroStack: {
    gap: 14,
  },
  heroSplitRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
  },
  bottomSplitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  splitFlex: {
    flex: 1,
    minWidth: 0,
  },
  activeCenteredWrap: {
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
  },
  activeScrollWide: {
    alignItems: 'center',
  },
  activeCenteredColumn: {
    width: '100%',
    maxWidth: 780,
    gap: 14,
  },
  fullColumn: {
    width: '100%',
    gap: 14,
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.9,
    marginBottom: 2,
  },
  startHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: radii.xl,
    padding: 18,
    shadowColor: colors.flame,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 7,
  },
  startHeroIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFDF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startHeroTitle: {
    color: '#FFFDF9',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  startHeroSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondaryLabel,
    marginTop: 4,
    marginBottom: -4,
    paddingLeft: 4,
  },
  templateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  templateWrap: {
    width: '48.3%',
  },
  templateCard: {
    borderRadius: radii.lg,
    padding: 16,
    borderWidth: 1,
    shadowColor: '#523216',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 2,
  },
  tplColorBar: {
    width: 28,
    height: 5,
    borderRadius: 3,
    marginBottom: 10,
  },
  tplCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.2,
  },
  tplCardSub: {
    fontSize: 12,
    color: colors.secondaryLabel,
    marginTop: 4,
    lineHeight: 17,
    minHeight: 34,
  },
  tplCardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  tplStartLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    ...ceramicCard,
    padding: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.label,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
  emptyListHint: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    marginTop: 12,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  histRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  histTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  histMeta: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
  histVol: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  // Active Session Styles
  sessionTopWrap: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 6,
  },
  sessionTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  discardBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  discardBtnText: {
    color: colors.red,
    fontSize: 15,
    fontWeight: '600',
  },
  sessionTimerCenter: {
    alignItems: 'center',
  },
  sessionTimerText: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.label,
    fontVariant: ['tabular-nums'],
  },
  sessionTimerSub: {
    fontSize: 11,
    color: colors.secondaryLabel,
  },
  finishBtn: {
    backgroundColor: colors.green,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  finishBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  activeScroll: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 120 : 160,
    gap: 14,
  },
  sessionTitleInput: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.label,
    paddingVertical: 4,
  },
  emptyWorkoutCard: {
    ...ceramicCard,
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  emptyWorkoutTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
  },
  emptyWorkoutSub: {
    fontSize: 13,
    color: colors.secondaryLabel,
    textAlign: 'center',
    lineHeight: 19,
  },
  exerciseCard: {
    ...ceramicCard,
    padding: 18,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  exNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  exerciseName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.label,
  },
  muscleBadge: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  muscleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.blue,
  },
  bestHint: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 3,
  },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  restPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  removeExBtn: {
    padding: 4,
  },
  setHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    paddingHorizontal: 4,
  },
  colHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
    textAlign: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: radii.sm,
    marginBottom: 4,
  },
  setRowCompleted: {
    backgroundColor: colors.greenSoft,
  },
  setIdxCell: {
    width: 30,
    alignItems: 'center',
  },
  setIdxText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.secondaryLabel,
  },
  inputCell: {
    flex: 1,
  },
  numInput: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: colors.label,
  },
  numInputDone: {
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  checkCell: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtn: {
    width: 36,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: {
    backgroundColor: colors.green,
  },
  prMiniTag: {
    marginTop: 2,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radii.pill,
  },
  prMiniText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.gold,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  addSetText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue,
  },
  manualRestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  manualRestText: {
    fontSize: 12,
    color: colors.secondaryLabel,
    fontWeight: '500',
  },
  addExerciseBigBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    paddingVertical: 15,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 90, 44, 0.28)',
  },
  addExerciseBigText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.flameDeep,
  },
  activeBottomActions: {
    flexDirection: 'row',
    gap: 10,
  },
  voiceAppendBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.obsidian,
    paddingVertical: 15,
    borderRadius: radii.lg,
  },
  voiceAppendText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFDF9',
  },
  voiceHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.obsidianRim,
    shadowColor: '#24160A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 5,
  },
  voiceHeroIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.flame,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceHeroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFDF9',
  },
  voiceHeroSub: {
    fontSize: 12,
    color: 'rgba(255, 224, 198, 0.72)',
    marginTop: 2,
  },
  // Modal styles
  modalRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.label,
  },
  modalCancel: {
    fontSize: 16,
    color: colors.secondaryLabel,
  },
  modalAction: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.blue,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    marginHorizontal: 16,
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.label,
  },
  filterBar: {
    maxHeight: 48,
    marginTop: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  groupChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  groupChipActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  groupChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  groupChipTextActive: {
    color: '#FFFFFF',
  },
  pickerList: {
    padding: 16,
    paddingBottom: 40,
    gap: 8,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radii.md,
  },
  pickerRowName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  pickerRowSub: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
  customForm: {
    padding: 18,
    gap: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    marginTop: 4,
  },
  textField: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.label,
  },
  primaryModalBtn: {
    marginTop: 14,
    backgroundColor: colors.blue,
    paddingVertical: 15,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  primaryModalBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.36)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  confirmBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: 20,
    gap: 12,
  },
  confirmTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.label,
  },
  confirmSub: {
    fontSize: 14,
    color: colors.secondaryLabel,
    lineHeight: 20,
  },
  noteInput: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    padding: 12,
    fontSize: 14,
    color: colors.label,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  confirmBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  confirmCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
  },
  confirmCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  confirmSave: {
    flex: 1.3,
    paddingVertical: 12,
    borderRadius: radii.md,
    backgroundColor: colors.green,
    alignItems: 'center',
  },
  confirmSaveText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
