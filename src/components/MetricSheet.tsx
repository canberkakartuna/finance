import { useCallback, useEffect, useMemo, useRef } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { create } from 'zustand';
import { useRouter } from 'expo-router';
import { T, fontFamily } from '@theme/tokens';
import { useLearning } from '@stores/learning';
import { Label } from './Label';
import { Num } from './Num';
import { VerboseExplanation } from './VerboseExplanation';

// Each row of the optional `breakdown` block renders as a label/value pair
// in mono — used for the "How yours is calculated" panel.
export type MetricBreakdownRow = {
  label: string;
  value: string;
  emphasis?: boolean;
};

export type MetricSheetContext = {
  // Optional override for the title — if absent, the glossary term's name is used.
  title?: string;
  breakdown?: MetricBreakdownRow[];
  // Free-form supplemental note rendered above the CTA. Useful for screen-specific framing.
  footnote?: string;
};

type MetricSheetState = {
  termId: string | null;
  context: MetricSheetContext;
  setPayload: (termId: string, context: MetricSheetContext) => void;
  clear: () => void;
};

const useMetricSheetStore = create<MetricSheetState>((set) => ({
  termId: null,
  context: {},
  setPayload: (termId, context) => set({ termId, context }),
  clear: () => set({ termId: null, context: {} }),
}));

// Module-level ref so any caller can present/dismiss without prop drilling.
let modalRef: React.RefObject<BottomSheetModal | null> | null = null;

export function openMetricSheet(payload: { termId: string; context?: MetricSheetContext }) {
  useMetricSheetStore.getState().setPayload(payload.termId, payload.context ?? {});
  modalRef?.current?.present();
}

export function closeMetricSheet() {
  modalRef?.current?.dismiss();
}

// Mount this once at the root inside <BottomSheetModalProvider>.
export function MetricSheetHost() {
  const ref = useRef<BottomSheetModal | null>(null);
  const { termId, context, clear } = useMetricSheetStore();
  const term = useLearning(s => (termId ? s.glossaryById[termId] : null));
  const router = useRouter();

  useEffect(() => {
    modalRef = ref;
    return () => {
      modalRef = null;
    };
  }, []);

  const snapPoints = useMemo(() => ['78%'], []);

  const onDismiss = useCallback(() => {
    clear();
  }, [clear]);

  const handleReadFull = useCallback(() => {
    if (!termId) return;
    closeMetricSheet();
    router.push(`/term/${termId}` as never);
  }, [router, termId]);

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snapPoints}
      onDismiss={onDismiss}
      backgroundStyle={{ backgroundColor: T.paper }}
      handleIndicatorStyle={{ backgroundColor: T.ink30, width: 40 }}
      enableDynamicSizing={false}
      enablePanDownToClose
    >
      <BottomSheetView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 32, paddingTop: 4 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 1.5,
                borderColor: T.accent,
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 4,
              }}
            >
              <Text style={{ color: T.accent, fontSize: 13, fontFamily: fontFamily.serifBold }}>i</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: fontFamily.sansSemibold,
                  fontSize: 11,
                  letterSpacing: 1,
                  textTransform: 'uppercase',
                  color: T.accent,
                }}
              >
                You tapped a number
              </Text>
              <Text
                style={{
                  fontFamily: fontFamily.serif,
                  fontSize: 24,
                  fontWeight: '500',
                  letterSpacing: -0.4,
                  lineHeight: 28,
                  color: T.ink,
                  marginTop: 4,
                }}
              >
                {context.title ?? term?.term ?? 'Detail'}
              </Text>
            </View>
          </View>

          {term && (
            <View style={{ marginTop: 18 }}>
              <Label>What this number means</Label>
              <Text
                style={{
                  fontFamily: fontFamily.serif,
                  fontSize: 16,
                  lineHeight: 24,
                  color: T.ink,
                  marginTop: 6,
                }}
              >
                {term.simple_definition}
              </Text>
            </View>
          )}

          {context.breakdown && context.breakdown.length > 0 && (
            <View style={{ marginTop: 22 }}>
              <Label>How yours is calculated</Label>
              <View
                style={{
                  marginTop: 8,
                  backgroundColor: T.card,
                  borderWidth: 1,
                  borderColor: T.border,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
              >
                {context.breakdown.map((row, i) => {
                  const isLast = i === context.breakdown!.length - 1;
                  return (
                    <View
                      key={`${row.label}-${i}`}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        paddingTop: row.emphasis ? 8 : 0,
                        marginTop: row.emphasis ? 8 : 4,
                        borderTopWidth: row.emphasis ? 1 : 0,
                        borderTopColor: T.border,
                        borderStyle: 'dashed',
                        marginBottom: isLast ? 0 : 0,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: fontFamily.mono,
                          fontSize: 12,
                          color: row.emphasis ? T.ink : T.ink70,
                          fontWeight: row.emphasis ? '600' : '400',
                        }}
                      >
                        {row.label}
                      </Text>
                      <Num size={12} weight={row.emphasis ? 700 : 500} color={T.ink}>
                        {row.value}
                      </Num>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {term && (
            <View style={{ marginTop: 22 }}>
              <Label>Why it matters</Label>
              <Text
                style={{
                  fontFamily: fontFamily.sans,
                  fontSize: 14,
                  lineHeight: 22,
                  color: T.ink70,
                  marginTop: 6,
                }}
              >
                {term.why_it_matters}
              </Text>
            </View>
          )}

          {context.footnote && (
            <VerboseExplanation>{context.footnote}</VerboseExplanation>
          )}

          <Pressable
            onPress={handleReadFull}
            style={{
              marginTop: 22,
              backgroundColor: T.ink,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View>
              <Text style={{ fontFamily: fontFamily.sans, fontSize: 11, color: T.ink30 }}>
                Read the full glossary entry
              </Text>
              <Text
                style={{
                  fontFamily: fontFamily.serif,
                  fontSize: 16,
                  fontWeight: '500',
                  color: '#fff',
                  marginTop: 2,
                }}
              >
                {term?.term ?? 'Glossary'}
              </Text>
            </View>
            <Text style={{ color: T.accent, fontSize: 18 }}>→</Text>
          </Pressable>
        </ScrollView>
      </BottomSheetView>
    </BottomSheetModal>
  );
}
