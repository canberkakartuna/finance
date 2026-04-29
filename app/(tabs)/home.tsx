import { useMemo } from 'react';
import { ScrollView, View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import {
  Label,
  Num,
  VerboseExplanation,
  GlossaryLink,
  LastSynced,
  AbbrScope,
} from '@components';
import { useLearning } from '@stores/learning';
import { useWatchlistRows, type WatchlistRow } from '@stores/watchlist';
import { recommendationLabel, recommendationTone } from '@services/signal';
import { formatDayHeader } from '@utils/dates';

// Home — front-of-store. Three things:
//   · how the watchlist looks today (signal counts, plus a one-line "what
//     changed" summary)
//   · today's lesson (Glossary teaching card)
//   · the strongest conviction watch right now, so the user has somewhere
//     to dive into immediately
//
// No portfolio totals, no balances — this app doesn't know what the user
// owns, only what they're watching.

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dailyCard = useLearning(s => s.dailyCard);
  const rows = useWatchlistRows();

  const counts = useMemo(() => {
    const c = { buy: 0, hold: 0, sell: 0 };
    for (const r of rows) {
      const tone = recommendationTone(r.signal.recommendation);
      if (tone === 'gain') c.buy += 1;
      else if (tone === 'loss') c.sell += 1;
      else c.hold += 1;
    }
    return c;
  }, [rows]);

  // Top conviction = highest absolute score (i.e. the strongest signal —
  // could be a strong sell, that's still a conviction). Falls back to the
  // first row when nothing has enough data yet.
  const topConviction = useMemo(() => {
    if (rows.length === 0) return null;
    return [...rows].sort((a, b) => Math.abs(b.signal.score) - Math.abs(a.signal.score))[0];
  }, [rows]);

  return (
    <AbbrScope>
      <ScrollView
        style={{ flex: 1, backgroundColor: T.paper }}
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 22,
            paddingTop: 8,
            paddingBottom: 18,
          }}
        >
          <View>
            <Text style={{ fontFamily: fontFamily.sans, fontSize: 13, color: T.ink50 }}>
              {formatDayHeader()}
            </Text>
            <Text
              style={{
                fontFamily: fontFamily.serif,
                fontSize: 22,
                fontWeight: '500',
                marginTop: 2,
                letterSpacing: -0.3,
                color: T.ink,
              }}
            >
              Today's <Text style={{ fontFamily: fontFamily.serifItalic, fontStyle: 'italic' }}>read</Text>
            </Text>
          </View>
          <LastSynced inline />
        </View>

        {/* Signal summary card */}
        <View style={{ paddingHorizontal: 22, marginBottom: 16 }}>
          <Pressable
            onPress={() => router.push('/(tabs)/watchlist' as never)}
            style={{
              backgroundColor: T.card,
              borderWidth: 1,
              borderColor: T.border,
              paddingHorizontal: 22,
              paddingVertical: 20,
            }}
          >
            <Label>Signal summary · across {rows.length} watched</Label>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                gap: 18,
                marginTop: 12,
              }}
            >
              <CountBlock label="Buy" count={counts.buy} color={T.gain} />
              <CountBlock label="Hold" count={counts.hold} color={T.ink70} />
              <CountBlock label="Sell" count={counts.sell} color={T.loss} />
            </View>
            <VerboseExplanation>
              The watchlist runs every <GlossaryLink termId="rsi">indicator</GlossaryLink> on each
              asset and combines them into a single Buy / Hold / Sell. These counts are how that
              vote falls today — tap to see each asset's verdict and reasoning.
            </VerboseExplanation>
          </Pressable>
        </View>

        {/* Daily learning card */}
        {dailyCard && (
          <View style={{ paddingHorizontal: 22, marginBottom: 16 }}>
            <Pressable
              onPress={() => {
                if (dailyCard.related_term_id) {
                  router.push(`/term/${dailyCard.related_term_id}` as never);
                }
              }}
              style={{
                backgroundColor: T.ink,
                paddingHorizontal: 20,
                paddingVertical: 18,
              }}
            >
              <Text
                style={{
                  fontFamily: fontFamily.sansSemibold,
                  fontSize: 10,
                  letterSpacing: 1,
                  textTransform: 'uppercase',
                  color: T.accent,
                  marginBottom: 6,
                }}
              >
                ● Today's Lesson
              </Text>
              <Text
                style={{
                  fontFamily: fontFamily.serif,
                  fontSize: 22,
                  fontWeight: '500',
                  lineHeight: 28,
                  letterSpacing: -0.3,
                  color: '#fff',
                }}
              >
                {dailyCard.title}
              </Text>
              <Text
                style={{
                  fontFamily: fontFamily.sans,
                  fontSize: 13,
                  color: T.ink10,
                  marginTop: 8,
                  lineHeight: 20,
                }}
              >
                A short read to build your investing vocabulary.
              </Text>
              <Text
                style={{
                  marginTop: 14,
                  fontFamily: fontFamily.sansSemibold,
                  fontSize: 13,
                  color: T.accent,
                }}
              >
                Read lesson →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Top conviction watch */}
        {topConviction ? (
          <View style={{ paddingHorizontal: 22, marginBottom: 22 }}>
            <Label style={{ marginBottom: 10 }}>Strongest conviction</Label>
            <ConvictionCard
              row={topConviction}
              onPress={() => router.push(`/asset/${topConviction.asset.id}` as never)}
            />
          </View>
        ) : (
          <View style={{ paddingHorizontal: 22, marginBottom: 22 }}>
            <Label style={{ marginBottom: 10 }}>Get started</Label>
            <Pressable
              onPress={() => router.push('/(tabs)/add' as never)}
              style={({ pressed }) => ({
                backgroundColor: T.accent,
                paddingHorizontal: 18,
                paddingVertical: 16,
                opacity: pressed ? 0.85 : 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              })}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: 'rgba(255,255,255,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name="plus" size={16} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fontFamily.sansBold, fontSize: 15, color: '#fff' }}>
                  Add your first asset
                </Text>
                <Text
                  style={{
                    fontFamily: fontFamily.sans,
                    fontSize: 12,
                    color: 'rgba(255,255,255,0.85)',
                    marginTop: 2,
                  }}
                >
                  Pick a stock, crypto, or metal to follow.
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color="#fff" />
            </Pressable>
          </View>
        )}
      </ScrollView>
    </AbbrScope>
  );
}

