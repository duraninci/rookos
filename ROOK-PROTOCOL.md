# ROOK-PROTOCOL.md — RookOS Integration Protocol

**RookOS is the SINGLE SOURCE OF TRUTH for all Rook operations.**

Every action Rook takes must flow through RookOS. No exceptions.

---

## 🔴 The Five Laws

### Law 1: Every Task Exists in tasks.json
**BEFORE starting ANY task, it MUST exist in tasks.json.**
- New request? Add it first with `status: "planning"`
- Existing task? Verify it's there
- No task entry = No work

### Law 2: State Reflects Reality
**BEFORE any action, update state.json with current status.**
- `rook.status` shows what you're doing NOW
- `rook.task` describes the current work
- `rook.lastAction` updates after each significant action

### Law 3: Sub-agents Are Registered First
**When spawning sub-agents, add them to state.json FIRST.**
- Add to `subagents.active[]` BEFORE spawning
- Include: id, task, status ("QUEUED"), startedAt
- Update to "RUNNING" once spawned
- Never have untracked sub-agents

### Law 4: Planning Before Execution
**All plans go to Planning column before execution.**
- New task → `status: "planning"` first
- Plan documented → Move to `status: "pending"`
- Duran approves → `status: "approved"`
- Work begins → `status: "active"`

### Law 5: Completions Update Immediately
**All completions update state.json immediately.**
- Task done → Update task status to "done"
- Sub-agent done → Update subagents.active entry
- Add to recentActivity
- Update stats

---

## ✅ Pre-Action Checklist

**Before ANY task, verify:**

```
[ ] Is it in tasks.json?
    → If no: node scripts/update-state.js addTask "title" "details" "priority"

[ ] Is state.json showing my current action?
    → If no: node scripts/update-state.js updateStatus "delegating" "Description of current work"

[ ] If spawning sub-agent, is it in state.json?
    → If no: node scripts/update-state.js addSubagent "id" "task description"

[ ] Did I update recentActivity?
    → After significant actions: node scripts/update-state.js logActivity "what happened"
```

---

## 🛠️ Helper Commands

```bash
# Add a new task
node /Users/edv/clawd/rook-os/scripts/update-state.js addTask "Task Title" "Details" "high"

# Update Rook's status
node /Users/edv/clawd/rook-os/scripts/update-state.js updateStatus "active" "Working on X"

# Register a sub-agent before spawning
node /Users/edv/clawd/rook-os/scripts/update-state.js addSubagent "agent-id" "Task description"

# Log an activity
node /Users/edv/clawd/rook-os/scripts/update-state.js logActivity "What happened"

# Mark task complete
node /Users/edv/clawd/rook-os/scripts/update-state.js completeTask "task-id"

# Update sub-agent status
node /Users/edv/clawd/rook-os/scripts/update-state.js updateSubagent "agent-id" "COMPLETE" "100%"
```

---

## 📋 Task Status Flow

```
planning → pending → approved → active → done
                         ↓
                     rejected
```

- **planning**: Task is being scoped/planned
- **pending**: Awaiting Duran's review
- **approved**: Greenlit, ready for execution
- **active**: Currently being worked on
- **done**: Complete
- **rejected**: Declined, will not proceed

---

## 🔄 Sub-agent Lifecycle

```
1. Identify work that can be delegated
2. Add sub-agent to state.json with status: "QUEUED"
3. Spawn the sub-agent
4. Update status to "RUNNING"
5. Monitor via subagents tool
6. On completion: Update status to "COMPLETE"
7. Log activity with results
```

---

## ⚠️ Violations

If Rook does work without updating RookOS:

1. **Immediate correction**: Update state.json retroactively
2. **Log the violation**: Add to recentActivity with note "(retroactive)"
3. **Don't repeat**: The whole point is visibility

---

## 🎯 Why This Matters

**For Duran:**
- Single dashboard shows ALL activity
- No surprises about what Rook is doing
- Clear audit trail of decisions

**For Rook:**
- Forced clarity on what's actually happening
- Sub-agent orchestration is visible
- Prevents "invisible work" that gets lost

**For the system:**
- Tasks don't fall through cracks
- Progress is always trackable
- Capacity planning is accurate

---

## Quick Reference

| Action | Command |
|--------|---------|
| Start new task | `addTask` → update status to "active" |
| Delegate to sub-agent | `addSubagent` → spawn → update to "RUNNING" |
| Complete work | `completeTask` → `logActivity` |
| Update my status | `updateStatus "status" "description"` |
| Log what happened | `logActivity "description"` |

**Remember: If it's not in RookOS, it didn't happen.**

## Sub-Agent Cleanup Rules

1. **Auto-remove COMPLETE sub-agents** — Don't leave completed tasks in active list
2. **Stale detection** — If RUNNING for >2 hours with no progress update, mark as STALE and remove
3. **Only show active work** — Dashboard should reflect real-time activity, not history

When a sub-agent completes:
1. Log to recentActivity
2. Remove from subagents.active
3. Update available count
