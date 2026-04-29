import { Text, type TextStyle, type StyleProp } from 'react-native';
import { T, fontFamily } from '@theme/tokens';

export type LabelProps = {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  color?: string;
};

export function Label({ children, style, color = T.ink50 }: LabelProps) {
  return (
    <Text
      style={[
        {
          fontFamily: fontFamily.sans,
          fontSize: 11,
          fontWeight: '500',
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          color,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
