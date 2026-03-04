#!/usr/bin/env node

/**
 * RookOS State Management Script
 * 
 * Updates tasks.json and state.json atomically.
 * Used by Rook to maintain single source of truth.
 * 
 * Usage:
 *   node update-state.js addTask "title" "details" "priority"
 *   node update-state.js updateStatus "status" "task description"
 *   node update-state.js addSubagent "id" "task"
 *   node update-state.js updateSubagent "id" "status" "progress"
 *   node update-state.js logActivity "description"
 *   node update-state.js completeTask "task-id"
 *   node update-state.js setAvailable
 */

const fs = require('fs');
const path = require('path');

const ROOK_OS_DIR = path.join(__dirname, '..');
const STATE_FILE = path.join(ROOK_OS_DIR, 'state.json');
const TASKS_FILE = path.join(ROOK_OS_DIR, 'tasks.json');

// Helper: Read JSON file
function readJSON(filepath) {
  try {
    return JSON.parse(fs.readFileSync(filepath, 'utf8'));
  } catch (e) {
    console.error(`Error reading ${filepath}:`, e.message);
    process.exit(1);
  }
}

// Helper: Write JSON file atomically
function writeJSON(filepath, data) {
  const tmpFile = filepath + '.tmp';
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2));
    fs.renameSync(tmpFile, filepath);
  } catch (e) {
    console.error(`Error writing ${filepath}:`, e.message);
    try { fs.unlinkSync(tmpFile); } catch {}
    process.exit(1);
  }
}

// Helper: Get current time string
function getTimeString() {
  return new Date().toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true 
  });
}

// Helper: Get ISO timestamp
function getISOTimestamp() {
  return new Date().toISOString();
}

// Helper: Generate task ID
function generateTaskId() {
  return `task-${Date.now().toString(36)}`;
}

// Helper: Generate subagent ID
function generateSubagentId(name) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20);
  return `${slug}-${Date.now().toString(36).slice(-4)}`;
}

// Add a new task to tasks.json
function addTask(title, details, priority = 'medium') {
  const tasks = readJSON(TASKS_FILE);
  const state = readJSON(STATE_FILE);
  
  const taskId = generateTaskId();
  const newTask = {
    id: taskId,
    title,
    details,
    source: 'rook-auto',
    priority,
    status: 'planning',
    owner: 'Rook',
    createdAt: getISOTimestamp()
  };
  
  tasks.tasks.unshift(newTask);
  tasks.lastUpdated = getISOTimestamp();
  
  // Update stats
  state.stats.backlog = tasks.tasks.filter(t => t.status === 'pending').length;
  state.stats.planning = tasks.tasks.filter(t => t.status === 'planning').length;
  state.lastUpdated = getISOTimestamp();
  
  // Log activity
  state.recentActivity.unshift({
    time: getTimeString(),
    action: `Task added: ${title}`,
    by: 'Rook'
  });
  state.recentActivity = state.recentActivity.slice(0, 20);
  
  writeJSON(TASKS_FILE, tasks);
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Task added: ${taskId}`);
  console.log(`   Title: ${title}`);
  console.log(`   Priority: ${priority}`);
  console.log(`   Status: planning`);
  
  return taskId;
}

// Update Rook's status in state.json
function updateStatus(status, task) {
  const state = readJSON(STATE_FILE);
  
  state.rook.status = status;
  state.rook.task = task;
  state.rook.lastAction = `Status: ${status} - ${task}`;
  state.rook.startedAt = getTimeString();
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Rook status updated`);
  console.log(`   Status: ${status}`);
  console.log(`   Task: ${task}`);
}

