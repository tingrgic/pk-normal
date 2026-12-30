-- Only a fingerprint of each session is kept, so a copy of the database opens nothing.
CREATE TABLE sessions (hash TEXT PRIMARY KEY, until INTEGER NOT NULL);
