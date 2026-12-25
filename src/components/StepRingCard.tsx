import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { PedometerSnapshot } from '../services/nativeServices';
import { colors, radii } from '../theme/appleTheme';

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

  const size = 98;
  const strokeWidth = 10.5;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);

  const maxWeekStep = Math.max(goal, ...snapshot.last7Days.map((d) => d.steps), 1000);

  return (
    <LinearGradient
      colors={['#F0FBF5', '#E0F5EA']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBadge}>
            <Ionicons name="footsteps" size={16} color={colors.green} />
          </View>
          <View>
            <Text style={styles.title}>今日活动步数</Text>
            <Text style={styles.subtitle}>iPhone 运动协处理器实时同步</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn} hitSlop={8}>
          <Ionicons name="refresh" size={15} color={colors.secondaryLabel} />
        </TouchableOpacity>
      </View>

      {snapshot.permissionStatus === 'granted' ? (
        <>
          <View style={styles.mainBody}>
            <View style={styles.ringWrap}>
              <Svg width={size} height={size}>
                <Defs>
                  <SvgLinearGradient id="stepGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#34D399" />
                    <Stop offset="100%" stopColor="#0F9D6E" />
                  </SvgLinearGradient>
                </Defs>
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke="rgba(15, 157, 110, 0.16)"
                  strokeWidth={strokeWidth}
                  fill="none"
                />
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke="url(#stepGrad)"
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
                <Text style={styles.ringLabel}>目标</Text>
              </View>
            </View>

            <View style={styles.stepMetrics}>
              <Text style={styles.bigSteps}>{totalToday.toLocaleString()}</Text>
              <Text style={styles.goalText}>每日目标 {goal.toLocaleString()} 步</Text>
              <View style={styles.estRow}>
                <View style={styles.miniTag}>
                  <Text style={styles.miniTagText}>
                    {(totalToday * 0.00072).toFixed(1)} km
                  </Text>
                </View>
                <View style={styles.miniTag}>
                  <Text style={styles.miniTagText}>
                    {Math.round(totalToday * 0.038)} kcal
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
                                ? '#8BE5B3'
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
              : '授权「运动与健身」后，零耗电直读今日与近 7 天真实步数。'}
          </Text>
          {snapshot.available && (
            <TouchableOpacity style={styles.permBtn} onPress={onRequestPermission}>
              <Text style={styles.permBtnText}>开启硬件计步同步</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 157, 110, 0.18)',
    shadowColor: '#0A5E42',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 253, 249, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(15, 157, 110, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 1,
  },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 253, 249, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  ringWrap: {
    width: 98,
    height: 98,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringPct: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.label,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  ringLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  stepMetrics: {
    flex: 1,
  },
  bigSteps: {
    fontSize: 38,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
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
    backgroundColor: 'rgba(255, 253, 249, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(15, 157, 110, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  miniTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
    fontVariant: ['tabular-nums'],
  },
  weekChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 18,
    paddingTop: 16,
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
    width: 12,
    borderRadius: 6,
  },
  barDay: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  barDayToday: {
    color: colors.green,
    fontWeight: '700',
  },
  permBox: {
    backgroundColor: 'rgba(255, 253, 249, 0.72)',
    borderRadius: radii.md,
    padding: 15,
    gap: 10,
  },
  permText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.secondaryLabel,
  },
  permBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.green,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
