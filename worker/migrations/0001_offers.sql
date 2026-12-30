CREATE TABLE offers (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  -- SHA-256 of the key the sender's browser made up: a repeated send is recognised, and only it may add pictures.
  key_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'answered', 'agreed', 'declined')),
  company TEXT NOT NULL,
  person TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  duration TEXT NOT NULL,
  support TEXT NOT NULL,
  amount INTEGER,
  choice TEXT NOT NULL,
  language TEXT NOT NULL
);
CREATE INDEX offers_by_date ON offers (created_at DESC);
-- One row for each picture, as base64: a row in D1 holds at most 2 MB.
CREATE TABLE images (
  offer_id TEXT NOT NULL REFERENCES offers (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (offer_id, kind)
);
CREATE TABLE counters (year INTEGER PRIMARY KEY, last INTEGER NOT NULL);
-- Who tried what and when, for the limits. Addresses are stored only as a salted hash and for a day.
CREATE TABLE attempts (kind TEXT NOT NULL, who TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX attempts_by_who ON attempts (kind, who, at);
CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
