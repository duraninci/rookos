#!/usr/bin/env node
/**
 * RookOS Database CLI — Single Source of Truth
 * 
 * Usage:
 *   node rook-db.js status [available|delegating|busy] [task]
 *   node rook-db.js log "action description"
 *   node rook-db.js subagent add <id> <task>
 *   node rook-db.js subagent update <id> <status> [progress]
 *   node rook-db.js subagent remove <id>
 *   node rook-db.js subagent clean   # Remove completed/stale
 *   node rook-db.js stats [backlog] [pending] [done] [critical]
 *   node rook-db.js alert <level> <message>
 *   node rook-db.js export           # Output current state as JSON
 *   node rook-db.js sync             # Generate state.json from DB
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'rook.db');
const STATE_JSON_PATH = path.join(__dirname, '..', 'state.json');

const db = new Database(DB_PATH);

// Commands
const commands = {
  status: (args) => {
    const [status, ...taskParts] = args;
    const task = taskParts.join(' ') || null;
    
    if (status) {
      db.prepare(`
        UPDATE rook_state 
        SET status = ?, current_task = ?, last_action = ?, updated_at = datetime('now')
        WHERE id = 1
      `).run(status, task, task);
      console.log(`Status: ${status}${task ? ` — ${task}` : ''}`);
    } else {
      const row = db.prepare('SELECT * FROM rook_state WHERE id = 1').get();
      console.log(JSON.stringify(row, null, 2));
    }
  },

  log: (args) => {
    const action = args.join(' ');
    const actor = 'Rook';
    db.prepare('INSERT INTO activity_log (action, actor) VALUES (?, ?)').run(action, actor);
    console.log(`Logged: ${action}`);
  },

  subagent: (args) => {
    const [subcmd, ...rest] = args;
    
    switch (subcmd) {
      case 'add': {
        const [id, ...taskParts] = rest;
        const task = taskParts.join(' ');
        db.prepare(`
          INSERT OR REPLACE INTO subagents (id, task, status, progress, started_at, updated_at)
          VALUES (?, ?, 'RUNNING', 0, datetime('now'), datetime('now'))
        `).run(id, task);
        console.log(`Sub-agent added: ${id}`);
        break;
      }
      case 'update': {
        const [id, status, progress] = rest;
        db.prepare(`
          UPDATE subagents SET status = ?, progress = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(status, parseInt(progress) || 0, id);
        console.log(`Sub-agent updated: ${id} → ${status}`);
        break;
      }
      case 'remove': {
        const [id] = rest;
        db.prepare('DELETE FROM subagents WHERE id = ?').run(id);
        console.log(`Sub-agent removed: ${id}`);
        break;
      }
      case 'clean': {
        const result = db.prepare(
          "DELETE FROM subagents WHERE status IN ('COMPLETE', 'DONE', 'FAILED') OR (status = 'RUNNING' AND updated_at < datetime('now', '-2 hours'))"
        ).run();
        console.log(`Cleaned ${result.changes} stale sub-agents`);
        break;
      }
      case 'list': {
        const rows = db.prepare('SELECT * FROM subagents ORDER BY started_at DESC').all();
        console.log(JSON.stringify(rows, null, 2));
        break;
      }
      default:
        console.log('Usage: subagent [add|update|remove|clean|list]');
    }
  },

  stats: (args) => {
    if (args.length >= 4) {
      const [backlog, pending, done, critical] = args.map(n => parseInt(n) || 0);
      db.prepare(`
        UPDATE stats SET backlog = ?, pending = ?, done = ?, critical = ?, updated_at = datetime('now')
        WHERE id = 1
      `).run(backlog, pending, done, critical);
      console.log('Stats updated');
    } else {
      const row = db.prepare('SELECT * FROM stats WHERE id = 1').get();
      console.log(JSON.stringify(row, null, 2));
    }
  },

  alert: (args) => {
    const [level, ...msgParts] = args;
    const message = msgParts.join(' ');
    db.prepare('INSERT INTO alerts (level, message) VALUES (?, ?)').run(level, message);
    console.log(`Alert added: [${level}] ${message}`);
  },

  export: () => {
    const state = db.prepare('SELECT * FROM rook_state WHERE id = 1').get();
    const subagents = db.prepare("SELECT * FROM subagents WHERE status IN ('QUEUED', 'RUNNING') ORDER BY started_at DESC").all();
    const activity = db.prepare('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 15').all();
    const stats = db.prepare('SELECT * FROM stats WHERE id = 1').get();
    const alerts = db.prepare('SELECT * FROM alerts WHERE dismissed = 0 ORDER BY created_at DESC').all();

    const output = {
      lastUpdated: new Date().toISOString(),
      rook: {
        status: state?.status || 'available',
        task: state?.current_task,
        lastAction: state?.last_action,
        startedAt: state?.started_at,
        currentTask: state?.current_task
      },
      subagents: {
        active: subagents.map(s => ({
          id: s.id,
          task: s.task,
          status: s.status,
          progress: `${s.progress}%`,
          startedAt: s.started_at,
          lastUpdate: s.updated_at
        })),
        capacity: 8,
        available: 8 - subagents.length
      },
      queue: [],
      alerts: alerts.map(a => ({ level: a.level, message: a.message, time: a.created_at })),
      recentActivity: activity.map(a => ({
        time: new Date(a.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
        action: a.action,
        by: a.actor
      })),
      stats: {
        backlog: stats?.backlog || 0,
        pending: stats?.pending || 0,
        planning: stats?.planning || 0,
        queue: 0,
        done: stats?.done || 0,
        critical: stats?.critical || 0
      },
      status: state?.status || 'available',
      currentAction: state?.current_task || 'Monitoring',
      subAgentCount: subagents.length,
      subAgentSlots: 8,
      lastSynced: new Date().toISOString()
    };

    console.log(JSON.stringify(output, null, 2));
    return output;
  },

  sync: () => {
    const output = commands.export();
    fs.writeFileSync(STATE_JSON_PATH, JSON.stringify(output, null, 2));
    console.log(`\nSynced to ${STATE_JSON_PATH}`);
  }
};

// Main
const [,, cmd, ...args] = process.argv;

if (commands[cmd]) {
  commands[cmd](args);
} else {
  console.log(`
RookOS Database CLI

Commands:
  status [available|delegating|busy] [task]  — Get/set Rook status
  log "action description"                    — Log activity
  subagent add <id> <task>                    — Register sub-agent
  subagent update <id> <status> [progress]    — Update sub-agent
  subagent remove <id>                        — Remove sub-agent
  subagent clean                              — Clean completed/stale
  subagent list                               — List all sub-agents
  stats [backlog] [pending] [done] [critical] — Get/set stats
  alert <level> <message>                     — Add alert
  export                                      — Output state as JSON
  sync                                        — Generate state.json from DB
  `);
}

db.close();
