import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import {
  hapticRestComplete,
  hapticTap,
  sendTestNotification,
  speakText,
} from '../services/nativeServices';
import { isNativeLiquidGlassSupported } from '../components/LiquidGlassSurface';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

// Display Mon -> Sun while preserving iOS UNCalendarNotificationTrigger weekday (1=Sun..7=Sat)
const WEEKDAY_OPTIONS = [
  { label: '一', value: 2 },
  { label: '二', value: 3 },
  { label: '三', value: 4 },
  { label: '四', value: 5 },
  { label: '五', value: 6 },
  { label: '六', value: 7 },
  { label: '日', value: 1 },
];

const REST_OPTIONS = [60, 90, 120, 150, 180];
const STEP_GOALS = [6000, 8000, 10000, 12000];

export const SettingsScreen: React.FC = () => {
  const { settings, updateSettings, loadDemoData, clearAllData } = useApp();
  const [testingNotif, setTestingNotif] = useState(false);
  const liquidGlassActive = isNativeLiquidGlassSupported();

  const toggleWeekday = async (dayVal: number) => {
    hapticTap(settings.hapticsEnabled);
    const exists = settings.weekdays.includes(dayVal);
    const nextDays = exists
      ? settings.weekdays.filter((d) => d !== dayVal)
      : [...settings.weekdays, dayVal];
    await updateSettings({ weekdays: nextDays });
  };

  const adjustTime = async (deltaMinutes: number) => {
    hapticTap(settings.hapticsEnabled);
    let total = settings.hour * 60 + settings.minute + deltaMinutes;
    if (total < 0) total += 24 * 60;
    total = total % (24 * 60);
    await updateSettings({
      hour: Math.floor(total / 60),
      minute: total % 60,
    });
  };

  const handleToggleReminder = async (val: boolean) => {
    const res = await updateSettings({ enabled: val });
    if (res.permissionDenied) {
      Alert.alert(
        '未获得通知权限',
        '请在 iPhone「设置 → 通知 → LiftLog」中开启允许通知，以便准时接收训练与组间休息提醒。'
      );
    }
  };

  const handleTestNotification = async () => {
    setTestingNotif(true);
    hapticTap(settings.hapticsEnabled);
    const ok = await sendTestNotification(3);
    setTestingNotif(false);
    if (ok) {
      Alert.alert('已发送测试通知', '3 秒后你的 iPhone 将弹出本地通知（锁屏同样生效）。');
    } else {
      Alert.alert('通知发送失败', '请确认已授予 LiftLog 本地通知权限并在真机上运行。');
    }
  };

  const timeText = `${`${settings.hour}`.padStart(2, '0')}:${`${settings.minute}`.padStart(2, '0')}`;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.largeTitle}>设置与提醒</Text>

        {/* Section 1: Training Day Schedule Notifications */}
        <Text style={styles.sectionTitle}>训练日定时通知</Text>
        <View style={styles.groupCard}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.redSoft }]}>
                <Ionicons name="notifications" size={16} color={colors.red} />
              </View>
              <View>
                <Text style={styles.rowTitle}>开启训练日提醒</Text>
                <Text style={styles.rowSub}>到点推送本地通知督促开练</Text>
              </View>
            </View>
            <Switch
              value={settings.enabled}
              onValueChange={handleToggleReminder}
              trackColor={{ false: '#D1D1D6', true: colors.green }}
            />
          </View>

          <View style={styles.blockSection}>
            <Text style={styles.miniLabel}>重复日期（点击切换）</Text>
            <View style={styles.weekdaysRow}>
              {WEEKDAY_OPTIONS.map((w) => {
                const active = settings.weekdays.includes(w.value);
                return (
                  <TouchableOpacity
                    key={w.value}
                    style={[styles.dayCircle, active && styles.dayCircleActive]}
                    onPress={() => toggleWeekday(w.value)}
                  >
                    <Text style={[styles.dayCircleText, active && styles.dayCircleTextActive]}>
                      {w.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.rowTitle}>提醒时间</Text>
            <View style={styles.timeStepper}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => adjustTime(-15)}>
                <Text style={styles.stepBtnText}>-15分</Text>
              </TouchableOpacity>
              <Text style={styles.timeValue}>{timeText}</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => adjustTime(15)}>
                <Text style={styles.stepBtnText}>+15分</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.row, styles.rowBorder]}
            disabled={testingNotif}
            onPress={handleTestNotification}
          >
            <Text style={styles.actionBlueText}>
              {testingNotif ? '预约中…' : '立即发送 3 秒测试通知'}
            </Text>
            <Ionicons name="paper-plane-outline" size={17} color={colors.blue} />
          </TouchableOpacity>
        </View>

        {/* Section 2: Rest Timer, Speech & Haptics */}
        <Text style={styles.sectionTitle}>组间休息与系统反馈</Text>
        <View style={styles.groupCard}>
          <View style={styles.blockSectionTop}>
            <Text style={styles.miniLabel}>默认组间休息时长</Text>
            <View style={styles.pillsRow}>
              {REST_OPTIONS.map((sec) => {
                const active = settings.restDefaultSeconds === sec;
                return (
                  <TouchableOpacity
                    key={sec}
                    style={[styles.pillChoice, active && styles.pillChoiceActive]}
                    onPress={() => {
                      hapticTap(settings.hapticsEnabled);
                      updateSettings({ restDefaultSeconds: sec });
                    }}
                  >
                    <Text style={[styles.pillChoiceText, active && styles.pillChoiceTextActive]}>
                      {sec}s
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.blueSoft }]}>
                <Ionicons name="volume-high" size={16} color={colors.blue} />
              </View>
              <View>
                <Text style={styles.rowTitle}>倒计时语音播报</Text>
                <Text style={styles.rowSub}>最后 3 秒自动中文语音读秒</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <TouchableOpacity
                style={styles.tryPill}
                onPress={() => {
                  hapticRestComplete(settings.hapticsEnabled);
                  speakText('三，二，一，休息结束，开始下一组');
                }}
              >
                <Text style={styles.tryPillText}>试听</Text>
              </TouchableOpacity>
              <Switch
                value={settings.voiceCountdown}
                onValueChange={(v) => {
                  void updateSettings({ voiceCountdown: v });
                }}
                trackColor={{ false: '#D1D1D6', true: colors.green }}
              />
            </View>
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.orangeSoft }]}>
                <Ionicons name="pulse" size={16} color={colors.orange} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Taptic 触觉震动</Text>
                <Text style={styles.rowSub}>完成组数、倒计时与破 PR 震动反馈</Text>
              </View>
            </View>
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={(v) => {
                void updateSettings({ hapticsEnabled: v });
              }}
              trackColor={{ false: '#D1D1D6', true: colors.green }}
            />
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.tealSoft }]}>
                <Ionicons name="sunny" size={16} color={colors.teal} />
              </View>
              <View>
                <Text style={styles.rowTitle}>训练中保持屏幕常亮</Text>
                <Text style={styles.rowSub}>方便在器械旁随时查看组数</Text>
              </View>
            </View>
            <Switch
              value={settings.keepAwake}
              onValueChange={(v) => {
                void updateSettings({ keepAwake: v });
              }}
              trackColor={{ false: '#D1D1D6', true: colors.green }}
            />
          </View>
        </View>

        {/* Section 3: Goals & Privacy */}
        <Text style={styles.sectionTitle}>步数目标与相册隐私</Text>
        <View style={styles.groupCard}>
          <View style={styles.blockSectionTop}>
            <Text style={styles.miniLabel}>每日硬件计步目标</Text>
            <View style={styles.pillsRow}>
              {STEP_GOALS.map((g) => {
                const active = settings.dailyStepGoal === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[styles.pillChoice, active && styles.pillChoiceActive]}
                    onPress={() => {
                      hapticTap(settings.hapticsEnabled);
                      updateSettings({ dailyStepGoal: g });
                    }}
                  >
                    <Text style={[styles.pillChoiceText, active && styles.pillChoiceTextActive]}>
                      {g / 1000}k
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.indigoSoft }]}>
                <Ionicons name="lock-closed" size={16} color={colors.indigo} />
              </View>
              <View>
                <Text style={styles.rowTitle}>身材相册面容 ID 锁</Text>
                <Text style={styles.rowSub}>离开应用自动上锁保护隐私照片</Text>
              </View>
            </View>
            <Switch
              value={settings.vaultLocked}
              onValueChange={(v) => {
                void updateSettings({ vaultLocked: v });
              }}
              trackColor={{ false: '#D1D1D6', true: colors.green }}
            />
          </View>
        </View>

        {/* Section 4: Visual Material Engine */}
        <Text style={styles.sectionTitle}>界面材质引擎</Text>
        <View style={styles.groupCard}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.blueSoft }]}>
                <Ionicons name="sparkles" size={16} color={colors.blue} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {liquidGlassActive ? 'iOS 原生液态玻璃（Liquid Glass）' : '光学通透磨砂玻璃'}
                </Text>
                <Text style={styles.rowSub}>
                  {liquidGlassActive
                    ? '当前设备已启用硬件实时光学折射与悬浮胶囊融合'
                    : '在 iOS 26+ 设备运行独立安装包时自动激活真·液态玻璃'}
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: liquidGlassActive ? colors.greenSoft : colors.blueSoft },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: liquidGlassActive ? colors.green : colors.blue },
                ]}
              >
                {liquidGlassActive ? '已激活' : '已适配'}
              </Text>
            </View>
          </View>
        </View>

        {/* Section 5: Data Management */}
        <Text style={styles.sectionTitle}>数据管理</Text>
        <View style={styles.groupCard}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => {
              Alert.alert(
                '加载演示数据',
                '将写入 5 次力量训练和 5 条体重围度示例，方便直观预览全部数据曲线（会替换现有记录）。',
                [
                  { text: '取消', style: 'cancel' },
                  {
                    text: '加载演示数据',
                    onPress: () => {
                      loadDemoData();
                      hapticTap(settings.hapticsEnabled);
                    },
                  },
                ]
              );
            }}
          >
            <Text style={styles.actionBlueText}>加载演示训练与体态数据</Text>
            <Ionicons name="sparkles-outline" size={17} color={colors.blue} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, styles.rowBorder]}
            onPress={() => {
              Alert.alert('清空所有本地数据', '将永久删除所有训练日志、体态记录和身材打卡照片，无法撤销。', [
                { text: '取消', style: 'cancel' },
                {
                  text: '确认清空',
                  style: 'destructive',
                  onPress: () => clearAllData(),
                },
              ]);
            }}
          >
            <Text style={styles.actionRedText}>清空所有本地数据</Text>
            <Ionicons name="trash-outline" size={17} color={colors.red} />
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>
          LiftLog 铁记 v1.0.0 · 100% 本地离线存储{'\n'}所有训练记录与身材照片仅保存在你的 iPhone 本机
        </Text>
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
    paddingTop: 12,
    paddingBottom: 148,
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.9,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    marginTop: 14,
    marginBottom: 8,
    paddingLeft: 6,
  },
  groupCard: {
    ...ceramicCard,
    paddingHorizontal: 16,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    gap: 10,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  rowSub: {
    fontSize: 12,
    color: colors.tertiaryLabel,
    marginTop: 1,
  },
  blockSection: {
    paddingBottom: 14,
    paddingTop: 4,
  },
  blockSectionTop: {
    paddingVertical: 14,
  },
  miniLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.tertiaryLabel,
    marginBottom: 10,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: {
    backgroundColor: colors.blue,
  },
  dayCircleText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  dayCircleTextActive: {
    color: '#FFFFFF',
  },
  timeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  stepBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  timeValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.label,
    fontVariant: ['tabular-nums'],
    minWidth: 56,
    textAlign: 'center',
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillChoice: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
  },
  pillChoiceActive: {
    backgroundColor: colors.blue,
  },
  pillChoiceText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  pillChoiceTextActive: {
    color: '#FFFFFF',
  },
  tryPill: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  tryPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  actionBlueText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.blue,
  },
  actionRedText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.red,
  },
  footerText: {
    marginTop: 22,
    fontSize: 12,
    color: colors.tertiaryLabel,
    textAlign: 'center',
    lineHeight: 19,
  },
});
