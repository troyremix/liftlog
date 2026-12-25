import React, { useCallback, useMemo, useState } from 'react';
import {
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Tabs,
  TabSelectedEvent,
  TabSelectionRejectedEvent,
  TabsBottomAccessoryEnvironment,
} from 'react-native-screens';
import { AppProvider, useApp } from './src/store/AppContext';
import { OverviewScreen } from './src/screens/OverviewScreen';
import { WorkoutScreen } from './src/screens/WorkoutScreen';
import { BodyMetricsScreen } from './src/screens/BodyMetricsScreen';
import { ProgressVaultScreen } from './src/screens/ProgressVaultScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { RestTimerAccessory, RestTimerBanner } from './src/components/RestTimerBanner';
import { VoiceLoggerModal } from './src/components/VoiceLoggerModal';
import { AmbientCanvas } from './src/components/AmbientCanvas';
import { LiquidGlassView } from './src/components/LiquidGlassSurface';
import { hapticSelection, hapticTap } from './src/services/nativeServices';
import { TabKey } from './src/types/models';
import { colors } from './src/theme/appleTheme';

interface FallbackTabConfig {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}

const FALLBACK_TABS: FallbackTabConfig[] = [
  { key: 'overview', label: '概览', icon: 'home-outline', iconActive: 'home' },
  { key: 'workout', label: '训练', icon: 'barbell-outline', iconActive: 'barbell' },
  { key: 'body', label: '体态', icon: 'trending-up-outline', iconActive: 'trending-up' },
  { key: 'vault', label: '相册', icon: 'images-outline', iconActive: 'images' },
  { key: 'settings', label: '设置', icon: 'settings-outline', iconActive: 'settings' },
];

const IS_IOS = Platform.OS === 'ios';
const IOS_MAJOR_VERSION = IS_IOS ? parseInt(String(Platform.Version).split('.')[0], 10) : 0;
const IS_IOS_26_PLUS = IS_IOS && IOS_MAJOR_VERSION >= 26;
const IS_IOS_27_PLUS = IS_IOS && IOS_MAJOR_VERSION >= 27;

