import { create } from 'zustand';
import {
  listGlossary,
  searchGlossary,
  getDailyCard,
  markCardShown,
  type GlossaryEntry,
} from '@db/repositories/glossary';

type LearningState = {
  glossary: GlossaryEntry[];
  glossaryById: Record<string, GlossaryEntry>;
  loaded: boolean;

  dailyCard: { id: string; title: string; body_md: string; related_term_id: string | null } | null;

  load: () => Promise<void>;
  search: (query: string) => Promise<GlossaryEntry[]>;
  markDailyShown: () => Promise<void>;
};

export const useLearning = create<LearningState>((set, get) => ({
  glossary: [],
  glossaryById: {},
  loaded: false,
  dailyCard: null,

  load: async () => {
    const [glossary, dailyCard] = await Promise.all([listGlossary(), getDailyCard()]);
    const byId: Record<string, GlossaryEntry> = {};
    for (const e of glossary) byId[e.id] = e;
    set({ glossary, glossaryById: byId, dailyCard, loaded: true });
  },

  search: async (query) => searchGlossary(query),

  markDailyShown: async () => {
    const card = get().dailyCard;
    if (!card) return;
    await markCardShown(card.id);
  },
}));
