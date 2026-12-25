import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { colors } from '../theme/appleTheme';

/**
 * Subtle daylight sky-mist backdrop that gives floating Liquid Glass pills
 * luminous depth to refract without distracting from typography or charts.
 */
export const AmbientCanvas: React.FC = () => {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={[colors.canvasTop, colors.canvasMid, colors.canvasBottom]}
        locations={[0, 0.36, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        width="100%"
        height={320}
        viewBox="0 0 400 320"
        preserveAspectRatio="none"
        style={styles.glowLayer}
      >
        <Defs>
          <RadialGradient id="cobaltMist" cx="18%" cy="12%" rx="55%" ry="52%">
            <Stop offset="0%" stopColor="#007AFF" stopOpacity="0.11" />
            <Stop offset="65%" stopColor="#007AFF" stopOpacity="0.03" />
            <Stop offset="100%" stopColor="#007AFF" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="mintMist" cx="88%" cy="22%" rx="48%" ry="46%">
            <Stop offset="0%" stopColor="#16B364" stopOpacity="0.08" />
            <Stop offset="70%" stopColor="#30B0C7" stopOpacity="0.025" />
            <Stop offset="100%" stopColor="#16B364" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="72" cy="40" rx="220" ry="165" fill="url(#cobaltMist)" />
        <Ellipse cx="350" cy="70" rx="190" ry="145" fill="url(#mintMist)" />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  glowLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
