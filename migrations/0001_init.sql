-- Kort Nyhet initial schema. Timestamps are ISO 8601 UTC without milliseconds.
CREATE TABLE categories (
  id         INTEGER PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE cards (
  id           TEXT PRIMARY KEY,
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  headline     TEXT NOT NULL CHECK (length(headline) <= 100),
  summary      TEXT NOT NULL CHECK (length(summary) <= 400),
  image_key    TEXT,
  image_alt    TEXT,
  source_name  TEXT NOT NULL,
  source_url   TEXT NOT NULL CHECK (source_url LIKE 'https://%'),
  teaser       TEXT,
  author       TEXT,
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_at TEXT,
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX idx_cards_feed ON cards(status, published_at DESC);
CREATE INDEX idx_cards_cat_feed ON cards(category_id, status, published_at DESC);

CREATE TABLE editors (
  email      TEXT PRIMARY KEY,
  role       TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('editor','admin')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE audit_log (
  id      INTEGER PRIMARY KEY,
  at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  email   TEXT NOT NULL,
  action  TEXT NOT NULL,
  card_id TEXT
);
CREATE INDEX idx_audit_card ON audit_log(card_id);
