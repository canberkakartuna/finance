// Schema v1 — watchlist + price history + glossary.
//
// Money is stored as integer minor units (e.g. USD cents) in the asset's
// native currency. The watchlist is just rows in `assets`: a row exists if
// the user is following that asset. The signal/recommendation is computed
// in JS from `prices` history; nothing about it is persisted.
export const MIGRATION_001 = `
CREATE TABLE IF NOT EXISTS assets (
  id              TEXT PRIMARY KEY,
  asset_class     TEXT NOT NULL,
  symbol          TEXT NOT NULL,
  name            TEXT NOT NULL,
  native_currency TEXT NOT NULL,
  unit            TEXT NOT NULL DEFAULT 'unit',
  precision       INTEGER NOT NULL DEFAULT 2,
  created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assets_class ON assets(asset_class);

CREATE TABLE IF NOT EXISTS prices (
  asset_id    TEXT NOT NULL REFERENCES assets(id),
  ts          INTEGER NOT NULL,
  price_minor INTEGER NOT NULL,
  PRIMARY KEY (asset_id, ts)
);

CREATE TABLE IF NOT EXISTS glossary (
  id                TEXT PRIMARY KEY,
  term              TEXT NOT NULL,
  abbreviation      TEXT,
  category          TEXT NOT NULL,
  simple_definition TEXT NOT NULL,
  why_it_matters    TEXT NOT NULL,
  worked_example    TEXT NOT NULL,
  related_terms     TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_glossary_category ON glossary(category);

CREATE VIRTUAL TABLE IF NOT EXISTS glossary_fts USING fts5(
  term, abbreviation, simple_definition,
  content=glossary, content_rowid=rowid
);

CREATE TRIGGER IF NOT EXISTS glossary_ai AFTER INSERT ON glossary BEGIN
  INSERT INTO glossary_fts(rowid, term, abbreviation, simple_definition)
  VALUES (new.rowid, new.term, new.abbreviation, new.simple_definition);
END;
CREATE TRIGGER IF NOT EXISTS glossary_ad AFTER DELETE ON glossary BEGIN
  INSERT INTO glossary_fts(glossary_fts, rowid, term, abbreviation, simple_definition)
  VALUES ('delete', old.rowid, old.term, old.abbreviation, old.simple_definition);
END;
CREATE TRIGGER IF NOT EXISTS glossary_au AFTER UPDATE ON glossary BEGIN
  INSERT INTO glossary_fts(glossary_fts, rowid, term, abbreviation, simple_definition)
  VALUES ('delete', old.rowid, old.term, old.abbreviation, old.simple_definition);
  INSERT INTO glossary_fts(rowid, term, abbreviation, simple_definition)
  VALUES (new.rowid, new.term, new.abbreviation, new.simple_definition);
END;

CREATE TABLE IF NOT EXISTS learning_cards (
  id              TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  body_md         TEXT NOT NULL,
  related_term_id TEXT REFERENCES glossary(id),
  shown_at        INTEGER
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings(key, value) VALUES
  ('verbose', 'true'),
  ('onboarding_completed', 'false'),
  ('last_price_sync', '0'),
  ('schema_version', '1');

-- Drop legacy tables/views that may exist from before the watchlist pivot.
DROP VIEW  IF EXISTS holdings;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS fx_rates;
`;