const MainShell: React.FC = () => {
  const [navState, setNavState] = useState<{
    selectedScreenKey: TabKey;
    provenance: number;
  }>({
    selectedScreenKey: 'overview',
    provenance: 0,
  });
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const insets = useSafeAreaInsets();
  const { activeWorkout, restTimer, restRemainingSeconds, settings } = useApp();

  const hasActiveRestTimer = Boolean(restTimer && restRemainingSeconds > 0);

  const workoutBadge = useMemo(() => {
    if (!activeWorkout) return undefined;
    let doneSets = 0;
    for (const ex of activeWorkout.exercises) {
      for (const s of ex.sets) {
        if (s.completed) doneSets += 1;
      }
    }
    return doneSets > 0 ? String(doneSets) : '练';
  }, [activeWorkout]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const openVoice = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    setVoiceModalOpen(true);
  }, [settings.hapticsEnabled]);

  const navigateToTab = useCallback((tab: TabKey) => {
    setNavState((prev) => ({
      selectedScreenKey: tab,
      provenance: prev.provenance,
    }));
  }, []);

  const handleTabSelected = useCallback((event: NativeSyntheticEvent<TabSelectedEvent>) => {
    const { selectedScreenKey, provenance } = event.nativeEvent;
    setNavState({
      selectedScreenKey: selectedScreenKey as TabKey,
      provenance,
    });
  }, []);

  const handleTabSelectionRejected = useCallback(
    (event: NativeSyntheticEvent<TabSelectionRejectedEvent>) => {
      const { selectedScreenKey, provenance } = event.nativeEvent;
      setNavState({
        selectedScreenKey: selectedScreenKey as TabKey,
        provenance,
      });
    },
    []
  );

  const renderBottomAccessory = useCallback(
    (environment: TabsBottomAccessoryEnvironment) => (
      <RestTimerAccessory environment={environment} />
    ),
    []
  );

  const renderFallbackScreen = () => {
    switch (navState.selectedScreenKey) {
      case 'overview':
        return <OverviewScreen onNavigateTab={navigateToTab} onOpenVoice={openVoice} />;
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
      <StatusBar style="dark" verticalBarBehaviorIOS="automatic" />
      {/* Single shared pearl-sky daylight backdrop refracted by Apple's native Liquid Glass UITabBar */}
      <AmbientCanvas />

      {IS_IOS ? (
        /**
         * 100% Genuine Apple UIKit `UITabBarController` via react-native-screens Fabric:
         * - Authentic iOS 26/27 floating Liquid Glass tab bar with real finger press-and-drag sliding lens
         * - Adapts natively to iPhone Duo vertical side rail & iPad mini 8 regular size-class bar/sidebar
         * - Native SF Symbols & native iOS 26+ `UITabAccessory` for active rest countdown
         */
        <Tabs.Host
          navStateRequest={{
            selectedScreenKey: navState.selectedScreenKey,
            baseProvenance: navState.provenance,
          }}
          colorScheme="light"
          nativeContainerStyle={{ backgroundColor: 'transparent' }}
          onTabSelected={handleTabSelected}
          onTabSelectionRejected={handleTabSelectionRejected}
          ios={{
            tabBarTintColor: colors.flame,
            tabBarControllerMode: 'automatic',
            ...(IS_IOS_27_PLUS ? { tabBarSidebarPreferredPlacement: 'automatic' as const } : {}),
            tabBarMinimizeBehavior: 'never',
            bottomAccessory: hasActiveRestTimer ? renderBottomAccessory : undefined,
            bottomAccessoryHidden: !hasActiveRestTimer,
          }}
        >
          <Tabs.Screen
            screenKey="overview"
            title="概览"
            animation="none"
            orientation="inherit"
            style={styles.nativeTabScreen}
            ios={{
              icon: { type: 'sfSymbol', name: 'house' },
              selectedIcon: { type: 'sfSymbol', name: 'house.fill' },
            }}
          >
            <SafeAreaView style={styles.safeTop} edges={['top', 'left', 'right']}>
              <OverviewScreen onNavigateTab={navigateToTab} onOpenVoice={openVoice} />
            </SafeAreaView>
          </Tabs.Screen>

          <Tabs.Screen
            screenKey="workout"
            title="训练"
            badgeValue={workoutBadge}
            animation="none"
            orientation="inherit"
            style={styles.nativeTabScreen}
            ios={{
              icon: { type: 'sfSymbol', name: 'dumbbell' },
              selectedIcon: { type: 'sfSymbol', name: 'dumbbell.fill' },
            }}
          >
            <SafeAreaView style={styles.safeTop} edges={['top', 'left', 'right']}>
              <WorkoutScreen onOpenVoice={openVoice} />
            </SafeAreaView>
          </Tabs.Screen>

          <Tabs.Screen
            screenKey="body"
            title="体态"
            animation="none"
            orientation="inherit"
            style={styles.nativeTabScreen}
            ios={{
              icon: { type: 'sfSymbol', name: 'chart.line.uptrend.xyaxis' },
              selectedIcon: { type: 'sfSymbol', name: 'chart.line.uptrend.xyaxis' },
            }}
          >
            <SafeAreaView style={styles.safeTop} edges={['top', 'left', 'right']}>
              <BodyMetricsScreen onOpenVoice={openVoice} />
            </SafeAreaView>
          </Tabs.Screen>

          <Tabs.Screen
            screenKey="vault"
            title="相册"
            animation="none"
            orientation="inherit"
            style={styles.nativeTabScreen}
            ios={{
              icon: { type: 'sfSymbol', name: 'photo.stack' },
              selectedIcon: { type: 'sfSymbol', name: 'photo.stack.fill' },
            }}
          >
            <SafeAreaView style={styles.safeTop} edges={['top', 'left', 'right']}>
              <ProgressVaultScreen />
            </SafeAreaView>
          </Tabs.Screen>

          <Tabs.Screen
            screenKey="settings"
            title="设置"
            animation="none"
            orientation="inherit"
            style={styles.nativeTabScreen}
            ios={{
              icon: { type: 'sfSymbol', name: 'gearshape' },
              selectedIcon: { type: 'sfSymbol', name: 'gearshape.fill' },
            }}
          >
            <SafeAreaView style={styles.safeTop} edges={['top', 'left', 'right']}>
              <SettingsScreen />
            </SafeAreaView>
          </Tabs.Screen>
        </Tabs.Host>
      ) : (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
          <View style={styles.screenHost}>{renderFallbackScreen()}</View>
          <View
            style={[
              styles.fallbackBottomDock,
              { paddingBottom: Math.max(insets.bottom + 6, 12) },
            ]}
            pointerEvents="box-none"
          >
            <RestTimerBanner />
            <View style={styles.fallbackTabBar}>
              {FALLBACK_TABS.map((t) => {
                const focused = navState.selectedScreenKey === t.key;
                return (
                  <Pressable
                    key={t.key}
                    style={styles.fallbackTabItem}
                    onPress={() => {
                      if (!focused) {
                        hapticSelection(settings.hapticsEnabled);
                        navigateToTab(t.key);
                      }
                    }}
                  >
                    <Ionicons
                      name={focused ? t.iconActive : t.icon}
                      size={21}
                      color={focused ? colors.blue : colors.secondaryLabel}
                    />
                    <Text
                      style={[
                        styles.fallbackTabLabel,
                        focused && styles.fallbackTabLabelFocused,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </SafeAreaView>
      )}

      {/* Fallback floating Rest Timer banner for iOS < 26 where UITabAccessory does not exist */}
      {IS_IOS && !IS_IOS_26_PLUS && hasActiveRestTimer && (
        <View
          style={[
            styles.legacyIosRestWrap,
            { bottom: Math.max(insets.bottom + 62, 76) },
          ]}
          pointerEvents="box-none"
        >
          <RestTimerBanner />
        </View>
      )}

      {/* Non-interactive Liquid Glass Confirmation Toast (respects Duo side rail insets) */}
      {toastMessage && (
        <View
          style={[
            styles.toastWrap,
            {
              top: Math.max(insets.top + 8, 22),
              left: Math.max(insets.left + 16, 16),
              right: Math.max(insets.right + 16, 16),
            },
          ]}
          pointerEvents="none"
        >
          <LiquidGlassView
            borderRadius={22}
            glassEffectStyle="regular"
            isInteractive={false}
            style={styles.toastGlass}
          >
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
          navigateToTab('settings');
        }}
      />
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
  nativeTabScreen: {
    backgroundColor: 'transparent',
  },
  safeTop: {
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
  legacyIosRestWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 40,
  },
  fallbackBottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
  },
  fallbackTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    paddingHorizontal: 6,
  },
  fallbackTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  fallbackTabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.secondaryLabel,
  },
  fallbackTabLabelFocused: {
    color: colors.blue,
    fontWeight: '700',
  },
});
