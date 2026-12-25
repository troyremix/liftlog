import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { hapticSelection } from '../services/nativeServices';
import { colors, radii } from '../theme/appleTheme';

export interface ChartPoint {
  label: string;
  value: number;
  sublabel?: string;
}

interface AppleLineChartProps {
  data: ChartPoint[];
  unit: string;
  accentColor?: string;
  height?: number;
  emptyText?: string;
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const midX = (p0.x + p1.x) / 2;
    d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const AppleLineChart: React.FC<AppleLineChartProps> = ({
  data,
  unit,
  accentColor = colors.blue,
  height = 200,
  emptyText = '记录 2 次以上数据后即可生成趋势曲线',
}) => {
  const [width, setWidth] = useState(300);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const onLayout = (e: LayoutChangeEvent) => {
    const nextW = Math.floor(e.nativeEvent.layout.width);
    if (nextW > 0 && nextW !== width) setWidth(nextW);
  };

  const activeIdx = selectedIdx !== null && selectedIdx < data.length ? selectedIdx : data.length - 1;
  const activePoint = data.length > 0 ? data[activeIdx] : null;
  const firstPoint = data.length > 0 ? data[0] : null;
  const latestPoint = data.length > 0 ? data[data.length - 1] : null;
  const delta =
    firstPoint && latestPoint && data.length >= 2
      ? Math.round((latestPoint.value - firstPoint.value) * 10) / 10
      : null;

  const padLeft = 14;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 28;
  const plotW = Math.max(40, width - padLeft - padRight);
  const plotH = Math.max(40, height - padTop - padBottom);

  const { coords, minVal, maxVal, avgVal, avgY, linePath, areaPath } = useMemo(() => {
    if (data.length === 0) {
      return {
        coords: [],
        minVal: 0,
        maxVal: 100,
        avgVal: 0,
        avgY: null as number | null,
        linePath: '',
        areaPath: '',
      };
    }
    const vals = data.map((d) => d.value);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const avg = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    const spread = rawMax - rawMin;
    const padVal = spread === 0 ? Math.max(1, rawMax * 0.08) : spread * 0.22;
    const minV = rawMin - padVal;
    const maxV = rawMax + padVal;
    const range = Math.max(0.01, maxV - minV);

    const pts = data.map((d, i) => {
      const ratioX = data.length === 1 ? 0.5 : i / (data.length - 1);
      const ratioY = (d.value - minV) / range;
      return {
        x: padLeft + ratioX * plotW,
        y: padTop + plotH - ratioY * plotH,
      };
    });

    const lp = buildSmoothPath(pts);
    const bottomY = padTop + plotH;
    const ap =
      pts.length >= 2
        ? `${lp} L ${pts[pts.length - 1].x.toFixed(1)} ${bottomY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${bottomY.toFixed(1)} Z`
        : '';

    const computedAvgY = data.length >= 3 ? padTop + plotH - ((avg - minV) / range) * plotH : null;

    return {
      coords: pts,
      minVal: rawMin,
      maxVal: rawMax,
      avgVal: avg,
      avgY: computedAvgY,
      linePath: lp,
      areaPath: ap,
    };
  }, [data, plotW, plotH]);

  if (data.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>{emptyText}</Text>
      </View>
    );
  }

