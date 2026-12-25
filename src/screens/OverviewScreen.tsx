import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { WORKOUT_TEMPLATES } from '../data/defaultExercises';
import {
  fetchPedometerSnapshot,
  hapticTap,
  PedometerSnapshot,
  subscribeLiveSteps,
} from '../services/nativeServices';
import { StepRingCard } from '../components/StepRingCard';
import { WorkoutDetailModal } from '../components/WorkoutDetailModal';
import { TabKey, WorkoutSession } from '../types/models';
import { cardShadow, colors, radii } from '../theme/appleTheme';

interface OverviewScreenProps {
  onNavigateTab: (tab: TabKey) => void;
  onOpenVoice: () => void;
}

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export const OverviewScreen: React.FC<OverviewScreenProps> = ({ onNavigateTab, onOpenVoice }) => {
  const {
    workouts,
    activeWorkout,
    bodyMetrics,
    settings,
    startTemplateWorkout,
    startEmptyWorkout,
    deleteWorkoutSession,
    loadDemoData,
  } = useApp();

  const [pedometer, setPedometer] = useState<PedometerSnapshot>({
    available: true,
    permissionStatus: 'undetermined',
    todaySteps: 0,
    last7Days: [],
  });
  const [liveBonusSteps, setLiveBonusSteps] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutSession | null>(null);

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
    return subscribeLiveSteps((delta) => {
      setLiveBonusSteps(delta);
    });
  }, [pedometer.permissionStatus]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSteps(false);
    setRefreshing(false);
  };

  const todayLabel = useMemo(() => {
    const now = new Date();
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAY_CN[now.getDay()]}`;
  }, []);

  const weekStats = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = workouts.filter((w) => new Date(w.startedAt).getTime() >= cutoff);
    const volume = recent.reduce((acc, w) => acc + w.totalVolumeKg, 0);
    const totalPRs = workouts.reduce((acc, w) => acc + w.prCount, 0);
    return {
      count: recent.length,
      volume,
      totalPRs,
    };
  }, [workouts]);

  const latestMetric = bodyMetrics.length > 0 ? bodyMetrics[bodyMetrics.length - 1] : null;
  const prevMetric = bodyMetrics.length > 1 ? bodyMetrics[bodyMetrics.length - 2] : null;
  const weightDelta =
    latestMetric && prevMetric
      ? Math.round((latestMetric.weightKg - prevMetric.weightKg) * 10) / 10
      : null;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} />}
      >
        {/* Apple Health Style Large Header */}
        <View style={styles.header}>
          <Text style={styles.dateSubtitle}>{todayLabel}</Text>
          <View style={styles.titleRow}>
            <Text style={styles.largeTitle}>今日概览</Text>
            <View style={styles.headerActionGroup}>
              <TouchableOpacity
                style={styles.voicePillBtn}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  onOpenVoice();
                }}
              >
                <Ionicons name="mic" size={16} color={colors.blue} />
                <Text style={styles.voicePillText}>语音记</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickPlusBtn}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  if (!activeWorkout) startEmptyWorkout();
                  onNavigateTab('workout');
                }}
              >
                <Ionicons name={activeWorkout ? 'barbell' : 'add'} size={18} color="#FFFFFF" />
                <Text style={styles.quickPlusText}>{activeWorkout ? '继续训练' : '开练'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Active Workout Resume Banner */}
        {activeWorkout && (
          <TouchableOpacity
            style={styles.activeBanner}
            activeOpacity={0.85}
            onPress={() => onNavigateTab('workout')}
          >
            <View style={styles.activePulse} />
            <View style={{ flex: 1 }}>
              <Text style={styles.activeTitle}>训练进行中 · {activeWorkout.title}</Text>
              <Text style={styles.activeSub}>
                已添加 {activeWorkout.exercises.length} 个动作 · 点击回到训练面板
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.blue} />
          </TouchableOpacity>
        )}

        {/* Native iPhone Pedometer Ring Card */}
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

        {/* Weekly Training Metrics */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <View style={[styles.iconBadge, { backgroundColor: colors.blueSoft }]}>
                <Ionicons name="barbell" size={16} color={colors.blue} />
              </View>
              <Text style={styles.cardTitle}>近 7 天力量训练</Text>
            </View>
            <TouchableOpacity onPress={() => onNavigateTab('workout')}>
              <Text style={styles.linkText}>全部</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{weekStats.count}</Text>
              <Text style={styles.metricLabel}>训练次数</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>
                {weekStats.volume >= 1000
                  ? `${(weekStats.volume / 1000).toFixed(1)}t`
                  : `${weekStats.volume}`}
              </Text>
              <Text style={styles.metricLabel}>本周容量</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, weekStats.totalPRs > 0 && { color: colors.gold }]}>
                {weekStats.totalPRs}
              </Text>
              <Text style={styles.metricLabel}>累计 PR</Text>
            </View>
          </View>

          <Text style={styles.subSectionTitle}>一键开始分化训练</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tplRow}>
            {WORKOUT_TEMPLATES.map((tpl) => (
              <TouchableOpacity
                key={tpl.id}
                style={styles.tplChip}
                activeOpacity={0.8}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  startTemplateWorkout(tpl);
                  onNavigateTab('workout');
                }}
              >
                <View style={[styles.tplDot, { backgroundColor: tpl.accentColor }]} />
                <Text style={styles.tplName}>{tpl.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Body Weight Mini Card */}
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.85}
          onPress={() => onNavigateTab('body')}
        >
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <View style={[styles.iconBadge, { backgroundColor: colors.indigoSoft }]}>
                <Ionicons name="analytics" size={16} color={colors.indigo} />
              </View>
              <Text style={styles.cardTitle}>体重与体态</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.tertiaryLabel} />
          </View>

          {latestMetric ? (
            <View style={styles.weightRow}>
              <View style={styles.weightLeft}>
                <Text style={styles.weightBig}>{latestMetric.weightKg}</Text>
                <Text style={styles.weightUnit}>kg</Text>
              </View>
              <View style={styles.weightRight}>
                {weightDelta !== null && (
                  <View
                    style={[
                      styles.deltaTag,
                      { backgroundColor: weightDelta <= 0 ? colors.greenSoft : colors.orangeSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.deltaTagText,
                        { color: weightDelta <= 0 ? colors.green : colors.orange },
                      ]}
                    >
                      较上次 {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                    </Text>
                  </View>
                )}
                <Text style={styles.weightMeta}>
                  {latestMetric.dateISO}
                  {latestMetric.bodyFatPct ? ` · 体脂 ${latestMetric.bodyFatPct}%` : ''}
                  {latestMetric.waistCm ? ` · 腰围 ${latestMetric.waistCm}cm` : ''}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.placeholderLine}>尚未记录体重数据，点击前往记录第一条体态指标</Text>
          )}
        </TouchableOpacity>

        {/* Recent Workouts */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>最近训练记录</Text>
            {workouts.length === 0 && (
              <TouchableOpacity
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  loadDemoData();
                }}
              >
                <Text style={styles.linkText}>加载演示数据</Text>
              </TouchableOpacity>
            )}
          </View>

          {workouts.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Ionicons name="barbell-outline" size={30} color={colors.quaternaryLabel} />
              <Text style={styles.emptyTitle}>还没有训练记录</Text>
              <Text style={styles.emptySub}>
                点击上方「开练」开始记录，或点击「加载演示数据」抢先预览完整数据曲线。
              </Text>
            </View>
          ) : (
            workouts.slice(0, 4).map((w, idx) => (
              <TouchableOpacity
                key={w.id}
                style={[styles.historyRow, idx > 0 && styles.historyRowBorder]}
                onPress={() => setSelectedWorkout(w)}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.historyTitleLine}>
                    <Text style={styles.historyTitle}>{w.title}</Text>
                    {w.prCount > 0 && (
                      <View style={styles.prPill}>
                        <Ionicons name="trophy" size={10} color={colors.gold} />
                        <Text style={styles.prPillText}>{w.prCount} PR</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.historyMeta}>
                    {formatShortDate(w.startedAt)} · {Math.max(1, Math.round(w.durationSeconds / 60))} 分钟 ·{' '}
                    {w.totalSets} 组
                  </Text>
                </View>
                <Text style={styles.historyVol}>{w.totalVolumeKg.toLocaleString()} kg</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.quaternaryLabel} />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      <WorkoutDetailModal
        workout={selectedWorkout}
        onClose={() => setSelectedWorkout(null)}
        onDelete={deleteWorkoutSession}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 130,
    gap: 14,
  },
  header: {
    marginBottom: 4,
  },
  dateSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.6,
  },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  voicePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  voicePillText: {
    color: colors.blue,
    fontSize: 14,
    fontWeight: '600',
  },
  quickPlusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.blue,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  quickPlusText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.blueSoft,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,122,255,0.2)',
  },
  activePulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.blue,
  },
  activeTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  activeSub: {
    fontSize: 12,
    color: colors.secondaryLabel,
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 18,
    ...cardShadow,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.label,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    paddingVertical: 14,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: colors.separator,
  },
  metricVal: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.label,
  },
  metricLabel: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
    marginTop: 14,
    marginBottom: 8,
  },
  tplRow: {
    gap: 8,
  },
  tplChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  tplDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tplName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.label,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weightLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  weightBig: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.8,
  },
  weightUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  weightRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  deltaTag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  deltaTagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  weightMeta: {
    fontSize: 12,
    color: colors.tertiaryLabel,
  },
  placeholderLine: {
    fontSize: 14,
    color: colors.tertiaryLabel,
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: 18,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.secondaryLabel,
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    textAlign: 'center',
    lineHeight: 19,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  historyRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  historyTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  prPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  prPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.gold,
  },
  historyMeta: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
  historyVol: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
});
