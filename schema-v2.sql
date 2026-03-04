-- RookOS SQLite Schema v2 — Single Source of Truth
-- Run with: sqlite3 rook.db < schema-v2.sql

-- Core state table (single row)
CREATE TABLE IF NOT EXISTS rook_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),  -- Force single row
  status TEXT DEFAULT 'available',         -- available, delegating, busy, offline
  current_task TEXT,
  last_action TEXT,
  started_at TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Initialize single row if not exists
INSERT OR IGNORE INTO rook_state (id, status) VALUES (1, 'available');

-- Active sub-agents
CREATE TABLE IF NOT EXISTS subagents (
  id TEXT PRIMARY KEY,
  task TEXT NOT NULL,
  status TEXT DEFAULT 'QUEUED',  -- QUEUED, RUNNING, COMPLETE, FAILED, STALE
  progress INTEGER DEFAULT 0,
  started_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  details TEXT  -- JSON array of detail items
);

-- Activity log (recent actions)
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  actor TEXT DEFAULT 'Rook',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Stats cache (updated on changes)
CREATE TABLE IF NOT EXISTS stats (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  backlog INTEGER DEFAULT 0,
  pending INTEGER DEFAULT 0,
  planning INTEGER DEFAULT 0,
  active INTEGER DEFAULT 0,
  done INTEGER DEFAULT 0,
  critical INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO stats (id) VALUES (1);

-- Alerts (active alerts)
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level TEXT DEFAULT 'info',  -- info, warning, critical
  message TEXT NOT NULL,
  dismissed INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_subagents_status ON subagents(status);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_dismissed ON alerts(dismissed);

-- Trigger: Auto-update rook_state.updated_at on change
CREATE TRIGGER IF NOT EXISTS update_rook_timestamp 
AFTER UPDATE ON rook_state
BEGIN
  UPDATE rook_state SET updated_at = datetime('now') WHERE id = 1;
END;

-- Trigger: Auto-update subagent.updated_at on change
CREATE TRIGGER IF NOT EXISTS update_subagent_timestamp
AFTER UPDATE ON subagents
BEGIN
  UPDATE subagents SET updated_at = datetime('now') WHERE id = NEW.id;
END;

-- Trigger: Keep only last 50 activity log entries
CREATE TRIGGER IF NOT EXISTS trim_activity_log
AFTER INSERT ON activity_log
BEGIN
  DELETE FROM activity_log WHERE id NOT IN (
    SELECT id FROM activity_log ORDER BY created_at DESC LIMIT 50
  );
END;

-- Trigger: Auto-clean completed subagents after 1 hour
-- (Run via cron, not trigger - SQLite doesn't support time-based triggers)
