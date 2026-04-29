import * as SQLite from 'expo-sqlite';
import { MIGRATION_001 } from './migrations/001_init';
import glossarySeed from './seed/glossary.json';
import learningSeed from './seed/learning-cards.json';

const DB_NAME = 'finance.db';
const SCHEMA_VERSION = 1;

let cached: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (cached) return cached;
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`);
  await migrate(db);
  await seedIfEmpty(db);
  cached = db;
  return db;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  // Ensure settings table exists before reading the version, then run migrations idempotently.
  await db.execAsync(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM settings WHERE key = 'schema_version'`
  );
  const current = row ? Number(row.value) : 0;

  if (current < 1) {
    await db.execAsync(MIGRATION_001);
  }
}

type GlossaryEntry = {
  id: string;
  term: string;
  abbreviation?: string;
  category: string;
  simple_definition: string;
  why_it_matters: string;
  worked_example: string;
  related_terms?: string[];
};

type LearningCard = {
  id: string;
  title: string;
  body_md: string;
  related_term_id?: string;
};

async function seedIfEmpty(db: SQLite.SQLiteDatabase): Promise<void> {
  const gCount = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM glossary`);
  if (gCount && gCount.n === 0) {
    for (const e of glossarySeed as GlossaryEntry[]) {
      await db.runAsync(
        `INSERT INTO glossary
          (id, term, abbreviation, category, simple_definition, why_it_matters, worked_example, related_terms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        e.id,
        e.term,
        e.abbreviation ?? null,
        e.category,
        e.simple_definition,
        e.why_it_matters,
        e.worked_example,
        JSON.stringify(e.related_terms ?? [])
      );
    }
  }

  const lCount = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM learning_cards`);
  if (lCount && lCount.n === 0) {
    for (const c of learningSeed as LearningCard[]) {
      await db.runAsync(
        `INSERT INTO learning_cards (id, title, body_md, related_term_id)
         VALUES (?, ?, ?, ?)`,
        c.id,
        c.title,
        c.body_md,
        c.related_term_id ?? null
      );
    }
  }
}

// Dev-only: nuke and re-init. Wired from the More screen's reset action.
export async function resetDatabase(): Promise<void> {
  if (cached) {
    await cached.closeAsync();
    cached = null;
  }
  await SQLite.deleteDatabaseAsync(DB_NAME);
  await getDb();
}

export { SCHEMA_VERSION };
