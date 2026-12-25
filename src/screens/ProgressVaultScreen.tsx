import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import {
  authenticateBiometric,
  BiometricInfo,
  capturePhotoFromCamera,
  deletePersistedPhoto,
  getBiometricInfo,
  hapticTap,
  pickPhotoFromLibrary,
} from '../services/nativeServices';
import { PhotoTag, ProgressPhoto } from '../types/models';
import { LiquidGlassView } from '../components/LiquidGlassSurface';
import { ScalePressable } from '../components/ScalePressable';
import { useAdaptiveLayout } from '../hooks/useAdaptiveLayout';
import { ceramicCard, colors, radii } from '../theme/appleTheme';

const PHOTO_TAGS: PhotoTag[] = ['正面', '侧面', '背面', '状态'];

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}/${`${d.getMonth() + 1}`.padStart(2, '0')}/${`${d.getDate()}`.padStart(2, '0')}`;
}

export const ProgressVaultScreen: React.FC = () => {
  const { photos, bodyMetrics, settings, addProgressPhoto, deleteProgressPhoto } = useApp();
  const layout = useAdaptiveLayout();
  const tileWidthPct =
    layout.galleryColumns >= 4 ? '23.6%' : layout.galleryColumns === 3 ? '31.8%' : '48.3%';

  const [bioInfo, setBioInfo] = useState<BiometricInfo>({
    supported: true,
    enrolled: true,
    label: '面容 ID',
  });
  const [unlocked, setUnlocked] = useState(!settings.vaultLocked);
  const [filterTag, setFilterTag] = useState<'全部' | PhotoTag>('全部');

  // Pending new photo modal
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [pendingTag, setPendingTag] = useState<PhotoTag>('正面');
  const [pendingWeight, setPendingWeight] = useState('');
  const [pendingNote, setPendingNote] = useState('');

  // Preview & Compare modes
  const [previewPhoto, setPreviewPhoto] = useState<ProgressPhoto | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  useEffect(() => {
    getBiometricInfo().then(setBioInfo).catch(() => {});
  }, []);

  useEffect(() => {
    if (!settings.vaultLocked) {
      setUnlocked(true);
    }
  }, [settings.vaultLocked]);

  // Automatically re-lock when app leaves foreground for privacy
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (settings.vaultLocked && (state === 'background' || state === 'inactive')) {
        setUnlocked(false);
      }
    });
    return () => sub.remove();
  }, [settings.vaultLocked]);

  const handleUnlock = async () => {
    hapticTap(settings.hapticsEnabled);
    if (!bioInfo.supported && !bioInfo.enrolled) {
      setUnlocked(true);
      return;
    }
    const ok = await authenticateBiometric(`使用${bioInfo.label}解锁私密身材相册`);
    if (ok) {
      setUnlocked(true);
    }
  };

  const prepareNewPhoto = (uri: string) => {
    const latestWeight = bodyMetrics[bodyMetrics.length - 1]?.weightKg;
    setPendingUri(uri);
    setPendingTag('正面');
    setPendingWeight(latestWeight ? String(latestWeight) : '');
    setPendingNote('');
  };

  const handleTakePhoto = async () => {
    hapticTap(settings.hapticsEnabled);
    try {
      const uri = await capturePhotoFromCamera();
      if (uri) prepareNewPhoto(uri);
    } catch (err) {
      if (err instanceof Error && err.message === 'CAMERA_PERMISSION_DENIED') {
        Alert.alert('需要相机权限', '请在 iPhone「设置 → LiftLog」中开启相机权限。');
      } else {
        Alert.alert('无法打开相机', '请在 iPhone 真机上使用相机拍摄，或尝试从相册导入。');
      }
    }
  };

  const handlePickPhoto = async () => {
    hapticTap(settings.hapticsEnabled);
    try {
      const uri = await pickPhotoFromLibrary();
      if (uri) prepareNewPhoto(uri);
    } catch (err) {
      if (err instanceof Error && err.message === 'LIBRARY_PERMISSION_DENIED') {
        Alert.alert('需要相册权限', '请在 iPhone「设置 → LiftLog」中允许访问照片。');
      } else {
        Alert.alert('导入失败', '无法读取所选图片，请重试。');
      }
    }
  };

  const handleSavePhoto = () => {
    if (!pendingUri) return;
    const parsedW = pendingWeight.trim() ? parseFloat(pendingWeight.trim()) : undefined;
    addProgressPhoto({
      uri: pendingUri,
      tag: pendingTag,
      weightKg: parsedW && !Number.isNaN(parsedW) ? Math.round(parsedW * 10) / 10 : undefined,
      note: pendingNote,
    });
    setPendingUri(null);
    hapticTap(settings.hapticsEnabled);
  };

  const handleCancelPending = () => {
    if (pendingUri) {
      deletePersistedPhoto(pendingUri);
    }
    setPendingUri(null);
  };

  const filteredPhotos = useMemo(() => {
    if (filterTag === '全部') return photos;
    return photos.filter((p) => p.tag === filterTag);
  }, [photos, filterTag]);

  const comparePair = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const p1 = photos.find((p) => p.id === compareIds[0]);
    const p2 = photos.find((p) => p.id === compareIds[1]);
    if (!p1 || !p2) return null;
    const sorted = [p1, p2].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    return sorted as [ProgressPhoto, ProgressPhoto];
  }, [compareIds, photos]);

  const handleTapPhoto = (photo: ProgressPhoto) => {
    if (compareMode) {
      hapticTap(settings.hapticsEnabled);
      setCompareIds((prev) => {
        if (prev.includes(photo.id)) {
          return prev.filter((id) => id !== photo.id);
        }
        const next = [...prev, photo.id].slice(-2);
        if (next.length === 2) {
          setTimeout(() => setCompareModalOpen(true), 120);
        }
        return next;
      });
      return;
    }
    setPreviewPhoto(photo);
  };

  // --- LOCKED BIOMETRIC PRIVACY VIEW (Liquid Glass Shield) ---
  if (settings.vaultLocked && !unlocked) {
    return (
      <View style={[styles.lockedRoot, { paddingHorizontal: layout.horizontalPadding }]}>
        <LiquidGlassView
          borderRadius={30}
          glassEffectStyle="regular"
          isInteractive={false}
          style={[styles.lockGlass, { maxWidth: 460, alignSelf: 'center' }]}
        >
          <View style={styles.lockCard}>
            <View style={styles.lockIconHalo}>
              <View style={styles.lockIconCircle}>
                <Ionicons name="lock-closed" size={30} color={colors.blue} />
              </View>
            </View>
            <Text style={styles.lockTitle}>私密身材相册</Text>
            <Text style={styles.lockDesc}>
              已在本机沙盒安全存放 {photos.length} 张打卡照。所有照片永不上传云端，离开应用自动上锁。
            </Text>
            <ScalePressable scaleTo={0.95} onPress={handleUnlock}>
              <View style={styles.unlockBtn}>
                <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
                <Text style={styles.unlockBtnText}>使用 {bioInfo.label} 解锁</Text>
              </View>
            </ScalePressable>
          </View>
        </LiquidGlassView>
      </View>
    );
  }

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
            layout.isSplitLayout && { maxWidth: layout.maxContentWidth },
          ]}
        >
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.largeTitle}>身材相册</Text>
          <View style={styles.headerActions}>
            {photos.length >= 2 && (
              <TouchableOpacity
                style={[styles.headerPill, compareMode && styles.headerPillActive]}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  setCompareMode((v) => !v);
                  setCompareIds([]);
                }}
              >
                <Ionicons
                  name="git-compare-outline"
                  size={15}
                  color={compareMode ? '#FFFFFF' : colors.blue}
                />
                <Text style={[styles.headerPillText, compareMode && { color: '#FFFFFF' }]}>
                  {compareMode ? '退出对比' : '前后对比'}
                </Text>
              </TouchableOpacity>
            )}
            {settings.vaultLocked && (
              <TouchableOpacity
                style={styles.lockNowBtn}
                onPress={() => {
                  hapticTap(settings.hapticsEnabled);
                  setUnlocked(false);
                }}
              >
                <Ionicons name="lock-closed-outline" size={16} color={colors.secondaryLabel} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Quick Capture Buttons */}
        <View style={styles.captureRow}>
          <TouchableOpacity style={styles.captureBtnPrimary} onPress={handleTakePhoto}>
            <Ionicons name="camera" size={18} color="#FFFFFF" />
            <Text style={styles.captureBtnPrimaryText}>相机打卡</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtnSecondary} onPress={handlePickPhoto}>
            <Ionicons name="images-outline" size={18} color={colors.blue} />
            <Text style={styles.captureBtnSecondaryText}>从相册导入</Text>
          </TouchableOpacity>
        </View>

        {compareMode && (
          <View style={styles.compareBanner}>
            <Ionicons name="information-circle" size={18} color={colors.blue} />
            <Text style={styles.compareBannerText}>
              请选择 2 张不同时期的照片进行左右并排对比（已选 {compareIds.length}/2）
            </Text>
          </View>
        )}

        {/* Filter Tags */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(['全部', ...PHOTO_TAGS] as const).map((t) => {
            const active = filterTag === t;
            return (
              <TouchableOpacity
                key={t}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilterTag(t)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {t}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Photo Grid */}
        {filteredPhotos.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="camera-outline" size={38} color={colors.quaternaryLabel} />
            <Text style={styles.emptyTitle}>记录你的身材变化轨迹</Text>
            <Text style={styles.emptySub}>
              点击上方「相机打卡」拍下今日状态。支持随时开启 Face ID 保护，以及挑选两张照片并排对比进步。
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredPhotos.map((photo) => {
              const selectedIdx = compareIds.indexOf(photo.id);
              return (
                <TouchableOpacity
                  key={photo.id}
                  style={[
                    styles.photoTile,
                    { width: tileWidthPct },
                    selectedIdx !== -1 && styles.photoTileSelected,
                  ]}
                  activeOpacity={0.86}
                  onPress={() => handleTapPhoto(photo)}
                >
                  <Image source={{ uri: photo.uri }} style={styles.photoImg} />
                  <View style={styles.photoOverlay}>
                    <View style={styles.tagMini}>
                      <Text style={styles.tagMiniText}>{photo.tag}</Text>
                    </View>
                    {photo.weightKg ? (
                      <Text style={styles.weightOverlay}>{photo.weightKg}kg</Text>
                    ) : null}
                  </View>
                  <View style={styles.photoFooter}>
                    <Text style={styles.photoDate}>{formatDate(photo.createdAt)}</Text>
                  </View>
                  {selectedIdx !== -1 && (
                    <View style={styles.selectBadge}>
                      <Text style={styles.selectBadgeText}>{selectedIdx + 1}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        </View>
      </ScrollView>

      {/* Confirm & Tag New Photo Modal */}
      <Modal
        visible={Boolean(pendingUri)}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCancelPending}
      >
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={handleCancelPending}>
              <Text style={styles.modalCancel}>取消</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>保存身材打卡</Text>
            <TouchableOpacity onPress={handleSavePhoto}>
              <Text style={styles.modalSave}>保存</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            {pendingUri && <Image source={{ uri: pendingUri }} style={styles.pendingPreview} />}

            <Text style={styles.fieldLabel}>角度标签</Text>
            <View style={styles.tagRow}>
              {PHOTO_TAGS.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.filterChip, pendingTag === t && styles.filterChipActive]}
                  onPress={() => setPendingTag(t)}
                >
                  <Text
                    style={[styles.filterChipText, pendingTag === t && styles.filterChipTextActive]}
                  >
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.formCard}>
              <View style={styles.formRow}>
                <Text style={styles.formLabel}>当前体重 (kg)</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="decimal-pad"
                  placeholder="选填"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={pendingWeight}
                  onChangeText={setPendingWeight}
                />
              </View>
              <View style={[styles.formRow, styles.formRowBorder]}>
                <Text style={styles.formLabel}>备注</Text>
                <TextInput
                  style={[styles.formInput, { flex: 1 }]}
                  placeholder="例如：练胸充血后"
                  placeholderTextColor={colors.quaternaryLabel}
                  value={pendingNote}
                  onChangeText={setPendingNote}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Single Photo Preview Modal */}
      <Modal
        visible={Boolean(previewPhoto)}
        animationType="fade"
        transparent
        onRequestClose={() => setPreviewPhoto(null)}
      >
        <View style={styles.previewBackdrop}>
          {previewPhoto && (
            <View style={styles.previewCard}>
              <Image source={{ uri: previewPhoto.uri }} style={styles.fullImg} resizeMode="cover" />
              <View style={styles.previewMeta}>
                <View>
                  <Text style={styles.previewDate}>
                    {formatDate(previewPhoto.createdAt)} · {previewPhoto.tag}
                  </Text>
                  <Text style={styles.previewSub}>
                    {previewPhoto.weightKg ? `体重 ${previewPhoto.weightKg} kg` : '未记录体重'}
                    {previewPhoto.note ? ` · ${previewPhoto.note}` : ''}
                  </Text>
                </View>
                <View style={styles.previewBtns}>
                  <TouchableOpacity
                    style={styles.previewDelBtn}
                    onPress={() => {
                      const id = previewPhoto.id;
                      Alert.alert('删除这张打卡照？', '将同时从本机移除该照片文件。', [
                        { text: '取消', style: 'cancel' },
                        {
                          text: '删除',
                          style: 'destructive',
                          onPress: () => {
                            deleteProgressPhoto(id);
                            setPreviewPhoto(null);
                          },
                        },
                      ]);
                    }}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.red} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.previewCloseBtn}
                    onPress={() => setPreviewPhoto(null)}
                  >
                    <Text style={styles.previewCloseText}>关闭</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Side-by-side Compare Modal */}
      <Modal
        visible={compareModalOpen && Boolean(comparePair)}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setCompareModalOpen(false)}
      >
        {comparePair && (
          <View style={styles.modalRoot}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>前后状态对比</Text>
              <TouchableOpacity
                onPress={() => {
                  setCompareModalOpen(false);
                  setCompareMode(false);
                  setCompareIds([]);
                }}
              >
                <Text style={styles.modalSave}>完成</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.compareBody}>
              <View style={styles.compareStatsBar}>
                <Text style={styles.compareDaysText}>
                  间隔{' '}
                  {Math.max(
                    0,
                    Math.round(
                      (new Date(comparePair[1].createdAt).getTime() -
                        new Date(comparePair[0].createdAt).getTime()) /
                        (1000 * 60 * 60 * 24)
                    )
                  )}{' '}
                  天
                </Text>
                {comparePair[0].weightKg && comparePair[1].weightKg ? (
                  <Text style={styles.compareDeltaText}>
                    体重变化{' '}
                    {Math.round((comparePair[1].weightKg - comparePair[0].weightKg) * 10) / 10 > 0
                      ? `+${Math.round((comparePair[1].weightKg - comparePair[0].weightKg) * 10) / 10}`
                      : Math.round((comparePair[1].weightKg - comparePair[0].weightKg) * 10) / 10}{' '}
                    kg
                  </Text>
                ) : null}
              </View>
              <View style={styles.compareImagesRow}>
                {comparePair.map((p, idx) => (
                  <View key={p.id} style={styles.compareCol}>
                    <Text style={styles.compareSideLabel}>
                      {idx === 0 ? '较早' : '较新'} · {formatDate(p.createdAt)}
                    </Text>
                    <Image source={{ uri: p.uri }} style={styles.compareImg} />
                    <Text style={styles.compareWeightFoot}>
                      {p.weightKg ? `${p.weightKg} kg` : p.tag}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  lockedRoot: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingBottom: 110,
  },
  lockGlass: {
    width: '100%',
  },
  lockCard: {
    padding: 30,
    alignItems: 'center',
  },
  lockIconHalo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 90, 44, 0.13)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  lockIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFDF9',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.flame,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 4,
  },
  lockTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: colors.label,
    letterSpacing: -0.5,
  },
  lockDesc: {
    fontSize: 14,
    color: colors.secondaryLabel,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 24,
  },
  unlockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.obsidian,
    paddingHorizontal: 26,
    paddingVertical: 15,
    borderRadius: radii.pill,
    shadowColor: '#24160A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 6,
  },
  unlockBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 40 : 120,
    alignItems: 'center',
  },
  adaptiveContainer: {
    width: '100%',
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -0.9,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  headerPillActive: {
    backgroundColor: colors.blue,
  },
  headerPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.blue,
  },
  lockNowBtn: {
    width: 36,
    height: 36,
    ...ceramicCard,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureRow: {
    flexDirection: 'row',
    gap: 10,
  },
  captureBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.flame,
    paddingVertical: 14,
    borderRadius: radii.md,
    shadowColor: colors.flame,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 14,
    elevation: 4,
  },
  captureBtnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  captureBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...ceramicCard,
    borderRadius: radii.md,
    paddingVertical: 14,
  },
  captureBtnSecondaryText: {
    color: colors.blue,
    fontSize: 15,
    fontWeight: '700',
  },
  compareBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.md,
  },
  compareBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.blue,
    fontWeight: '600',
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.ceramicBorder,
  },
  filterChipActive: {
    backgroundColor: colors.label,
    borderColor: colors.label,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  emptyCard: {
    ...ceramicCard,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
  },
  emptySub: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    textAlign: 'center',
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoTile: {
    width: '48.3%',
    ...ceramicCard,
    overflow: 'hidden',
  },
  photoTileSelected: {
    borderWidth: 2.5,
    borderColor: colors.blue,
  },
  photoImg: {
    width: '100%',
    aspectRatio: 0.82,
    backgroundColor: colors.fill,
  },
  photoOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagMini: {
    backgroundColor: 'rgba(0,0,0,0.52)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  tagMiniText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  weightOverlay: {
    backgroundColor: 'rgba(0,0,0,0.52)',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  photoFooter: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  photoDate: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  selectBadge: {
    position: 'absolute',
    bottom: 38,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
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
    paddingVertical: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.label,
  },
  modalCancel: {
    fontSize: 16,
    color: colors.secondaryLabel,
  },
  modalSave: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.blue,
  },
  modalBody: {
    padding: 16,
    gap: 12,
  },
  pendingPreview: {
    width: '100%',
    height: 280,
    borderRadius: radii.lg,
    backgroundColor: colors.fill,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    gap: 12,
  },
  formRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  formLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.label,
  },
  formInput: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
    textAlign: 'right',
    minWidth: 100,
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  previewCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    overflow: 'hidden',
  },
  fullImg: {
    width: '100%',
    height: 440,
    backgroundColor: '#111',
  },
  previewMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    gap: 10,
  },
  previewDate: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.label,
  },
  previewSub: {
    fontSize: 13,
    color: colors.secondaryLabel,
    marginTop: 2,
  },
  previewBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewDelBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCloseBtn: {
    backgroundColor: colors.blue,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  previewCloseText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  compareBody: {
    flex: 1,
    padding: 16,
    gap: 14,
  },
  compareStatsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 14,
  },
  compareDaysText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.label,
  },
  compareDeltaText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.blue,
  },
  compareImagesRow: {
    flexDirection: 'row',
    gap: 10,
    flex: 1,
  },
  compareCol: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 10,
    gap: 8,
  },
  compareSideLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryLabel,
    textAlign: 'center',
  },
  compareImg: {
    width: '100%',
    flex: 1,
    borderRadius: radii.md,
    backgroundColor: colors.fill,
  },
  compareWeightFoot: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.label,
    textAlign: 'center',
  },
});
