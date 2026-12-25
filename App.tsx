import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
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
import { hapticSelection } from './src/services/nativeServices';
import { TabKey } from './src/types/models';
import { colors } from './src/theme/appleTheme';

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

const MainShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const { activeWorkout, settings } = useApp();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const openVoice = () => setVoiceModalOpen(true);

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
    <SafeAreaView style={styles.safeRoot} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.screenHost}>{renderScreen()}</View>

      {toastMessage && (
        <View style={styles.toastWrap} pointerEvents="none">
          <View style={styles.toastPill}>
            <Ionicons name="checkmark-circle" size={16} color={colors.green} />
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      )}

      <VoiceLoggerModal
        visible={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        onSaved={showToast}
      />

      {/* Bottom Floating Rest Timer + Frosted Apple Tab Bar */}
      <View style={styles.bottomDock} pointerEvents="box-none">
        <RestTimerBanner />

        <BlurView
          intensity={Platform.OS === 'ios' ? 88 : 100}
          tint="systemChromeMaterialLight"
          style={[
            styles.tabBar,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
        >
          {TABS.map((t) => {
            const focused = activeTab === t.key;
            const showDot = t.key === 'workout' && Boolean(activeWorkout);
            return (
              <TouchableOpacity
                key={t.key}
                style={styles.tabItem}
                activeOpacity={0.7}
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
                    size={23}
                    color={focused ? colors.blue : colors.tertiaryLabel}
                  />
                  {showDot && <View style={styles.activeDot} />}
                </View>
                <Text style={[styles.tabLabel, focused && styles.tabLabelFocused]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </BlurView>
      </View>
    </SafeAreaView>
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
  safeRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  screenHost: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    top: 58,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 50,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1C1E',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingHorizontal: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.16)',
    backgroundColor: Platform.OS === 'ios' ? 'rgba(249,249,251,0.78)' : '#F9F9FB',
  },
  tabItem: {
    flex: 1,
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
    right: -5,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  tabLabelFocused: {
    color: colors.blue,
  },
});
