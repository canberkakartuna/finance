import { Pressable, Text, type ViewStyle, type StyleProp } from 'react-native';
import { T, fontFamily } from '@theme/tokens';

export type ChipProps = {
  children: string;
  selected?: boolean;
  onPress?: () => void;
  rounded?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Chip({ children, selected = false, onPress, rounded = false, style }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        {
          paddingVertical: 8,
          paddingHorizontal: 14,
          backgroundColor: selected ? T.ink : 'transparent',
          borderWidth: 1,
          borderColor: selected ? T.ink : T.border,
          borderRadius: rounded ? 14 : 0,
        },
        style,
      ]}
    >
      <Text
        style={{
          fontFamily: fontFamily.sansSemibold,
          fontSize: rounded ? 12 : 13,
          color: selected ? '#fff' : T.ink70,
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}
