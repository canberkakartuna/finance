import { useMemo, useState } from 'react';
import { ScrollView, View, Text, Pressable, Alert, Share } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import {
  Label,
  Num,
  Sparkline,
  VerboseExplanation,
  GlossaryLink,
} from '@components';
import { openMetricSheet } from '@components/MetricSheet';
import { useWatchlistRow } from '@stores/watchlist';
import { usePortfolio } from '@stores/portfolio';
import { recommendationLabel, recommendationTone, computeScoreHistory } from '@services/signal';
import { computeIndicators, type Indicator, type Verdict } from '@services/indicators';

// Asset detail screen — opens the BUY/HOLD/SELL signal for a single watched
// asset and breaks down the indicator vote that produced it. Each indicator
// row is tappable: a short tap opens the Metric Sheet with the value and the
// glossary definition; the title doubles as a glossary link to the full
// term page. The page is the heart of the learning loop.

type Timeframe = '1m' | '3m' | '6m' | '1y';
const TIMEFRAMES: readonly Timeframe[] = ['1m', '3m', '6m', '1y'] as const;
// Trading-day windows. 22 ≈ 1 calendar month, 252 ≈ 1 year.
const TIMEFRAME_DAYS: Record<Timeframe, number> = { '1m': 22, '3m': 66, '6m': 132, '1y': 252 };

const VERDICT_LABEL: Record<Verdict, string> = {
  bullish: 'Bullish',
  bearish: 'Bearish',
  neutral: 'Neutral',
};

