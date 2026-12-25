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
import { LiquidGlassView } from '../components/LiquidGlassSurface';
import { ScalePressable } from '../components/ScalePressable';
import { TabKey, WorkoutSession } from '../types/models';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

interface OverviewScreenProps {
  onNavigateTab: (tab: TabKey) => void;
  onOpenVoice: () => void;
}

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const MON_TO_SUN = ['一', '二', '三', '四', '五', '六', '日'];

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function toLocalISODate(d: Date): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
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

  // Build Mon-Sun weekly training rhythm strip
  const weekRhythm = useMemo(() => {
    const now = new Date();
    const todayISO = toLocalISODate(now);
    const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);

    const trainedSet = new Set(workouts.map((w) => toLocalISODate(new Date(w.startedAt))));

    const days = MON_TO_SUN.map((label, idx) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + idx);
      const iso = toLocalISODate(dt);
      return {
        label,
        dayNum: dt.getDate(),
        iso,
        isToday: iso === todayISO,
        trained: trainedSet.has(iso),
      };
    });

    const trainedCountThisWeek = days.filter((d) => d.trained).length;
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = workouts.filter((w) => new Date(w.startedAt).getTime() >= cutoff);
    const volume = recent.reduce((acc, w) => acc + w.totalVolumeKg, 0);
    const totalPRs = workouts.reduce((acc, w) => acc + w.prCount, 0);

    return { days, trainedCountThisWeek, recentCount: recent.length, volume, totalPRs };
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
        {/* Editorial Apple Header */}
        <View style={styles.header}>
          <Text style={styles.dateSubtitle}>{todayLabel}</Text>
          <View style={styles.titleRow}>
            <Text style={styles.largeTitle}>今日概览</Text>
            <ScalePressable
              scaleTo={0.95}
              onPress={() => {
                hapticTap(settings.hapticsEnabled);
                if (!activeWorkout) startEmptyWorkout();
                onNavigateTab('workout');
              }}
            >
              <LiquidGlassView
                borderRadius={radii.pill}
                glassEffectStyle="regular"
                tintColor="rgba(0, 122, 255, 0.12)"
                isInteractive
                elevated={false}
                style={styles.startGlassPill}
              >
                <View style={styles.startGlassInner}>
                  <Ionicons name={activeWorkout ? 'barbell' : 'add'} size={17} color={colors.blue} />
                  <Text style={styles.startGlassText}>{activeWorkout ? '继续训练' : '开练'}</Text>
                </View>
              </LiquidGlassView>
            </ScalePressable>
          </View>
        </View>

        {/* Active Workout Resume Glass Card */}
        {activeWorkout && (
          <ScalePressable onPress={() => onNavigateTab('workout')}>
            <LiquidGlassView
              borderRadius={radii.lg}
              glassEffectStyle="regular"
              tintColor="rgba(0, 122, 255, 0.10)"
              isInteractive
              elevated={false}
              style={styles.activeGlass}
            >
              <View style={styles.activeInner}>
                <View style={styles.activePulse} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.activeTitle}>训练进行中 · {activeWorkout.title}</Text>
                  <Text style={styles.activeSub}>
                    已添加 {activeWorkout.exercises.length} 个动作 · 轻点回到训练面板
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.blue} />
              </View>
            </LiquidGlassView>
          </ScalePressable>
        )}

        {/* Weekly Rhythm Strip + Strength Hero Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <View style={[styles.iconBadge, { backgroundColor: colors.blueSoft }]}>
                <Ionicons name="barbell" size={16} color={colors.blue} />
              </View>
              <View>
                <Text style={styles.cardTitle}>本周训练节律</Text>
                <Text style={styles.cardSub}>已自律打卡 {weekRhythm.trainedCountThisWeek} 天</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => onNavigateTab('workout')} hitSlop={8}>
              <Text style={styles.linkText}>全部</Text>
            </TouchableOpacity>
          </View>

          {/* 7-Day Mon-Sun Capsules */}
          <View style={styles.rhythmRow}>
            {weekRhythm.days.map((d) => (
              <View
                key={d.iso}
                style={[
                  styles.dayPill,
                  d.trained && styles.dayPillTrained,
                  d.isToday && !d.trained && styles.dayPillToday,
                ]}
              >
                <Text
                  style={[
                    styles.dayWeekday,
                    d.trained && { color: colors.green },
                    d.isToday && !d.trained && { color: colors.blue },
                  ]}
                >
                  {d.label}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    d.trained && styles.dayDotTrained,
                    d.isToday && !d.trained && styles.dayDotToday,
                  ]}
                >
                  {d.trained ? (
                    <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                  ) : (
                    <Text
                      style={[
                        styles.dayNumText,
                        d.isToday && { color: colors.blue, fontWeight: '700' },
                      ]}
                    >
                      {d.dayNum}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>

          {/* 3-Column Editorial Metrics */}
          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>{weekRhythm.recentCount}</Text>
              <Text style={styles.metricLabel}>近 7 天训练</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricVal}>
                {weekRhythm.volume >= 1000
                  ? `${(weekRhythm.volume / 1000).toFixed(1)}t`
                  : `${weekRhythm.volume}`}
              </Text>
              <Text style={styles.metricLabel}>近 7 天容量</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, weekRhythm.totalPRs > 0 && { color: colors.gold }]}>
                {weekRhythm.totalPRs}
              </Text>
              <Text style={styles.metricLabel}>累计新 PR</Text>
            </View>
          </View>

          {/* Quick Split Launch Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tplRow}>
            {WORKOUT_TEMPLATES.map((tpl) => (
              <ScalePressable
                key={tpl.id}
                scaleTo={0.95}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  startTemplateWorkout(tpl);
                  onNavigateTab('workout');
                }}
              >
                <View style={styles.tplChip}>
                  <View style={[styles.tplDot, { backgroundColor: tpl.accentColor }]} />
                  <Text style={styles.tplName}>{tpl.name}</Text>
                </View>
              </ScalePressable>
            ))}
          </ScrollView>
        </View>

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

        {/* Editorial Body Weight Card */}
        <ScalePressable onPress={() => onNavigateTab('body')}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleGroup}>
                <View style={[styles.iconBadge, { backgroundColor: colors.blueSoft }]}>
                  <Ionicons name="analytics" size={16} color={colors.blue} />
                </View>
                <Text style={styles.cardTitle}>体重与体态</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.quaternaryLabel} />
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
                        { backgroundColor: weightDelta <= 0 ? colors.greenSoft : colors.blueSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.deltaTagText,
                          { color: weightDelta <= 0 ? colors.green : colors.blue },
                        ]}
                      >
                        {weightDelta > 0 ? `↗ +${weightDelta}` : weightDelta < 0 ? `↘ ${weightDelta}` : '持平'} kg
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
              <Text style={styles.placeholderLine}>
                尚未记录体态指标，点击右侧悬浮麦克风一句话即可语音录入
              </Text>
            )}
          </View>
        </ScalePressable>

        {/* Recent Workouts */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>最近训练</Text>
            {workouts.length === 0 ? (
              <TouchableOpacity
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  loadDemoData();
                }}
              >
                <Text style={styles.linkText}>加载演示数据</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={onOpenVoice}>
                <Text style={styles.linkText}>语音补录</Text>
              </TouchableOpacity>
            )}
          </View>

          {workouts.length === 0 ? (
            <View style={styles.emptyHistory}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="barbell-outline" size={26} color={colors.tertiaryLabel} />
              </View>
              <Text style={styles.emptyTitle}>记录你的第一次力量训练</Text>
              <Text style={styles.emptySub}>
                点右下角悬浮麦克风说一句「今天卧推 80 公斤 4 组 8 次」，或点右上角「加载演示数据」抢先体验全部趋势曲线。
              </Text>
            </View>
          ) : (
            workouts.slice(0, 4).map((w, idx) => (
              <TouchableOpacity
                key={w.id}
                style={[styles.historyRow, idx > 0 && styles.historyRowBorder]}
                activeOpacity={0.7}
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
                <Ionicons name="chevron-forward" size={15} color={colors.quaternaryLabel} />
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
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 148,
    gap: 14,
  },
  header: {
    marginBottom: 4,
    paddingHorizontal: 2,
  },
  dateSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.9,
  },
  startGlassPill: {
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.16)',
  },
  startGlassInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  startGlassText: {
    color: colors.blue,
    fontSize: 14,
    fontWeight: '700',
  },
  activeGlass: {
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.2)',
  },
  activeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 15,
  },
  activePulse: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.blue,
  },
  activeTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.label,
  },
  activeSub: {
    fontSize: 12,
    color: colors.secondaryLabel,
    marginTop: 2,
  },
  card: {
    ...ceramicCard,
    padding: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.2,
  },
  cardSub: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 1,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue,
  },
  rhythmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 16,
  },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.surfaceSecondary,
    gap: 6,
  },
  dayPillTrained: {
    backgroundColor: colors.greenSoft,
  },
  dayPillToday: {
    backgroundColor: colors.blueSoft,
  },
  dayWeekday: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  dayDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotTrained: {
    backgroundColor: colors.green,
  },
  dayDotToday: {
    borderWidth: 1.5,
    borderColor: colors.blue,
    backgroundColor: '#FFFFFF',
  },
  dayNumText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryLabel,
    fontVariant: ['tabular-nums'],
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    paddingVertical: 14,
    marginBottom: 14,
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
    fontSize: 24,
    fontWeight: '800',
    color: colors.label,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.tertiaryLabel,
    marginTop: 3,
  },
  tplRow: {
    gap: 8,
  },
  tplChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  tplDot: {
    width: 7,
    height: 7,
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
    fontSize: 38,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  weightUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  weightRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  deltaTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  deltaTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
  weightMeta: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    fontVariant: ['tabular-nums'],
  },
  placeholderLine: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    lineHeight: 20,
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.label,
  },
  emptySub: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    textAlign: 'center',
    lineHeight: 20,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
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
    gap: 3,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 7,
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
    fontWeight: '700',
    color: colors.secondaryLabel,
    fontVariant: ['tabular-nums'],
  },
});
