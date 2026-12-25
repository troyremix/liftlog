import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { colors } from '../theme/appleTheme';

/**
 * Warm Solar Editorial atmospheric backdrop — rich sunlit apricot, champagne gold,
 * and subtle rose-coral warmth so floating iOS 26 Liquid Glass refracts genuine color & depth.
 */
export const AmbientCanvas: React.FC = () => {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={[colors.canvasTop, colors.canvasMid, colors.canvasBottom]}
        locations={[0, 0.42, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Top sunlit terracotta & golden hour blooms */}
      <Svg
        width="100%"
        height={380}
        viewBox="0 0 400 380"
        preserveAspectRatio="none"
        style={styles.topGlow}
      >
        <Defs>
          <RadialGradient id="solarApricot" cx="84%" cy="14%" rx="56%" ry="50%">
            <Stop offset="0%" stopColor="#FF7A3D" stopOpacity="0.22" />
            <Stop offset="58%" stopColor="#FFB347" stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#FF7A3D" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="champagneBloom" cx="12%" cy="30%" rx="52%" ry="46%">
            <Stop offset="0%" stopColor="#F59E0B" stopOpacity="0.14" />
            <Stop offset="65%" stopColor="#FBBF24" stopOpacity="0.04" />
            <Stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="335" cy="52" rx="225" ry="185" fill="url(#solarApricot)" />
        <Ellipse cx="50" cy="115" rx="205" ry="165" fill="url(#champagneBloom)" />
      </Svg>

      {/* Bottom warm berry-coral glow behind the floating iOS 26 Liquid Glass tab bar */}
      <Svg
        width="100%"
        height={280}
        viewBox="0 0 400 280"
        preserveAspectRatio="none"
        style={styles.bottomGlow}
      >
        <Defs>
          <RadialGradient id="berryMist" cx="24%" cy="78%" rx="58%" ry="56%">
            <Stop offset="0%" stopColor="#FF4778" stopOpacity="0.15" />
            <Stop offset="60%" stopColor="#FF7A45" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#FF4778" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="amberFooter" cx="85%" cy="84%" rx="48%" ry="48%">
            <Stop offset="0%" stopColor="#F59E0B" stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="96" cy="218" rx="230" ry="155" fill="url(#berryMist)" />
        <Ellipse cx="340" cy="235" rx="190" ry="135" fill="url(#amberFooter)" />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  bottomGlow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
});
