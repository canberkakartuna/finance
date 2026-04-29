import { ScrollView, View, Text, Pressable, Switch, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import { Card, Label, VerboseExplanation } from '@components';
import { useSettings } from '@stores/settings';
import { useLearning } from '@stores/learning';
import { usePortfolio } from '@stores/portfolio';
import { useSync } from '@stores/sync';
import { resetDatabase } from '@db/client';
import { formatDateShort } from '@utils/dates';

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const verbose = useSettings(s => s.verbose);
  const setVerbose = useSettings(s => s.setVerbose);
  const syncing = useSync(s => s.syncing);
  const lastSyncAt = useSync(s => s.lastSyncAt);
  const syncError = useSync(s => s.error);
  const refresh = useSync(s => s.refresh);

  const onResetDb = () => {
    Alert.alert(
      'Reset database?',
      'This clears your watchlist, all cached prices, and settings. The glossary will be re-seeded. Cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetDatabase();
            await Promise.all([
              useSettings.getState().hydrate(),
              useLearning.getState().load(),
              usePortfolio.getState().load(),
              useSync.getState().hydrate(),
            ]);
            Alert.alert('Database reset', 'All data cleared and glossary re-seeded.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.paper }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ paddingHorizontal: 22, paddingTop: 14, paddingBottom: 18 }}>
        <Text
          style={{
            fontFamily: fontFamily.serif,
            fontSize: 28,
            fontWeight: '500',
            letterSpacing: -0.5,
            color: T.ink,
          }}
        >
          More
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.sans,
            fontSize: 13,
            color: T.ink50,
            marginTop: 4,
          }}
        >
          Settings, beginner mode, and a bit about Finance.
        </Text>
      </View>

      {/* Sync */}
      <View style={{ paddingHorizontal: 22, marginBottom: 22 }}>
        <Label>Prices</Label>
        <Card style={{ marginTop: 8, paddingHorizontal: 16, paddingVertical: 14 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontFamily.sansSemibold, fontSize: 14, color: T.ink }}>
                {syncing ? 'Syncing…' : syncError ? 'Last sync failed' : lastSyncAt > 0 ? 'Up to date' : 'Never synced'}
              </Text>
              <Text
                style={{
                  fontFamily: fontFamily.mono,
                  fontSize: 11,
                  color: syncError ? T.loss : T.ink50,
                  marginTop: 4,
                }}
              >
                {lastSyncAt > 0
                  ? `last sync ${formatDateShort(lastSyncAt)} ${new Date(lastSyncAt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Tap below to fetch the latest prices and FX rates.'}
              </Text>
              {syncError && (
                <Text style={{ fontFamily: fontFamily.sans, fontSize: 11, color: T.loss, marginTop: 4 }}>
                  {syncError}
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => !syncing && refresh()}
              style={({ pressed }) => ({
                paddingHorizontal: 14,
                paddingVertical: 8,
                backgroundColor: T.ink,
                opacity: pressed || syncing ? 0.7 : 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              })}
            >
              {syncing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Feather name="refresh-cw" size={13} color="#fff" />
              )}
              <Text style={{ fontFamily: fontFamily.sansBold, fontSize: 13, color: '#fff', letterSpacing: 0.3 }}>
                Sync now
              </Text>
            </Pressable>
          </View>
        </Card>
        <VerboseExplanation>
          Finance pulls daily prices for every asset on your watchlist from Yahoo Finance — no
          account, no API key. Sync runs automatically when you open the app if it's been
          more than an hour, but you can also tap above to force it.
        </VerboseExplanation>
      </View>

      {/* Beginner mode */}
      <View style={{ paddingHorizontal: 22 }}>
        <Label>Beginner mode</Label>
        <Card style={{ marginTop: 8, paddingHorizontal: 16, paddingVertical: 14 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontFamily.sansSemibold, fontSize: 14, color: T.ink }}>
                Verbose explanations
              </Text>
              <Text
                style={{
                  fontFamily: fontFamily.sans,
                  fontSize: 12,
                  color: T.ink50,
                  marginTop: 2,
                  lineHeight: 17,
                }}
              >
                Show italic explanations on every screen. Turn off for a compact view once
                you're comfortable.
              </Text>
            </View>
            <Switch
              value={verbose}
              onValueChange={setVerbose}
              trackColor={{ false: T.ink10, true: T.accent }}
              thumbColor="#fff"
              ios_backgroundColor={T.ink10}
            />
          </View>
        </Card>
        <VerboseExplanation>
          When verbose mode is on, every screen shows extra paragraphs that explain what the
          numbers mean and how they were calculated. Toggle off to focus on the data itself.
        </VerboseExplanation>
      </View>

      {/* Onboarding re-launch */}
      <View style={{ paddingHorizontal: 22, marginTop: 22 }}>
        <Label>Lessons</Label>
        <RowButton
          icon="book-open"
          title="Replay onboarding"
          subtitle="The 4 starter lessons"
          onPress={() => router.push('/onboarding' as never)}
        />
      </View>

      {/* About */}
      <View style={{ paddingHorizontal: 22, marginTop: 22 }}>
        <Label>About</Label>
        <Card style={{ marginTop: 8, paddingHorizontal: 16, paddingVertical: 16 }}>
          <Text
            style={{
              fontFamily: fontFamily.serif,
              fontSize: 18,
              fontWeight: '500',
              color: T.ink,
            }}
          >
            Finance
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.sans,
              fontSize: 13,
              color: T.ink70,
              marginTop: 4,
              lineHeight: 19,
            }}
          >
            A watchlist that watches back. Add an asset, the app fetches its prices, computes
            the indicators, and shows you whether the setup looks like a buy, hold, or sell —
            with a tap-to-explain on every number. Decision support, not advice.
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.mono,
              fontSize: 11,
              color: T.ink50,
              marginTop: 10,
            }}
          >
            v0.2.0 · watchlist + signals · offline-first
          </Text>
        </Card>
      </View>

      {/* Dev tools */}
      <View style={{ paddingHorizontal: 22, marginTop: 22 }}>
        <Label>Developer</Label>
        <RowButton
          icon="trash-2"
          title="Reset database"
          subtitle="Clear all data and re-seed the glossary"
          destructive
          onPress={onResetDb}
        />
      </View>
    </ScrollView>
  );
}

function RowButton({
  icon,
  title,
  subtitle,
  onPress,
  destructive,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        marginTop: 8,
        backgroundColor: T.card,
        borderWidth: 1,
        borderColor: T.border,
        paddingHorizontal: 16,
        paddingVertical: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Feather name={icon} size={18} color={destructive ? T.loss : T.ink70} />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: fontFamily.sansSemibold,
            fontSize: 14,
            color: destructive ? T.loss : T.ink,
          }}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            style={{ fontFamily: fontFamily.sans, fontSize: 12, color: T.ink50, marginTop: 2 }}
          >
            {subtitle}
          </Text>
        )}
      </View>
      <Feather name="chevron-right" size={16} color={T.ink50} />
    </Pressable>
  );
}
