import { createContext, useContext, useRef } from 'react';
import { Text, type TextStyle, type StyleProp } from 'react-native';

// First-use abbreviation expansion. Each <AbbrScope> tracks which abbreviations
// have already been written within its subtree. The first <Abbr> instance for
// a given short form renders the full form with the abbreviation in parens
// ("Profit and Loss (P&L)"); subsequent instances render the short form alone.

const AbbrSeenContext = createContext<Set<string> | null>(null);

export function AbbrScope({ children }: { children: React.ReactNode }) {
  // Lazily-initialized stable Set per mount. Resetting on remount means
  // navigating to a screen always starts fresh.
  const seenRef = useRef<Set<string> | null>(null);
  if (!seenRef.current) seenRef.current = new Set<string>();
  return (
    <AbbrSeenContext.Provider value={seenRef.current}>{children}</AbbrSeenContext.Provider>
  );
}

export type AbbrProps = {
  short: string;
  full: string;
  style?: StyleProp<TextStyle>;
};

export function Abbr({ short, full, style }: AbbrProps) {
  const seen = useContext(AbbrSeenContext);
  // No scope provided: just render the short form so the component is safe to use anywhere.
  if (!seen) return <Text style={style}>{short}</Text>;

  const isFirst = !seen.has(short);
  // Mutating during render is intentional: subsequent renders of THIS instance
  // — and any sibling Abbr with the same short — see the term as "already shown".
  seen.add(short);

  return <Text style={style}>{isFirst ? `${full} (${short})` : short}</Text>;
}
