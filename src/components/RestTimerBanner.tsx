import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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

interface RestTimerAccessoryProps {
  environment: 'regular' | 'inline';
}

/**
 * Compact single-row Rest Timer rendered natively inside iOS 26 `UITabAccessory`
 * (UIKit provides the authentic Liquid Glass capsule material itself — zero double-glass).
 */
export const RestTimerAccessory: React.FC<RestTimerAccessoryProps> = ({ environment }) => {
  const { restTimer, restRemainingSeconds, adjustRestTimer, cancelRestTimer, settings } = useApp();

  if (!restTimer || restRemainingSeconds <= 0) return null;

  const progress = Math.max(
    0,
    Math.min(1, restRemainingSeconds / Math.max(1, restTimer.totalSeconds))
  );
  const isFinalCountdown = restRemainingSeconds <= 3;
  const accent = isFinalCountdown ? colors.amberBright : colors.flame;

  const ringSize = environment === 'inline' ? 24 : 28;
  const strokeWidth = 3;
  const r = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);

  if (environment === 'inline') {
    return (
      <View style={styles.accessoryInline}>
        <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={ringSize} height={ringSize}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={r}
              stroke="rgba(15, 23, 42, 0.10)"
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
        </View>
        <Text style={[styles.inlineCountdown, { color: accent }]}>
          {formatMMSS(restRemainingSeconds)}
        </Text>
        <Pressable
          style={styles.inlineSkipBtn}
          hitSlop={8}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            cancelRestTimer();
          }}
        >
          <Ionicons name="close" size={14} color={colors.secondaryLabel} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.accessoryRegular}>
      <View style={styles.accRingWrap}>
        <Svg width={ringSize} height={ringSize}>
          <Circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={r}
            stroke="rgba(15, 23, 42, 0.10)"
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
        <Ionicons name="timer-outline" size={13} color={accent} style={styles.ringIcon} />
      </View>

      <View style={styles.accTextCol}>
        <Text style={styles.accTitle} numberOfLines={1}>
          {restTimer.exerciseName}
        </Text>
        <Text style={[styles.accCountdown, { color: accent }]}>
          {formatMMSS(restRemainingSeconds)}
        </Text>
      </View>

      <View style={styles.controls}>
        <Pressable
          style={({ pressed }) => [styles.stepPill, pressed && styles.pillPressed]}
          hitSlop={4}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            adjustRestTimer(-15);
          }}
        >
          <Text style={styles.stepText}>-15s</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.stepPill, pressed && styles.pillPressed]}
          hitSlop={4}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            adjustRestTimer(15);
          }}
        >
          <Text style={styles.stepText}>+15s</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.skipPill, pressed && styles.skipPressed]}
          hitSlop={4}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            cancelRestTimer();
          }}
        >
          <Text style={styles.skipText}>跳过</Text>
        </Pressable>
      </View>
    </View>
  );
};

/**
 * Floating fallback Rest Timer banner used on iOS < 26 and non-iOS platforms.
 * Uses non-interactive glass container to avoid any child opacity ghosting.
 */
export const RestTimerBanner: React.FC = () => {
  const { restTimer, restRemainingSeconds, adjustRestTimer, cancelRestTimer, settings } = useApp();

  if (!restTimer || restRemainingSeconds <= 0) return null;

  const progress = Math.max(
    0,
    Math.min(1, restRemainingSeconds / Math.max(1, restTimer.totalSeconds))
  );
  const isFinalCountdown = restRemainingSeconds <= 3;
  const accent = isFinalCountdown ? colors.amberBright : colors.flame;

  const ringSize = 44;
  const strokeWidth = 4;
  const r = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);

  return (
    <LiquidGlassView
      borderRadius={24}
      glassEffectStyle="regular"
      isInteractive={false}
      style={styles.island}
    >
      <View style={styles.inner}>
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
          <Ionicons name="timer-outline" size={17} color={accent} style={styles.ringIcon} />
        </View>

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
              <Pressable
                style={({ pressed }) => [styles.stepPill, pressed && styles.pillPressed]}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  adjustRestTimer(-15);
                }}
              >
                <Text style={styles.stepText}>-15s</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.stepPill, pressed && styles.pillPressed]}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  adjustRestTimer(15);
                }}
              >
                <Text style={styles.stepText}>+15s</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.skipPill, pressed && styles.skipPressed]}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  cancelRestTimer();
                }}
              >
                <Text style={styles.skipText}>跳过</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </LiquidGlassView>
  );
};

const styles = StyleSheet.create({
  // Native iOS 26 UITabAccessory layouts
  accessoryRegular: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 9,
  },
  accRingWrap: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accTextCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
    minWidth: 0,
  },
  accTitle: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.label,
  },
  accCountdown: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  accessoryInline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 7,
  },
  inlineCountdown: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  inlineSkipBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Fallback floating island
  island: {
    marginBottom: 10,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  ringWrap: {
    width: 44,
    height: 44,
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
    fontSize: 21,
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
    gap: 5,
  },
  stepPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(15, 23, 42, 0.07)',
  },
  pillPressed: {
    backgroundColor: 'rgba(15, 23, 42, 0.14)',
  },
  stepText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.label,
  },
  skipPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.obsidian,
  },
  skipPressed: {
    backgroundColor: colors.obsidianElevated,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