export default function AssetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const row = useWatchlistRow(id);
  const unwatch = usePortfolio(s => s.unwatch);

  if (!row) {
    return (
      <View style={{ flex: 1, backgroundColor: T.paper, padding: 22, paddingTop: insets.top + 22 }}>
        <Pressable onPress={() => router.back()} style={{ marginBottom: 18 }} hitSlop={8}>
          <Feather name="chevron-left" size={22} color={T.ink} />
        </Pressable>
        <Text style={{ fontFamily: fontFamily.serif, fontSize: 22, color: T.ink }}>
          Asset not found
        </Text>
        <Text style={{ fontFamily: fontFamily.sans, fontSize: 13, color: T.ink50, marginTop: 8 }}>
          Nothing on the watchlist matches "{id}".
        </Text>
      </View>
    );
  }

  const { asset, latestPrice, todayChangePct, signal, indicators, closes } = row;
  const tone = recommendationTone(signal.recommendation);
  const toneColor = tone === 'gain' ? T.gain : tone === 'loss' ? T.loss : T.ink;

  const [timeframe, setTimeframe] = useState<Timeframe>('6m');
  const sparkPoints = useMemo(
    () => closes.slice(-TIMEFRAME_DAYS[timeframe]),
    [closes, timeframe],
  );
  // Yesterday's verdicts come from feeding the indicator engine the close
  // series with the most recent point chopped off — no extra storage, the
  // history we already have is enough.
  const scoreHistory = useMemo(() => computeScoreHistory(closes, 90), [closes]);
  const indicatorChanges = useMemo(() => {
    if (closes.length < 2) return [] as IndicatorChange[];
    const prev = computeIndicators(closes.slice(0, -1));
    const prevById = new Map(prev.map(p => [p.id, p]));
    const out: IndicatorChange[] = [];
    for (const cur of indicators) {
      const before = prevById.get(cur.id);
      if (!before) continue;
      // Skip indicators that aren't ready yet (still loading more history).
      if (cur.value == null && before.value == null) continue;
      if (before.verdict === cur.verdict) continue;
      out.push({ id: cur.id, name: cur.name, from: before.verdict, to: cur.verdict, fromReady: before.value != null, toReady: cur.value != null });
    }
    return out;
  }, [closes, indicators]);

  const onShare = async () => {
    const message = buildShareMessage(row);
    try {
      await Share.share({
        message,
        // iOS surfaces `url` separately from `message`; on Android the URL
        // gets concatenated into the message anyway, so the spelled-out
        // link in the message body is the safe fallback.
        url: `finance://asset/${asset.id}`,
        title: `${asset.symbol} · ${asset.name}`,
      });
    } catch {
      // User-cancelled shares throw on iOS; non-fatal.
    }
  };

  const onUnwatch = () => {
    Alert.alert(
      `Stop watching ${asset.symbol}?`,
      'Removes the asset and its cached prices from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop watching',
          style: 'destructive',
          onPress: async () => {
            await unwatch(asset.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.paper }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingTop: 10,
          paddingBottom: 6,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
          hitSlop={8}
        >
          <Feather name="chevron-left" size={22} color={T.ink} />
        </Pressable>
        <Text
          style={{
            flex: 1,
            textAlign: 'center',
            fontFamily: fontFamily.sansSemibold,
            fontSize: 13,
            color: T.ink50,
          }}
        >
          {asset.asset_class}
        </Text>
        <Pressable
          onPress={onShare}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
          hitSlop={8}
          accessibilityLabel="Share asset summary"
        >
          <Feather name="share" size={18} color={T.ink70} />
        </Pressable>
        <Pressable
          onPress={onUnwatch}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
          hitSlop={8}
          accessibilityLabel="Stop watching asset"
        >
          <Feather name="more-horizontal" size={20} color={T.ink50} />
        </Pressable>
      </View>

      {/* Title block */}
      <View style={{ paddingHorizontal: 22, paddingTop: 8 }}>
        <Text
          style={{
            fontFamily: fontFamily.serif,
            fontSize: 32,
            fontWeight: '500',
            letterSpacing: -0.6,
            color: T.ink,
            lineHeight: 36,
          }}
        >
          {asset.symbol}
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.serifItalic,
            fontStyle: 'italic',
            fontSize: 15,
            color: T.ink70,
            marginTop: 4,
          }}
        >
          {asset.name}
        </Text>
      </View>

      {/* Price + delta */}
      <View style={{ paddingHorizontal: 22, marginTop: 14, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Num size={28} weight={600}>
          {latestPrice != null ? latestPrice.toFixed(2) : '—'}
        </Num>
        <Text
          style={{
            fontFamily: fontFamily.sansSemibold,
            fontSize: 12,
            color: T.ink50,
            letterSpacing: 0.6,
            textTransform: 'uppercase',
          }}
        >
          {asset.native_currency}
        </Text>
        {todayChangePct != null && (
          <Num size={14} weight={600} color={todayChangePct >= 0 ? T.gain : T.loss}>
            {todayChangePct >= 0 ? '+' : ''}
            {(todayChangePct * 100).toFixed(2)}%
          </Num>
        )}
      </View>

      {/* Sparkline */}
      {closes.length >= 2 && (
        <View style={{ paddingHorizontal: 22, marginTop: 14 }}>
          <Sparkline
            points={sparkPoints}
            width={320}
            height={108}
            color={todayChangePct != null && todayChangePct < 0 ? T.loss : T.gain}
            annotateExtremes
          />
          <TimeframeTabs value={timeframe} onChange={setTimeframe} />
        </View>
      )}

      {/* What changed since yesterday */}
      {indicatorChanges.length > 0 && (
        <View style={{ paddingHorizontal: 22, marginTop: 18 }}>
          <ChangedSinceYesterday changes={indicatorChanges} />
        </View>
      )}

      {/* Score history (90 days) */}
      {scoreHistory.some(Number.isFinite) && (
        <View style={{ paddingHorizontal: 22, marginTop: 18 }}>
          <ScoreHistoryChart scores={scoreHistory} />
        </View>
      )}

      {/* Verdict block */}
      <View style={{ paddingHorizontal: 22, marginTop: 18 }}>
        <View
          style={{
            backgroundColor: toneColor,
            paddingHorizontal: 18,
            paddingVertical: 18,
          }}
        >
          <Text
            style={{
              fontFamily: fontFamily.sansSemibold,
              fontSize: 10,
              letterSpacing: 1.4,
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.78)',
            }}
          >
            Composite signal · score {signal.score >= 0 ? '+' : ''}{signal.score}
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.serif,
              fontSize: 32,
              fontWeight: '500',
              letterSpacing: -0.5,
              color: '#fff',
              marginTop: 4,
            }}
          >
            {recommendationLabel(signal.recommendation)}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              gap: 14,
              marginTop: 10,
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.25)',
              borderStyle: 'dashed',
            }}
          >
            <VoteCount label="Bullish" count={signal.bullishCount} />
            <VoteCount label="Neutral" count={signal.neutralCount} />
            <VoteCount label="Bearish" count={signal.bearishCount} />
          </View>
          <Text
            style={{
              fontFamily: fontFamily.serifItalic,
              fontStyle: 'italic',
              fontSize: 13,
              lineHeight: 19,
              color: 'rgba(255,255,255,0.92)',
              marginTop: 10,
            }}
          >
            Decision support, not advice. The score is a weighted vote across the indicators
            below — not a forecast.
          </Text>
        </View>
      </View>

      {/* Indicator table */}
      <View style={{ paddingHorizontal: 22, marginTop: 22 }}>
        <Label>Indicators</Label>
      </View>
      <View style={{ paddingHorizontal: 22, marginTop: 8 }}>
        <View
          style={{
            backgroundColor: T.card,
            borderWidth: 1,
            borderColor: T.border,
          }}
        >
          {indicators.map((ind, i) => (
            <IndicatorRow
              key={ind.id}
              indicator={ind}
              last={i === indicators.length - 1}
            />
          ))}
        </View>
        <VerboseExplanation>
          Each indicator votes <Text style={{ color: T.gain }}>bullish</Text>, neutral, or{' '}
          <Text style={{ color: T.loss }}>bearish</Text>. Their votes are weighted and summed
          to produce the score above. Tap any indicator name to read its definition — that's
          how you build the intuition for what the number actually means.
        </VerboseExplanation>
      </View>

      {/* Footnote */}
      <View style={{ paddingHorizontal: 22, marginTop: 22 }}>
        <Text
          style={{
            fontFamily: fontFamily.serifItalic,
            fontStyle: 'italic',
            fontSize: 12,
            color: T.ink50,
            lineHeight: 17,
          }}
        >
          Need a refresher on the basics?{' '}
          <GlossaryLink termId="momentum">Momentum</GlossaryLink>,{' '}
          <GlossaryLink termId="volatility">volatility</GlossaryLink>, and{' '}
          <GlossaryLink termId="bollinger-bands">Bollinger bands</GlossaryLink> all sit one
          tap away in the glossary.
        </Text>
      </View>
    </ScrollView>
  );
}

