import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, Pressable, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import { Chip, SectionHeader, VerboseExplanation } from '@components';
import { useLearning } from '@stores/learning';
import { searchGlossary, type GlossaryEntry, type GlossaryCategory } from '@db/repositories/glossary';

const CATEGORIES: ('All' | GlossaryCategory)[] = ['All', 'Returns', 'Risk', 'Basics', 'Tax', 'Crypto', 'FX'];

export default function GlossaryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const fullList = useLearning(s => s.glossary);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | GlossaryCategory>('All');
  const [searchResults, setSearchResults] = useState<GlossaryEntry[] | null>(null);

  // Debounced FTS search
  useEffect(() => {
    if (!query.trim()) {
      setSearchResults(null);
      return;
    }
    let cancelled = false;
    const handle = setTimeout(async () => {
      const results = await searchGlossary(query);
      if (!cancelled) setSearchResults(results);
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query]);

  const filtered = useMemo(() => {
    const base = searchResults ?? fullList;
    if (category === 'All') return base;
    return base.filter(e => e.category === category);
  }, [searchResults, fullList, category]);

  // Group alphabetically by first letter for display
  const grouped = useMemo(() => {
    const map = new Map<string, GlossaryEntry[]>();
    for (const e of filtered) {
      const letter = e.term[0]?.toUpperCase() ?? '#';
      const arr = map.get(letter);
      if (arr) arr.push(e);
      else map.set(letter, [e]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  return (
    <View style={{ flex: 1, backgroundColor: T.paper }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ paddingHorizontal: 22, paddingTop: 14, paddingBottom: 10 }}>
          <Text
            style={{
              fontFamily: fontFamily.serif,
              fontSize: 28,
              fontWeight: '500',
              letterSpacing: -0.5,
              color: T.ink,
            }}
          >
            Glossary
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.sans,
              fontSize: 13,
              color: T.ink50,
              marginTop: 4,
            }}
          >
            {fullList.length} essential terms, in plain language
          </Text>

          {/* Search */}
          <View
            style={{
              marginTop: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: T.card,
              borderWidth: 1,
              borderColor: T.border,
              paddingHorizontal: 14,
              paddingVertical: 11,
            }}
          >
            <Feather name="search" size={16} color={T.ink50} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search any term…"
              placeholderTextColor={T.ink50}
              style={{
                flex: 1,
                fontFamily: fontFamily.sans,
                fontSize: 14,
                color: T.ink,
                padding: 0,
              }}
              autoCorrect={false}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')}>
                <Feather name="x" size={16} color={T.ink50} />
              </Pressable>
            ) : null}
          </View>

          {/* Category chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingTop: 14 }}
          >
            {CATEGORIES.map(c => (
              <Chip
                key={c}
                rounded
                selected={category === c}
                onPress={() => setCategory(c)}
              >
                {c}
              </Chip>
            ))}
          </ScrollView>

          <VerboseExplanation>
            Every term used anywhere in the app links here. Search by full word or abbreviation.
          </VerboseExplanation>
        </View>

        {filtered.length === 0 ? (
          <View style={{ padding: 32, alignItems: 'center', gap: 8 }}>
            <Feather name="search" size={22} color={T.ink30} />
            <Text style={{ fontFamily: fontFamily.sans, fontSize: 13, color: T.ink50 }}>
              No matches{query ? ` for "${query}"` : ''}
            </Text>
          </View>
        ) : (
          grouped.map(([letter, entries]) => (
            <View key={letter}>
              <SectionHeader variant="letter">{letter}</SectionHeader>
              {entries.map((e, i) => (
                <Pressable
                  key={e.id}
                  onPress={() => router.push(`/term/${e.id}` as never)}
                  style={({ pressed }) => ({
                    backgroundColor: T.card,
                    paddingHorizontal: 22,
                    paddingVertical: 14,
                    borderBottomWidth: i === entries.length - 1 ? 0 : 1,
                    borderBottomColor: T.border,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Text
                      style={{
                        fontFamily: fontFamily.serif,
                        fontSize: 16,
                        fontWeight: '500',
                        letterSpacing: -0.2,
                        color: T.ink,
                        flexShrink: 1,
                      }}
                    >
                      {e.term}
                    </Text>
                    {e.abbreviation && (
                      <Text
                        style={{ fontFamily: fontFamily.mono, fontSize: 11, color: T.ink50 }}
                      >
                        · {e.abbreviation}
                      </Text>
                    )}
                    <Text
                      style={{
                        marginLeft: 'auto',
                        fontFamily: fontFamily.sansSemibold,
                        fontSize: 10,
                        letterSpacing: 0.5,
                        textTransform: 'uppercase',
                        color: T.ink50,
                      }}
                    >
                      {e.category}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: fontFamily.sans,
                      fontSize: 13,
                      color: T.ink70,
                      marginTop: 4,
                      lineHeight: 19,
                    }}
                  >
                    {e.simple_definition}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}
