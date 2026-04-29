import { Pressable, View, Text } from 'react-native';
import { T, fontFamily } from '@theme/tokens';
import { Label } from './Label';
import { Num } from './Num';
import {
  openMetricSheet,
  type MetricSheetContext,
} from './MetricSheet';

export type TappableMetricProps = {
  label: string;
  value: string;
  valueColor?: string;
  sub?: string;
  size?: number;
  termId: string;
  context?: MetricSheetContext;
};

// A label/value cell with a dotted underline that opens the Metric Sheet on tap.
// Every displayed number in the app should use this — it's the contract that makes
// "every number is tappable" real.
export function TappableMetric({
  label,
  value,
  valueColor = T.ink,
  sub,
  size = 32,
  termId,
  context,
}: TappableMetricProps) {
  return (
    <Pressable
      onPress={() => openMetricSheet({ termId, context })}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        paddingBottom: 2,
        borderBottomWidth: 1,
        borderBottomColor: T.ink30,
        borderStyle: 'dotted',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Label>{label}</Label>
      <View style={{ marginTop: 4 }}>
        <Num size={size} weight={600} color={valueColor}>
          {value}
        </Num>
      </View>
      {sub && (
        <Text
          style={{
            fontFamily: fontFamily.mono,
            fontSize: 12,
            color: T.ink50,
            fontVariant: ['tabular-nums'],
            marginTop: 2,
          }}
        >
          {sub}
        </Text>
      )}
    </Pressable>
  );
}
