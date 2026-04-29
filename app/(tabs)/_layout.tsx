import { useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { View, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import { useSettings } from '@stores/settings';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

const ICON_SIZE = 22;

const TAB_ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  home: 'home',
  watchlist: 'eye',
  glossary: 'book-open',
  more: 'more-horizontal',
};

const TAB_LABELS: Record<string, string> = {
  home: 'Home',
  watchlist: 'Watchlist',
  add: 'Add',
  glossary: 'Glossary',
  more: 'More',
};

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: T.paperHi,
        borderTopWidth: 1,
        borderTopColor: T.border,
        paddingBottom: Math.max(insets.bottom - 4, 4),
      }}
    >
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const isAdd = route.name === 'add';
        const label = TAB_LABELS[route.name] ?? route.name;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingTop: 10,
              paddingBottom: 8,
              gap: 4,
            }}
          >
            {isAdd ? (
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: T.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name="plus" size={22} color="#fff" />
              </View>
            ) : (
              <Feather
                name={TAB_ICONS[route.name] ?? 'circle'}
                size={ICON_SIZE}
                color={isFocused ? T.ink : T.ink50}
                style={{ opacity: isFocused ? 1 : 0.7 }}
              />
            )}
            <Text
              style={{
                fontFamily: isFocused ? fontFamily.sansSemibold : fontFamily.sans,
                fontSize: 10,
                letterSpacing: 0.2,
                color: isFocused ? T.ink : T.ink50,
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const router = useRouter();
  const onboardingCompleted = useSettings(s => s.onboardingCompleted);
  const hydrated = useSettings(s => s.hydrated);

  useEffect(() => {
    if (hydrated && !onboardingCompleted) {
      router.push('/onboarding' as never);
    }
  }, [hydrated, onboardingCompleted, router]);

  return (
    <Tabs
      initialRouteName="home"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="watchlist" />
      <Tabs.Screen name="add" />
      <Tabs.Screen name="glossary" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
