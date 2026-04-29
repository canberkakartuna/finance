import { Pressable, Text, type ViewStyle, type StyleProp } from 'react-native';
import { T, fontFamily } from '@theme/tokens';

export type PrimaryButtonProps = {
  children: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function PrimaryButton({ children, onPress, disabled, style }: PrimaryButtonProps) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        {
          backgroundColor: disabled ? T.ink30 : T.accent,
          paddingVertical: 14,
          alignItems: 'center',
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Text
        style={{
          fontFamily: fontFamily.sansBold,
          fontSize: 15,
          color: '#fff',
          letterSpacing: 0.3,
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}
