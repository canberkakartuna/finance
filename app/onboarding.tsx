import { useState } from 'react';
import { View, Text, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Text as SvgText, G, Defs, Pattern } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import { VerboseExplanation } from '@components';
import { useSettings } from '@stores/settings';

type Lesson = {
  tag: string;
  title: string;
  body: string;
  verbose: string;
  illustration: 'portfolio' | 'pie' | 'arrow' | 'shield';
};

const LESSONS: Lesson[] = [
  {
    tag: 'Lesson 1 of 4',
    title: 'A watchlist that watches back.',
    body: 'Add a stock, crypto, or metal you want to follow. Finance pulls its daily prices and runs a panel of indicators so you always know whether the setup is leaning bullish, bearish, or neither.',
    verbose:
      "This isn't a portfolio tracker — Finance doesn't know what you own. It's a research and learning tool: you tell it what to investigate, it does the investigating.",
    illustration: 'portfolio',
  },
  {
    tag: 'Lesson 2 of 4',
    title: 'Indicators are the language traders speak.',
    body: 'RSI, MACD, moving averages, Bollinger bands — each is a different way of asking "is this stretched?" or "is the trend in force?" None tells the full story alone; together they triangulate.',
    verbose:
      'Every indicator pill in Finance is tappable. Tap to see its current reading and how it was calculated. Tap again to read the full glossary entry. You learn the vocabulary by using it.',
    illustration: 'pie',
  },
  {
    tag: 'Lesson 3 of 4',
    title: 'The Buy / Hold / Sell signal is a vote, not a forecast.',
    body: "Each indicator votes bullish, neutral, or bearish. Finance weights and sums those votes into a single Buy / Hold / Sell with a score from −100 to +100. You can see exactly which indicators dominated.",
    verbose:
      "The score is decision support, not advice. The math is open: tap any indicator to see its reading, weight, and reasoning. If you disagree with one, you can see exactly how much it shifted the verdict.",
    illustration: 'arrow',
  },
  {
    tag: 'Lesson 4 of 4',
    title: "Treat it as a learning loop.",
    body: 'Add an asset, read the verdict, tap the indicators you don\'t recognise, learn the term, watch it move next week. The glossary is the textbook; the watchlist is the lab.',
    verbose:
      "Nothing here predicts the future. The aim is to build the intuition that lets you make better-informed calls — yours, with full visibility into the logic, not a black-box recommendation.",
    illustration: 'shield',
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const completeOnboarding = useSettings(s => s.completeOnboarding);
  const [step, setStep] = useState(0);
  const lesson = LESSONS[step];
  const { width } = useWindowDimensions();
  const illoSize = Math.min(width - 88, 260);

  const finish = async () => {
    await completeOnboarding();
    router.back();
  };

  const next = () => {
    if (step < LESSONS.length - 1) setStep(step + 1);
    else finish();
  };

  const prev = () => {
    if (step > 0) setStep(step - 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.paper, paddingTop: insets.top + 8, paddingHorizontal: 22, paddingBottom: insets.bottom + 22 }}>
      {/* Skip */}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Pressable onPress={finish}>
          <Text style={{ fontFamily: fontFamily.sansSemibold, fontSize: 13, color: T.ink50 }}>
            Skip
          </Text>
        </Pressable>
      </View>

      {/* Progress */}
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }}>
        {LESSONS.map((_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 3,
              backgroundColor: i <= step ? T.accent : T.ink10,
            }}
          />
        ))}
      </View>

      {/* Illustration */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 18 }}>
        {lesson.illustration === 'pie' && <DiversifySvg size={illoSize} />}
        {lesson.illustration === 'portfolio' && <PortfolioSvg size={illoSize} />}
        {lesson.illustration === 'arrow' && <ReturnSvg size={illoSize} />}
        {lesson.illustration === 'shield' && <RiskSvg size={illoSize} />}
      </View>

      {/* Copy */}
      <View>
        <Text
          style={{
            fontFamily: fontFamily.sansSemibold,
            fontSize: 11,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: T.accent,
          }}
        >
          {lesson.tag}
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.serif,
            fontSize: 30,
            fontWeight: '500',
            lineHeight: 34,
            letterSpacing: -0.6,
            color: T.ink,
            marginTop: 8,
          }}
        >
          {lesson.title}
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.serifItalic,
            fontStyle: 'italic',
            fontSize: 16,
            lineHeight: 24,
            color: T.ink70,
            marginTop: 12,
          }}
        >
          {lesson.body}
        </Text>
        <VerboseExplanation>{lesson.verbose}</VerboseExplanation>
      </View>

      {/* Nav buttons */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 }}>
        <Pressable
          onPress={prev}
          disabled={step === 0}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderWidth: 1,
            borderColor: T.border,
            backgroundColor: T.card,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: step === 0 ? 0.4 : pressed ? 0.7 : 1,
          })}
        >
          <Feather name="chevron-left" size={22} color={T.ink} />
        </Pressable>
        <Pressable
          onPress={next}
          style={({ pressed }) => ({
            flex: 1,
            height: 52,
            backgroundColor: T.accent,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text style={{ fontFamily: fontFamily.sansBold, fontSize: 15, color: '#fff', letterSpacing: 0.3 }}>
            {step === LESSONS.length - 1 ? 'Start using Finance →' : 'Continue →'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function DiversifySvg({ size }: { size: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.37;
  const slice = (from: number, to: number, fill: string, label: string) => {
    const p = (deg: number): [number, number] => [
      cx + r * Math.cos((deg * Math.PI) / 180),
      cy + r * Math.sin((deg * Math.PI) / 180),
    ];
    const [sx, sy] = p(from);
    const [ex, ey] = p(to);
    const large = (to - from) % 360 > 180 ? 1 : 0;
    const d = `M ${cx} ${cy} L ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey} Z`;
    const mid = (from + to) / 2;
    const [tx, ty] = [
      cx + (r - 22) * Math.cos((mid * Math.PI) / 180),
      cy + (r - 22) * Math.sin((mid * Math.PI) / 180),
    ];
    const isDark = fill === T.ink || fill === T.accent || fill === T.gain;
    return (
      <G key={`${from}-${to}`}>
        <Path d={d} fill={fill} stroke="#fff" strokeWidth={2} />
        <SvgText
          x={tx}
          y={ty + 4}
          textAnchor="middle"
          fill={isDark ? '#fff' : T.ink}
          fontFamily={fontFamily.mono}
          fontSize="11"
          fontWeight="700"
        >
          {label}
        </SvgText>
      </G>
    );
  };
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Defs>
        <Pattern id="dots" patternUnits="userSpaceOnUse" width="6" height="6">
          <Circle cx="1" cy="1" r="0.7" fill={T.ink} opacity="0.3" />
        </Pattern>
      </Defs>
      <Circle cx={cx} cy={cy} r={r + 10} fill="none" stroke={T.border} strokeWidth={1} />
      {slice(-90, 20, T.accent, '40%')}
      {slice(20, 120, T.ink, '28%')}
      {slice(120, 220, T.gain, '20%')}
      {slice(220, 270, 'url(#dots)', '12%')}
      <Circle cx={cx} cy={cy} r={r * 0.45} fill={T.paperHi} stroke={T.border} />
      <SvgText x={cx} y={cy - 2} textAnchor="middle" fill={T.ink} fontFamily={fontFamily.serif} fontSize="13" fontWeight="500">
        your
      </SvgText>
      <SvgText x={cx} y={cy + 14} textAnchor="middle" fill={T.ink} fontFamily={fontFamily.serifItalic} fontSize="13" fontWeight="500" fontStyle="italic">
        mix
      </SvgText>
    </Svg>
  );
}

function PortfolioSvg({ size }: { size: number }) {
  const s = size;
  return (
    <Svg width={s} height={s} viewBox="0 0 240 240">
      <Circle cx={120} cy={120} r={108} fill="none" stroke={T.border} strokeWidth={1} />
      <Path d="M40 160 L80 130 L120 145 L160 105 L200 80" stroke={T.ink} strokeWidth={2} fill="none" />
      <Circle cx={80} cy={130} r={5} fill={T.accent} />
      <Circle cx={120} cy={145} r={5} fill={T.gain} />
      <Circle cx={160} cy={105} r={5} fill={T.ink} />
      <Circle cx={200} cy={80} r={5} fill={T.accentDk} />
      <SvgText x={120} y={200} textAnchor="middle" fill={T.ink50} fontFamily={fontFamily.mono} fontSize="10">
        all your money, one view
      </SvgText>
    </Svg>
  );
}

function ReturnSvg({ size }: { size: number }) {
  const s = size;
  return (
    <Svg width={s} height={s} viewBox="0 0 240 240">
      <Circle cx={120} cy={120} r={108} fill="none" stroke={T.border} strokeWidth={1} />
      <Path d="M40 180 Q80 170 100 140 T200 60" stroke={T.gain} strokeWidth={3} fill="none" />
      <Path d="M40 180 L100 170 L150 110 L200 100" stroke={T.ink30} strokeWidth={2} strokeDasharray="4,4" fill="none" />
      <SvgText x={185} y={70} fill={T.gain} fontFamily={fontFamily.mono} fontSize="11" fontWeight="700">
        TWR
      </SvgText>
      <SvgText x={185} y={115} fill={T.ink30} fontFamily={fontFamily.mono} fontSize="10">
        naive
      </SvgText>
    </Svg>
  );
}

function RiskSvg({ size }: { size: number }) {
  const s = size;
  return (
    <Svg width={s} height={s} viewBox="0 0 240 240">
      <Circle cx={120} cy={120} r={108} fill="none" stroke={T.border} strokeWidth={1} />
      <Path d="M40 130 L80 90 L120 130 L80 170 L40 130 Z M120 130 L160 90 L200 130 L160 170 Z" fill="none" stroke={T.ink} strokeWidth={2} />
      <Path d="M30 120 Q60 90 80 110 T130 100 T200 130" stroke={T.loss} strokeWidth={2} fill="none" />
      <Path d="M30 140 Q60 130 80 135 T130 130 T200 140" stroke={T.gain} strokeWidth={2} fill="none" />
      <SvgText x={120} y={200} textAnchor="middle" fill={T.ink50} fontFamily={fontFamily.mono} fontSize="10">
        same end, different ride
      </SvgText>
    </Svg>
  );
}
