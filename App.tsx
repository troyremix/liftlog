import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/store/AppContext';
import { OverviewScreen } from './src/screens/OverviewScreen';
import { WorkoutScreen } from './src/screens/WorkoutScreen';
import { BodyMetricsScreen } from './src/screens/BodyMetricsScreen';
import { ProgressVaultScreen } from './src/screens/ProgressVaultScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { RestTimerBanner } from './src/components/RestTimerBanner';
import { VoiceLoggerModal } from './src/components/VoiceLoggerModal';
import { AmbientCanvas } from './src/components/AmbientCanvas';
import { LiquidGlassGroup, LiquidGlassView } from './src/components/LiquidGlassSurface';
import { ScalePressable } from './src/components/ScalePressable';
import { hapticSelection, hapticTap } from './src/services/nativeServices';
import { TabKey } from './src/types/models';
import { colors, radii } from './src/theme/appleTheme';

interface TabConfig {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}

const TABS: TabConfig[] = [
  { key: 'overview', label: '概览', icon: 'today-outline', iconActive: 'today' },
  { key: 'workout', label: '训练', icon: 'barbell-outline', iconActive: 'barbell' },
  { key: 'body', label: '体态', icon: 'analytics-outline', iconActive: 'analytics' },
  { key: 'vault', label: '相册', icon: 'images-outline', iconActive: 'images' },
  { key: 'settings', label: '设置', icon: 'settings-outline', iconActive: 'settings' },
];

const TAB_BAR_PADDING = 5;

const MainShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [tabBarInnerWidth, setTabBarInnerWidth] = useState(0);

  const insets = useSafeAreaInsets();
  const { activeWorkout, settings } = useApp();

  const activeIdx = TABS.findIndex((t) => t.key === activeTab);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const tabItemWidth = tabBarInnerWidth > 0 ? tabBarInnerWidth / TABS.length : 0;

  useEffect(() => {
    if (tabItemWidth <= 0) return;
    Animated.spring(indicatorX, {
      toValue: activeIdx * tabItemWidth,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    }).start();
  }, [activeIdx, tabItemWidth, indicatorX]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const openVoice = () => {
    hapticTap(settings.hapticsEnabled);
    setVoiceModalOpen(true);
  };

  const onTabBarLayout = (e: LayoutChangeEvent) => {
    const inner = Math.max(0, e.nativeEvent.layout.width - TAB_BAR_PADDING * 2);
    if (inner !== tabBarInnerWidth) {
      setTabBarInnerWidth(inner);
      indicatorX.setValue(activeIdx * (inner / TABS.length));
    }
  };

  const renderScreen = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewScreen onNavigateTab={setActiveTab} onOpenVoice={openVoice} />;
      case 'workout':
        return <WorkoutScreen onOpenVoice={openVoice} />;
      case 'body':
        return <BodyMetricsScreen onOpenVoice={openVoice} />;
      case 'vault':
        return <ProgressVaultScreen />;
      case 'settings':
        return <SettingsScreen />;
    }
  };

  return (
    <View style={styles.appRoot}>
      {/* Subtle luminous pearl-sky daylight backdrop for Liquid Glass refraction */}
      <AmbientCanvas />

      <SafeAreaView style={styles.safeRoot} edges={['top']}>
        <StatusBar style="dark" />
        <View style={styles.screenHost}>{renderScreen()}</View>

        {/* Floating Liquid Glass Confirmation Toast */}
        {toastMessage && (
          <View style={[styles.toastWrap, { top: Math.max(insets.top + 8, 56) }]} pointerEvents="none">
            <LiquidGlassView borderRadius={radii.pill} glassEffectStyle="regular" style={styles.toastGlass}>
              <View style={styles.toastInner}>
                <Ionicons name="checkmark-circle" size={17} color={colors.green} />
                <Text style={styles.toastText}>{toastMessage}</Text>
              </View>
            </LiquidGlassView>
          </View>
        )}

        <VoiceLoggerModal
          visible={voiceModalOpen}
          onClose={() => setVoiceModalOpen(false)}
          onSaved={showToast}
          onOpenSettings={() => {
            setVoiceModalOpen(false);
            setActiveTab('settings');
          }}
        />

        {/* iOS 26 Floating Liquid Glass Rest Island + Floating Capsule Dock */}
        <View
          style={[
            styles.bottomDock,
            { paddingBottom: Math.max(insets.bottom + 4, 14) },
          ]}
          pointerEvents="box-none"
        >
          <RestTimerBanner />

          <LiquidGlassGroup spacing={10} style={styles.dockRow}>
            {/* Floating Pill Tab Bar */}
            <LiquidGlassView
              borderRadius={radii.pill}
              glassEffectStyle="regular"
              isInteractive
              style={styles.tabPillGlass}
            >
              <View style={styles.tabPillInner} onLayout={onTabBarLayout}>
                {tabItemWidth > 0 && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.slidingIndicator,
                      {
                        width: tabItemWidth,
                        transform: [{ translateX: indicatorX }],
                      },
                    ]}
                  />
                )}
                {TABS.map((t) => {
                  const focused = activeTab === t.key;
                  const showDot = t.key === 'workout' && Boolean(activeWorkout);
                  return (
                    <TouchableOpacity
                      key={t.key}
                      style={styles.tabItem}
                      activeOpacity={0.75}
                      onPress={() => {
                        if (!focused) {
                          hapticSelection(settings.hapticsEnabled);
                          setActiveTab(t.key);
                        }
                      }}
                    >
                      <View style={styles.tabIconWrap}>
                        <Ionicons
                          name={focused ? t.iconActive : t.icon}
                          size={21}
                          color={focused ? colors.blue : colors.secondaryLabel}
                        />
                        {showDot && <View style={styles.activeDot} />}
                      </View>
                      <Text style={[styles.tabLabel, focused && styles.tabLabelFocused]}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </LiquidGlassView>

            {/* Detached Circular Liquid Glass Voice FAB */}
            <ScalePressable onPress={openVoice} scaleTo={0.92}>
              <LiquidGlassView
                borderRadius={29}
                glassEffectStyle="regular"
                tintColor="rgba(0, 122, 255, 0.14)"
                isInteractive
                style={styles.voiceFabGlass}
              >
                <View style={styles.voiceFabInner}>
                  <Ionicons name="mic" size={23} color={colors.blue} />
                </View>
              </LiquidGlassView>
            </ScalePressable>
          </LiquidGlassGroup>
        </View>
      </SafeAreaView>
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  safeRoot: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  screenHost: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 60,
  },
  toastGlass: {
    maxWidth: '94%',
  },
  toastInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  toastText: {
    color: colors.label,
    fontSize: 13,
    fontWeight: '600',
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tabPillGlass: {
    flex: 1,
    height: 60,
  },
  tabPillInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: TAB_BAR_PADDING,
    position: 'relative',
  },
  slidingIndicator: {
    position: 'absolute',
    left: TAB_BAR_PADDING,
    top: TAB_BAR_PADDING,
    bottom: TAB_BAR_PADDING,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0, 122, 255, 0.11)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 122, 255, 0.14)',
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabIconWrap: {
    position: 'relative',
  },
  activeDot: {
    position: 'absolute',
    top: -1,
    right: -6,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  tabLabelFocused: {
    color: colors.blue,
    fontWeight: '700',
  },
  voiceFabGlass: {
    width: 58,
    height: 58,
  },
  voiceFabInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