  return (
    <View onLayout={onLayout}>
      {/* Editorial Hero Value Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.caption}>
            {activePoint?.sublabel || activePoint?.label}
            {activeIdx === data.length - 1 ? ' · 最新' : ''}
          </Text>
          <View style={styles.valueLine}>
            <Text style={styles.bigValue}>{activePoint?.value}</Text>
            <Text style={styles.unit}>{unit}</Text>
          </View>
        </View>
        <View style={styles.statsRight}>
          {delta !== null && (
            <View
              style={[
                styles.deltaPill,
                { backgroundColor: delta === 0 ? colors.fill : delta > 0 ? colors.blueSoft : colors.greenSoft },
              ]}
            >
              <Text
                style={[
                  styles.deltaText,
                  { color: delta === 0 ? colors.secondaryLabel : delta > 0 ? colors.blue : colors.green },
                ]}
              >
                {delta > 0 ? `↗ +${delta}` : delta < 0 ? `↘ ${delta}` : '持平'} {unit}
              </Text>
            </View>
          )}
          <Text style={styles.rangeText}>
            均值 {avgVal} · 区间 {minVal}–{maxVal}
          </Text>
        </View>
      </View>

      {/* Smooth SVG Curve with Luminous Halo & Average Guide */}
      <View style={{ height, position: 'relative' }}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={`grad_${accentColor}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={accentColor} stopOpacity="0.22" />
              <Stop offset="0.7" stopColor={accentColor} stopOpacity="0.05" />
              <Stop offset="1" stopColor={accentColor} stopOpacity="0.0" />
            </LinearGradient>
          </Defs>

          {/* Subtle horizontal guide lines */}
          {[0, 0.5, 1].map((t, i) => {
            const y = padTop + plotH * t;
            return (
              <Line
                key={i}
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={colors.separator}
                strokeWidth={1}
                strokeDasharray={t === 1 ? undefined : '2,5'}
              />
            );
          })}

          {/* Average dashed reference line */}
          {avgY !== null && (
            <Line
              x1={padLeft}
              y1={avgY}
              x2={width - padRight}
              y2={avgY}
              stroke={accentColor}
              strokeOpacity={0.3}
              strokeWidth={1.2}
              strokeDasharray="4,4"
            />
          )}

          {areaPath ? <Path d={areaPath} fill={`url(#grad_${accentColor})`} /> : null}
          {linePath ? (
            <Path
              d={linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {coords.map((pt, idx) => {
            const isActive = idx === activeIdx;
            return (
              <React.Fragment key={idx}>
                {isActive && (
                  <>
                    <Line
                      x1={pt.x}
                      y1={padTop}
                      x2={pt.x}
                      y2={padTop + plotH}
                      stroke={accentColor}
                      strokeOpacity={0.22}
                      strokeWidth={1.5}
                      strokeDasharray="3,3"
                    />
                    <Circle cx={pt.x} cy={pt.y} r={12} fill={accentColor} fillOpacity={0.14} />
                  </>
                )}
                <Circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 5.5 : 3.2}
                  fill={isActive ? accentColor : colors.surface}
                  stroke={accentColor}
                  strokeWidth={isActive ? 2.5 : 2}
                />
              </React.Fragment>
            );
          })}
        </Svg>

        {/* Tap targets over points */}
        <View style={[StyleSheet.absoluteFill, styles.touchOverlay]} pointerEvents="box-none">
          {coords.map((pt, idx) => (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.8}
              onPress={() => {
                if (idx !== activeIdx) hapticSelection(true);
                setSelectedIdx(idx);
              }}
              style={[
                styles.touchNode,
                {
                  left: Math.max(0, pt.x - 18),
                  top: 0,
                  height: height - 18,
                },
              ]}
            />
          ))}
        </View>

        {/* X-axis sparse labels */}
        <View style={styles.xLabelsRow} pointerEvents="none">
          {data.map((d, i) => {
            const show =
              data.length <= 5 ||
              i === 0 ||
              i === data.length - 1 ||
              i === Math.floor(data.length / 2);
            return (
              <Text
                key={i}
                style={[
                  styles.xLabel,
                  i === activeIdx && { color: accentColor, fontWeight: '700' },
                ]}
                numberOfLines={1}
              >
                {show ? d.label : ''}
              </Text>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  emptyBox: {
    height: 150,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    textAlign: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  caption: {
    fontSize: 12,
    color: colors.secondaryLabel,
    fontWeight: '600',
    marginBottom: 2,
  },
  valueLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  bigValue: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.label,
    letterSpacing: -1.1,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.tertiaryLabel,
  },
  statsRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  deltaPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  deltaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rangeText: {
    fontSize: 11,
    color: colors.tertiaryLabel,
    fontVariant: ['tabular-nums'],
  },
  touchOverlay: {
    flexDirection: 'row',
  },
  touchNode: {
    position: 'absolute',
    width: 36,
  },
  xLabelsRow: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  xLabel: {
    fontSize: 11,
    color: colors.tertiaryLabel,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