function CountBlock({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Num size={32} weight={600} color={color}>
        {count}
      </Num>
      <Text
        style={{
          fontFamily: fontFamily.sansSemibold,
          fontSize: 11,
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: T.ink50,
          marginTop: 2,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function ConvictionCard({ row, onPress }: { row: WatchlistRow; onPress: () => void }) {
  const tone = recommendationTone(row.signal.recommendation);
  const fill = tone === 'gain' ? T.gain : tone === 'loss' ? T.loss : T.ink;

  // Pick the indicator whose verdict matches the signal direction; that's
  // the one carrying the most weight in the conviction summary.
  const matching = row.indicators.find(i => {
    if (tone === 'gain') return i.verdict === 'bullish' && i.value != null;
    if (tone === 'loss') return i.verdict === 'bearish' && i.value != null;
    return i.verdict === 'neutral' && i.value != null;
  });
  const reason = matching ?? row.indicators.find(i => i.value != null);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: T.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 14,
          paddingHorizontal: 18,
          paddingVertical: 16,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text
              style={{
                fontFamily: fontFamily.sansBold,
                fontSize: 18,
                color: T.ink,
                letterSpacing: 0.2,
              }}
            >
              {row.asset.symbol}
            </Text>
            <Text
              style={{
                fontFamily: fontFamily.sans,
                fontSize: 11,
                letterSpacing: 0.8,
                textTransform: 'uppercase',
                color: T.ink50,
              }}
            >
              {row.asset.asset_class}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fontFamily.serifItalic,
              fontStyle: 'italic',
              fontSize: 13,
              color: T.ink70,
              marginTop: 2,
            }}
          >
            {row.asset.name}
          </Text>
          {reason && (
            <Text
              style={{
                fontFamily: fontFamily.sans,
                fontSize: 13,
                color: T.ink70,
                marginTop: 10,
                lineHeight: 19,
              }}
            >
              {reason.rationale}
            </Text>
          )}
        </View>
        <View
          style={{
            backgroundColor: fill,
            paddingHorizontal: 12,
            paddingVertical: 8,
            alignItems: 'center',
            minWidth: 88,
          }}
        >
          <Text
            style={{
              fontFamily: fontFamily.sansBold,
              fontSize: 11,
              letterSpacing: 1.4,
              color: '#fff',
              textTransform: 'uppercase',
            }}
          >
            {recommendationLabel(row.signal.recommendation)}
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.mono,
              fontSize: 11,
              color: 'rgba(255,255,255,0.78)',
              marginTop: 1,
            }}
          >
            {row.signal.score >= 0 ? '+' : ''}
            {row.signal.score}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
