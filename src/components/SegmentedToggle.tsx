import { View, Pressable, Text } from 'react-native';
import { T, fontFamily } from '@theme/tokens';

export type SegmentedToggleProps<T extends string> = {
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  // Optional per-option color when selected — e.g. BUY=green, SELL=red.
  selectedColor?: (option: T) => string;
};

export function SegmentedToggle<O extends string>({
  options,
  value,
  onChange,
  selectedColor,
}: SegmentedToggleProps<O>) {
  return (
    <View
      style={{
        flexDirection: 'row',
        borderWidth: 1,
        borderColor: T.border,
      }}
    >
      {options.map((opt, i) => {
        const isSelected = opt === value;
        const bg = isSelected ? selectedColor?.(opt) ?? T.ink : 'transparent';
        const fg = isSelected ? '#fff' : T.ink50;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(opt)}
            style={{
              flex: 1,
              paddingVertical: 12,
              alignItems: 'center',
              backgroundColor: bg,
              borderLeftWidth: i === 0 ? 0 : 1,
              borderLeftColor: T.border,
            }}
          >
            <Text
              style={{
                fontFamily: isSelected ? fontFamily.sansBold : fontFamily.sansSemibold,
                fontSize: 13,
                color: fg,
                letterSpacing: 0.5,
              }}
            >
              {opt}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
