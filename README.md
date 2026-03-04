# 🤖 RookOS — AI Agent Command Center & Operating System

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![OpenClaw Compatible](https://img.shields.io/badge/OpenClaw-Compatible-blue.svg)](https://github.com/openclaw/openclaw)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)

**The mission control dashboard for AI agents.** RookOS is a real-time operating system and visual command center for managing autonomous AI agents, sub-agent orchestration, and task delegation. Built for [OpenClaw](https://github.com/openclaw/openclaw) but adaptable to any AI agent framework.

> **Stop flying blind.** See exactly what your AI agent is doing, manage parallel sub-agents, track task progress, and maintain full operational visibility—all from a single dashboard.

---

## ✨ Features

### 🎛️ Real-Time Dashboard
- **Live status monitoring** — See agent state, current tasks, and activity in real-time
- **Sub-agent tracking** — Monitor up to 8 parallel sub-agents with capacity management
- **Task pipeline visualization** — Kanban-style view of backlog → planning → active → done
- **Activity feed** — Chronological log of all agent actions and decisions

### 🔄 Sub-Agent Orchestration
- **Parallel execution** — Delegate work to multiple sub-agents simultaneously
- **Capacity management** — Never overload your agent swarm
- **Status tracking** — QUEUED → RUNNING → COMPLETE lifecycle
- **Automatic cleanup** — Stale agents detected and removed

### 📋 Task Management
- **Priority levels** — Critical, high, medium, low
- **Status workflow** — Planning → Pending → Approved → Active → Done
- **Source tracking** — Manual vs. auto-generated tasks
- **Owner assignment** — Track who (or what) owns each task

### 🗄️ SQLite Backend
- **Persistent state** — Survives restarts and crashes
- **Real-time sync** — Dashboard polls every 2 seconds
- **Schema versioning** — Easy migrations and upgrades
- **Zero configuration** — Works out of the box

### 🌐 REST API
- **GET /state** — Current agent state and stats
- **GET /tasks** — All tasks with filtering
- **POST /tasks** — Create new tasks
- **PATCH /tasks/:id** — Update task status
- **WebSocket support** — Real-time push updates (coming soon)

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- An AI agent (OpenClaw recommended)

### Installation

```bash
# Clone the repository
git clone https://github.com/duraninci/rookos.git
cd rookos

# Install dependencies
npm install

# Copy example files
cp state.example.json state.json
cp tasks.example.json tasks.json

# Start the server
node server.js
```

### Access the Dashboard

Open your browser to: **http://localhost:8090**

---

## 📁 Project Structure

```
rookos/
├── index.html              # Main dashboard UI
├── index-v2.html           # Enhanced dashboard (SQLite-backed)
├── server.js               # Express API server
├── schema.sql              # Database schema
├── schema-v2.sql           # Enhanced schema with indexes
├── state.json              # Current agent state (runtime)
├── tasks.json              # Task database (JSON mode)
├── rook.db                 # SQLite database (auto-created)
├── scripts/
│   └── update-state.js     # CLI helper for state updates
├── ROOK-PROTOCOL.md        # Integration protocol
├── CAPABILITIES.md         # Feature documentation
└── examples/
    ├── state.example.json  # Example state file
    └── tasks.example.json  # Example tasks file
```

---

## 🔧 Configuration

### Environment Variables

```bash
PORT=8090                   # Server port (default: 8090)
DB_PATH=./rook.db          # SQLite database path
POLL_INTERVAL=2000         # Dashboard refresh rate (ms)
```

### Integration with OpenClaw

Add to your `AGENTS.md`:

```markdown
## RookOS Integration

Before ANY task:
1. Add task to tasks.json
2. Update state.json with current action
3. Register sub-agents before spawning
4. Log activities to recentActivity

Use the helper script:
node /path/to/rookos/scripts/update-state.js addTask "title" "details" "priority"
```

---

## 📖 The Protocol

RookOS follows **The Five Laws** for agent-state synchronization:

1. **Every Task Exists in tasks.json** — No work without a task entry
2. **State Reflects Reality** — Update before every action
3. **Sub-agents Are Registered First** — Add to state before spawning
4. **Planning Before Execution** — All work flows through planning stage
5. **Completions Update Immediately** — No delayed state updates

See [ROOK-PROTOCOL.md](ROOK-PROTOCOL.md) for full integration guide.

---

## 🖥️ Dashboard Features

### Status Cards
| Card | Description |
|------|-------------|
| Agent Status | Current state (available/busy/delegating) |
| Sub-Agent Pool | Active workers and available capacity |
| Task Stats | Counts by status (backlog/pending/active/done) |
| Critical Alerts | High-priority items requiring attention |

### Activity Feed
Real-time log of:
- Task creation and completion
- Sub-agent spawning and results
- State changes and decisions
- Error conditions and alerts

### Task Pipeline
Kanban-style columns:
- **Backlog** — Future work, not yet planned
- **Planning** — Being scoped and estimated
- **Pending** — Ready for approval
- **Active** — Currently in progress
- **Done** — Completed work

---

## 🛠️ CLI Commands

```bash
# Add a new task
node scripts/update-state.js addTask "Title" "Details" "high"

# Update agent status
node scripts/update-state.js updateStatus "active" "Working on feature X"

# Register a sub-agent
node scripts/update-state.js addSubagent "agent-123" "Processing data batch"

# Log an activity
node scripts/update-state.js logActivity "Completed code review"

# Mark task complete
node scripts/update-state.js completeTask "task-id"

# Update sub-agent status
node scripts/update-state.js updateSubagent "agent-123" "COMPLETE" "100%"
```

---

## 🔌 API Reference

### GET /state
Returns current agent state, sub-agent pool, and recent activity.

### GET /tasks
Returns all tasks. Query params:
- `status` — Filter by status
- `priority` — Filter by priority
- `limit` — Max results

### POST /tasks
Create a new task.
```json
{
  "title": "Task title",
  "details": "Task description",
  "priority": "high",
  "status": "planning"
}
```

### PATCH /tasks/:id
Update task status or details.
```json
{
  "status": "active"
}
```

---

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines and submit PRs.

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🔗 Related Projects

- [OpenClaw](https://github.com/openclaw/openclaw) — The AI agent framework
- [OpenClaw Token Optimization](https://github.com/duraninci/openclaw-token-optimization) — Reduce AI costs by 90%
- [OpenClaw Legal Skills](https://github.com/duraninci/openclaw-legal-skills) — AI-powered legal analysis

---

## 🛠️ Who Built This

Built by **[Duran Inci](https://duraninci.com)** and the teams at **[Optimum7](https://optimum7.com)** and **[Zen Media](https://zenmedia.com)**.

We build AI-powered systems for ecommerce companies and B2B brands. RookOS came out of our need to actually see what our AI agents were doing instead of hoping they didn't break anything.

**More of our work:**
- 📺 [YouTube](https://youtube.com/@duraninci) — AI, ecommerce, and business strategy
- 🔗 [LinkedIn](https://linkedin.com/in/duraninci)
- 🐦 [Twitter/X](https://twitter.com/duraninci)

---

## 🤝 Work With Us

If you're building with AI agents at scale and want help:

| What | Who |
|------|-----|
| AI agent implementation & automation | [Optimum7](https://optimum7.com) |
| B2B visibility & thought leadership | [Zen Media](https://zenmedia.com) |

Or just say hi — we like meeting people who build things.
