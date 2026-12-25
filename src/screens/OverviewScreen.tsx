import React, { useMemo, useState } from 'react';
import {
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
import { VO2MaxCard } from '../components/VO2MaxCard';
import { ScalePressable } from '../components/ScalePressable';
import { hapticSelection, hapticTap } from '../services/nativeServices';
import { TabKey } from '../types/models';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

interface OverviewScreenProps {
  onNavigateTab: (tab: TabKey) => void;
  onOpenVoice: () => void;
}

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// Core big lifts pinned first when browsing PRs
const CORE_LIFT_IDS = [
  'ex-bench-barbell',
  'ex-squat',
  'ex-deadlift',
  'ex-ohp',
  'ex-barbell-row',
  'ex-pullup',
  'ex-incline-db',
  'ex-rdl',
];

const SHORT_EN_KEYWORDS: Record<string, string> = {
  'ex-bench-barbell': 'bench press 卧推',
  'ex-incline-db': 'incline dumbbell 上斜卧推',
  'ex-squat': 'squat 深蹲',
  'ex-deadlift': 'deadlift 硬拉',
  'ex-rdl': 'rdl romanian 罗马尼亚硬拉',
  'ex-ohp': 'ohp shoulder press 推举 肩推',
  'ex-barbell-row': 'row barbell 划船',
  'ex-pullup': 'pullup pull up 引体向上',
  'ex-lat-pulldown': 'pulldown lat 高位下拉',
  'ex-lateral-raise': 'lateral raise 侧平举',
  'ex-barbell-curl': 'curl bicep 弯举',
  'ex-tricep-pushdown': 'pushdown tricep 下压',
};

export const OverviewScreen: React.FC<OverviewScreenProps> = ({ onNavigateTab, onOpenVoice }) => {
  const {
    exercises,
    workouts,
    vo2MaxEntries,
    activeWorkout,
    settings,
    getExerciseBestRecord,
    loadDemoData,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedExId, setSelectedExId] = useState<string>('ex-bench-barbell');

  const todayLabel = useMemo(() => {
    const now = new Date();
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAY_CN[now.getDay()]}`;
  }, []);

  // Build ordered exercise list: exercises with logged PRs first, then core lifts, then the rest
  const rankedExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = exercises.filter((ex) => {
      if (!q) return true;
      const extra = SHORT_EN_KEYWORDS[ex.id] || '';
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        extra.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const recA = getExerciseBestRecord(a.id);
      const recB = getExerciseBestRecord(b.id);
      if (recA && !recB) return -1;
      if (!recA && recB) return 1;
      const coreIdxA = CORE_LIFT_IDS.indexOf(a.id);
      const coreIdxB = CORE_LIFT_IDS.indexOf(b.id);
      if (coreIdxA !== -1 && coreIdxB !== -1) return coreIdxA - coreIdxB;
      if (coreIdxA !== -1) return -1;
      if (coreIdxB !== -1) return 1;
      return 0;
    });
  }, [exercises, query, getExerciseBestRecord]);

  const activeExercise = useMemo(() => {
    const exact = rankedExercises.find((e) => e.id === selectedExId);
    return exact || rankedExercises[0] || exercises[0];
  }, [rankedExercises, selectedExId, exercises]);

  const activeBest = activeExercise ? getExerciseBestRecord(activeExercise.id) : null;

  // Quick Bento tiles for top 4 lifts
  const topTiles = useMemo(() => {
    return rankedExercises.slice(0, 4);
  }, [rankedExercises]);

  const isCompletelyEmpty = workouts.length === 0 && vo2MaxEntries.length === 0;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Minimal Editorial Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.dateKicker}>{todayLabel}</Text>
            <Text style={styles.largeTitle}>LiftLog</Text>
          </View>
          {isCompletelyEmpty ? (
            <TouchableOpacity
              style={styles.demoLinkPill}
              onPress={() => {
                hapticTap(settings.hapticsEnabled);
                loadDemoData();
              }}
            >
              <Text style={styles.demoLinkText}>加载演示数据</Text>
            </TouchableOpacity>
          ) : activeWorkout ? (
            <TouchableOpacity
              style={styles.liveSessionPill}
              onPress={() => onNavigateTab('workout')}
            >
              <View style={styles.liveDot} />
              <Text style={styles.liveSessionText}>训练中</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* FOCUS 1: One-Tap Bilingual Voice Logger Hero */}
        <ScalePressable
          scaleTo={0.97}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            onOpenVoice();
          }}
        >
          <LinearGradient
            colors={['#1E90FF', colors.blue, '#4F56E8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.voiceHero}
          >
            <View style={styles.voiceOrb}>
              <Ionicons name="mic" size={24} color={colors.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.voiceHeroTitle}>语音记录动作、重量与次数</Text>
              <Text style={styles.voiceHeroSub}>
                例如：「今天卧推 80kg 4组8次」· 支持中英混说
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.85)" />
          </LinearGradient>
        </ScalePressable>

        {/* FOCUS 2: Instant Exercise Max Weight (PR) Lookup */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleGroup}>
              <View style={styles.trophyBadge}>
                <Ionicons name="trophy" size={16} color={colors.gold} />
              </View>
              <Text style={styles.cardTitle}>动作最大重量速查</Text>
            </View>
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
                <Text style={styles.clearSearch}>重置</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Compact Search Bar (CN + EN) */}
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={colors.tertiaryLabel} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="搜动作查最大重量（如 卧推 / 深蹲 / Squat / RDL）"
              placeholderTextColor={colors.tertiaryLabel}
              returnKeyType="search"
            />
          </View>

          {/* Horizontal Quick Exercise Selector */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}
          >
            {rankedExercises.slice(0, 10).map((ex) => {
              const selected = activeExercise?.id === ex.id;
              return (
                <TouchableOpacity
                  key={ex.id}
                  style={[styles.exChip, selected && styles.exChipActive]}
                  onPress={() => {
                    hapticSelection(settings.hapticsEnabled);
                    setSelectedExId(ex.id);
                  }}
                >
                  <Text style={[styles.exChipText, selected && styles.exChipTextActive]}>
                    {ex.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Focused Selected Exercise PR Display */}
          {activeExercise && (
            <View style={styles.prSpotlight}>
              <View style={styles.spotlightTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.exNameLine}>
                    <Text style={styles.spotlightName}>{activeExercise.name}</Text>
                    <View style={styles.groupTag}>
                      <Text style={styles.groupTagText}>{activeExercise.muscleGroup}</Text>
                    </View>
                  </View>
                  <Text style={styles.spotlightMeta}>
                    {activeBest
                      ? `历史最高纪录 · ${activeBest.achievedDateISO}`
                      : '尚未记录该动作'}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.quickLogThisBtn}
                  onPress={() => {
                    hapticTap(settings.hapticsEnabled);
                    onOpenVoice();
                  }}
                >
                  <Ionicons name="mic-outline" size={14} color={colors.blue} />
                  <Text style={styles.quickLogThisText}>语音记</Text>
                </TouchableOpacity>
              </View>

              {activeBest ? (
                <View style={styles.prNumbersRow}>
                  <View style={styles.prMainFigure}>
                    <Text style={styles.prBigNum}>
                      {activeBest.maxWeight > 0 ? activeBest.maxWeight : activeBest.maxWeightReps}
                    </Text>
                    <Text style={styles.prUnit}>
                      {activeBest.maxWeight > 0 ? 'kg' : '次 (自重)'}
                    </Text>
                  </View>

                  <View style={styles.prSubStats}>
                    <View style={styles.statLine}>
                      <Text style={styles.statKey}>最高组</Text>
                      <Text style={styles.statVal}>{activeBest.bestSetLabel}</Text>
                    </View>
                    {activeBest.maxOneRM > 0 && (
                      <View style={styles.statLine}>
                        <Text style={styles.statKey}>估 1RM</Text>
                        <Text style={[styles.statVal, { color: colors.gold }]}>
                          {activeBest.maxOneRM} kg
                        </Text>
                      </View>
                    )}
                    {activeBest.lastSetLabel && (
                      <View style={styles.statLine}>
                        <Text style={styles.statKey}>最近</Text>
                        <Text style={styles.statVal}>{activeBest.lastSetLabel}</Text>
                      </View>
                    )}
                  </View>
                </View>
              ) : (
                <View style={styles.noPrRow}>
                  <Text style={styles.noPrBig}>-- kg</Text>
                  <Text style={styles.noPrHint}>点上方语音记一笔，立刻生成 PR</Text>
                </View>
              )}
            </View>
          )}

          {/* 2x2 At-a-Glance PR Bento Tiles */}
          <View style={styles.bentoGrid}>
            {topTiles.map((ex) => {
              const best = getExerciseBestRecord(ex.id);
              const isSelected = activeExercise?.id === ex.id;
              return (
                <TouchableOpacity
                  key={ex.id}
                  style={[styles.bentoTile, isSelected && styles.bentoTileActive]}
                  activeOpacity={0.78}
                  onPress={() => {
                    hapticSelection(settings.hapticsEnabled);
                    setSelectedExId(ex.id);
                  }}
                >
                  <Text style={styles.bentoName} numberOfLines={1}>
                    {ex.name}
                  </Text>
                  <View style={styles.bentoValLine}>
                    <Text style={styles.bentoVal}>
                      {best
                        ? best.maxWeight > 0
                          ? `${best.maxWeight}`
                          : `${best.maxWeightReps}`
                        : '--'}
                    </Text>
                    <Text style={styles.bentoUnit}>
                      {best && best.maxWeight === 0 ? '次' : 'kg'}
                    </Text>
                  </View>
                  <Text style={styles.bentoSub} numberOfLines={1}>
                    {best ? best.bestSetLabel : '暂无纪录'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* FOCUS 3: Apple Health VO2max Data & Trend */}
        <VO2MaxCard />
      </ScrollView>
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
    paddingBottom: Platform.OS === 'ios' ? 40 : 120,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  dateKicker: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    letterSpacing: 0.2,
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -1,
  },
  demoLinkPill: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  demoLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.blue,
  },
  liveSessionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.greenSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  liveSessionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
  },
  voiceHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: radii.lg,
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: colors.blue,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 20,
    elevation: 6,
  },
  voiceOrb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceHeroTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  voiceHeroSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    marginTop: 3,
  },
  card: {
    ...ceramicCard,
    padding: 20,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trophyBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.2,
  },
  clearSearch: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.blue,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.label,
  },
  chipScroll: {
    gap: 7,
  },
  exChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSecondary,
  },
  exChipActive: {
    backgroundColor: colors.label,
  },
  exChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  exChipTextActive: {
    color: '#FFFFFF',
  },
  prSpotlight: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    padding: 16,
    gap: 12,
  },
  spotlightTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  exNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  spotlightName: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.3,
  },
  groupTag: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  groupTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.blue,
  },
  spotlightMeta: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
  quickLogThisBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ceramicBorder,
  },
  quickLogThisText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.blue,
  },
  prNumbersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  prMainFigure: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  prBigNum: {
    fontSize: 42,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
  },
  prUnit: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.secondaryLabel,
  },
  prSubStats: {
    alignItems: 'flex-end',
    gap: 3,
  },
  statLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statKey: {
    fontSize: 11,
    color: colors.tertiaryLabel,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.label,
    fontVariant: ['tabular-nums'],
  },
  noPrRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  noPrBig: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.quaternaryLabel,
  },
  noPrHint: {
    fontSize: 12,
    color: colors.tertiaryLabel,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bentoTile: {
    width: '48.6%',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  bentoTileActive: {
    backgroundColor: colors.surface,
    borderColor: 'rgba(0, 122, 255, 0.35)',
  },
  bentoName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  bentoValLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginTop: 4,
  },
  bentoVal: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.label,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  bentoUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  bentoSub: {
    fontSize: 11,
    color: colors.tertiaryLabel,
    marginTop: 2,
  },
});
