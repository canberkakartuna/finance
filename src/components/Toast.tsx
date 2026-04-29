import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T, fontFamily } from '@theme/tokens';
import { useToast } from '@stores/toast';

// Bottom-anchored single-toast host. Subscribes to the toast store and
// animates each new toast in/out. The host always renders the same
// component instance — only the inner content swaps — so an in-flight
// fade-out doesn't block a fresh toast from appearing.

export function ToastHost() {
  const toast = useToast(s => s.toast);
  const dismissToast = useToast(s => s.dismissToast);
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!toast) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 8, duration: 160, useNativeDriver: true }),
      ]).start();
      return;
    }
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start();

    timerRef.current = setTimeout(() => {
      dismissToast(toast.id);
    }, toast.durationMs ?? 4000);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [toast, dismissToast, opacity, translateY]);

  if (!toast) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        // Lift above the tab bar so the toast doesn't disappear behind it.
        bottom: insets.bottom + 76,
        alignItems: 'center',
        paddingHorizontal: 16,
        opacity,
        transform: [{ translateY }],
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: T.ink,
          paddingVertical: 12,
          paddingLeft: 16,
          paddingRight: toast.actionLabel ? 8 : 16,
          maxWidth: 480,
        }}
      >
        <Text
          numberOfLines={2}
          style={{
            flex: 1,
            fontFamily: fontFamily.sansSemibold,
            fontSize: 13,
            color: '#fff',
            letterSpacing: 0.2,
          }}
        >
          {toast.message}
        </Text>
        {toast.actionLabel && (
          <Pressable
            onPress={() => {
              toast.onAction?.();
              dismissToast(toast.id);
            }}
            hitSlop={6}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 6,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              style={{
                fontFamily: fontFamily.sansBold,
                fontSize: 12,
                letterSpacing: 1,
                textTransform: 'uppercase',
                color: T.accent,
              }}
            >
              {toast.actionLabel}
            </Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}
