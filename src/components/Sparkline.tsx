import { View } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle, Text as SvgText } from 'react-native-svg';
import { T } from '@theme/tokens';

export type SparklineProps = {
  // y-values; x is implicit by index
  points: number[];
  width?: number;
  height?: number;
  color?: string;
  // Show the trailing dot+halo
  showDot?: boolean;
  // When true, mark the high and low of the visible series with small dots
  // and a numeric label. Used by the asset detail; off in row sparklines
  // where the extra ink would clutter the small canvas.
  annotateExtremes?: boolean;
  // Formatter for annotation labels. Defaults to two-decimal toFixed.
  formatLabel?: (value: number) => string;
};

export function Sparkline({
  points,
  width = 320,
  height = 90,
  color = T.gain,
  showDot = true,
  annotateExtremes = false,
  formatLabel = (v: number) => v.toFixed(2),
}: SparklineProps) {
  if (points.length < 2) {
    return <View style={{ width, height }} />;
  }
  // Annotation labels need vertical room above/below the trace; budget the
  // extra padding only when we're actually drawing them.
  const pad = annotateExtremes ? 16 : 4;
  const step = (width - pad * 2) / (points.length - 1);
  let min = points[0];
  let max = points[0];
  let minIdx = 0;
  let maxIdx = 0;
  for (let i = 1; i < points.length; i++) {
    if (points[i] < min) { min = points[i]; minIdx = i; }
    if (points[i] > max) { max = points[i]; maxIdx = i; }
  }
  const range = max - min || 1;
  const xs = points.map((_, i) => pad + i * step);
  const ys = points.map(p => height - pad - ((p - min) / range) * (height - pad * 2));

  const lineD = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${xs[xs.length - 1]},${height} L${xs[0]},${height} Z`;
  const lastX = xs[xs.length - 1];
  const lastY = ys[ys.length - 1];

  const highX = xs[maxIdx];
  const highY = ys[maxIdx];
  const lowX = xs[minIdx];
  const lowY = ys[minIdx];
  // Clamp label x so it doesn't run off the canvas at the extremes.
  const clampLabelX = (x: number) => Math.min(Math.max(x, 24), width - 24);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="sparkfill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.18} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={areaD} fill="url(#sparkfill)" />
      <Path d={lineD} stroke={color} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
      {annotateExtremes && (
        <>
          <Circle cx={highX} cy={highY} r={2.8} fill={T.ink70} />
          <SvgText
            x={clampLabelX(highX)}
            y={Math.max(highY - 5, 9)}
            fontSize={9}
            fill={T.ink70}
            textAnchor="middle"
            fontWeight="600"
          >
            {`H ${formatLabel(max)}`}
          </SvgText>
          <Circle cx={lowX} cy={lowY} r={2.8} fill={T.ink70} />
          <SvgText
            x={clampLabelX(lowX)}
            y={Math.min(lowY + 12, height - 3)}
            fontSize={9}
            fill={T.ink70}
            textAnchor="middle"
            fontWeight="600"
          >
            {`L ${formatLabel(min)}`}
          </SvgText>
        </>
      )}
      {showDot && (
        <>
          <Circle cx={lastX} cy={lastY} r={6.5} fill={color} opacity={0.25} />
          <Circle cx={lastX} cy={lastY} r={3.5} fill={color} />
        </>
      )}
    </Svg>
  );
}
