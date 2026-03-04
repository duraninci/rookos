-- RookOS Event-Driven Project State (merged from project-context-sync)
-- Run with: sqlite3 rook.db < schema.sql

-- Events table - captures EVERYTHING that happens
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT,                    -- links to tasks.json task ID (optional)
  event_type TEXT NOT NULL,        -- progress, blocker, decision, pivot, note
  description TEXT NOT NULL,
  context TEXT,                    -- why this happened, additional details
  actor TEXT DEFAULT 'rook',       -- who did this (rook, duran, sub-agent name)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Blockers table - what's stopping progress
CREATE TABLE IF NOT EXISTS blockers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT,
  blocker_text TEXT NOT NULL,
  status TEXT DEFAULT 'open',      -- open, resolved
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP,
  resolution_notes TEXT
);

-- Decisions table - why we chose X over Y
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT,
  decision TEXT NOT NULL,
  reasoning TEXT,                  -- why we made this choice
  alternatives TEXT,               -- what we considered
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_events_task ON events(task_id);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at);
CREATE INDEX IF NOT EXISTS idx_blockers_status ON blockers(status);
