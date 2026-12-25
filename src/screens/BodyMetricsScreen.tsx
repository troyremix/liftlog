import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { estimateOneRM, useApp } from '../store/AppContext';
import { AppleLineChart, ChartPoint } from '../components/AppleLineChart';
import { StepRingCard } from '../components/StepRingCard';
import { LiquidGlassGroup, LiquidGlassView } from '../components/LiquidGlassSurface';
import { useAdaptiveLayout } from '../hooks/useAdaptiveLayout';
import {
  fetchPedometerSnapshot,
  hapticTap,
  PedometerSnapshot,
  subscribeLiveSteps,
} from '../services/nativeServices';
import { ceramicCard, cardShadow, colors, radii } from '../theme/appleTheme';

type MetricTab = 'weight' | 'bodyFat' | 'measure' | 'strength';
type MeasureKey = 'chestCm' | 'waistCm' | 'armCm' | 'thighCm';

const MEASURE_META: Record<MeasureKey, { label: string; color: string }> = {
  chestCm: { label: '胸围', color: colors.blue },
  waistCm: { label: '腰围', color: colors.orange },
  armCm: { label: '臂围', color: colors.indigo },
  thighCm: { label: '腿围', color: colors.teal },
};

function todayDateISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

interface BodyMetricsScreenProps {
  onOpenVoice: () => void;
}

