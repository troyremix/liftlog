import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { PedometerSnapshot } from '../services/nativeServices';
import { cardShadow, colors, radii } from '../theme/appleTheme';

interface StepRingCardProps {
  snapshot: PedometerSnapshot;
  liveBonusSteps: number;
  goal: number;
  onRequestPermission: () => void;
  onRefresh: () => void;
}

export const StepRingCard: React.FC<StepRingCardProps> = ({
  snapshot,
  liveBonusSteps,
  goal,
  onRequestPermission,
  onRefresh,
}) => {
  const totalToday = snapshot.todaySteps + liveBonusSteps;
  const progress = Math.min(1, goal > 0 ? totalToday / goal : 0);
  const pct = Math.round(progress * 100);

  const size = 94;
  const strokeWidth = 10;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);

  const maxWeekStep = Math.max(goal, ...snapshot.last7Days.map((d) => d.steps), 1000);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <View style={[styles.iconBadge, { backgroundColor: colors.greenSoft }]}>
            <Ionicons name="footsteps" size={16} color={colors.green} />
          </View>
          <View>
            <Text style={styles.title}>今日步数</Text>
            <Text style={styles.subtitle}>iPhone 运动协处理器直读</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn} hitSlop={8}>
          <Ionicons name="refresh" size={16} color={colors.tertiaryLabel} />
        </TouchableOpacity>
      </View>

      {snapshot.permissionStatus === 'granted' ? (
        <>
          <View style={styles.mainBody}>
            <View style={styles.ringWrap}>
              <Svg width={size} height={size}>
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={colors.greenSoft}
                  strokeWidth={strokeWidth}
                  fill="none"
                />
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={colors.green}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${circumference} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  rotation="-90"
                  origin={`${size / 2}, ${size / 2}`}
                  fill="none"
                />
              </Svg>
              <View style={styles.ringCenter}>
                <Text style={styles.ringPct}>{pct}%</Text>
                <Text style={styles.ringLabel}>达成</Text>
              </View>
            </View>

            <View style={styles.stepMetrics}>
              <Text style={styles.bigSteps}>{totalToday.toLocaleString()}</Text>
              <Text style={styles.goalText}>目标 {goal.toLocaleString()} 步</Text>
              <View style={styles.estRow}>
                <View style={styles.miniTag}>
                  <Text style={styles.miniTagText}>
                    ≈ {(totalToday * 0.00072).toFixed(1)} km
                  </Text>
                </View>
                <View style={styles.miniTag}>
                  <Text style={styles.miniTagText}>
                    ≈ {Math.round(totalToday * 0.038)} kcal
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {snapshot.last7Days.length > 0 && (
            <View style={styles.weekChart}>
              {snapshot.last7Days.map((day, idx) => {
                const isToday = idx === snapshot.last7Days.length - 1;
                const val = isToday ? totalToday : day.steps;
                const barH = Math.max(6, Math.round((val / maxWeekStep) * 44));
                return (
                  <View key={day.dateISO} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: barH,
                            backgroundColor: isToday
                              ? colors.green
                              : val >= goal
                                ? '#7EE09B'
                                : colors.fill,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barDay, isToday && styles.barDayToday]}>
                      {day.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </>
      ) : (
        <View style={styles.permBox}>
          <Text style={styles.permText}>
            {!snapshot.available
              ? '当前设备未检测到硬件计步器（请在 iPhone 真机上使用）'
              : '授权「运动与健身」后，自动读取今日与近 7 天真实步数，无需额外耗电。'}
          </Text>
          {snapshot.available && (
            <TouchableOpacity style={styles.permBtn} onPress={onRequestPermission}>
              <Text style={styles.permBtnText}>开启硬件计步同步</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 18,
    ...cardShadow,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  titleWrap: {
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
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.label,
  },
  subtitle: {
    fontSize: 12,
    color: colors.tertiaryLabel,
  },
  refreshBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  ringWrap: {
    width: 94,
    height: 94,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringPct: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.label,
  },
  ringLabel: {
    fontSize: 10,
    color: colors.tertiaryLabel,
  },
  stepMetrics: {
    flex: 1,
  },
  bigSteps: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.8,
  },
  goalText: {
    fontSize: 13,
    color: colors.secondaryLabel,
    marginTop: 2,
  },
  estRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  miniTag: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  miniTagText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.secondaryLabel,
  },
  weekChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  barTrack: {
    height: 46,
    justifyContent: 'flex-end',
  },
  barFill: {
    width: 14,
    borderRadius: 7,
  },
  barDay: {
    fontSize: 11,
    color: colors.tertiaryLabel,
  },
  barDayToday: {
    color: colors.green,
    fontWeight: '700',
  },
  permBox: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.md,
    padding: 14,
    gap: 10,
  },
  permText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.secondaryLabel,
  },
  permBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.green,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
