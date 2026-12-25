import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { AppleLineChart, ChartPoint } from './AppleLineChart';
import { getCardioFitnessLevel, parseAppleHealthVO2Text } from '../services/vo2MaxImporter';
import { hapticSetComplete, hapticTap } from '../services/nativeServices';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

function todayDateISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

export const VO2MaxCard: React.FC = () => {
  const { vo2MaxEntries, settings, addVO2MaxEntry, importVO2MaxBatch } = useApp();

  const [modalVisible, setModalVisible] = useState(false);
  const [modalTab, setModalTab] = useState<'sync' | 'manual'>('sync');
  const [pasteText, setPasteText] = useState('');
  const [manualValue, setManualValue] = useState('');
  const [manualDate, setManualDate] = useState(todayDateISO());

  const latest = vo2MaxEntries.length > 0 ? vo2MaxEntries[vo2MaxEntries.length - 1] : null;
  const rating = latest ? getCardioFitnessLevel(latest.value) : null;

  const chartPoints: ChartPoint[] = useMemo(() => {
    return vo2MaxEntries.slice(-24).map((e) => ({
      label: e.dateISO.slice(5),
      sublabel: `${e.dateISO}${e.source === 'apple-health-shortcut' ? ' · Apple Health' : ''}`,
      value: e.value,
    }));
  }, [vo2MaxEntries]);

  const previewImported = useMemo(() => {
    if (!pasteText.trim()) return [];
    return parseAppleHealthVO2Text(pasteText);
  }, [pasteText]);

  const openModal = (tab: 'sync' | 'manual') => {
    hapticTap(settings.hapticsEnabled);
    setModalTab(tab);
    setManualDate(todayDateISO());
    setManualValue(latest ? String(latest.value) : '');
    setPasteText('');
    setModalVisible(true);
  };

  const handleOneTapClipboardSync = async () => {
    hapticTap(settings.hapticsEnabled);
    try {
      const clip = await Clipboard.getStringAsync();
      if (!clip || !clip.trim()) {
        Alert.alert('剪贴板为空', '请先运行一次 Apple 快捷指令复制 Apple Health 的 VO2 Max 数据。');
        return;
      }
      const parsed = parseAppleHealthVO2Text(clip);
      if (parsed.length === 0) {
        setPasteText(clip);
        Alert.alert(
          '未识别到有效 VO2max 数值',
          '已将剪贴板内容粘贴到下方文本框，请确认每行格式类似「2026-12-20, 46.8」（范围 15–95）。'
        );
        return;
      }
      const count = importVO2MaxBatch(parsed, 'apple-health-shortcut');
      hapticSetComplete(settings.hapticsEnabled);
      setModalVisible(false);
      Alert.alert(
        'Apple Health 同步成功',
        `已同步 ${count} 条 VO2max 记录，最新值 ${parsed[parsed.length - 1].value} mL/kg·min。`
      );
    } catch {
      Alert.alert('读取剪贴板失败', '你也可以直接把数据粘贴到下方文本框导入。');
    }
  };

  const handleImportFromTextBox = () => {
    if (previewImported.length === 0) {
      Alert.alert('没有可导入的记录', '请输入或粘贴包含日期和数值的文本，例如：2026-12-25, 47.2');
      return;
    }
    const count = importVO2MaxBatch(previewImported, 'apple-health-shortcut');
    hapticSetComplete(settings.hapticsEnabled);
    setModalVisible(false);
    Alert.alert('导入成功', `已写入 ${count} 条 VO2max 趋势记录。`);
  };

  const handleSaveManual = () => {
    const val = parseFloat(manualValue.trim());
    if (Number.isNaN(val) || val < 15 || val > 95) {
      Alert.alert('请输入有效 VO2max', '通常在 20 – 85 mL/kg·min 之间，例如 46.8');
      return;
    }
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(manualDate.trim())
      ? manualDate.trim()
      : todayDateISO();
    addVO2MaxEntry(cleanDate, val, 'manual');
    hapticSetComplete(settings.hapticsEnabled);
    setModalVisible(false);
  };

  return (
    <View style={styles.cardOuterShadow}>
      <LinearGradient
        colors={[colors.berryBright, colors.berry, colors.berryDeep]}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={styles.card}
      >
        {/* Subtle luminous atmospheric highlight arc */}
        <View style={styles.glowDecor} pointerEvents="none">
          <Svg width={180} height={140} viewBox="0 0 180 140">
            <Circle cx={150} cy={14} r={96} fill="#FFFFFF" fillOpacity={0.1} />
            <Circle cx={160} cy={22} r={54} fill="#FFE4EC" fillOpacity={0.09} />
          </Svg>
        </View>

        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.titleLeft}>
            <View style={styles.heartBadge}>
              <Ionicons name="heart" size={17} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.titleLine}>
                <Text style={styles.cardTitle}>VO2max · 最大摄氧量</Text>
                {rating && (
                  <View style={styles.levelPill}>
                    <Text style={styles.levelText}>{rating.label}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.subtitle}>Apple Health 心肺适能趋势</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.syncPill}
              activeOpacity={0.8}
              onPress={() => openModal('sync')}
            >
              <Ionicons name="sync" size={13} color="#FFFFFF" />
              <Text style={styles.syncPillText}>同步</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.plusBtn}
              activeOpacity={0.8}
              onPress={() => openModal('manual')}
            >
              <Ionicons name="add" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Inverted White-on-Berry Luminous Chart or Clean Empty State */}
        {chartPoints.length > 0 ? (
          <View style={{ marginTop: 4 }}>
            <AppleLineChart
              data={chartPoints}
              unit="mL/kg·min"
              variant="inverted"
              height={178}
              emptyText="同步或记录 VO2max 后展示心肺趋势"
            />
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>尚未导入 Apple Health VO2max</Text>
            <Text style={styles.emptySub}>
              用 iPhone 自带「Shortcuts 快捷指令」一键同步 Apple Health 真实 VO2 Max 历史，或直接语音说「今天 VO2max 47.2」。
            </Text>
            <View style={styles.emptyBtns}>
              <TouchableOpacity
                style={styles.emptyPrimaryBtn}
                activeOpacity={0.85}
                onPress={() => openModal('sync')}
              >
                <Ionicons name="sync" size={15} color={colors.berry} />
                <Text style={styles.emptyPrimaryText}>从 Apple Health 同步</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.emptySecondaryBtn}
                activeOpacity={0.82}
                onPress={() => openModal('manual')}
              >
                <Text style={styles.emptySecondaryText}>手动录入</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </LinearGradient>

      {/* Sync & Add Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCancel}>关闭</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Apple Health · VO2max</Text>
            <View style={{ width: 36 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.segRow}>
              <TouchableOpacity
                style={[styles.segBtn, modalTab === 'sync' && styles.segBtnActive]}
                onPress={() => setModalTab('sync')}
              >
                <Text style={[styles.segText, modalTab === 'sync' && styles.segTextActive]}>
                  快捷指令批量同步
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segBtn, modalTab === 'manual' && styles.segBtnActive]}
                onPress={() => setModalTab('manual')}
              >
                <Text style={[styles.segText, modalTab === 'manual' && styles.segTextActive]}>
                  手动录入一条
                </Text>
              </TouchableOpacity>
            </View>

            {modalTab === 'sync' ? (
              <>
                <TouchableOpacity
                  style={styles.clipHeroBtn}
                  activeOpacity={0.85}
                  onPress={handleOneTapClipboardSync}
                >
                  <Ionicons name="clipboard-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.clipHeroText}>从剪贴板一键同步 Apple Health 数据</Text>
                </TouchableOpacity>

                <View style={styles.guideCard}>
                  <Text style={styles.guideTitle}>一次性配置 Apple Shortcuts（英文系统步骤）</Text>
                  <Text style={styles.guideStep}>
                    1. 打开 iPhone 自带 <Text style={styles.bold}>Shortcuts</Text> → 点右上角{' '}
                    <Text style={styles.bold}>+</Text>
                  </Text>
                  <Text style={styles.guideStep}>
                    2. 搜索添加 <Text style={styles.bold}>Find Health Samples</Text>：Type 选{' '}
                    <Text style={styles.bold}>VO2 Max</Text>，Sort by 选{' '}
                    <Text style={styles.bold}>Start Date (Latest First)</Text>，Limit 开{' '}
                    <Text style={styles.bold}>60</Text>
                  </Text>
                  <Text style={styles.guideStep}>
                    3. 添加 <Text style={styles.bold}>Repeat with Each</Text>，循环内加{' '}
                    <Text style={styles.bold}>Text</Text> 内容填：
                    {'\n'}   <Text style={styles.codeInline}>[Repeat Item → Start Date (ISO 8601)],[Repeat Item → Value]</Text>
                  </Text>
                  <Text style={styles.guideStep}>
                    4. 循环外添加 <Text style={styles.bold}>Combine Text</Text>（New Lines）→{' '}
                    <Text style={styles.bold}>Copy to Clipboard</Text>
                  </Text>
                  <Text style={styles.guideNote}>
                    以后每次想更新，运行一下这个快捷指令，切回 LiftLog 点上面按钮即可秒同步全部历史曲线！
                  </Text>
                </View>

                <View style={styles.pasteCard}>
                  <Text style={styles.pasteLabel}>或直接粘贴数据（支持快捷指令文本 / CSV / XML）</Text>
                  <TextInput
                    style={styles.pasteInput}
                    value={pasteText}
                    onChangeText={setPasteText}
                    placeholder={'2026-12-10, 46.2\n2026-12-20, 46.9\n2026-12-25, 47.4'}
                    placeholderTextColor={colors.quaternaryLabel}
                    multiline
                    textAlignVertical="top"
                  />
                  {previewImported.length > 0 && (
                    <TouchableOpacity
                      style={styles.importConfirmBtn}
                      onPress={handleImportFromTextBox}
                    >
                      <Text style={styles.importConfirmText}>
                        识别到 {previewImported.length} 条记录，确认导入
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            ) : (
              <View style={styles.manualCard}>
                <View style={styles.formRow}>
                  <Text style={styles.formLabel}>VO2max (mL/kg·min)</Text>
                  <TextInput
                    style={styles.formInput}
                    keyboardType="decimal-pad"
                    value={manualValue}
                    onChangeText={setManualValue}
                    placeholder="47.2"
                    placeholderTextColor={colors.quaternaryLabel}
                    autoFocus
                  />
                </View>
                <View style={[styles.formRow, styles.formRowBorder]}>
                  <Text style={styles.formLabel}>日期</Text>
                  <TextInput
                    style={styles.formInput}
                    value={manualDate}
                    onChangeText={setManualDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.quaternaryLabel}
                  />
                </View>
                <TouchableOpacity style={styles.saveManualBtn} onPress={handleSaveManual}>
                  <Text style={styles.saveManualText}>保存 VO2max 记录</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  cardOuterShadow: {
    borderRadius: radii.xl,
    shadowColor: '#B5144B',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 8,
  },
  card: {
    borderRadius: radii.xl,
    padding: 20,
    gap: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  glowDecor: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  heartBadge: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  levelPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  levelText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  syncPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  plusBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    padding: 16,
    gap: 8,
    marginTop: 4,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptySub: {
    fontSize: 12,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.86)',
  },
  emptyBtns: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFDF9',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  emptyPrimaryText: {
    color: colors.berry,
    fontSize: 12,
    fontWeight: '800',
  },
  emptySecondaryBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.20)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  emptySecondaryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  modalRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.label,
  },
  modalCancel: {
    fontSize: 16,
    color: colors.secondaryLabel,
    fontWeight: '600',
  },
  modalBody: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  segRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(110, 74, 40, 0.09)',
    borderRadius: 13,
    padding: 3.5,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: colors.surface,
  },
  segText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  segTextActive: {
    color: colors.label,
    fontWeight: '800',
  },
  clipHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.berry,
    paddingVertical: 15,
    borderRadius: radii.md,
  },
  clipHeroText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  guideCard: {
    ...ceramicCard,
    padding: 16,
    gap: 8,
  },
  guideTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.label,
    marginBottom: 2,
  },
  guideStep: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.secondaryLabel,
  },
  bold: {
    fontWeight: '800',
    color: colors.label,
  },
  codeInline: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.berry,
  },
  guideNote: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.tertiaryLabel,
    marginTop: 4,
  },
  pasteCard: {
    ...ceramicCard,
    padding: 16,
    gap: 10,
  },
  pasteLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondaryLabel,
  },
  pasteInput: {
    minHeight: 84,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radii.sm,
    padding: 12,
    fontSize: 13,
    color: colors.label,
  },
  importConfirmBtn: {
    backgroundColor: colors.obsidian,
    paddingVertical: 13,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  importConfirmText: {
    color: '#FFFDF9',
    fontSize: 14,
    fontWeight: '800',
  },
  manualCard: {
    ...ceramicCard,
    padding: 16,
    gap: 8,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  formRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  formLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.label,
  },
  formInput: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.label,
    textAlign: 'right',
    minWidth: 120,
  },
  saveManualBtn: {
    marginTop: 8,
    backgroundColor: colors.berry,
    paddingVertical: 14,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  saveManualText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
