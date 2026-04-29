import { View, type ViewStyle, type StyleProp } from 'react-native';
import { T } from '@theme/tokens';

export type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

// White surface, 1px border, no shadow. Sharp corners (radius 0) per the
// editorial design language. Use for primary content surfaces.
export function Card({ children, style }: CardProps) {
  return (
    <View
      style={[
        {
          backgroundColor: T.card,
          borderWidth: 1,
          borderColor: T.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
