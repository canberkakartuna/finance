import { ScrollView, View, Text, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { T, fontFamily } from '@theme/tokens';
import { Label, VerboseExplanation } from '@components';
import { useLearning } from '@stores/learning';
import { resolveTemplate } from '@utils/template';

export default function TermDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const term = useLearning(s => (id ? s.glossaryById[id] : null));
  const glossaryById = useLearning(s => s.glossaryById);
  // The watchlist app has no per-user portfolio numbers to substitute, so the
  // worked-example handlebars resolve against an empty context — any unknown
  // {{user.x}} renders as "—". The example text in seed/glossary.json was
  // rewritten to read sensibly without substitutions.
  const workedExample = term ? resolveTemplate(term.worked_example, { user: {} }) : '';

  if (!term) {
    return (
      <View style={{ flex: 1, backgroundColor: T.paper, padding: 22, paddingTop: insets.top + 22 }}>
        <Pressable onPress={() => router.back()} style={{ marginBottom: 18 }}>
          <Feather name="chevron-left" size={22} color={T.ink} />
        </Pressable>
        <Text style={{ fontFamily: fontFamily.serif, fontSize: 22, color: T.ink }}>Term not found</Text>
        <Text style={{ fontFamily: fontFamily.sans, fontSize: 13, color: T.ink50, marginTop: 8 }}>
          No glossary entry matches "{id}".
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: T.paper }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingTop: 10,
          paddingBottom: 6,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
        >
          <Feather name="chevron-left" size={22} color={T.ink} />
        </Pressable>
        <Text
          style={{
            flex: 1,
            textAlign: 'center',
            fontFamily: fontFamily.sansSemibold,
            fontSize: 13,
            color: T.ink50,
          }}
        >
          Glossary
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Title block */}
      <View style={{ paddingHorizontal: 22, paddingTop: 14, paddingBottom: 10 }}>
        <Text
          style={{
            fontFamily: fontFamily.sansSemibold,
            fontSize: 11,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: T.accent,
          }}
        >
          {term.category}
        </Text>
        <Text
          style={{
            fontFamily: fontFamily.serif,
            fontSize: 30,
            fontWeight: '500',
            letterSpacing: -0.5,
            color: T.ink,
            marginTop: 6,
            lineHeight: 34,
          }}
        >
          {term.term}
        </Text>
        {term.abbreviation && (
          <Text
            style={{ fontFamily: fontFamily.mono, fontSize: 14, color: T.ink50, marginTop: 4 }}
          >
            {term.abbreviation}
          </Text>
        )}
      </View>

      <View style={{ paddingHorizontal: 22 }}>
        <Label>In plain language</Label>
        <Text
          style={{
            fontFamily: fontFamily.serif,
            fontSize: 17,
            lineHeight: 25,
            color: T.ink,
            marginTop: 6,
          }}
        >
          {term.simple_definition}
        </Text>

        <Label style={{ marginTop: 22 }}>Why it matters</Label>
        <Text
          style={{
            fontFamily: fontFamily.sans,
            fontSize: 14,
            lineHeight: 22,
            color: T.ink70,
            marginTop: 6,
          }}
        >
          {term.why_it_matters}
        </Text>

        <Label style={{ marginTop: 22 }}>Worked example</Label>
        <View
          style={{
            marginTop: 8,
            backgroundColor: T.card,
            borderWidth: 1,
            borderColor: T.border,
            paddingHorizontal: 16,
            paddingVertical: 14,
          }}
        >
          <Text
            style={{ fontFamily: fontFamily.sans, fontSize: 13, color: T.ink70, lineHeight: 20 }}
          >
            {workedExample}
          </Text>
        </View>

        <VerboseExplanation>
          Every term in the glossary is also tappable wherever it appears in the app — that's
          how the indicator pills, signal badges, and explanations stay tied to a single source
          of truth.
        </VerboseExplanation>

        {term.related_terms.length > 0 && (
          <>
            <Label style={{ marginTop: 22 }}>Related terms</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {term.related_terms.map(r => {
                const linked = glossaryById[r];
                return (
                  <Pressable
                    key={r}
                    onPress={() => linked && router.push(`/term/${r}` as never)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      backgroundColor: T.paperHi,
                      borderWidth: 1,
                      borderColor: T.border,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: fontFamily.sans,
                        fontSize: 12,
                        fontWeight: '500',
                        color: linked ? T.ink : T.ink50,
                      }}
                    >
                      {linked?.term ?? r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}
