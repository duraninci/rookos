#!/usr/bin/env node
/**
 * Sync RookOS state with actual OpenClaw sub-agents
 * Run via cron or on-demand
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const STATE_FILE = path.join(__dirname, '..', 'state.json');

function getActiveSubagents() {
  try {
    // Get actual sub-agents from OpenClaw
    const output = execSync('openclaw sessions list --kinds subagent --active-minutes 60 --json 2>/dev/null', {
      encoding: 'utf8',
      timeout: 10000
    });
    
    const data = JSON.parse(output);
    return data.sessions || [];
  } catch (e) {
    console.error('Failed to get sub-agents:', e.message);
    return [];
  }
}

function syncState() {
  // Load current state
  let state = {};
  try {
    state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch (e) {
    state = { subAgents: [], recentActivity: [] };
  }

  // Get actual sub-agents
  const sessions = getActiveSubagents();
  
  // Map to RookOS format
  state.subAgents = sessions
    .filter(s => s.kind === 'subagent' && s.status === 'active')
    .map(s => ({
      id: s.label || s.sessionKey.split(':').pop().slice(0, 8),
      sessionKey: s.sessionKey,
      task: s.task?.slice(0, 100) || 'Unknown task',
      status: 'running',
      startedAt: s.createdAt,
      model: s.model
    }));

  state.subAgentCount = state.subAgents.length;
  state.subAgentSlots = 8;
  state.lastSynced = new Date().toISOString();

  // Update status based on sub-agents
  if (state.subAgents.length > 0) {
    state.status = 'delegating';
    state.currentAction = `${state.subAgents.length} sub-agents running`;
  } else if (state.status === 'delegating') {
    state.status = 'idle';
    state.currentAction = 'Waiting for tasks';
  }

  // Save
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  console.log(`Synced ${state.subAgents.length} sub-agents`);
}

syncState();