// Add a sub-agent to state.json (call BEFORE spawning)
function addSubagent(id, task) {
  const state = readJSON(STATE_FILE);
  
  // Generate ID if not provided
  const agentId = id || generateSubagentId(task);
  
  // Check if already exists
  const existing = state.subagents.active.find(s => s.id === agentId);
  if (existing) {
    console.log(`⚠️  Sub-agent ${agentId} already exists, updating...`);
    existing.task = task;
    existing.status = 'QUEUED';
    existing.startedAt = getTimeString();
    existing.lastUpdate = getTimeString();
  } else {
    state.subagents.active.push({
      id: agentId,
      task,
      status: 'QUEUED',
      startedAt: getTimeString(),
      progress: '0%',
      lastUpdate: getTimeString()
    });
  }
  
  // Update capacity
  const runningCount = state.subagents.active.filter(
    s => s.status === 'RUNNING' || s.status === 'QUEUED'
  ).length;
  state.subagents.available = Math.max(0, state.subagents.capacity - runningCount);
  
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Sub-agent registered: ${agentId}`);
  console.log(`   Task: ${task}`);
  console.log(`   Status: QUEUED`);
  console.log(`   Available slots: ${state.subagents.available}`);
  
  return agentId;
}

// Update a sub-agent's status
function updateSubagent(id, status, progress = null) {
  const state = readJSON(STATE_FILE);
  
  const agent = state.subagents.active.find(s => s.id === id);
  if (!agent) {
    console.error(`❌ Sub-agent not found: ${id}`);
    process.exit(1);
  }
  
  agent.status = status;
  if (progress) agent.progress = progress;
  agent.lastUpdate = getTimeString();
  
  // Update capacity
  const runningCount = state.subagents.active.filter(
    s => s.status === 'RUNNING' || s.status === 'QUEUED'
  ).length;
  state.subagents.available = Math.max(0, state.subagents.capacity - runningCount);
  
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Sub-agent updated: ${id}`);
  console.log(`   Status: ${status}`);
  if (progress) console.log(`   Progress: ${progress}`);
}

// Add detail bullet to a sub-agent
function addSubagentDetail(id, detail, done = false, working = false) {
  const state = readJSON(STATE_FILE);
  
  const agent = state.subagents.active.find(s => s.id === id);
  if (!agent) {
    console.error(`❌ Sub-agent not found: ${id}`);
    process.exit(1);
  }
  
  // Initialize details array if needed
  if (!agent.details) agent.details = [];
  
  // Add the detail
  agent.details.push({
    text: detail,
    done: done,
    working: working
  });
  
  // Keep only last 5 details
  if (agent.details.length > 5) {
    agent.details = agent.details.slice(-5);
  }
  
  agent.lastUpdate = getTimeString();
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Detail added to ${id}: ${detail}`);
}

// Set all details for a sub-agent at once
function setSubagentDetails(id, detailsJson) {
  const state = readJSON(STATE_FILE);
  
  const agent = state.subagents.active.find(s => s.id === id);
  if (!agent) {
    console.error(`❌ Sub-agent not found: ${id}`);
    process.exit(1);
  }
  
  try {
    const details = JSON.parse(detailsJson);
    agent.details = details.slice(0, 5); // Max 5 details
  } catch (e) {
    console.error(`❌ Invalid JSON for details: ${e.message}`);
    process.exit(1);
  }
  
  agent.lastUpdate = getTimeString();
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Details set for ${id}:`);
  agent.details.forEach(d => console.log(`   ${d.done ? '✓' : d.working ? '►' : '○'} ${d.text}`));
}

// Mark a detail as done
function markDetailDone(id, detailIndex) {
  const state = readJSON(STATE_FILE);
  
  const agent = state.subagents.active.find(s => s.id === id);
  if (!agent || !agent.details) {
    console.error(`❌ Sub-agent or details not found: ${id}`);
    process.exit(1);
  }
  
  const idx = parseInt(detailIndex);
  if (idx < 0 || idx >= agent.details.length) {
    console.error(`❌ Invalid detail index: ${detailIndex}`);
    process.exit(1);
  }
  
  agent.details[idx].done = true;
  agent.details[idx].working = false;
  agent.lastUpdate = getTimeString();
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Detail ${idx} marked done: ${agent.details[idx].text}`);
}

// Log an activity
function logActivity(description, by = 'Rook') {
  const state = readJSON(STATE_FILE);
  
  state.recentActivity.unshift({
    time: getTimeString(),
    action: description,
    by
  });
  
  // Keep only last 20 activities
  state.recentActivity = state.recentActivity.slice(0, 20);
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Activity logged: ${description}`);
}

