import { Text, type TextStyle, type StyleProp } from 'react-native';
import { useRouter } from 'expo-router';
import { T, fontFamily } from '@theme/tokens';

export type GlossaryLinkProps = {
  termId?: string;
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
};

// Dotted-underline accent link that opens the term's detail page.
// `termId` is optional — if omitted the link still renders as styled text
// but does nothing (used in mock copy where the term id isn't decided yet).
export function GlossaryLink({ termId, children, style }: GlossaryLinkProps) {
  const router = useRouter();
  return (
    <Text
      onPress={termId ? () => router.push(`/term/${termId}` as never) : undefined}
      suppressHighlighting
      style={[
        {
          color: T.accent,
          fontFamily: fontFamily.sansSemibold,
          textDecorationLine: 'underline',
          textDecorationStyle: 'dotted',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
