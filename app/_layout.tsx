import 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, Text, ScrollView } from 'react-native';
import { fontMap } from '@theme/fonts';
import { T, fontFamily } from '@theme/tokens';
import { getDb } from '@db/client';
import { useSettings } from '@stores/settings';
import { useLearning } from '@stores/learning';
import { usePortfolio } from '@stores/portfolio';
import { useSync } from '@stores/sync';
import { MetricSheetHost } from '@components/MetricSheet';
import { ToastHost } from '@components/Toast';
import { AppState } from 'react-native';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontMap);
  const [bootError, setBootError] = useState<Error | null>(null);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await getDb();
        await Promise.all([
          useSettings.getState().hydrate(),
          useLearning.getState().load(),
          usePortfolio.getState().load(),
          useSync.getState().hydrate(),
        ]);
        if (!cancelled) setBooted(true);
        // Best-effort: kick a stale-check sync after the UI has rendered.
        // Failure is non-fatal — UI keeps showing cached values.
        useSync.getState().refreshIfStale().catch(() => undefined);
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        if (!cancelled) {
          setBootError(e);
          setBooted(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-check freshness whenever the app comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        useSync.getState().refreshIfStale().catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if ((fontsLoaded || fontError) && booted) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError, booted]);

  if (!fontsLoaded && !fontError) return null;
  if (!booted) return null;

  if (bootError) {
    return (
      <SafeAreaProvider>
        <ScrollView style={{ flex: 1, backgroundColor: T.paper }} contentContainerStyle={{ padding: 22 }}>
          <Text style={{ fontFamily: fontFamily.serif, fontSize: 24, color: T.loss }}>
            Boot error
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.mono,
              fontSize: 12,
              color: T.ink70,
              marginTop: 12,
              lineHeight: 18,
            }}
          >
            {bootError.message}
          </Text>
          {bootError.stack && (
            <Text
              style={{
                fontFamily: fontFamily.mono,
                fontSize: 10,
                color: T.ink50,
                marginTop: 18,
                lineHeight: 14,
              }}
            >
              {bootError.stack}
            </Text>
          )}
        </ScrollView>
      </SafeAreaProvider>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: T.paper }}>
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: T.paper },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ presentation: 'modal' }} />
            <Stack.Screen name="asset/[id]" />
            <Stack.Screen name="term/[id]" />
          </Stack>
          <MetricSheetHost />
          <ToastHost />
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
