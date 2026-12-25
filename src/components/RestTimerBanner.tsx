import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { LiquidGlassView } from './LiquidGlassSurface';
import { colors, radii } from '../theme/appleTheme';
import { hapticTap } from '../services/nativeServices';

function formatMMSS(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${`${m}`.padStart(2, '0')}:${`${s}`.padStart(2, '0')}`;
}

export const RestTimerBanner: React.FC = () => {
  const { restTimer, restRemainingSeconds, adjustRestTimer, cancelRestTimer, settings } = useApp();

  if (!restTimer || restRemainingSeconds <= 0) return null;

  const progress = Math.max(0, Math.min(1, restRemainingSeconds / Math.max(1, restTimer.totalSeconds)));
  const isFinalCountdown = restRemainingSeconds <= 3;
  const accent = isFinalCountdown ? colors.gold : colors.blue;

  const ringSize = 46;
  const strokeWidth = 4.5;
  const r = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);

  return (
    <LiquidGlassView
      borderRadius={26}
      glassEffectStyle="regular"
      tintColor={isFinalCountdown ? 'rgba(255, 149, 0, 0.10)' : 'rgba(255, 255, 255, 0.68)'}
      isInteractive
      style={styles.island}
    >
      <View style={styles.inner}>
        {/* Circular Countdown Ring */}
        <View style={styles.ringWrap}>
          <Svg width={ringSize} height={ringSize}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              stroke="rgba(15, 23, 42, 0.08)"
              strokeWidth={strokeWidth}
              fill="none"
            />
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              stroke={accent}
              strokeWidth={strokeWidth}
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
              rotation="-90"
              origin={`${ringSize / 2}, ${ringSize / 2}`}
              fill="none"
            />
          </Svg>
          <Ionicons
            name="timer-outline"
            size={18}
            color={accent}
            style={styles.ringIcon}
          />
        </View>

        {/* Center Info + Tabular Countdown */}
        <View style={styles.infoCol}>
          <View style={styles.topLine}>
            <Text style={styles.title} numberOfLines={1}>
              {restTimer.exerciseName}
            </Text>
            <Text style={[styles.countdown, { color: accent }]}>
              {formatMMSS(restRemainingSeconds)}
            </Text>
          </View>

          <View style={styles.bottomLine}>
            <View style={styles.metaBadge}>
              <Ionicons name="notifications-outline" size={11} color={colors.secondaryLabel} />
              <Text style={styles.metaText}>
                锁屏提醒{settings.voiceCountdown ? ' · 语音读秒' : ''}
              </Text>
            </View>

            <View style={styles.controls}>
              <TouchableOpacity
                style={styles.stepPill}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  adjustRestTimer(-15);
                }}
              >
                <Text style={styles.stepText}>-15s</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.stepPill}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  adjustRestTimer(15);
                }}
              >
                <Text style={styles.stepText}>+15s</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.skipPill}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  cancelRestTimer();
                }}
              >
                <Text style={styles.skipText}>跳过</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </LiquidGlassView>
  );
};

const styles = StyleSheet.create({
  island: {
    marginBottom: 10,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ringWrap: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringIcon: {
    position: 'absolute',
  },
  infoCol: {
    flex: 1,
    gap: 6,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.label,
  },
  countdown: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  bottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
  },
  metaText: {
    fontSize: 11,
    color: colors.secondaryLabel,
    fontWeight: '500',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
  },
  stepText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.label,
  },
  skipPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.blue,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
