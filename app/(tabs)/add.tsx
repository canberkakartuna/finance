import { useMemo, useState } from 'react';
import { ScrollView, View, Text, Pressable, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import {
  Chip,
  FieldLabel,
  TextField,
  PrimaryButton,
  GlossaryLink,
  VerboseExplanation,
} from '@components';
import { usePortfolio } from '@stores/portfolio';
import type { AssetClass } from '@db/repositories/assets';

// Watchlist add page. Picks an asset class, takes a ticker (and optional
// display name), then registers the asset so the daily price sync starts
// pulling history for it. The detail screen is what shows the indicators
// and the BUY / HOLD / SELL signal — this page is just enrolment.

const CLASS_OPTIONS: {
  id: AssetClass;
  label: string;
  example: string;       // example ticker shown in the field placeholder
  hint: string;          // one-line "what is this class" explainer
  unit: string;
  precision: number;
  nativeCurrency: (sym: string) => string;
}[] = [
  { id: 'BIST', label: 'BIST', example: 'THYAO', hint: 'Stocks listed on Borsa Istanbul.', unit: 'share', precision: 4, nativeCurrency: () => 'TRY' },
  { id: 'NASDAQ', label: 'NASDAQ', example: 'AAPL', hint: 'US stocks (NASDAQ + NYSE work via Yahoo).', unit: 'share', precision: 4, nativeCurrency: () => 'USD' },
  { id: 'CRYPTO', label: 'Crypto', example: 'BTC', hint: 'Spot crypto, priced in USD.', unit: 'coin', precision: 8, nativeCurrency: () => 'USD' },
  { id: 'METAL', label: 'Metal', example: 'XAU', hint: 'Spot precious metals (XAU = gold, XAG = silver).', unit: 'gram', precision: 4, nativeCurrency: () => 'USD' },
];

export default function AddToWatchlistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const registerAsset = usePortfolio(s => s.registerAsset);
  const assets = usePortfolio(s => s.assets);

  const [classId, setClassId] = useState<AssetClass>('NASDAQ');
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const classMeta = useMemo(() => CLASS_OPTIONS.find(c => c.id === classId)!, [classId]);
  const ticker = symbol.trim().toUpperCase();
  const assetId = ticker ? `${classId}:${ticker}` : null;
  const alreadyTracked = !!assetId && assets.some(a => a.id === assetId);
  const canSubmit = ticker.length > 0 && !alreadyTracked && !submitting;

  const handleClassChange = (next: AssetClass) => {
    setClassId(next);
  };

  const onSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await registerAsset({
        id: `${classId}:${ticker}`,
        asset_class: classId,
        symbol: ticker,
        name: name.trim() || ticker,
        native_currency: classMeta.nativeCurrency(ticker),
        unit: classMeta.unit,
        precision: classMeta.precision,
      });
      router.back();
    } catch (err) {
      Alert.alert('Could not save', err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: T.paper }}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingTop: insets.top + 6,
          paddingHorizontal: 14,
          paddingBottom: 10,
          borderBottomWidth: 1,
          borderBottomColor: T.border,
          backgroundColor: T.paperHi,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
          hitSlop={8}
        >
          <Feather name="x" size={22} color={T.ink} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text
            style={{
              fontFamily: fontFamily.sansSemibold,
              fontSize: 10,
              letterSpacing: 1.4,
              textTransform: 'uppercase',
              color: T.ink50,
            }}
          >
            New Watch
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.serif,
              fontSize: 18,
              fontWeight: '500',
              color: T.ink,
              letterSpacing: -0.2,
              marginTop: 1,
            }}
          >
            Follow an <Text style={{ fontFamily: fontFamily.serifItalic, fontStyle: 'italic' }}>asset</Text>
          </Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: 22, paddingTop: 18 }}>
          <VerboseExplanation>
            Add anything you want the app to <GlossaryLink termId="position">watch</GlossaryLink>.
            It will pull daily prices, compute the indicators, and tell you whether the setup
            currently looks like a <Text style={{ fontFamily: fontFamily.serifItalic, fontStyle: 'italic' }}>buy</Text>,{' '}
            <Text style={{ fontFamily: fontFamily.serifItalic, fontStyle: 'italic' }}>hold</Text>, or{' '}
            <Text style={{ fontFamily: fontFamily.serifItalic, fontStyle: 'italic' }}>sell</Text>.
          </VerboseExplanation>
        </View>

        <SectionDivider index="01" title="What kind of asset?" />

        <View style={{ paddingHorizontal: 22 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {CLASS_OPTIONS.map(c => (
              <Chip
                key={c.id}
                selected={classId === c.id}
                onPress={() => handleClassChange(c.id)}
              >
                {c.label}
              </Chip>
            ))}
          </View>
          <Text
            style={{
              marginTop: 10,
              fontFamily: fontFamily.serifItalic,
              fontStyle: 'italic',
              fontSize: 13,
              lineHeight: 19,
              color: T.ink50,
            }}
          >
            {classMeta.hint}
          </Text>
        </View>

        <SectionDivider index="02" title="Identify it" />

        <View style={{ paddingHorizontal: 22 }}>
          <FieldLabel>Ticker / Symbol</FieldLabel>
          <TextField
            value={symbol}
            onChangeText={(s) => setSymbol(s.toUpperCase())}
            placeholder={classMeta.example}
            inputProps={{ autoCapitalize: 'characters', autoCorrect: false }}
          />
          {alreadyTracked && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                marginTop: 8,
              }}
            >
              <Feather name="info" size={12} color={T.accent} />
              <Text style={{ fontFamily: fontFamily.sans, fontSize: 12, color: T.accent }}>
                You're already watching {ticker}.
              </Text>
            </View>
          )}

          <View style={{ height: 14 }} />

          <FieldLabel>
            Name{' '}
            <Text style={{ color: T.ink50, fontWeight: '400', textTransform: 'none', letterSpacing: 0 }}>
              · optional
            </Text>
          </FieldLabel>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder={classMeta.id === 'NASDAQ' ? 'Apple Inc.' : classMeta.id === 'CRYPTO' ? 'Bitcoin' : ''}
            inputProps={{ autoCapitalize: 'words' }}
          />
        </View>

        <SectionDivider index="03" title="What you'll see" />

        <View style={{ paddingHorizontal: 22 }}>
          <View
            style={{
              backgroundColor: T.card,
              borderWidth: 1,
              borderColor: T.border,
              padding: 16,
            }}
          >
            <PreviewRow icon="trending-up" label="Trend" detail="SMA 20·50, MACD" />
            <PreviewRow icon="activity" label="Momentum" detail="RSI, 1m / 3m return" />
            <PreviewRow icon="bar-chart-2" label="Range" detail="Bollinger, 52-week position" />
            <PreviewRow icon="zap" label="Risk" detail="30-day annualised volatility" last />
            <View
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: T.border,
                borderStyle: 'dashed',
              }}
            >
              <Text
                style={{
                  fontFamily: fontFamily.serifItalic,
                  fontStyle: 'italic',
                  fontSize: 13,
                  lineHeight: 19,
                  color: T.ink70,
                }}
              >
                Each indicator votes <Text style={{ color: T.gain }}>bullish</Text>,{' '}
                neutral, or <Text style={{ color: T.loss }}>bearish</Text>. The app combines
                them into a single <Text style={{ fontFamily: fontFamily.serifBold, fontStyle: 'normal' }}>BUY · HOLD · SELL</Text>{' '}
                signal — and explains how it got there.
              </Text>
            </View>
          </View>
        </View>

        <View style={{ height: 18 }} />
      </ScrollView>

      {/* Footer — single CTA, no totals to compute */}
      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: T.border,
          backgroundColor: T.card,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 16,
        }}
      >
        <PrimaryButton onPress={onSubmit} disabled={!canSubmit}>
          {submitting ? 'Adding…' : alreadyTracked ? 'Already on watchlist' : 'Add to Watchlist'}
        </PrimaryButton>
      </View>
    </KeyboardAvoidingView>
  );
}

function SectionDivider({ index, title }: { index: string; title: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 22,
        marginTop: 22,
        marginBottom: 14,
      }}
    >
      <Text
        style={{
          fontFamily: fontFamily.monoSemibold,
          fontSize: 11,
          color: T.accent,
          letterSpacing: 0.5,
        }}
      >
        {index}
      </Text>
      <Text
        style={{
          fontFamily: fontFamily.sansSemibold,
          fontSize: 11,
          letterSpacing: 1.2,
          textTransform: 'uppercase',
          color: T.ink70,
        }}
      >
        {title}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: T.border }} />
    </View>
  );
}

function PreviewRow({
  icon,
  label,
  detail,
  last,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  detail: string;
  last?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: T.border,
        borderStyle: 'dashed',
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          backgroundColor: T.paper,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Feather name={icon} size={14} color={T.ink70} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fontFamily.sansSemibold, fontSize: 13, color: T.ink }}>
          {label}
        </Text>
        <Text style={{ fontFamily: fontFamily.mono, fontSize: 11, color: T.ink50, marginTop: 1 }}>
          {detail}
        </Text>
      </View>
    </View>
  );
}
