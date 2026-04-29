import { View, Text, type ViewStyle, type StyleProp } from 'react-native';
import { T, fontFamily } from '@theme/tokens';

export type SectionHeaderProps = {
  // Primary label, e.g. "BIST" or "A".
  children: React.ReactNode;
  // Optional second-line subtitle, e.g. "Borsa Istanbul".
  subtitle?: string;
  // Optional right-side slot for totals, percentages, or actions.
  right?: React.ReactNode;
  // Glossary letter sections render the title in serif accent (see ScreenGlossary).
  variant?: 'asset-class' | 'letter';
  style?: StyleProp<ViewStyle>;
};

export function SectionHeader({ children, subtitle, right, variant = 'asset-class', style }: SectionHeaderProps) {
  if (variant === 'letter') {
    return (
      <View
        style={[
          {
            paddingHorizontal: 22,
            paddingTop: 14,
            paddingBottom: 8,
            backgroundColor: T.paperHi,
            borderTopWidth: 1,
            borderTopColor: T.border,
            borderBottomWidth: 1,
            borderBottomColor: T.border,
          },
          style,
        ]}
      >
        <Text
          style={{
            fontFamily: fontFamily.serifBold,
            fontSize: 18,
            color: T.accent,
            letterSpacing: -0.3,
          }}
        >
          {children}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'baseline',
          gap: 12,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: 10,
          backgroundColor: T.paperHi,
          borderTopWidth: 1,
          borderTopColor: T.border,
          borderBottomWidth: 1,
          borderBottomColor: T.border,
        },
        style,
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: fontFamily.sansBold,
            fontSize: 13,
            letterSpacing: 0.5,
            color: T.ink,
          }}
        >
          {children}
        </Text>
        {subtitle && (
          <Text
            style={{
              fontFamily: fontFamily.sans,
              fontSize: 11,
              color: T.ink50,
              marginTop: 1,
            }}
          >
            {subtitle}
          </Text>
        )}
      </View>
      {right && <View style={{ alignItems: 'flex-end' }}>{right}</View>}
    </View>
  );
}
