ALTER TABLE applications ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER application_revision_update
AFTER UPDATE ON applications
WHEN NEW.revision = OLD.revision
BEGIN
  UPDATE applications SET revision = OLD.revision + 1 WHERE id = NEW.id;
END;
CREATE TABLE agent_changes (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  source_key TEXT UNIQUE,
  evidence_json TEXT,
  before_json TEXT NOT NULL,
  after_json TEXT NOT NULL,
  after_revision INTEGER NOT NULL,
  event_id TEXT,
  created_at TEXT NOT NULL,
  undone_at TEXT
);
CREATE INDEX agent_changes_application ON agent_changes (application_id,created_at);
CREATE TABLE agent_thread_links (
  thread_key TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE
);
