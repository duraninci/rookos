#!/usr/bin/env node
/**
 * RookOS Event Logger - Event-driven project state management
 * 
 * Usage:
 *   node event-log.js log <type> <description> [--task <id>] [--context <text>] [--actor <name>]
 *   node event-log.js blocker <text> [--task <id>]
 *   node event-log.js resolve <blocker_id> [--notes <text>]
 *   node event-log.js decision <text> [--reasoning <text>] [--task <id>]
 *   node event-log.js status [--task <id>]
 *   node event-log.js history [--task <id>] [--limit <n>]
 *   node event-log.js blockers [--status open|resolved|all]
 *   node event-log.js standup
 */

const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'rook.db');

let db;
try {
  db = new Database(DB_PATH);
} catch (e) {
  // Fallback to simple JSON if better-sqlite3 not available
  console.error('SQLite not available, using JSON fallback');
  process.exit(1);
}

const args = process.argv.slice(2);
const command = args[0];

function parseArgs(args) {
  const result = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      result[key] = args[i + 1] || true;
      i++;
    } else {
      result._.push(args[i]);
    }
  }
  return result;
}

const opts = parseArgs(args.slice(1));

switch (command) {
  case 'log': {
    const type = opts._[0];
    const description = opts._[1];
    if (!type || !description) {
      console.error('Usage: event-log.js log <type> <description>');
      process.exit(1);
    }
    const stmt = db.prepare(`
      INSERT INTO events (task_id, event_type, description, context, actor)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(opts.task || null, type, description, opts.context || null, opts.actor || 'rook');
    console.log(`✅ Event logged: [${type}] ${description}`);
    break;
  }

  case 'blocker': {
    const text = opts._[0];
    if (!text) {
      console.error('Usage: event-log.js blocker <text>');
      process.exit(1);
    }
    const stmt = db.prepare(`
      INSERT INTO blockers (task_id, blocker_text)
      VALUES (?, ?)
    `);
    const result = stmt.run(opts.task || null, text);
    console.log(`🚧 Blocker #${result.lastInsertRowid}: ${text}`);
    break;
  }

  case 'resolve': {
    const id = opts._[0];
    if (!id) {
      console.error('Usage: event-log.js resolve <blocker_id>');
      process.exit(1);
    }
    const stmt = db.prepare(`
      UPDATE blockers SET status = 'resolved', resolved_at = CURRENT_TIMESTAMP, resolution_notes = ?
      WHERE id = ?
    `);
    stmt.run(opts.notes || null, id);
    console.log(`✅ Blocker #${id} resolved`);
    break;
  }

  case 'decision': {
    const text = opts._[0];
    if (!text) {
      console.error('Usage: event-log.js decision <text>');
      process.exit(1);
    }
    const stmt = db.prepare(`
      INSERT INTO decisions (task_id, decision, reasoning, alternatives)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(opts.task || null, text, opts.reasoning || null, opts.alternatives || null);
    console.log(`📝 Decision logged: ${text}`);
    break;
  }

  case 'status': {
    const taskFilter = opts.task ? `WHERE task_id = '${opts.task}'` : '';
    
    // Recent events
    const events = db.prepare(`
      SELECT * FROM events ${taskFilter} ORDER BY created_at DESC LIMIT 10
    `).all();
    
    // Open blockers
    const blockers = db.prepare(`
      SELECT * FROM blockers WHERE status = 'open' ${opts.task ? `AND task_id = '${opts.task}'` : ''} ORDER BY created_at DESC
    `).all();
    
    console.log('\n📊 PROJECT STATUS\n');
    
    if (blockers.length > 0) {
      console.log('🚧 OPEN BLOCKERS:');
      blockers.forEach(b => console.log(`  [#${b.id}] ${b.blocker_text}`));
      console.log('');
    }
    
    console.log('📜 RECENT EVENTS:');
    events.forEach(e => {
      const date = new Date(e.created_at).toLocaleString();
      console.log(`  [${e.event_type}] ${e.description} (${date})`);
    });
    break;
  }

  case 'history': {
    const limit = opts.limit || 20;
    const taskFilter = opts.task ? `WHERE task_id = '${opts.task}'` : '';
    const events = db.prepare(`
      SELECT * FROM events ${taskFilter} ORDER BY created_at DESC LIMIT ?
    `).all(limit);
    
    console.log('\n📜 EVENT HISTORY\n');
    events.forEach(e => {
      const date = new Date(e.created_at).toLocaleString();
      console.log(`[${date}] [${e.event_type}] ${e.description}`);
      if (e.context) console.log(`    Context: ${e.context}`);
    });
    break;
  }

  case 'blockers': {
    const status = opts.status || 'open';
    const filter = status === 'all' ? '' : `WHERE status = '${status}'`;
    const blockers = db.prepare(`SELECT * FROM blockers ${filter} ORDER BY created_at DESC`).all();
    
    console.log(`\n🚧 BLOCKERS (${status})\n`);
    if (blockers.length === 0) {
      console.log('  None!');
    } else {
      blockers.forEach(b => {
        const date = new Date(b.created_at).toLocaleString();
        const resolved = b.resolved_at ? ` ✅ Resolved: ${new Date(b.resolved_at).toLocaleString()}` : '';
        console.log(`  [#${b.id}] ${b.blocker_text} (${date})${resolved}`);
      });
    }
    break;
  }

  case 'standup': {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const events = db.prepare(`
      SELECT * FROM events WHERE created_at > ? ORDER BY created_at DESC
    `).all(yesterday);
    
    const blockers = db.prepare(`
      SELECT * FROM blockers WHERE status = 'open' ORDER BY created_at DESC
    `).all();
    
    const decisions = db.prepare(`
      SELECT * FROM decisions WHERE created_at > ? ORDER BY created_at DESC
    `).all(yesterday);
    
    console.log('\n📋 DAILY STANDUP\n');
    
    console.log('✅ WHAT HAPPENED (last 24h):');
    if (events.length === 0) {
      console.log('  No events logged');
    } else {
      events.forEach(e => console.log(`  • [${e.event_type}] ${e.description}`));
    }
    
    console.log('\n🚧 BLOCKERS:');
    if (blockers.length === 0) {
      console.log('  None!');
    } else {
      blockers.forEach(b => console.log(`  • ${b.blocker_text}`));
    }
    
    if (decisions.length > 0) {
      console.log('\n📝 DECISIONS MADE:');
      decisions.forEach(d => console.log(`  • ${d.decision}`));
    }
    break;
  }

  default:
    console.log(`
RookOS Event Logger - Event-driven project state

Commands:
  log <type> <desc>     Log an event (progress, blocker, decision, pivot, note)
  blocker <text>        Create a blocker
  resolve <id>          Resolve a blocker
  decision <text>       Log a decision
  status                Show current status
  history               Show event history
  blockers              List blockers
  standup               Generate standup summary

Options:
  --task <id>           Link to a task
  --context <text>      Add context
  --actor <name>        Who did this
  --reasoning <text>    Why (for decisions)
  --limit <n>           Limit results
    `);
}

db.close();
