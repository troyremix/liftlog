import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { colors, floatingShadow, radii } from '../theme/appleTheme';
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

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.leftInfo}>
          <View
            style={[
              styles.dot,
              { backgroundColor: isFinalCountdown ? colors.orange : colors.blue },
            ]}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.label} numberOfLines={1}>
              组间休息 · {restTimer.exerciseName}
            </Text>
            <View style={styles.statusRow}>
              <Ionicons name="notifications-outline" size={11} color="#A1A1AA" />
              <Text style={styles.subLabel}>
                锁屏提醒已预约{settings.voiceCountdown ? ' · 语音读秒开' : ''}
              </Text>
            </View>
          </View>
        </View>

        <Text style={[styles.countdown, isFinalCountdown && { color: '#FFB340' }]}>
          {formatMMSS(restRemainingSeconds)}
        </Text>
      </View>

      {/* Progress Track */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: isFinalCountdown ? '#FFB340' : colors.blue,
            },
          ]}
        />
      </View>

      {/* Quick Actions */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.pillBtn}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            adjustRestTimer(-15);
          }}
        >
          <Text style={styles.pillBtnText}>-15s</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.pillBtn}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            adjustRestTimer(15);
          }}
        >
          <Text style={styles.pillBtnText}>+15s</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.pillBtn, styles.skipBtn]}
          onPress={() => {
            hapticTap(settings.hapticsEnabled);
            cancelRestTimer();
          }}
        >
          <Text style={styles.skipBtnText}>跳过休息</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 14,
    marginBottom: 8,
    backgroundColor: '#1C1C1E',
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...floatingShadow,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  subLabel: {
    color: '#A1A1AA',
    fontSize: 11,
  },
  countdown: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.13)',
    alignItems: 'center',
  },
  pillBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  skipBtn: {
    flex: 1.4,
    backgroundColor: colors.blue,
  },
  skipBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
