#!/usr/bin/env node
/**
 * RookOS Real-Time Server
 * 
 * Serves:
 *   GET /           — Dashboard (index.html)
 *   GET /state      — Current state from SQLite (JSON)
 *   POST /log       — Log activity { action: string }
 *   POST /status    — Update status { status: string, task?: string }
 *   POST /subagent  — Manage sub-agents { action: add|update|remove, id, task?, status?, progress? }
 * 
 * Start with: node server.js [port]
 * Default port: 8080
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const PORT = parseInt(process.argv[2]) || 8080;
const DB_PATH = path.join(__dirname, 'rook.db');
const HTML_PATH = path.join(__dirname, 'index.html');

const db = new Database(DB_PATH);

// Get current state from DB
function getState() {
  const state = db.prepare('SELECT * FROM rook_state WHERE id = 1').get();
  const subagents = db.prepare("SELECT * FROM subagents WHERE status IN ('QUEUED', 'RUNNING') ORDER BY started_at DESC").all();
  const activity = db.prepare('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 15').all();
  const stats = db.prepare('SELECT * FROM stats WHERE id = 1').get();
  const alerts = db.prepare('SELECT * FROM alerts WHERE dismissed = 0 ORDER BY created_at DESC').all();

  return {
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
      time: new Date(a.created_at + 'Z').toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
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
}

// Parse JSON body
async function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve({});
      }
    });
  });
}

// Request handler
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // Routes
  if (url.pathname === '/' && req.method === 'GET') {
    // Serve dashboard
    res.setHeader('Content-Type', 'text/html');
    res.writeHead(200);
    return res.end(fs.readFileSync(HTML_PATH, 'utf8'));
  }

  if (url.pathname === '/state' && req.method === 'GET') {
    // Return current state
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    return res.end(JSON.stringify(getState()));
  }

  if (url.pathname === '/log' && req.method === 'POST') {
    const { action, actor = 'Rook' } = await parseBody(req);
    if (action) {
      db.prepare('INSERT INTO activity_log (action, actor) VALUES (?, ?)').run(action, actor);
    }
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    return res.end(JSON.stringify({ ok: true }));
  }

  if (url.pathname === '/status' && req.method === 'POST') {
    const { status, task } = await parseBody(req);
    if (status) {
      db.prepare(`
        UPDATE rook_state 
        SET status = ?, current_task = ?, last_action = ?, updated_at = datetime('now')
        WHERE id = 1
      `).run(status, task || null, task || null);
    }
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    return res.end(JSON.stringify({ ok: true }));
  }

  if (url.pathname === '/subagent' && req.method === 'POST') {
    const { action, id, task, status, progress } = await parseBody(req);
    
    if (action === 'add' && id && task) {
      db.prepare(`
        INSERT OR REPLACE INTO subagents (id, task, status, progress, started_at, updated_at)
        VALUES (?, ?, 'RUNNING', 0, datetime('now'), datetime('now'))
      `).run(id, task);
    } else if (action === 'update' && id) {
      db.prepare(`
        UPDATE subagents SET status = ?, progress = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(status || 'RUNNING', parseInt(progress) || 0, id);
    } else if (action === 'remove' && id) {
      db.prepare('DELETE FROM subagents WHERE id = ?').run(id);
    } else if (action === 'clean') {
      db.prepare(
        "DELETE FROM subagents WHERE status IN ('COMPLETE', 'DONE', 'FAILED') OR (status = 'RUNNING' AND updated_at < datetime('now', '-2 hours'))"
      ).run();
    }
    
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(200);
    return res.end(JSON.stringify({ ok: true }));
  }

  // 404
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`🤖 RookOS Server running at http://localhost:${PORT}`);
  console.log(`   Dashboard: http://localhost:${PORT}/`);
  console.log(`   State API: http://localhost:${PORT}/state`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  db.close();
  process.exit(0);
});