// Complete a task
function completeTask(taskId) {
  const tasks = readJSON(TASKS_FILE);
  const state = readJSON(STATE_FILE);
  
  const task = tasks.tasks.find(t => t.id === taskId);
  if (!task) {
    console.error(`❌ Task not found: ${taskId}`);
    process.exit(1);
  }
  
  task.status = 'done';
  task.completedAt = getISOTimestamp();
  tasks.lastUpdated = getISOTimestamp();
  
  // Update stats
  state.stats.done = tasks.tasks.filter(t => t.status === 'done').length;
  state.stats.backlog = tasks.tasks.filter(t => t.status === 'pending').length;
  state.stats.planning = tasks.tasks.filter(t => t.status === 'planning').length;
  
  // Log activity
  state.recentActivity.unshift({
    time: getTimeString(),
    action: `Task complete: ${task.title}`,
    by: 'Rook'
  });
  state.recentActivity = state.recentActivity.slice(0, 20);
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(TASKS_FILE, tasks);
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Task completed: ${taskId}`);
  console.log(`   Title: ${task.title}`);
}

// Set Rook to available
function setAvailable() {
  const state = readJSON(STATE_FILE);
  
  state.rook.status = 'available';
  state.rook.task = 'Waiting for next task';
  state.rook.lastAction = 'Set to available';
  state.lastUpdated = getISOTimestamp();
  
  writeJSON(STATE_FILE, state);
  
  console.log(`✅ Rook set to available`);
}

// Main CLI handler
function main() {
  const [,, command, ...args] = process.argv;
  
  if (!command) {
    console.log(`
RookOS State Management

Commands:
  addTask "title" "details" "priority"  Add a new task (priority: critical/high/medium/low)
  updateStatus "status" "task"          Update Rook's current status
  addSubagent "id" "task"               Register a sub-agent (call BEFORE spawning)
  updateSubagent "id" "status" "progress"  Update sub-agent status
  addDetail "id" "detail" [done] [working]  Add a detail bullet to sub-agent
  setDetails "id" '[{"text":"...", "done":false, "working":true}, ...]'  Set all details (JSON)
  markDetailDone "id" "index"           Mark a specific detail as done (0-indexed)
  logActivity "description"             Log an activity
  completeTask "task-id"                Mark a task as done
  setAvailable                          Set Rook to available status

Examples:
  node update-state.js addTask "Build feature X" "Implement new feature" "high"
  node update-state.js updateStatus "delegating" "Spawning sub-agents for enrichment"
  node update-state.js addSubagent "enrich-batch-1" "Enriching leads batch 1"
  node update-state.js addDetail "enrich-batch-1" "Loading CSV data" false true
  node update-state.js setDetails "my-agent" '[{"text":"Step 1","done":true},{"text":"Step 2","working":true}]'
  node update-state.js markDetailDone "enrich-batch-1" 0
  node update-state.js logActivity "Completed analysis of 500 leads"
`);
    process.exit(0);
  }
  
  switch (command) {
    case 'addTask':
      if (args.length < 2) {
        console.error('Usage: addTask "title" "details" ["priority"]');
        process.exit(1);
      }
      addTask(args[0], args[1], args[2] || 'medium');
      break;
      
    case 'updateStatus':
      if (args.length < 2) {
        console.error('Usage: updateStatus "status" "task description"');
        process.exit(1);
      }
      updateStatus(args[0], args[1]);
      break;
      
    case 'addSubagent':
      if (args.length < 1) {
        console.error('Usage: addSubagent "id" "task"');
        process.exit(1);
      }
      addSubagent(args[0], args[1] || args[0]);
      break;
      
    case 'updateSubagent':
      if (args.length < 2) {
        console.error('Usage: updateSubagent "id" "status" ["progress"]');
        process.exit(1);
      }
      updateSubagent(args[0], args[1], args[2]);
      break;
      
    case 'addDetail':
      if (args.length < 2) {
        console.error('Usage: addDetail "id" "detail" [done] [working]');
        process.exit(1);
      }
      addSubagentDetail(args[0], args[1], args[2] === 'true', args[3] === 'true');
      break;
      
    case 'setDetails':
      if (args.length < 2) {
        console.error('Usage: setDetails "id" \'[{"text":"...", "done":false, "working":true}, ...]\'');
        process.exit(1);
      }
      setSubagentDetails(args[0], args[1]);
      break;
      
    case 'markDetailDone':
      if (args.length < 2) {
        console.error('Usage: markDetailDone "id" "index"');
        process.exit(1);
      }
      markDetailDone(args[0], args[1]);
      break;
      
    case 'logActivity':
      if (args.length < 1) {
        console.error('Usage: logActivity "description"');
        process.exit(1);
      }
      logActivity(args[0], args[1] || 'Rook');
      break;
      
    case 'completeTask':
      if (args.length < 1) {
        console.error('Usage: completeTask "task-id"');
        process.exit(1);
      }
      completeTask(args[0]);
      break;
      
    case 'setAvailable':
      setAvailable();
      break;
      
    default:
      console.error(`Unknown command: ${command}`);
      console.error('Run without arguments for help.');
      process.exit(1);
  }
}

// Export functions for programmatic use
module.exports = {
  addTask,
  updateStatus,
  addSubagent,
  updateSubagent,
  addSubagentDetail,
  setSubagentDetails,
  markDetailDone,
  logActivity,
  completeTask,
  setAvailable,
  readJSON,
  writeJSON
};

// Run if called directly
if (require.main === module) {
  main();
}
