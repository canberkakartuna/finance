import { Text, type TextStyle, type StyleProp } from 'react-native';
import { T, fontFamily } from '@theme/tokens';

type Weight = 400 | 500 | 600 | 700;

const weightToFamily: Record<Weight, string> = {
  400: 'JetBrainsMono_400Regular',
  500: fontFamily.mono,
  600: fontFamily.monoSemibold,
  700: fontFamily.monoBold,
};

export type NumProps = {
  children: React.ReactNode;
  size?: number;
  weight?: Weight;
  color?: string;
  style?: StyleProp<TextStyle>;
};

export function Num({ children, size = 22, weight = 600, color = T.ink, style }: NumProps) {
  return (
    <Text
      style={[
        {
          fontFamily: weightToFamily[weight],
          fontSize: size,
          color,
          fontVariant: ['tabular-nums'],
          letterSpacing: -0.3,
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
