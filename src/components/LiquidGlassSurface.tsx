import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { requireOptionalNativeModule } from 'expo';
import { colors, floatingShadow } from '../theme/appleTheme';

interface GlassModuleExports {
  GlassView: React.ComponentType<any>;
  GlassContainer: React.ComponentType<any>;
  isLiquidGlassAvailable: () => boolean;
  isGlassEffectAPIAvailable: () => boolean;
}

let cachedGlassExports: GlassModuleExports | null | undefined;

function loadGlassModule(): GlassModuleExports | null {
  if (cachedGlassExports !== undefined) return cachedGlassExports;
  if (Platform.OS !== 'ios') {
    cachedGlassExports = null;
    return null;
  }
  try {
    const nativeMod = requireOptionalNativeModule('ExpoGlassEffect');
    if (!nativeMod) {
      cachedGlassExports = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('expo-glass-effect') as GlassModuleExports;
    cachedGlassExports = pkg;
    return pkg;
  } catch {
    cachedGlassExports = null;
    return null;
  }
}

/**
 * Safely determines if genuine iOS 26+ Liquid Glass hardware rendering is active on this device.
 */
export function isNativeLiquidGlassSupported(): boolean {
  const pkg = loadGlassModule();
  if (!pkg) return false;
  try {
    const apiOk =
      typeof pkg.isGlassEffectAPIAvailable === 'function'
        ? pkg.isGlassEffectAPIAvailable()
        : true;
    const liquidOk =
      typeof pkg.isLiquidGlassAvailable === 'function' ? pkg.isLiquidGlassAvailable() : false;
    return Boolean(apiOk && liquidOk);
  } catch {
    return false;
  }
}

interface LiquidGlassViewProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  glassEffectStyle?: 'regular' | 'clear';
  tintColor?: string;
  isInteractive?: boolean;
  borderRadius?: number;
  fallbackIntensity?: number;
  elevated?: boolean;
}

/**
 * Renders genuine iOS 26 Liquid Glass (`UIGlassEffect`) when supported, and falls back
 * seamlessly to a high-clarity Apple frosted glass + specular rim highlight on older iOS / Expo Go.
 * Note: Never set `opacity: 0` on this view or its direct parent (preserves native GPU glass pipeline).
 */
export const LiquidGlassView: React.FC<LiquidGlassViewProps> = ({
  children,
  style,
  glassEffectStyle = 'regular',
  tintColor,
  isInteractive = false,
  borderRadius = 24,
  fallbackIntensity = 76,
  elevated = true,
}) => {
  const nativeReady = isNativeLiquidGlassSupported();
  const pkg = nativeReady ? loadGlassModule() : null;

  if (nativeReady && pkg?.GlassView) {
    const NativeGlass = pkg.GlassView;
    // Clamp giant pill constants (e.g. 999) so UIKit's UICornerRadius + UIGlassEffect
    // keeps clean capsule geometry, and never clip or double-shadow native UIGlassEffect.
    const safeRadius = borderRadius > 60 ? 28 : borderRadius;
    return (
      <NativeGlass
        glassEffectStyle={glassEffectStyle}
        tintColor={tintColor}
        isInteractive={isInteractive}
        colorScheme="light"
        style={[{ borderRadius: safeRadius }, style]}
      >
        {children}
      </NativeGlass>
    );
  }

  // Polished Apple frosted glass fallback with subtle specular top/outer rim
  return (
    <View
      style={[
        styles.fallbackOuter,
        { borderRadius },
        elevated && floatingShadow,
        style,
      ]}
    >
      <BlurView
        intensity={Platform.OS === 'ios' ? fallbackIntensity : 95}
        tint="systemChromeMaterialLight"
        style={[StyleSheet.absoluteFill, { borderRadius, overflow: 'hidden' }]}
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius,
            backgroundColor: tintColor
              ? tintColor
              : glassEffectStyle === 'clear'
                ? 'rgba(255,255,255,0.52)'
                : colors.surfaceGlassFallback,
            borderWidth: 1,
            borderColor: colors.surfaceGlassRim,
          },
        ]}
      />
      {children}
    </View>
  );
};

interface LiquidGlassGroupProps {
  children?: React.ReactNode;
  spacing?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Wraps sibling LiquidGlassView controls in iOS 26 `GlassContainer` so nearby glass
 * elements exhibit genuine optical coalescence / liquid merging.
 */
export const LiquidGlassGroup: React.FC<LiquidGlassGroupProps> = ({
  children,
  spacing = 12,
  style,
}) => {
  const nativeReady = isNativeLiquidGlassSupported();
  const pkg = nativeReady ? loadGlassModule() : null;

  if (nativeReady && pkg?.GlassContainer) {
    const NativeContainer = pkg.GlassContainer;
    return (
      <NativeContainer spacing={spacing} style={style}>
        {children}
      </NativeContainer>
    );
  }

  return <View style={style}>{children}</View>;
};

const styles = StyleSheet.create({
  fallbackOuter: {
    overflow: 'hidden',
    position: 'relative',
  },
});
