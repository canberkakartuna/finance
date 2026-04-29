import { useMemo, useRef, useState } from 'react';
import { ScrollView, View, Text, Pressable, RefreshControl, TextInput } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import {
  Label,
  Num,
  Sparkline,
  VerboseExplanation,
  GlossaryLink,
  LastSynced,
} from '@components';
import { useWatchlistRows, type WatchlistRow } from '@stores/watchlist';
import { useSync } from '@stores/sync';
import { usePortfolio } from '@stores/portfolio';
import { useToast } from '@stores/toast';
import {
  useSettings,
  type WatchlistSort,
  type WatchlistSignalFilter,
  type WatchlistClassFilter,
  type WatchlistDensity,
} from '@stores/settings';
import { recommendationLabel, recommendationTone, type Recommendation } from '@services/signal';
import { trailingReturn } from '@services/indicators/calc';
import type { AssetClass } from '@db/repositories/assets';

// The watchlist screen. Each row is one followed asset, summarised with the
// computed buy/hold/sell signal, today's price change, and a 30-day
// sparkline. Tapping a row opens the asset detail screen with the full
// indicator breakdown.
//
// Sort + signal filter live above the list. Pull-to-refresh fires the same
// price sync as the LastSynced control in the header — reading the
// watchlist is the canonical "is anything moving?" gesture, so the screen
// has to be able to trigger a refresh itself.

type SignalFilter = WatchlistSignalFilter;
type SortKey = WatchlistSort;
type ClassFilter = WatchlistClassFilter;

const SIGNAL_FILTERS: { id: SignalFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'buy', label: 'Buy' },
  { id: 'hold', label: 'Hold' },
  { id: 'sell', label: 'Sell' },
];

const CLASS_FILTERS: { id: ClassFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'BIST', label: 'BIST' },
  { id: 'NASDAQ', label: 'NASDAQ' },
  { id: 'CRYPTO', label: 'Crypto' },
  { id: 'METAL', label: 'Metal' },
];

const SORTS: { id: SortKey; label: string }[] = [
  { id: 'signal', label: 'Signal' },
  { id: 'today', label: 'Today' },
  { id: 'name', label: 'A → Z' },
];

// Lightweight fuzzy matcher — case-insensitive, with token-prefix fallback so
// "App Inc" still matches a user typing "appl". Cheap enough to run on every
// keystroke for any realistic watchlist size.
function matchesQuery(asset: { symbol: string; name: string }, q: string): boolean {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const sym = asset.symbol.toLowerCase();
  const name = asset.name.toLowerCase();
  if (sym.includes(needle) || name.includes(needle)) return true;
  // Token-prefix: every whitespace-separated word in the query must match the
  // start of some token in symbol/name. Lets "tesla mot" find "Tesla Motors".
  const tokens = name.split(/\s+/).concat(sym.split(/\s+/));
  return needle.split(/\s+/).every(part =>
    tokens.some(t => t.startsWith(part)),
  );
}

