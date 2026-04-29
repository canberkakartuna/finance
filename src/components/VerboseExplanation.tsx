import { View, Text, type TextStyle } from 'react-native';
import { T, fontFamily } from '@theme/tokens';
import { useSettings } from '@stores/settings';

// Italic Fraunces, 14px, left border 2px solid accent. Hidden when settings.verbose is false.
// Children may include text nodes and inline GlossaryLink components.
export function VerboseExplanation({ children }: { children: React.ReactNode }) {
  const verbose = useSettings(s => s.verbose);
  if (!verbose) return null;

  const baseTextStyle: TextStyle = {
    fontFamily: fontFamily.serifItalic,
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 22,
    color: T.ink70,
  };

  return (
    <View
      style={{
        borderLeftWidth: 2,
        borderLeftColor: T.accent,
        paddingLeft: 14,
        paddingVertical: 6,
        marginVertical: 12,
      }}
    >
      <Text style={baseTextStyle}>{children}</Text>
    </View>
  );
}
