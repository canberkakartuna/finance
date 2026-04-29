import { getDb } from '../client';

export type GlossaryCategory = 'Basics' | 'Returns' | 'Risk' | 'Tax' | 'Crypto' | 'FX';

export type GlossaryRow = {
  id: string;
  term: string;
  abbreviation: string | null;
  category: GlossaryCategory;
  simple_definition: string;
  why_it_matters: string;
  worked_example: string;
  related_terms: string;
};

export type GlossaryEntry = Omit<GlossaryRow, 'related_terms'> & {
  related_terms: string[];
};

function hydrate(row: GlossaryRow): GlossaryEntry {
  let related: string[] = [];
  try {
    const parsed = JSON.parse(row.related_terms);
    if (Array.isArray(parsed)) related = parsed.filter(s => typeof s === 'string');
  } catch {
    // tolerate seed corruption
  }
  return { ...row, related_terms: related };
}

export async function listGlossary(): Promise<GlossaryEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<GlossaryRow>(
    `SELECT * FROM glossary ORDER BY term COLLATE NOCASE`
  );
  return rows.map(hydrate);
}

export async function listByCategory(category: GlossaryCategory): Promise<GlossaryEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<GlossaryRow>(
    `SELECT * FROM glossary WHERE category = ? ORDER BY term COLLATE NOCASE`,
    category
  );
  return rows.map(hydrate);
}

export async function getTerm(id: string): Promise<GlossaryEntry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<GlossaryRow>(`SELECT * FROM glossary WHERE id = ?`, id);
  return row ? hydrate(row) : null;
}

// Full-text search across term, abbreviation, simple_definition.
// Returns FTS-ranked matches; empty query returns alphabetical full list.
export async function searchGlossary(query: string): Promise<GlossaryEntry[]> {
  const trimmed = query.trim();
  if (!trimmed) return listGlossary();
  const db = await getDb();
  // Use prefix match so "div" → diversification, drift, etc.
  const ftsQuery = trimmed
    .split(/\s+/)
    .map(t => `${t.replace(/["']/g, '')}*`)
    .join(' ');
  const rows = await db.getAllAsync<GlossaryRow>(
    `SELECT g.* FROM glossary_fts f
       JOIN glossary g ON g.rowid = f.rowid
      WHERE glossary_fts MATCH ?
      ORDER BY rank`,
    ftsQuery
  );
  return rows.map(hydrate);
}

export async function getDailyCard(): Promise<{ id: string; title: string; body_md: string; related_term_id: string | null } | null> {
  const db = await getDb();
  // Pick the least-recently-shown card; null shown_at first.
  return db.getFirstAsync<{
    id: string; title: string; body_md: string; related_term_id: string | null;
  }>(
    `SELECT id, title, body_md, related_term_id
       FROM learning_cards
      ORDER BY (shown_at IS NULL) DESC, shown_at ASC
      LIMIT 1`
  );
}

export async function markCardShown(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE learning_cards SET shown_at = ? WHERE id = ?`,
    Math.floor(Date.now() / 1000),
    id
  );
}
