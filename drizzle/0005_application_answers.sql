CREATE UNIQUE INDEX applications_owner_id_unique ON applications(owner_id,id);
CREATE TABLE application_answers (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  application_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 500),
  answer TEXT NOT NULL CHECK(length(trim(answer)) BETWEEN 1 AND 20000),
  state TEXT NOT NULL CHECK(state IN ('draft','submitted','unknown')),
  origin TEXT NOT NULL CHECK(origin IN ('manual','agent')),
  position INTEGER NOT NULL CHECK(position >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(owner_id,application_id) REFERENCES applications(owner_id,id) ON DELETE CASCADE
);
CREATE INDEX application_answers_order ON application_answers(owner_id,application_id,position,id);