type IndicatorChange = {
  id: string;
  name: string;
  from: Verdict;
  to: Verdict;
  fromReady: boolean;
  toReady: boolean;
};

function TimeframeTabs({
  value,
  onChange,
}: {
  value: Timeframe;
  onChange: (next: Timeframe) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 14,
        marginTop: 10,
      }}
    >
      {TIMEFRAMES.map(tf => {
        const selected = tf === value;
        return (
          <Pressable
            key={tf}
            onPress={() => onChange(tf)}
            hitSlop={6}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text
              style={{
                fontFamily: selected ? fontFamily.sansBold : fontFamily.sansSemibold,
                fontSize: 11,
                letterSpacing: 1,
                textTransform: 'uppercase',
                color: selected ? T.ink : T.ink50,
                textDecorationLine: selected ? 'underline' : 'none',
                textDecorationColor: T.accent,
              }}
            >
              {tf}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ChangedSinceYesterday({ changes }: { changes: IndicatorChange[] }) {
  return (
    <View
      style={{
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: T.border,
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Feather name="rotate-ccw" size={12} color={T.ink70} />
        <Text
          style={{
            fontFamily: fontFamily.sansBold,
            fontSize: 10,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            color: T.ink70,
          }}
        >
          Changed since yesterday
        </Text>
      </View>
      <View style={{ marginTop: 8, gap: 6 }}>
        {changes.map(c => (
          <ChangeLine key={c.id} change={c} />
        ))}
      </View>
    </View>
  );
}

function ChangeLine({ change }: { change: IndicatorChange }) {
  const color = (v: Verdict) => (v === 'bullish' ? T.gain : v === 'bearish' ? T.loss : T.ink50);
  // If the indicator wasn't ready yesterday (not enough history), say so —
  // a transition like "—  →  bullish" is more honest than calling it a flip.
  const fromLabel = change.fromReady ? VERDICT_LABEL[change.from] : 'Not ready';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
      <Text
        style={{
          flex: 1,
          fontFamily: fontFamily.sansSemibold,
          fontSize: 12,
          color: T.ink,
        }}
        numberOfLines={1}
      >
        {change.name}
      </Text>
      <Text
        style={{
          fontFamily: fontFamily.mono,
          fontSize: 11,
          color: change.fromReady ? color(change.from) : T.ink30,
        }}
      >
        {fromLabel}
      </Text>
      <Text style={{ fontFamily: fontFamily.mono, fontSize: 11, color: T.ink30, marginHorizontal: 4 }}>
        →
      </Text>
      <Text
        style={{
          fontFamily: fontFamily.monoBold,
          fontSize: 11,
          color: color(change.to),
        }}
      >
        {VERDICT_LABEL[change.to]}
      </Text>
    </View>
  );
}

function buildShareMessage(row: NonNullable<ReturnType<typeof useWatchlistRow>>): string {
  const { asset, latestPrice, todayChangePct, signal, indicators } = row;
  const verdict = recommendationLabel(signal.recommendation).toUpperCase();
  const scoreStr = `${signal.score >= 0 ? '+' : ''}${signal.score}`;
  const priceLine =
    latestPrice != null
      ? `${latestPrice.toFixed(2)} ${asset.native_currency}` +
        (todayChangePct != null
          ? ` (${todayChangePct >= 0 ? '+' : ''}${(todayChangePct * 100).toFixed(2)}% today)`
          : '')
      : '—';
  // Skip indicators that aren't ready and the volatility risk gauge — share
  // copy should be the directional vote, not the warm-up state.
  const indicatorLines = indicators
    .filter(i => i.value != null && i.id !== 'vol-30')
    .map(i => `• ${i.name}: ${i.display} (${capitalize(i.verdict)})`);
  return [
    `${asset.symbol} · ${asset.name}`,
    `${verdict} (${scoreStr})`,
    priceLine,
    '',
    ...indicatorLines,
    '',
    `finance://asset/${asset.id}`,
  ].join('\n');
}

function capitalize(s: string): string {
  return s.length === 0 ? s : s[0].toUpperCase() + s.slice(1);
}

function ScoreHistoryChart({ scores }: { scores: number[] }) {
  // Fixed -100..+100 y-axis so the user reads "above zero = bullish lean"
  // without having to recalibrate per asset. We draw threshold lines at the
  // same boundaries computeSignal uses (±15 = BUY/SELL, ±40 = STRONG).
  const width = 320;
  const height = 84;
  const padX = 4;
  const padY = 8;
  const Y_MIN = -100;
  const Y_MAX = 100;
  const yFor = (v: number) =>
    height - padY - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * (height - padY * 2);
  const finite = scores.filter(Number.isFinite);
  if (finite.length < 2) return null;
  // Right-align the trace so a partial series (e.g. asset only has 30 days
  // of history) reads as "recent", not "stretched".
  const start = scores.findIndex(Number.isFinite);
  const visible = scores.slice(start);
  const step = (width - padX * 2) / Math.max(1, visible.length - 1);
  const points = visible.map((v, i) => ({
    x: padX + i * step,
    y: Number.isFinite(v) ? yFor(v) : null,
  }));

  // Build segmented paths so a NaN gap (rare, but possible if early days
  // had insufficient history) doesn't draw a stray line back to zero.
  const segments: string[] = [];
  let current: string[] = [];
  for (const p of points) {
    if (p.y == null) {
      if (current.length > 1) segments.push(current.join(' '));
      current = [];
      continue;
    }
    current.push(`${current.length === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  if (current.length > 1) segments.push(current.join(' '));

  const last = points[points.length - 1];
  const lastValue = visible[visible.length - 1];
  const lastFiniteValue = Number.isFinite(lastValue)
    ? lastValue
    : finite[finite.length - 1];
  const tone =
    lastFiniteValue > 15 ? T.gain : lastFiniteValue < -15 ? T.loss : T.ink70;

  return (
    <View
      style={{
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: T.border,
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text
          style={{
            fontFamily: fontFamily.sansBold,
            fontSize: 10,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            color: T.ink70,
          }}
        >
          Score history · 90d
        </Text>
        <View style={{ flex: 1 }} />
        <Text style={{ fontFamily: fontFamily.mono, fontSize: 11, color: tone }}>
          {Number.isFinite(lastFiniteValue) ? `${lastFiniteValue >= 0 ? '+' : ''}${Math.round(lastFiniteValue)}` : '—'}
        </Text>
      </View>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ marginTop: 6 }}>
        {/* Threshold bands */}
        <Line x1={padX} y1={yFor(40)} x2={width - padX} y2={yFor(40)} stroke={T.gain} strokeOpacity={0.18} strokeWidth={1} strokeDasharray="3,3" />
        <Line x1={padX} y1={yFor(15)} x2={width - padX} y2={yFor(15)} stroke={T.gain} strokeOpacity={0.28} strokeWidth={1} strokeDasharray="2,3" />
        <Line x1={padX} y1={yFor(0)} x2={width - padX} y2={yFor(0)} stroke={T.ink50} strokeOpacity={0.5} strokeWidth={1} />
        <Line x1={padX} y1={yFor(-15)} x2={width - padX} y2={yFor(-15)} stroke={T.loss} strokeOpacity={0.28} strokeWidth={1} strokeDasharray="2,3" />
        <Line x1={padX} y1={yFor(-40)} x2={width - padX} y2={yFor(-40)} stroke={T.loss} strokeOpacity={0.18} strokeWidth={1} strokeDasharray="3,3" />
        {segments.map((d, i) => (
          <Path key={i} d={d} stroke={T.ink} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
        ))}
        {/* y-axis tick labels, monochrome */}
        <SvgText x={width - padX - 1} y={yFor(40) - 2} fontSize={8} fill={T.ink50} textAnchor="end">
          +40
        </SvgText>
        <SvgText x={width - padX - 1} y={yFor(-40) + 9} fontSize={8} fill={T.ink50} textAnchor="end">
          −40
        </SvgText>
      </Svg>
      <Text
        style={{
          fontFamily: fontFamily.serifItalic,
          fontStyle: 'italic',
          fontSize: 11,
          color: T.ink50,
          marginTop: 6,
          lineHeight: 15,
        }}
      >
        {last?.y != null
          ? 'Above 0 leans bullish, below 0 leans bearish; ±15 marks the BUY / SELL line.'
          : 'Building history…'}
      </Text>
    </View>
  );
}

function VoteCount({ label, count }: { label: string; count: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
      <Text
        style={{
          fontFamily: fontFamily.mono,
          fontSize: 14,
          fontWeight: '600',
          color: '#fff',
        }}
      >
        {count}
      </Text>
      <Text
        style={{
          fontFamily: fontFamily.sansSemibold,
          fontSize: 10,
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.75)',
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function IndicatorRow({ indicator, last }: { indicator: Indicator; last: boolean }) {
  const verdictColor: Record<Verdict, string> = {
    bullish: T.gain,
    bearish: T.loss,
    neutral: T.ink50,
  };
  const dotColor = indicator.value == null ? T.ink30 : verdictColor[indicator.verdict];
  const finiteHistory = indicator.history?.filter(Number.isFinite) ?? [];

  return (
    <Pressable
      onPress={() =>
        openMetricSheet({
          termId: indicator.termId,
          context: {
            title: indicator.name,
            breakdown: [
              { label: 'Reading', value: indicator.display },
              { label: 'Verdict', value: indicator.verdict },
              ...(indicator.context ?? []),
            ],
            footnote: indicator.rationale,
          },
        })
      }
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: T.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: dotColor,
        }}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            fontFamily: fontFamily.sansSemibold,
            fontSize: 13,
            color: T.ink,
          }}
        >
          {indicator.name}
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.serifItalic,
            fontStyle: 'italic',
            fontSize: 12,
            color: T.ink70,
            marginTop: 2,
            lineHeight: 16,
          }}
        >
          {indicator.rationale}
        </Text>
      </View>
      {finiteHistory.length >= 5 && (
        <View style={{ width: 56, height: 22 }}>
          <Sparkline
            points={finiteHistory}
            width={56}
            height={22}
            color={dotColor}
            showDot={false}
          />
        </View>
      )}
      <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
        <Num size={14} weight={600} color={dotColor}>
          {indicator.display}
        </Num>
        <Text
          style={{
            fontFamily: fontFamily.sansSemibold,
            fontSize: 9,
            letterSpacing: 0.8,
            textTransform: 'uppercase',
            color: dotColor,
            marginTop: 2,
          }}
        >
          {indicator.verdict}
        </Text>
      </View>
    </Pressable>
  );
}
