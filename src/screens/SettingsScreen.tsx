import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import {
  hapticRestComplete,
  hapticTap,
  sendTestNotification,
  speakText,
} from '../services/nativeServices';
import { testVoiceAIConnection } from '../services/aiVoiceService';
import { isNativeLiquidGlassSupported } from '../components/LiquidGlassSurface';
import { useAdaptiveLayout } from '../hooks/useAdaptiveLayout';
import { VoiceAIProvider } from '../types/models';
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

const VOICE_PROVIDERS: { key: VoiceAIProvider; label: string }[] = [
  { key: 'gemini', label: 'Gemini' },
  { key: 'groq', label: 'Groq 免费' },
  { key: 'openai', label: 'OpenAI' },
  { key: 'offline', label: '纯离线' },
];

export const SettingsScreen: React.FC = () => {
  const { settings, updateSettings, loadDemoData, clearAllData } = useApp();
  const [testingNotif, setTestingNotif] = useState(false);
  const [testingAI, setTestingAI] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const liquidGlassActive = isNativeLiquidGlassSupported();
  const layout = useAdaptiveLayout();

  const hingeStatusSummary = layout.hinge
    ? `已感应折叠铰链：${
        layout.hinge.status === 'fullyOpen'
          ? '完全展开'
          : layout.hinge.status === 'partiallyOpen'
            ? '半开悬停'
            : layout.hinge.status === 'closed'
              ? '合盖外屏'
              : '未知姿态'
      }（${Math.round(layout.hinge.angle)}°）`
    : layout.hingeAPISupported
      ? 'UIHingeInteraction 已就绪 · 当前为非折叠直板设备'
      : '已接入 expo-hinge（iPhone Duo / iOS 27.1+ 自动激活）';

  const sideRailSummary = layout.verticalBarEdge
    ? ` · 侧边栏位于${layout.verticalBarEdge === 'leading' ? '左侧' : '右侧'}`
    : '';

  const handleSelectProvider = (provider: VoiceAIProvider) => {
    hapticTap(settings.hapticsEnabled);
    if (provider === 'groq') {
      void updateSettings({
        voiceProvider: 'groq',
        whisperBaseUrl: 'https://api.groq.com/openai/v1',
        whisperModel: 'whisper-large-v3-turbo',
      });
    } else if (provider === 'openai') {
      void updateSettings({
        voiceProvider: 'openai',
        whisperBaseUrl:
          settings.whisperBaseUrl && !settings.whisperBaseUrl.includes('groq.com')
            ? settings.whisperBaseUrl
            : 'https://api.openai.com/v1',
        whisperModel:
          settings.whisperModel && !settings.whisperModel.includes('turbo')
            ? settings.whisperModel
            : 'whisper-1',
      });
    } else {
      void updateSettings({ voiceProvider: provider });
    }
  };

  const handleTestVoiceAI = async () => {
    hapticTap(settings.hapticsEnabled);
    setTestingAI(true);
    const res = await testVoiceAIConnection(settings);
    setTestingAI(false);
    Alert.alert(res.ok ? 'AI 语音引擎连接成功' : '连接测试未通过', res.message);
  };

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
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: layout.horizontalPadding },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.adaptiveContainer,
            layout.isSplitLayout && { maxWidth: 740 },
          ]}
        >
        <Text style={styles.largeTitle}>设置与提醒</Text>

        {/* Editorial Studio Status Banner (breaks out of generic iOS Settings look) */}
        <LinearGradient
          colors={['#2B241F', '#1A1512']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.studioBanner}
        >
          <View style={styles.studioBannerRow}>
            <View style={styles.studioLogoOrb}>
              <Ionicons name="flame" size={20} color="#FFFDF9" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.studioBannerTitle}>LiftLog · 暖陶日光工作室</Text>
              <Text style={styles.studioBannerSub}>
                {liquidGlassActive
                  ? 'iOS 26 原生 UITabBarController 液态玻璃已就绪'
                  : '100% 本地隐私存储 · 自定义语音与提醒中心'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Section 0: AI Voice Engine Configuration */}
        <Text style={styles.sectionTitle}>AI 语音识别引擎（中英混说 · 无视英文系统）</Text>
        <View style={styles.groupCard}>
          <View style={styles.blockSectionTop}>
            <Text style={styles.miniLabel}>选择语音方案（推荐 Gemini 免费原声直出）</Text>
            <View style={styles.pillsRow}>
              {VOICE_PROVIDERS.map((p) => {
                const active = settings.voiceProvider === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.pillChoice, active && styles.pillChoiceActive]}
                    onPress={() => handleSelectProvider(p.key)}
                  >
                    <Text style={[styles.pillChoiceText, active && styles.pillChoiceTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {settings.voiceProvider === 'gemini' && (
            <>
              <View style={[styles.keyFieldWrap, styles.rowBorder]}>
                <View style={styles.keyLabelRow}>
                  <Text style={styles.rowTitle}>Gemini API Key</Text>
                  <TouchableOpacity onPress={() => setShowKey((v) => !v)} hitSlop={8}>
                    <Ionicons
                      name={showKey ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.tertiaryLabel}
                    />
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.keyInput}
                  value={settings.geminiApiKey}
                  onChangeText={(txt) => {
                    void updateSettings({ geminiApiKey: txt.trim() });
                  }}
                  placeholder="粘贴 Google AI Studio 免费 Key (AIza...)"
                  placeholderTextColor={colors.quaternaryLabel}
                  secureTextEntry={!showKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.helperCaption}>
                  在 aistudio.google.com 免费获取。App 直接发送录音给 Gemini 结合动作库听原声，识别「卧推」等健身术语最准。密钥仅存在本机。
                </Text>
              </View>

              <View style={[styles.row, styles.rowBorder]}>
                <Text style={styles.rowTitle}>模型名称</Text>
                <TextInput
                  style={styles.inlineConfigInput}
                  value={settings.geminiModel}
                  onChangeText={(txt) => {
                    void updateSettings({ geminiModel: txt.trim() });
                  }}
                  placeholder="gemini-2.5-flash"
                  placeholderTextColor={colors.quaternaryLabel}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </>
          )}

          {(settings.voiceProvider === 'groq' || settings.voiceProvider === 'openai') && (
            <>
              <View style={[styles.keyFieldWrap, styles.rowBorder]}>
                <View style={styles.keyLabelRow}>
                  <Text style={styles.rowTitle}>
                    {settings.voiceProvider === 'groq' ? 'Groq API Key' : 'OpenAI / 兼容 API Key'}
                  </Text>
                  <TouchableOpacity onPress={() => setShowKey((v) => !v)} hitSlop={8}>
                    <Ionicons
                      name={showKey ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.tertiaryLabel}
                    />
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.keyInput}
                  value={settings.whisperApiKey}
                  onChangeText={(txt) => {
                    void updateSettings({ whisperApiKey: txt.trim() });
                  }}
                  placeholder={
                    settings.voiceProvider === 'groq'
                      ? '粘贴 console.groq.com 免费 Key (gsk_...)'
                      : '粘贴 API Key (sk-...)'
                  }
                  placeholderTextColor={colors.quaternaryLabel}
                  secureTextEntry={!showKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.helperCaption}>
                  自动携带中英文健身热词提示词（卧推/深蹲/硬拉/引体向上…）调用 Whisper 转写，再进入本地解析。
                </Text>
              </View>

              <View style={[styles.row, styles.rowBorder]}>
                <Text style={styles.rowTitle}>接口地址</Text>
                <TextInput
                  style={styles.inlineConfigInput}
                  value={settings.whisperBaseUrl}
                  onChangeText={(txt) => {
                    void updateSettings({ whisperBaseUrl: txt.trim() });
                  }}
                  placeholder="https://api.groq.com/openai/v1"
                  placeholderTextColor={colors.quaternaryLabel}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={[styles.row, styles.rowBorder]}>
                <Text style={styles.rowTitle}>语音模型</Text>
                <TextInput
                  style={styles.inlineConfigInput}
                  value={settings.whisperModel}
                  onChangeText={(txt) => {
                    void updateSettings({ whisperModel: txt.trim() });
                  }}
                  placeholder="whisper-large-v3-turbo"
                  placeholderTextColor={colors.quaternaryLabel}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </>
          )}

          {settings.voiceProvider === 'offline' ? (
            <View style={[styles.keyFieldWrap, styles.rowBorder]}>
              <Text style={styles.helperCaption}>
                纯离线模式已开启健身高频同音错字容错（如「我推/握推/卧退」自动匹配「平板杠铃卧推」，「身蹲」匹配「杠铃深蹲」，「应拉」匹配「硬拉」）。
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.row, styles.rowBorder]}
              disabled={testingAI}
              onPress={handleTestVoiceAI}
            >
              <Text style={styles.actionBlueText}>
                {testingAI ? '正在测试连接…' : '测试 AI 语音引擎连接'}
              </Text>
              {testingAI ? (
                <ActivityIndicator size="small" color={colors.blue} />
              ) : (
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.blue} />
              )}
            </TouchableOpacity>
          )}
        </View>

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

        {/* Section 4: Device & Native Engine Adaptation */}
        <Text style={styles.sectionTitle}>设备分辨率与原生引擎适配</Text>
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
                    ? '已启用苹果官方原生 UITabBarController + UIGlassEffect（支持底部滑动切换与实时折射）'
                    : '在 iOS 26+ 设备运行原生客户端时自动激活真·液态玻璃'}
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

          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.amberSoft }]}>
                <Ionicons name="tablet-landscape-outline" size={16} color={colors.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  iPhone Duo & iPad mini 8 原生分辨率
                </Text>
                <Text style={styles.rowSub}>
                  当前画布 {layout.windowWidth}×{layout.windowHeight}pt · {layout.layoutLabel}
                  {sideRailSummary}
                </Text>
              </View>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: colors.greenSoft }]}>
              <Text style={[styles.statusBadgeText, { color: colors.green }]}>原生</Text>
            </View>
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: colors.indigoSoft }]}>
                <Ionicons name="phone-portrait-outline" size={16} color={colors.indigo} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>折叠铰链与侧边栏感知（iOS 27.1+）</Text>
                <Text style={styles.rowSub}>{hingeStatusSummary}</Text>
              </View>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: layout.hinge ? colors.greenSoft : colors.amberSoft },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: layout.hinge ? colors.green : colors.amber },
                ]}
              >
                {layout.hinge ? `${Math.round(layout.hinge.angle)}°` : '已接入'}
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
          LiftLog 铁记 v1.0.0 · 100% 本地离线存储{'\n'}所有训练记录与身材照片仅保存在你的 iPhone / iPad 本机
        </Text>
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
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 40 : 120,
    alignItems: 'center',
  },
  adaptiveContainer: {
    width: '100%',
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: colors.label,
    letterSpacing: -1,
    marginBottom: 14,
  },
  studioBanner: {
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: colors.obsidianRim,
    shadowColor: '#24160A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 5,
  },
  studioBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  studioLogoOrb: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.flame,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioBannerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFDF9',
    letterSpacing: -0.2,
  },
  studioBannerSub: {
    fontSize: 12,
    color: 'rgba(255, 224, 198, 0.74)',
    marginTop: 2,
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
  keyFieldWrap: {
    paddingVertical: 12,
    gap: 8,
  },
  keyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  keyInput: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.label,
  },
  inlineConfigInput: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
    marginLeft: 12,
  },
  helperCaption: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.tertiaryLabel,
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
    backgroundColor: colors.obsidian,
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
