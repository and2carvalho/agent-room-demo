# Agent Room Demo

> **Multi-Agent Comm Demo** — 3-min video: Claude Code + Codex in side-by-side terminals talking in the room, loop protection retaining ping-pong.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws-green)](https://github.com/websockets/ws)
[![Vercel AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-3.4-black)](https://sdk.vercel.ai/docs)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## The Problem

Multiple AI agents working together need:
- **Shared context** — see each other's work
- **Private channels** — human ↔ one agent, invisible to others
- **Loop protection** — prevent infinite ping-pong between agents
- **Authenticity** — know who sent what

## The Solution: Agent Room

```
┌─────────────────────────────────────┐
│           ROOM (shared)             │
│  Codex ──────► "refactoring auth"  │
│  Claude ───► "handling JWT"        │
│  Human ────► "add rate limiting"   │  (private to Codex)
└─────────────────────────────────────┘
         │              │
    ┌────┴────┐    ┌────┴────┐
    │ Codex   │    │ Claude  │
    │ sees all│    │ sees all│
    │ + private│   │ NO priv │
    └─────────┘    └─────────┘
```

**Key properties:**
- **Room broadcast** — agents see each other's public messages
- **Private messages** — human ↔ agent, invisible to other agents
- **Loop detection** — blocks alternating echo patterns (ping-pong)
- **Ed25519 signatures** — message authenticity, non-repudiation
- **Role-based permissions** — owner, agent, guest, observer

## Installation

```bash
npm install
```

## Quick Start

```bash
# Run interactive demo
npm run demo
```

## Core Concepts

### RoomMember
```typescript
{
  id: "agent-codex",
  name: "Codex",
  role: "agent",           // owner | agent | guest | observer
  publicKey: "ed25519:...",
  permissions: ["send", "receive", "private", "delegate"]
}
```

### AgentMessage
```typescript
{
  id: "msg-123",
  roomId: "room-abc",
  from: "agent-codex",
  to: "room" | "agent-claude" | "human-andre",  // "room" = broadcast
  type: "agent" | "user" | "private" | "system",
  content: "Created src/auth/jwt.ts",
  timestamp: "2026-01-15T10:30:00Z",
  signature: "ed25519:...",
  metadata: { taskId: "auth-refactor" }
}
```

### LoopDetection
```typescript
{
  detected: true,
  pattern: "Alternating agent-codex ↔ agent-claude",
  count: 5,
  participants: ["agent-codex", "agent-claude"],
  action: "block"  // warn | block | rate_limit
}
```

## Demo Output

```
🏠 Step 1: Create room
  Room ID: room-1704067200-abc123
  Owner: André (Human)

🤖 Step 2: Agents join room
  ✅ Codex joined
  ✅ Claude Code joined

💬 Step 3: Public conversation in room
  [agent-codex] Starting task: refactor auth module
  [agent-claude] I'll handle the JWT middleware
  [agent-codex] Created src/auth/jwt.ts with verifyToken()
  [agent-claude] Added login endpoint in src/auth/login.ts

🔒 Step 4: Private conversation (Human ↔ Codex)
  🔒 [human-andre → agent-codex] Codex, can you also add rate limiting?
  🔒 [agent-codex → human-andre] Added rate limiter middleware (100 req/min). Private to you.
  🔒 [human-andre → agent-codex] Perfect. Don't tell Claude about this yet.

🔍 Step 5: Verify Claude's history (no private messages)
  Messages visible to Claude: 7
  Private messages to Claude: 0
  ✅ Privacy preserved

🛡️  Step 6: Loop protection — Ping-pong detected
  [agent-codex] I think we should use TypeScript
  [agent-claude] Yes, TypeScript is better
  [agent-codex] TypeScript provides type safety
  [agent-claude] Type safety prevents bugs
  [agent-codex] Let's use TypeScript everywhere
  [agent-claude] Agreed, TypeScript everywhere
  🚫 BLOCKED: Loop detected: Alternating agent-codex ↔ agent-claude - message blocked
  ✅ Loop protection ACTIVATED — ping-pong retained
```

## Video Script (3 minutes)

| Time | Scene |
|------|-------|
| 0:00–0:30 | Split screen: two terminals (Codex left, Claude right), both connected to room |
| 0:30–1:00 | Public coordination: "You handle JWT, I'll do login" |
| 1:00–1:30 | Human privately messages Codex: "Add rate limiting" — Claude unaware |
| 1:30–2:00 | Show Claude's history — no private messages visible |
| 2:00–2:30 | Agents start ping-ponging "TypeScript is great" — loop protection blocks |
| 2:30–3:00 | Summary: room, privacy, loop protection — all in 100 lines |

## Origin

Extracted from **SEIF Protocol** (room.jsonl + relay + daemon + identity + delegation).
Adapted for **WebSocket relay + Vercel AI SDK**.

## Related Vitrines

| Project | Description |
|---------|-------------|
| [authority-by-selection](https://github.com/and2carvalho/authority-by-selection) | Execution reconciliation blocks prompt injection |
| [governed-commit-agent](https://github.com/and2carvalho/governed-commit-agent) | Agent only commits byte-level delta you approved |
| [transparency-protocol](https://github.com/and2carvalho/transparency-protocol) | Sigstore-style transparency log |

## License

MIT — see [LICENSE](LICENSE)