export const BodyMetricsScreen: React.FC<BodyMetricsScreenProps> = ({ onOpenVoice }) => {
  const { bodyMetrics, workouts, settings, addBodyMetric, deleteBodyMetric } = useApp();

  const [tab, setTab] = useState<MetricTab>('weight');
  const [measureKey, setMeasureKey] = useState<MeasureKey>('waistCm');
  const [selectedExId, setSelectedExId] = useState<string | null>(null);

  // Add entry sheet modal
  const [modalVisible, setModalVisible] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [bodyFatInput, setBodyFatInput] = useState('');
  const [chestInput, setChestInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [armInput, setArmInput] = useState('');
  const [thighInput, setThighInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  // Hardware Pedometer moved here cleanly from Home
  const [pedometer, setPedometer] = useState<PedometerSnapshot>({
    available: true,
    permissionStatus: 'undetermined',
    todaySteps: 0,
    last7Days: [],
  });
  const [liveBonusSteps, setLiveBonusSteps] = useState(0);

  const loadSteps = useCallback(async (requestPerm = false) => {
    const snap = await fetchPedometerSnapshot(requestPerm);
    setPedometer(snap);
    setLiveBonusSteps(0);
  }, []);

  useEffect(() => {
    loadSteps(false);
  }, [loadSteps]);

  useEffect(() => {
    if (pedometer.permissionStatus !== 'granted') return;
    return subscribeLiveSteps((delta) => setLiveBonusSteps(delta));
  }, [pedometer.permissionStatus]);

  const loggedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of workouts) {
      for (const e of w.exercises) {
        if (!map.has(e.exerciseId)) {
          map.set(e.exerciseId, e.exerciseName);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [workouts]);

  const activeStrengthExId = selectedExId || loggedExercises[0]?.id || null;

  const chartConfig = useMemo((): {
    points: ChartPoint[];
    unit: string;
    accentColor: string;
    title: string;
    emptyText: string;
  } => {
    if (tab === 'weight') {
      return {
        title: '体重变化曲线',
        unit: 'kg',
        accentColor: colors.flame,
        emptyText: '点击右上角「+ 记录」添加体重后生成趋势图',
        points: bodyMetrics.map((m) => ({
          label: m.dateISO.slice(5),
          sublabel: m.dateISO,
          value: m.weightKg,
        })),
      };
    }

    if (tab === 'bodyFat') {
      return {
        title: '体脂率趋势',
        unit: '%',
        accentColor: colors.berry,
        emptyText: '记录包含体脂率的数据后将显示变化趋势',
        points: bodyMetrics
          .filter((m) => typeof m.bodyFatPct === 'number')
          .map((m) => ({
            label: m.dateISO.slice(5),
            sublabel: m.dateISO,
            value: m.bodyFatPct as number,
          })),
      };
    }

    if (tab === 'measure') {
      const meta = MEASURE_META[measureKey];
      return {
        title: `${meta.label}变化趋势`,
        unit: 'cm',
        accentColor: meta.color,
        emptyText: `记录包含${meta.label}的数据后将显示趋势曲线`,
        points: bodyMetrics
          .filter((m) => typeof m[measureKey] === 'number')
          .map((m) => ({
            label: m.dateISO.slice(5),
            sublabel: m.dateISO,
            value: m[measureKey] as number,
          })),
      };
    }

    // Strength progression (Estimated 1RM per workout)
    const exName = loggedExercises.find((e) => e.id === activeStrengthExId)?.name || '力量动作';
    const pts: ChartPoint[] = [];
    if (activeStrengthExId) {
      const sorted = [...workouts].reverse();
      for (const w of sorted) {
        const entry = w.exercises.find((e) => e.exerciseId === activeStrengthExId);
        if (!entry) continue;
        let bestORM = 0;
        let bestSpec = '';
        for (const s of entry.sets) {
          if (!s.completed) continue;
          const orm = estimateOneRM(s.weightKg, s.reps);
          if (orm > bestORM) {
            bestORM = orm;
            bestSpec = `${s.weightKg}kg × ${s.reps}`;
          }
        }
        if (bestORM > 0) {
          const d = new Date(w.startedAt);
          pts.push({
            label: `${d.getMonth() + 1}/${d.getDate()}`,
            sublabel: `${d.getMonth() + 1}月${d.getDate()}日 · 最佳 ${bestSpec}`,
            value: bestORM,
          });
        }
      }
    }
    return {
      title: `${exName} · 估算 1RM 进步曲线`,
      unit: 'kg',
      accentColor: colors.indigo,
      emptyText: '完成力量训练后，这里会自动绘制每个动作的力量成长曲线',
      points: pts,
    };
  }, [tab, measureKey, bodyMetrics, workouts, activeStrengthExId, loggedExercises]);

  const openAddModal = () => {
    hapticTap(settings.hapticsEnabled);
    const latest = bodyMetrics[bodyMetrics.length - 1];
    setWeightInput(latest ? String(latest.weightKg) : '');
    setBodyFatInput(latest?.bodyFatPct ? String(latest.bodyFatPct) : '');
    setChestInput(latest?.chestCm ? String(latest.chestCm) : '');
    setWaistInput(latest?.waistCm ? String(latest.waistCm) : '');
    setArmInput(latest?.armCm ? String(latest.armCm) : '');
    setThighInput(latest?.thighCm ? String(latest.thighCm) : '');
    setNoteInput('');
    setModalVisible(true);
  };

  const parseOpt = (val: string): number | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const n = parseFloat(trimmed);
    return Number.isNaN(n) || n <= 0 ? undefined : Math.round(n * 10) / 10;
  };

  const handleSaveMetric = () => {
    const w = parseOpt(weightInput);
    if (!w) {
      Alert.alert('请输入有效的体重', '体重为必填项（例如 72.5）');
      return;
    }
    addBodyMetric({
      dateISO: todayDateISO(),
      weightKg: w,
      bodyFatPct: parseOpt(bodyFatInput),
      chestCm: parseOpt(chestInput),
      waistCm: parseOpt(waistInput),
      armCm: parseOpt(armInput),
      thighCm: parseOpt(thighInput),
      note: noteInput.trim() || undefined,
    });
    hapticTap(settings.hapticsEnabled);
    setModalVisible(false);
  };

  const latest = bodyMetrics[bodyMetrics.length - 1];
  const layout = useAdaptiveLayout();

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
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
        <View style={styles.headerRow}>
          <Text style={styles.largeTitle}>体态与力量</Text>
          <LiquidGlassGroup spacing={8} style={styles.headerActions}>
            <Pressable
              onPress={() => {
                hapticTap(settings.hapticsEnabled);
                onOpenVoice();
              }}
              hitSlop={6}
            >
              <LiquidGlassView
                borderRadius={20}
                glassEffectStyle="regular"
                isInteractive
                elevated={false}
                style={styles.voiceIconGlass}
              >
                <View style={styles.voiceIconInner}>
                  <Ionicons name="mic" size={18} color={colors.blue} />
                </View>
              </LiquidGlassView>
            </Pressable>
            <Pressable onPress={openAddModal} hitSlop={6}>
              <LiquidGlassView
                borderRadius={20}
                glassEffectStyle="regular"
                tintColor="rgba(255, 90, 44, 0.14)"
                isInteractive
                elevated={false}
                style={styles.addGlassPill}
              >
                <View style={styles.addGlassInner}>
                  <Ionicons name="add" size={17} color={colors.flameDeep} />
                  <Text style={styles.addGlassText}>记录</Text>
                </View>
              </LiquidGlassView>
            </Pressable>
          </LiquidGlassGroup>
        </View>

        {/* Authentic iOS Segmented Control */}
        <View style={styles.segmentWrap}>
          {(
            [
              { key: 'weight', label: '体重' },
              { key: 'bodyFat', label: '体脂' },
              { key: 'measure', label: '围度' },
              { key: 'strength', label: '力量' },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.segmentItem, active && styles.segmentItemActive]}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  setTab(item.key);
                }}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Sub-selector for Measurements or Strength exercises */}
        {tab === 'measure' && (
          <View style={styles.subPillsRow}>
            {(Object.keys(MEASURE_META) as MeasureKey[]).map((k) => {
              const active = measureKey === k;
              return (
                <TouchableOpacity
                  key={k}
                  style={[
                    styles.subPill,
                    active && { backgroundColor: MEASURE_META[k].color, borderColor: MEASURE_META[k].color },
                  ]}
                  onPress={() => setMeasureKey(k)}
                >
                  <Text style={[styles.subPillText, active && { color: '#FFFFFF' }]}>
                    {MEASURE_META[k].label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {tab === 'strength' && loggedExercises.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subPillsScroll}
          >
            {loggedExercises.map((ex) => {
              const active = ex.id === activeStrengthExId;
              return (
                <TouchableOpacity
                  key={ex.id}
                  style={[
                    styles.subPill,
                    active && { backgroundColor: colors.indigo, borderColor: colors.indigo },
                  ]}
                  onPress={() => setSelectedExId(ex.id)}
                >
                  <Text style={[styles.subPillText, active && { color: '#FFFFFF' }]}>{ex.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Responsive Split on iPhone Duo unfolded & iPad mini 8 */}
        <View style={layout.isSplitLayout ? styles.splitColumns : styles.stackedColumns}>
          <View style={layout.isSplitLayout ? styles.splitLeft : styles.stackedColumns}>
            {/* Main Apple Health Trend Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{chartConfig.title}</Text>
              <View style={{ marginTop: 10 }}>
                <AppleLineChart
                  data={chartConfig.points}
                  unit={chartConfig.unit}
                  accentColor={chartConfig.accentColor}
                  emptyText={chartConfig.emptyText}
                />
              </View>
            </View>

            {/* Latest Measurements Snapshot Grid */}
            {latest && (
              <View style={styles.snapshotGrid}>
                <View style={styles.snapCard}>
                  <Text style={styles.snapLabel}>最新体重</Text>
                  <Text style={styles.snapVal}>{latest.weightKg} kg</Text>
                </View>
                <View style={styles.snapCard}>
                  <Text style={styles.snapLabel}>体脂率</Text>
                  <Text style={styles.snapVal}>
                    {latest.bodyFatPct ? `${latest.bodyFatPct}%` : '--'}
                  </Text>
                </View>
                <View style={styles.snapCard}>
                  <Text style={styles.snapLabel}>胸围 / 腰围</Text>
                  <Text style={styles.snapVal}>
                    {latest.chestCm ?? '--'} / {latest.waistCm ?? '--'}
                  </Text>
                </View>
                <View style={styles.snapCard}>
                  <Text style={styles.snapLabel}>臂围 / 腿围</Text>
                  <Text style={styles.snapVal}>
                    {latest.armCm ?? '--'} / {latest.thighCm ?? '--'}
                  </Text>
                </View>
              </View>
            )}
          </View>

          <View style={layout.isSplitLayout ? styles.splitRight : styles.stackedColumns}>
            {/* Hardware Pedometer Card (kept neatly in Body tab) */}
            <StepRingCard
              snapshot={pedometer}
              liveBonusSteps={liveBonusSteps}
              goal={settings.dailyStepGoal}
              onRequestPermission={() => {
                hapticTap(settings.hapticsEnabled);
                loadSteps(true);
              }}
              onRefresh={() => {
                hapticTap(settings.hapticsEnabled);
                loadSteps(false);
              }}
            />

            {/* History List */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>体态日志（{bodyMetrics.length}）</Text>
              {bodyMetrics.length === 0 ? (
                <Text style={styles.emptyLog}>暂无体态记录，点击右上角「+ 记录」开始追踪变化。</Text>
              ) : (
                [...bodyMetrics].reverse().map((m, idx) => (
                  <View key={m.id} style={[styles.logRow, idx > 0 && styles.logRowBorder]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.logDate}>{m.dateISO}</Text>
                  <Text style={styles.logSpec}>
                    体重 {m.weightKg}kg
                    {m.bodyFatPct ? ` · 体脂 ${m.bodyFatPct}%` : ''}
                    {m.waistCm ? ` · 腰 ${m.waistCm}cm` : ''}
                    {m.chestCm ? ` · 胸 ${m.chestCm}cm` : ''}
                    {m.armCm ? ` · 臂 ${m.armCm}cm` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert('删除记录', `确定删除 ${m.dateISO} 的体态记录吗？`, [
                      { text: '取消', style: 'cancel' },
                      {
                        text: '删除',
                        style: 'destructive',
                        onPress: () => deleteBodyMetric(m.id),
                      },
                    ])
                  }
                >
                  <Ionicons name="trash-outline" size={17} color={colors.tertiaryLabel} />
                </TouchableOpacity>
              </View>
            ))
          )}
            </View>
          </View>
        </View>
        </View>
      </ScrollView>

      {/* Record Metric Sheet Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCancel}>取消</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>记录今日体态</Text>
            <TouchableOpacity onPress={handleSaveMetric}>
              <Text style={styles.modalSave}>保存</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalDatePill}>日期：{todayDateISO()}</Text>

            <View style={styles.formCard}>
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>体重 (kg) *</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="72.0"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={weightInput}
                  onChangeText={setWeightInput}
                />
              </View>
              <View style={[styles.formRow, styles.formRowBorder]}>
                <Text style={styles.formLabel}>体脂率 (%)</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="选填"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={bodyFatInput}
                  onChangeText={setBodyFatInput}
                />
              </View>
            </View>

            <Text style={styles.groupHeading}>身体围度（cm · 均选填）</Text>
            <View style={styles.formCard}>
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>胸围</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="例如 98.5"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={chestInput}
                  onChangeText={setChestInput}
                />
              </View>
              <View style={[styles.formRow, styles.formRowBorder]}>
                <Text style={styles.formLabel}>腰围</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="例如 80.0"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={waistInput}
                  onChangeText={setWaistInput}
                />
              </View>
              <View style={[styles.formRow, styles.formRowBorder]}>
                <Text style={styles.formLabel}>臂围</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="例如 35.5"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={armInput}
                  onChangeText={setArmInput}
                />
              </View>
              <View style={[styles.formRow, styles.formRowBorder]}>
                <Text style={styles.formLabel}>腿围</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="例如 57.0"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={thighInput}
                  onChangeText={setThighInput}
                />
              </View>
            </View>

            <View style={styles.formCard}>
              <TextInput
                style={styles.noteArea}
                placeholder="备注（如：晨起空腹称重）"
                placeholderTextColor={colors.quaternaryLabel}
                value={noteInput}
                onChangeText={setNoteInput}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 40 : 120,
    alignItems: 'center',
  },
  adaptiveContainer: {
    width: '100%',
    gap: 14,
  },
  stackedColumns: {
    gap: 14,
  },
  splitColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  splitLeft: {
    flex: 1.12,
    minWidth: 0,
    gap: 14,
  },
  splitRight: {
    flex: 0.88,
    minWidth: 0,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.9,
  },
  voiceIconGlass: {
    width: 38,
    height: 38,
  },
  voiceIconInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addGlassPill: {
    height: 38,
    justifyContent: 'center',
  },
  addGlassInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addGlassText: {
    color: colors.blue,
    fontSize: 14,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(110, 74, 40, 0.09)',
    borderRadius: 15,
    padding: 3.5,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentItemActive: {
    backgroundColor: colors.surface,
    ...cardShadow,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  segmentTextActive: {
    color: colors.label,
    fontWeight: '700',
  },
  subPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  subPillsScroll: {
    gap: 8,
  },
  subPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.ceramicBorder,
  },
  subPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  card: {
    ...ceramicCard,
    padding: 20,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.2,
  },
  snapshotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  snapCard: {
    width: '48.3%',
    ...ceramicCard,
    borderRadius: radii.md,
    padding: 16,
  },
  snapLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  snapVal: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.label,
    marginTop: 5,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  emptyLog: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    marginTop: 12,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  logRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  logDate: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.label,
  },
  logSpec: {
    fontSize: 12,
    color: colors.secondaryLabel,
    marginTop: 2,
  },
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
  modalSave: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.blue,
  },
  modalBody: {
    padding: 16,
    gap: 12,
  },
  modalDatePill: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    paddingLeft: 4,
  },
  groupHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    marginTop: 6,
    paddingLeft: 4,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  formRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  formLabel: {
    fontSize: 15,
    color: colors.label,
    fontWeight: '500',
  },
  formInput: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.label,
    textAlign: 'right',
    minWidth: 110,
  },
  noteArea: {
    paddingVertical: 14,
    fontSize: 15,
    color: colors.label,
  },
});
