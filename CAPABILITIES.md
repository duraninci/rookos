# RookOS — Capabilities Overview

## What Is RookOS?

RookOS is your AI command center — a real-time dashboard that shows exactly what Rook is doing, what tasks are queued, and how sub-agents are progressing. Think of it as Mission Control for your AI workforce.

**Core principle:** If it's not in RookOS, it didn't happen. All work flows through the dashboard.

---

## 📋 Task Management

### Kanban Board
Six-column workflow matching how work actually moves:
- **Backlog** — Ideas and incoming requests (not yet prioritized)
- **Pending** — Approved but waiting for assignment
- **Planning** — Being scoped or researched
- **Queue** — Ready for execution, waiting for sub-agent slot
- **Active** — Currently being worked by Rook or sub-agent
- **Done** — Completed (auto-archives after 7 days)

### Task Properties
- **Priority:** Critical (red) → High → Medium → Low
- **Owner:** Duran, Rook, Sub-agent, or team member name
- **Source:** Where the task came from (manual, Granola, Slack, auto-generated)
- **Details:** Full description with context
- **Created/Due dates:** For tracking deadlines

### Actions
- Drag-and-drop between columns
- Click to view full details
- Edit, approve, reject, or archive tasks
- Filter by priority, owner, or source

---

## 🤖 Sub-Agent Orchestration

### Capacity
8 concurrent sub-agents available — Rook delegates work to them so the main session stays free for conversation.

### Visibility
For each active sub-agent, you see:
- **Task name** — What they're working on
- **Status** — QUEUED, RUNNING, COMPLETE, FAILED
- **Progress** — Percentage or stage
- **Runtime** — How long they've been working
- **Last update** — Most recent activity

### Lifecycle
1. Rook spawns sub-agent with task
2. Sub-agent appears in dashboard immediately
3. Progress updates flow in real-time
4. On completion, results delivered to main session
5. Auto-cleanup removes finished sub-agents

---

## 📱 Mobile Experience

### iPhone-Optimized UI
- **Hamburger menu** — Collapsed nav on small screens
- **Swipeable columns** — Horizontal scroll through kanban
- **Bottom action bar** — Quick access to key functions
- **Floating Action Button (FAB)** — Create new tasks
- **Pull-to-refresh** — Update state manually

### Access Anywhere
Via Cloudflare tunnel, access RookOS from your phone without VPN or port forwarding.

---

## 🔄 Integrations

### Granola (Meeting Intelligence)
- **Daily sync at 6 AM** — Extracts tasks from yesterday's meeting transcripts
- **Auto-creates tasks** with source linked to the call
- **Captures:** Action items, follow-ups, decisions, owner assignments
- **Example:** "Duran asked Murat to build sales tool preview" → Creates task assigned to Murat

### Slack Monitoring (Configurable)
Channels Rook watches for relevant activity:
- `#zen-media-qualified-leads` — Hot lead alerts
- `#ai-dev-2026` — Dev team updates
- `#all-product-launches` — Launch coordination

### DealFront (Website Visitors)
- Daily digest of website visitors flows into RookOS
- Hot leads (70+ score) create alert tasks
- Links to full company data and contact info

### InsightEngine (Call Analysis)
- Analyzes Granola transcripts for deeper insights
- Flags risks, opportunities, and sentiment
- Creates follow-up tasks automatically

---

## ⚡ Real-Time State

### How It Works
- **JSON API** — Dashboard reads/writes to `state.json` and `tasks.json`
- **No database** — Simple file-based storage, easy to backup
- **Instant sync** — Changes reflect immediately in UI
- **Activity log** — Scrolling feed of all recent actions with timestamps

### State Files
```
~/clawd/rook-os/
├── state.json       # Rook status, sub-agents, alerts, recent activity
├── tasks.json       # All tasks with full history
└── rook-inbox.json  # Incoming items waiting for processing
```

---

## 📊 Dashboard Sections

### Header
- Rook status indicator (Available / Working / Delegating)
- Current task display
- Quick stats (backlog count, active sub-agents)

### Main Board
- Six kanban columns
- Task cards with priority colors
- Drag-and-drop reordering

### Sub-Agent Panel
- Grid of 8 slots
- Live status for each
- Click for details

### Activity Feed
- Chronological log of all actions
- Who did what, when
- Expandable entries for details

---

## 🚀 Access Points

| Method | URL | Use Case |
|--------|-----|----------|
| Local | http://localhost:8080 | From your Mac |
| Tunnel | Cloudflare URL | Mobile / remote |
| API | http://localhost:8080/api/*.json | Programmatic access |

---

## 🛠️ Technical Details

### Server
- Node.js HTTP server on port 8080
- Serves static files + JSON API
- ~100 lines of code, no dependencies

### Requirements
- Node.js 18+
- OpenClaw gateway running (for sub-agents)

### Starting the Server
```bash
cd ~/clawd/rook-os && node server.js
```

### Recommended: LaunchAgent
Set up macOS LaunchAgent so server auto-starts on boot and restarts on crash.

---

## 🔮 Roadmap (Not Yet Built)

- **Voice commands** — Talk to RookOS
- **Auto-assignment** — AI picks best sub-agent for task
- **Calendar sync** — Pull deadlines from Google Calendar
- **Slack posting** — Send updates directly from dashboard
- **Task templates** — Pre-built workflows for common patterns
- **Analytics** — Task completion rates, sub-agent efficiency

---

## Quick Reference

**Create task:** Click "+ New Task" or use FAB on mobile
**Run task:** Open task → Click "Start Pipeline"
**Check sub-agents:** Look at right panel or scroll on mobile
**Find old tasks:** Filter by status "Done" or check archives
**Force refresh:** Pull down on mobile, or reload page

---

*Last updated: Feb 25, 2026*

---

## Event-Driven State (NEW - Feb 25, 2026)

Merged from `project-context-sync` skill. RookOS now tracks state changes automatically.

### What Changed
- **Events** — Every state change logged with context
- **Blockers** — Track what's stopping progress
- **Decisions** — Capture why we chose X over Y
- **Auto-standup** — Daily summary generates itself

### API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/events` | GET/POST | Log and query events |
| `/api/blockers` | GET/POST | Track blockers |
| `/api/decisions` | GET/POST | Log decisions |
| `/api/standup` | GET | Daily standup summary |

### CLI Commands

```bash
# Log an event
node scripts/event-log.js log progress "Finished the auth flow" --context "Using OAuth2"

# Track a blocker  
node scripts/event-log.js blocker "Waiting on API credentials from client"

# Resolve a blocker
node scripts/event-log.js resolve 1 --notes "Got the keys"

# Log a decision
node scripts/event-log.js decision "Using Framer over Webflow" --reasoning "Better API support"

# View status
node scripts/event-log.js status

# Generate standup
node scripts/event-log.js standup
```

### Natural Language (via Rook)

Just tell me:
- "Finished X" → logs progress event
- "Blocked on Y" → creates blocker
- "Decided to do Z because..." → logs decision
- "What's the status?" → shows current state
- "What's blocking us?" → lists open blockers

### Database

SQLite at: `~/clawd/rook-os/rook.db`

Tables: `events`, `blockers`, `decisions`