export default function WatchlistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const rows = useWatchlistRows();
  const refresh = useSync(s => s.refresh);
  const syncing = useSync(s => s.syncing);
  const strongestMover = useSync(s => s.strongestMover);
  const dismissMover = useSync(s => s.dismissMover);

  const prefs = useSettings(s => s.watchlistPrefs);
  const setWatchlistPrefs = useSettings(s => s.setWatchlistPrefs);
  const togglePin = useSettings(s => s.togglePin);
  const { sort: sortKey, signalFilter, classFilter, density, pinned } = prefs;
  const pinnedSet = useMemo(() => new Set(pinned), [pinned]);
  const setSortKey = (next: SortKey) => {
    void setWatchlistPrefs({ sort: next });
  };
  const setSignalFilter = (next: SignalFilter) => {
    void setWatchlistPrefs({ signalFilter: next });
  };
  const setClassFilter = (next: ClassFilter) => {
    void setWatchlistPrefs({ classFilter: next });
  };
  const setDensity = (next: WatchlistDensity) => {
    void setWatchlistPrefs({ density: next });
  };

  const softUnwatch = usePortfolio(s => s.softUnwatch);
  const cancelUnwatch = usePortfolio(s => s.cancelUnwatch);
  const showToast = useToast(s => s.showToast);

  const handleUnwatch = (row: WatchlistRow) => {
    softUnwatch(row.asset.id);
    showToast({
      message: `Unwatched ${row.asset.symbol}`,
      actionLabel: 'Undo',
      onAction: () => cancelUnwatch(row.asset.id),
      durationMs: 4500,
    });
  };

  // Search is intentionally session-only — a stale query persisted across
  // launches would mask the watchlist, which is the opposite of what users
  // expect when they re-open the app.
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const c = { buy: 0, hold: 0, sell: 0 };
    for (const r of rows) {
      const t = recommendationTone(r.signal.recommendation);
      if (t === 'gain') c.buy += 1;
      else if (t === 'loss') c.sell += 1;
      else c.hold += 1;
    }
    return c;
  }, [rows]);

  const classCounts = useMemo(() => {
    const c: Record<AssetClass, number> = { BIST: 0, NASDAQ: 0, CRYPTO: 0, METAL: 0 };
    for (const r of rows) c[r.asset.asset_class] += 1;
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const filtered = rows.filter(r => {
      if (signalFilter !== 'all') {
        const tone = recommendationTone(r.signal.recommendation);
        if (signalFilter === 'buy' && tone !== 'gain') return false;
        if (signalFilter === 'sell' && tone !== 'loss') return false;
        if (signalFilter === 'hold' && tone !== 'neutral') return false;
      }
      if (classFilter !== 'all' && r.asset.asset_class !== classFilter) return false;
      if (!matchesQuery(r.asset, query)) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      const ap = pinnedSet.has(a.asset.id) ? 1 : 0;
      const bp = pinnedSet.has(b.asset.id) ? 1 : 0;
      if (ap !== bp) return bp - ap;
      return compareRows(a, b, sortKey);
    });
  }, [rows, signalFilter, classFilter, query, sortKey, pinnedSet]);

  const filtersActive =
    signalFilter !== 'all' || classFilter !== 'all' || query.trim().length > 0;
  const clearAllFilters = () => {
    setSignalFilter('all');
    setClassFilter('all');
    setQuery('');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.paper }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={syncing}
          onRefresh={refresh}
          tintColor={T.ink50}
          colors={[T.accent]}
          progressViewOffset={insets.top}
        />
      }
    >
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: 10,
        }}
      >
        <View>
          <Text
            style={{
              fontFamily: fontFamily.serif,
              fontSize: 28,
              fontWeight: '500',
              letterSpacing: -0.5,
              color: T.ink,
            }}
          >
            Watchlist
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.sans,
              fontSize: 13,
              color: T.ink50,
              marginTop: 4,
            }}
          >
            {rows.length === 0
              ? 'Add an asset to start watching.'
              : `${rows.length} watched · ${counts.buy} buy · ${counts.hold} hold · ${counts.sell} sell`}
          </Text>
        </View>
        <LastSynced inline />
      </View>

      {rows.length === 0 ? (
        <EmptyState onAdd={() => router.push('/(tabs)/add' as never)} />
      ) : (
        <>
          {strongestMover && (
            <MoverCallout
              mover={strongestMover}
              row={rows.find(r => r.asset.id === strongestMover.assetId) ?? null}
              onPress={() => router.push(`/asset/${strongestMover.assetId}` as never)}
              onDismiss={dismissMover}
            />
          )}
          <View style={{ paddingHorizontal: 22 }}>
            <VerboseExplanation>
              Each row is one asset you're following. The signal — Buy, Hold, or Sell — is the
              weighted vote of seven indicators (<GlossaryLink termId="rsi">RSI</GlossaryLink>,{' '}
              <GlossaryLink termId="macd">MACD</GlossaryLink>,{' '}
              <GlossaryLink termId="sma">moving averages</GlossaryLink>, and friends). Tap a
              row to see how it got there.
            </VerboseExplanation>
          </View>

          <SearchBar value={query} onChange={setQuery} />

          <FilterRow
            counts={counts}
            total={rows.length}
            value={signalFilter}
            onChange={setSignalFilter}
          />
          <ClassFilterRow
            counts={classCounts}
            total={rows.length}
            value={classFilter}
            onChange={setClassFilter}
          />
          <SortRow
            value={sortKey}
            onChange={setSortKey}
            density={density}
            onDensityChange={setDensity}
          />

          {visible.length === 0 ? (
            <FilteredEmpty active={filtersActive} onClear={clearAllFilters} />
          ) : (
            <>
              <View style={{ paddingHorizontal: 22, paddingTop: 6 }}>
                <Label>{listLabel(signalFilter, classFilter, query, visible.length)}</Label>
              </View>
              <View
                style={{
                  paddingHorizontal: 22,
                  marginTop: 8,
                  gap: density === 'compact' ? 4 : 10,
                }}
              >
                {visible.map(row => (
                  <SwipeableRow
                    key={row.asset.id}
                    onUnwatch={() => handleUnwatch(row)}
                  >
                    <WatchRow
                      row={row}
                      density={density}
                      pinned={pinnedSet.has(row.asset.id)}
                      onTogglePin={() => void togglePin(row.asset.id)}
                      onPress={() => router.push(`/asset/${row.asset.id}` as never)}
                    />
                  </SwipeableRow>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

function compareRows(a: WatchlistRow, b: WatchlistRow, key: SortKey): number {
  switch (key) {
    case 'signal':
      // Strongest conviction first — by signed score, so the biggest BUYs
      // float to the top and the biggest SELLs sink to the bottom. That's
      // the most useful default for "what's the watchlist saying right now."
      return b.signal.score - a.signal.score;
    case 'today': {
      const av = a.todayChangePct ?? -Infinity;
      const bv = b.todayChangePct ?? -Infinity;
      return bv - av;
    }
    case 'name':
      return a.asset.symbol.localeCompare(b.asset.symbol);
  }
}

function listLabel(
  signal: SignalFilter,
  cls: ClassFilter,
  query: string,
  count: number,
): string {
  const trimmed = query.trim();
  if (trimmed) return `${count} match${count === 1 ? '' : 'es'} for "${trimmed}"`;
  const filtered = signal !== 'all' || cls !== 'all';
  if (!filtered) return 'Watching';
  const tail =
    signal === 'buy' ? 'buy' : signal === 'sell' ? 'sell' : signal === 'hold' ? 'hold' : '';
  const head = cls === 'all' ? '' : classFilterLabel(cls);
  if (head && tail) return `Showing ${count} ${head} · ${tail}`;
  if (head) return `Showing ${count} ${head}`;
  return `Showing ${count} ${tail}`;
}

function classFilterLabel(c: ClassFilter): string {
  return CLASS_FILTERS.find(x => x.id === c)?.label ?? '';
}

function SearchBar({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <View
      style={{
        paddingHorizontal: 22,
        marginTop: 12,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: T.card,
          borderWidth: 1,
          borderColor: T.border,
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}
      >
        <Feather name="search" size={14} color={T.ink50} />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Search symbol or name"
          placeholderTextColor={T.ink30}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          style={{
            flex: 1,
            fontFamily: fontFamily.sans,
            fontSize: 13,
            color: T.ink,
            padding: 0,
          }}
        />
        {value.length > 0 && (
          <Pressable onPress={() => onChange('')} hitSlop={8}>
            <Feather name="x" size={14} color={T.ink50} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function FilterRow({
  counts,
  total,
  value,
  onChange,
}: {
  counts: { buy: number; hold: number; sell: number };
  total: number;
  value: SignalFilter;
  onChange: (next: SignalFilter) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 22,
        marginTop: 10,
      }}
    >
      {SIGNAL_FILTERS.map(opt => {
        const selected = value === opt.id;
        const count =
          opt.id === 'all' ? total : opt.id === 'buy' ? counts.buy : opt.id === 'sell' ? counts.sell : counts.hold;
        const accent =
          opt.id === 'buy' ? T.gain : opt.id === 'sell' ? T.loss : opt.id === 'hold' ? T.ink70 : T.ink;
        const fill = selected ? accent : 'transparent';
        const fg = selected ? '#fff' : T.ink70;
        return (
          <Pressable
            key={opt.id}
            onPress={() => onChange(opt.id)}
            style={({ pressed }) => ({
              flex: 1,
              paddingVertical: 8,
              paddingHorizontal: 8,
              backgroundColor: fill,
              borderWidth: 1,
              borderColor: selected ? accent : T.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text
              style={{
                fontFamily: fontFamily.sansSemibold,
                fontSize: 12,
                letterSpacing: 0.4,
                color: fg,
              }}
            >
              {opt.label}
            </Text>
            <Text
              style={{
                fontFamily: fontFamily.mono,
                fontSize: 11,
                color: selected ? 'rgba(255,255,255,0.78)' : T.ink50,
              }}
            >
              {count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ClassFilterRow({
  counts,
  total,
  value,
  onChange,
}: {
  counts: Record<AssetClass, number>;
  total: number;
  value: ClassFilter;
  onChange: (next: ClassFilter) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 22,
        paddingTop: 8,
        gap: 6,
      }}
    >
      {CLASS_FILTERS.map(opt => {
        const selected = value === opt.id;
        const count = opt.id === 'all' ? total : counts[opt.id as AssetClass];
        const disabled = opt.id !== 'all' && count === 0;
        return (
          <Pressable
            key={opt.id}
            onPress={() => !disabled && onChange(opt.id)}
            disabled={disabled}
            style={({ pressed }) => ({
              paddingVertical: 6,
              paddingHorizontal: 12,
              backgroundColor: selected ? T.ink : 'transparent',
              borderWidth: 1,
              borderColor: selected ? T.ink : T.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
            })}
          >
            <Text
              style={{
                fontFamily: fontFamily.sansSemibold,
                fontSize: 11,
                letterSpacing: 0.6,
                color: selected ? '#fff' : T.ink70,
              }}
            >
              {opt.label}
            </Text>
            <Text
              style={{
                fontFamily: fontFamily.mono,
                fontSize: 10,
                color: selected ? 'rgba(255,255,255,0.78)' : T.ink50,
              }}
            >
              {count}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function SortRow({
  value,
  onChange,
  density,
  onDensityChange,
}: {
  value: SortKey;
  onChange: (next: SortKey) => void;
  density: WatchlistDensity;
  onDensityChange: (next: WatchlistDensity) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 22,
        marginTop: 10,
        marginBottom: 4,
      }}
    >
      <Text
        style={{
          fontFamily: fontFamily.sansSemibold,
          fontSize: 10,
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: T.ink50,
        }}
      >
        Sort
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: T.border }} />
      {SORTS.map(opt => {
        const selected = value === opt.id;
        return (
          <Pressable
            key={opt.id}
            onPress={() => onChange(opt.id)}
            hitSlop={6}
            style={({ pressed }) => ({
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text
              style={{
                fontFamily: selected ? fontFamily.sansBold : fontFamily.sansSemibold,
                fontSize: 11,
                letterSpacing: 0.6,
                color: selected ? T.ink : T.ink50,
                textDecorationLine: selected ? 'underline' : 'none',
                textDecorationColor: T.accent,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() => onDensityChange(density === 'compact' ? 'comfortable' : 'compact')}
        hitSlop={8}
        accessibilityLabel={`Switch to ${density === 'compact' ? 'comfortable' : 'compact'} rows`}
        style={({ pressed }) => ({
          paddingHorizontal: 6,
          paddingVertical: 2,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Feather
          name={density === 'compact' ? 'align-justify' : 'list'}
          size={14}
          color={T.ink70}
        />
      </Pressable>
    </View>
  );
}

function FilteredEmpty({ active, onClear }: { active: boolean; onClear: () => void }) {
  return (
    <View style={{ paddingHorizontal: 22, marginTop: 18 }}>
      <View
        style={{
          backgroundColor: T.card,
          borderWidth: 1,
          borderColor: T.border,
          paddingVertical: 22,
          paddingHorizontal: 18,
          alignItems: 'center',
          gap: 8,
        }}
      >
        <Text
          style={{
            fontFamily: fontFamily.serifItalic,
            fontStyle: 'italic',
            fontSize: 14,
            color: T.ink70,
            textAlign: 'center',
          }}
        >
          {active
            ? 'No watched assets match the current filters.'
            : 'Nothing matches.'}
        </Text>
        {active && (
          <Pressable onPress={onClear} hitSlop={6}>
            <Text
              style={{
                fontFamily: fontFamily.sansSemibold,
                fontSize: 12,
                color: T.accent,
                letterSpacing: 0.4,
              }}
            >
              Clear filters →
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function MoverCallout({
  mover,
  row,
  onPress,
  onDismiss,
}: {
  mover: { assetId: string; prevScore: number; newScore: number };
  row: WatchlistRow | null;
  onPress: () => void;
  onDismiss: () => void;
}) {
  // Drop the banner if the asset was unwatched between sync and render —
  // tapping a "ghost" mover would push to a 404 detail screen.
  if (!row) return null;
  const delta = mover.newScore - mover.prevScore;
  const direction = delta > 0 ? 'gain' : 'loss';
  const accent = direction === 'gain' ? T.gain : T.loss;
  return (
    <View style={{ paddingHorizontal: 22, marginTop: 6 }}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          backgroundColor: T.card,
          borderWidth: 1,
          borderColor: accent,
          paddingVertical: 12,
          paddingHorizontal: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Feather
          name={direction === 'gain' ? 'trending-up' : 'trending-down'}
          size={16}
          color={accent}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              fontFamily: fontFamily.sansBold,
              fontSize: 10,
              letterSpacing: 1.2,
              textTransform: 'uppercase',
              color: accent,
            }}
          >
            Strongest mover
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fontFamily.sansSemibold,
              fontSize: 13,
              color: T.ink,
              marginTop: 2,
            }}
          >
            {row.asset.symbol} score{' '}
            <Text style={{ fontFamily: fontFamily.mono, color: T.ink70 }}>
              {mover.prevScore >= 0 ? '+' : ''}
              {mover.prevScore} → {mover.newScore >= 0 ? '+' : ''}
              {mover.newScore}
            </Text>{' '}
            ({delta > 0 ? '+' : ''}
            {delta})
          </Text>
        </View>
        <Pressable
          onPress={onDismiss}
          hitSlop={10}
          accessibilityLabel="Dismiss strongest mover"
          style={({ pressed }) => ({
            padding: 4,
            opacity: pressed ? 0.5 : 1,
          })}
        >
          <Feather name="x" size={14} color={T.ink50} />
        </Pressable>
      </Pressable>
    </View>
  );
}

function SwipeableRow({
  onUnwatch,
  children,
}: {
  onUnwatch: () => void;
  children: React.ReactNode;
}) {
  // We fire the unwatch when the right action panel actually opens, then
  // close the swipeable so its visual state doesn't get out of sync (the
  // row is about to disappear from the list anyway, but keeping the
  // gesture state clean avoids stale opens on undo).
  const ref = useRef<SwipeableMethods>(null);
  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={2}
      rightThreshold={56}
      overshootRight={false}
      renderRightActions={(_progress, translation) => (
        <UnwatchAction translation={translation} />
      )}
      onSwipeableOpen={direction => {
        if (direction === 'right') {
          ref.current?.close();
          onUnwatch();
        }
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

function UnwatchAction({ translation }: { translation: SharedValue<number> }) {
  // Translation is negative when swiping from the right edge inward; we
  // mirror it so the action slides with the gesture instead of staying
  // flush against the right edge.
  const style = useAnimatedStyle(() => {
    const t = interpolate(translation.value, [-96, 0], [0, 96], 'clamp');
    return { transform: [{ translateX: t }] };
  });
  return (
    <Animated.View
      style={[
        {
          width: 96,
          backgroundColor: T.loss,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
        },
        style,
      ]}
    >
      <Feather name="trash-2" size={16} color="#fff" />
      <Text
        style={{
          fontFamily: fontFamily.sansBold,
          fontSize: 11,
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: '#fff',
        }}
      >
        Unwatch
      </Text>
    </Animated.View>
  );
}

type WatchRowProps = {
  row: WatchlistRow;
  density: WatchlistDensity;
  pinned: boolean;
  onTogglePin: () => void;
  onPress: () => void;
};

function WatchRow(props: WatchRowProps) {
  return props.density === 'compact' ? (
    <CompactWatchRow {...props} />
  ) : (
    <ComfortableWatchRow {...props} />
  );
}

function ComfortableWatchRow({ row, pinned, onTogglePin, onPress }: WatchRowProps) {
  const { asset, latestPrice, todayChangePct, signal, closes } = row;
  const tone = recommendationTone(signal.recommendation);
  const toneColor = tone === 'gain' ? T.gain : tone === 'loss' ? T.loss : T.ink70;
  const sparklineColor = todayChangePct == null ? T.ink50 : todayChangePct >= 0 ? T.gain : T.loss;
  const sparkPoints = closes.slice(-30);
  // 22 trading days ≈ 1 calendar month, 66 ≈ 3 months. Same constants the
  // momentum indicator uses so the row badge and the indicator agree.
  const r1m = trailingReturn(closes, 22);
  const r3m = trailingReturn(closes, 66);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: pinned ? T.ink : T.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: 10,
          gap: 12,
        }}
      >
        <PinButton pinned={pinned} onPress={onTogglePin} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text
              style={{
                fontFamily: fontFamily.sansBold,
                fontSize: 15,
                color: T.ink,
                letterSpacing: 0.2,
              }}
            >
              {asset.symbol}
            </Text>
            <Text
              style={{
                fontFamily: fontFamily.sans,
                fontSize: 10,
                letterSpacing: 0.8,
                textTransform: 'uppercase',
                color: T.ink50,
              }}
            >
              {asset.asset_class}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fontFamily.sans,
              fontSize: 12,
              color: T.ink50,
              marginTop: 2,
            }}
          >
            {asset.name}
          </Text>
        </View>

        <SignalPill recommendation={signal.recommendation} score={signal.score} />
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 12,
          paddingHorizontal: 16,
          paddingBottom: 10,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: fontFamily.sansSemibold,
              fontSize: 9,
              letterSpacing: 0.8,
              textTransform: 'uppercase',
              color: T.ink50,
            }}
          >
            Last close · {asset.native_currency}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
            <Num size={18} weight={600}>
              {latestPrice != null ? latestPrice.toFixed(2) : '—'}
            </Num>
            {todayChangePct != null && (
              <Num size={12} weight={600} color={todayChangePct >= 0 ? T.gain : T.loss}>
                {todayChangePct >= 0 ? '+' : ''}
                {(todayChangePct * 100).toFixed(2)}%
              </Num>
            )}
          </View>
          <Text
            style={{
              fontFamily: fontFamily.serifItalic,
              fontStyle: 'italic',
              fontSize: 12,
              color: toneColor,
              marginTop: 4,
              lineHeight: 16,
            }}
            numberOfLines={2}
          >
            {summaryRationale(row)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <View style={{ width: 110, height: 38 }}>
            <Sparkline points={sparkPoints} width={110} height={38} color={sparklineColor} showDot={false} />
          </View>
          <ReturnBadges r1m={r1m} r3m={r3m} />
        </View>
      </View>
    </Pressable>
  );
}

function CompactWatchRow({ row, pinned, onTogglePin, onPress }: WatchRowProps) {
  const { asset, latestPrice, todayChangePct, signal } = row;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: pinned ? T.ink : T.border,
        opacity: pressed ? 0.85 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 10,
        gap: 10,
      })}
    >
      <PinButton pinned={pinned} onPress={onTogglePin} small />
      <View style={{ width: 72 }}>
        <Text
          numberOfLines={1}
          style={{
            fontFamily: fontFamily.sansBold,
            fontSize: 13,
            color: T.ink,
            letterSpacing: 0.2,
          }}
        >
          {asset.symbol}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontFamily: fontFamily.sans,
          fontSize: 11,
          color: T.ink50,
        }}
      >
        {asset.name}
      </Text>
      <View style={{ alignItems: 'flex-end', minWidth: 70 }}>
        <Num size={12} weight={600}>
          {latestPrice != null ? latestPrice.toFixed(2) : '—'}
        </Num>
        {todayChangePct != null && (
          <Num size={10} weight={600} color={todayChangePct >= 0 ? T.gain : T.loss}>
            {todayChangePct >= 0 ? '+' : ''}
            {(todayChangePct * 100).toFixed(2)}%
          </Num>
        )}
      </View>
      <CompactSignalPip recommendation={signal.recommendation} score={signal.score} />
    </Pressable>
  );
}

function PinButton({
  pinned,
  onPress,
  small,
}: {
  pinned: boolean;
  onPress: () => void;
  small?: boolean;
}) {
  // Stop propagation so tapping the pin doesn't navigate to the asset detail.
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityLabel={pinned ? 'Unpin asset' : 'Pin asset'}
      style={({ pressed }) => ({
        padding: 2,
        opacity: pressed ? 0.5 : 1,
      })}
    >
      <Feather
        name="bookmark"
        size={small ? 13 : 15}
        color={pinned ? T.accent : T.ink30}
      />
    </Pressable>
  );
}

function ReturnBadges({ r1m, r3m }: { r1m: number | null; r3m: number | null }) {
  if (r1m == null && r3m == null) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <ReturnBadge label="1m" value={r1m} />
      <ReturnBadge label="3m" value={r3m} />
    </View>
  );
}

function ReturnBadge({ label, value }: { label: string; value: number | null }) {
  const color = value == null ? T.ink30 : value >= 0 ? T.gain : T.loss;
  const display =
    value == null ? '—' : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
      <Text
        style={{
          fontFamily: fontFamily.sansSemibold,
          fontSize: 9,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          color: T.ink50,
        }}
      >
        {label}
      </Text>
      <Text style={{ fontFamily: fontFamily.mono, fontSize: 10, color }}>{display}</Text>
    </View>
  );
}

function CompactSignalPip({ recommendation, score }: { recommendation: Recommendation; score: number }) {
  const tone = recommendationTone(recommendation);
  const fill = tone === 'gain' ? T.gain : tone === 'loss' ? T.loss : T.ink;
  return (
    <View
      style={{
        paddingHorizontal: 6,
        paddingVertical: 3,
        backgroundColor: fill,
        alignItems: 'center',
        minWidth: 44,
      }}
    >
      <Text
        style={{
          fontFamily: fontFamily.sansBold,
          fontSize: 9,
          letterSpacing: 1,
          color: '#fff',
          textTransform: 'uppercase',
        }}
      >
        {recommendationLabel(recommendation)}
      </Text>
      <Text
        style={{
          fontFamily: fontFamily.mono,
          fontSize: 9,
          color: 'rgba(255,255,255,0.78)',
        }}
      >
        {score >= 0 ? '+' : ''}
        {score}
      </Text>
    </View>
  );
}

function SignalPill({ recommendation, score }: { recommendation: Recommendation; score: number }) {
  const tone = recommendationTone(recommendation);
  const fill = tone === 'gain' ? T.gain : tone === 'loss' ? T.loss : T.ink;
  return (
    <View
      style={{
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: fill,
        alignItems: 'center',
        minWidth: 78,
      }}
    >
      <Text
        style={{
          fontFamily: fontFamily.sansBold,
          fontSize: 10,
          letterSpacing: 1.4,
          color: '#fff',
          textTransform: 'uppercase',
        }}
      >
        {recommendationLabel(recommendation)}
      </Text>
      <Text
        style={{
          fontFamily: fontFamily.mono,
          fontSize: 10,
          color: 'rgba(255,255,255,0.78)',
          marginTop: 1,
        }}
      >
        {score >= 0 ? '+' : ''}
        {score}
      </Text>
    </View>
  );
}

function summaryRationale(row: WatchlistRow): string {
  // Pick the indicator that's pulling hardest in the direction of the signal
  // and quote its rationale verbatim. That keeps the row honest — the score
  // isn't a black box, it's whatever the dominant indicator is saying.
  const tone = recommendationTone(row.signal.recommendation);
  const wanted = tone === 'gain' ? 'bullish' : tone === 'loss' ? 'bearish' : 'neutral';
  const candidates = row.indicators.filter(i => i.verdict === wanted && i.value != null);
  const ind = candidates[0] ?? row.indicators.find(i => i.value != null);
  if (!ind) return 'Need a few more days of data to read the setup.';
  return ind.rationale;
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <View style={{ paddingHorizontal: 22, marginTop: 8 }}>
      <View
        style={{
          backgroundColor: T.card,
          borderWidth: 1,
          borderColor: T.border,
          paddingHorizontal: 22,
          paddingVertical: 26,
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Feather name="eye" size={22} color={T.ink30} />
        <Text
          style={{
            fontFamily: fontFamily.serif,
            fontSize: 18,
            fontWeight: '500',
            color: T.ink,
            textAlign: 'center',
          }}
        >
          Nothing on the watchlist yet
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.sans,
            fontSize: 13,
            color: T.ink50,
            textAlign: 'center',
            lineHeight: 19,
          }}
        >
          Add a stock, crypto, or metal you want the app to follow. It'll fetch the prices,
          compute the indicators, and show you whether the setup looks like a buy.
        </Text>
        <Pressable
          onPress={onAdd}
          style={({ pressed }) => ({
            marginTop: 6,
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: T.accent,
            opacity: pressed ? 0.85 : 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          })}
        >
          <Feather name="plus" size={14} color="#fff" />
          <Text style={{ fontFamily: fontFamily.sansBold, color: '#fff', fontSize: 13, letterSpacing: 0.4 }}>
            Add an asset
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
