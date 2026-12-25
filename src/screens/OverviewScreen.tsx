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
import { useAdaptiveLayout } from '../hooks/useAdaptiveLayout';
import { hapticSelection, hapticTap } from '../services/nativeServices';
import { TabKey } from '../types/models';
import { colors, radii } from '../theme/appleTheme';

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
  const layout = useAdaptiveLayout();

  const hingeBadgeText = useMemo(() => {
    if (!layout.hinge) return null;
    if (layout.hinge.status === 'partiallyOpen') {
      return `悬停 ${Math.round(layout.hinge.angle)}°`;
    }
    if (layout.hinge.status === 'fullyOpen') {
      return 'DUO 展开';
    }
    return null;
  }, [layout.hinge]);

  const todayLabel = useMemo(() => {
    const now = new Date();
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAY_CN[now.getDay()]}`;
  }, []);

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

  const topTiles = useMemo(() => {
    return rankedExercises.slice(0, 4);
  }, [rankedExercises]);

  const isCompletelyEmpty = workouts.length === 0 && vo2MaxEntries.length === 0;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: layout.horizontalPadding },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.adaptiveContainer,
            layout.isSplitLayout && { maxWidth: layout.maxContentWidth },
          ]}
        >
        {/* Editorial Warm Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.dateKicker}>{todayLabel}</Text>
            <View style={styles.brandRow}>
              <Text style={styles.largeTitle}>LiftLog</Text>
              <View style={styles.brandFlameDot} />
            </View>
          </View>

          {isCompletelyEmpty ? (
            <TouchableOpacity
              style={styles.demoLinkPill}
              activeOpacity={0.82}
              onPress={() => {
                hapticTap(settings.hapticsEnabled);
                loadDemoData();
              }}
            >
              <Ionicons name="sparkles" size={13} color={colors.flameDeep} />
              <Text style={styles.demoLinkText}>加载演示数据</Text>
            </TouchableOpacity>
          ) : activeWorkout ? (
            <TouchableOpacity
              style={styles.liveSessionPill}
              activeOpacity={0.82}
              onPress={() => onNavigateTab('workout')}
            >
              <View style={styles.liveDot} />
              <Text style={styles.liveSessionText}>训练进行中</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.solarEditionBadge}>
              <Text style={styles.solarEditionText}>
                {hingeBadgeText || (layout.isSplitLayout ? 'SOLAR · WIDE' : 'SOLAR')}
              </Text>
            </View>
          )}
        </View>

        {/* FOCUS 1: Deep Obsidian-Espresso Monolith Voice Studio Card */}
        <ScalePressable
          scaleTo={0.97}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            onOpenVoice();
          }}
        >
          <LinearGradient
            colors={['#2B241F', '#1B1613', '#13100E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.voiceHero}
          >
            <View style={styles.voiceOrbHalo}>
              <LinearGradient
                colors={['#FF884D', colors.flame, '#DC3B12']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.voiceOrb}
              >
                <Ionicons name="mic" size={23} color="#FFFDF9" />
              </LinearGradient>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.voiceHeroTitle}>语音记录动作、重量与次数</Text>
              <Text style={styles.voiceHeroSub}>
                「今天卧推 80kg 4组8次」· 支持中英混说
              </Text>
            </View>

            {/* Tactile Solar Equalizer Bars */}
            <View style={styles.waveBars}>
              <View style={[styles.waveBar, { height: 10, backgroundColor: '#FF8A5B', opacity: 0.65 }]} />
              <View style={[styles.waveBar, { height: 22, backgroundColor: colors.flame }]} />
              <View style={[styles.waveBar, { height: 14, backgroundColor: '#FFA94D' }]} />
              <View style={[styles.waveBar, { height: 26, backgroundColor: colors.flame }]} />
            </View>
          </LinearGradient>
        </ScalePressable>

        {/* FOCUS 2 & 3: Crease-safe side-by-side split on iPhone Duo unfolded & iPad mini 8 */}
        <View style={layout.isSplitLayout ? styles.splitColumns : styles.stackedColumns}>
          <View style={layout.isSplitLayout ? styles.splitPane : undefined}>
            {/* FOCUS 2: Warm Champagne-Amber Sculptural PR Showcase */}
            <LinearGradient
              colors={[colors.amberCardTop, colors.amberCardBottom]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={styles.prCard}
            >
          <View style={styles.cardHeader}>
            <View style={styles.titleGroup}>
              <View style={styles.trophyBadge}>
                <Ionicons name="trophy" size={16} color={colors.amber} />
              </View>
              <View>
                <Text style={styles.cardTitle}>动作最大重量速查</Text>
                <Text style={styles.cardKicker}>MAX PR · 瞬时力量档案</Text>
              </View>
            </View>
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
                <Text style={styles.clearSearch}>重置</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Warm Translucent Ivory Search Bar */}
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={colors.secondaryLabel} />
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
                  activeOpacity={0.8}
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

          {/* Dramatic Deep Espresso Championship Plaque for Selected Exercise */}
          {activeExercise && (
            <LinearGradient
              colors={['#29211B', '#191411']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.prSpotlight}
            >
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
                  activeOpacity={0.82}
                  onPress={() => {
                    hapticTap(settings.hapticsEnabled);
                    onOpenVoice();
                  }}
                >
                  <Ionicons name="mic" size={13} color="#FF8A5B" />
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
                        <Text style={[styles.statVal, { color: '#FBBF24' }]}>
                          {activeBest.maxOneRM} kg
                        </Text>
                      </View>
                    )}
                    {activeBest.lastSetLabel && (
                      <View style={styles.statLine}>
                        <Text style={styles.statKey}>最近</Text>
                        <Text style={styles.statValMuted}>{activeBest.lastSetLabel}</Text>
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
            </LinearGradient>
          )}

          {/* 2x2 At-a-Glance Warm Ivory PR Bento Tiles */}
          <View style={styles.bentoGrid}>
            {topTiles.map((ex) => {
              const best = getExerciseBestRecord(ex.id);
              const isSelected = activeExercise?.id === ex.id;
              return (
                <TouchableOpacity
                  key={ex.id}
                  style={[styles.bentoTile, isSelected && styles.bentoTileActive]}
                  activeOpacity={0.82}
                  onPress={() => {
                    hapticSelection(settings.hapticsEnabled);
                    setSelectedExId(ex.id);
                  }}
                >
                  <View style={styles.bentoTopLine}>
                    <Text style={styles.bentoName} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    {isSelected && <View style={styles.bentoActiveDot} />}
                  </View>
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
            </LinearGradient>
          </View>

          <View style={layout.isSplitLayout ? styles.splitPane : undefined}>
            {/* FOCUS 3: Full-Bleed Berry-Coral Atmospheric Apple Health VO2max Card */}
            <VO2MaxCard />
          </View>
        </View>
        </View>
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
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 120,
    alignItems: 'center',
  },
  adaptiveContainer: {
    width: '100%',
    gap: 16,
  },
  stackedColumns: {
    gap: 16,
  },
  splitColumns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  splitPane: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 0,
  },
  dateKicker: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondaryLabel,
    letterSpacing: 0.6,
    marginBottom: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  largeTitle: {
    fontSize: 36,
    fontWeight: '900',
    color: colors.label,
    letterSpacing: -1.3,
  },
  brandFlameDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.flame,
    marginBottom: 4,
  },
  solarEditionBadge: {
    backgroundColor: 'rgba(255, 90, 44, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255, 90, 44, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  solarEditionText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.flameDeep,
    letterSpacing: 1.1,
  },
  demoLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.flameSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 90, 44, 0.24)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  demoLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.flameDeep,
  },
  liveSessionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: 'rgba(15, 157, 110, 0.24)',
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
    fontWeight: '800',
    color: colors.green,
  },

  // HERO 1: Obsidian Voice Monolith
  voiceHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: radii.xl,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: colors.obsidianRim,
    shadowColor: '#24160A',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 24,
    elevation: 8,
  },
  voiceOrbHalo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255, 90, 44, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceOrb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceHeroTitle: {
    color: '#FFFDF9',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  voiceHeroSub: {
    color: 'rgba(255, 224, 198, 0.78)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
  },
  waveBars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingRight: 2,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 2,
  },

  // HERO 2: Champagne-Amber Sculptural PR Card
  prCard: {
    borderRadius: radii.xl,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.22)',
    shadowColor: '#8C4B0C',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.13,
    shadowRadius: 22,
    elevation: 4,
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
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 253, 249, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.3,
  },
  cardKicker: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9A5B13',
    letterSpacing: 0.6,
    marginTop: 1,
  },
  clearSearch: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.flameDeep,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 253, 249, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(180, 120, 48, 0.16)',
    borderRadius: radii.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.label,
    fontWeight: '500',
  },
  chipScroll: {
    gap: 7,
  },
  exChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 253, 249, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(180, 120, 48, 0.14)',
  },
  exChipActive: {
    backgroundColor: colors.obsidian,
    borderColor: colors.obsidian,
  },
  exChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#634A2F',
  },
  exChipTextActive: {
    color: '#FFFDF9',
  },

  // Championship Espresso Plaque
  prSpotlight: {
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.28)',
    shadowColor: '#24160A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 5,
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
    gap: 7,
    flexWrap: 'wrap',
  },
  spotlightName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFDF9',
    letterSpacing: -0.3,
  },
  groupTag: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  groupTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FBBF24',
  },
  spotlightMeta: {
    fontSize: 12,
    color: 'rgba(255, 232, 208, 0.62)',
    marginTop: 2,
  },
  quickLogThisBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 90, 44, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 138, 91, 0.34)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  quickLogThisText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FF9A73',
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
    gap: 5,
  },
  prBigNum: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFFDF9',
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
  },
  prUnit: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FBBF24',
  },
  prSubStats: {
    alignItems: 'flex-end',
    gap: 4,
  },
  statLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statKey: {
    fontSize: 11,
    color: 'rgba(255, 232, 208, 0.56)',
    fontWeight: '600',
  },
  statVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFDF9',
    fontVariant: ['tabular-nums'],
  },
  statValMuted: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255, 235, 215, 0.85)',
    fontVariant: ['tabular-nums'],
  },
  noPrRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  noPrBig: {
    fontSize: 34,
    fontWeight: '900',
    color: 'rgba(255, 255, 255, 0.25)',
  },
  noPrHint: {
    fontSize: 12,
    color: 'rgba(255, 232, 208, 0.65)',
  },

  // Warm Ivory 2x2 Bento Tiles
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bentoTile: {
    width: '48.6%',
    backgroundColor: 'rgba(255, 253, 249, 0.78)',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.65)',
  },
  bentoTileActive: {
    backgroundColor: '#FFFDF9',
    borderColor: colors.flame,
    shadowColor: colors.flame,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 2,
  },
  bentoTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  bentoName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#634A2F',
  },
  bentoActiveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.flame,
  },
  bentoValLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginTop: 4,
  },
  bentoVal: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.label,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.7,
  },
  bentoUnit: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.amber,
  },
  bentoSub: {
    fontSize: 11,
    color: colors.secondaryLabel,
    fontWeight: '500',
    marginTop: 2,
  },
});
