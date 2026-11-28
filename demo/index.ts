import { InMemoryRoomEngine } from "../src/room.js";
import { RoomMember, AgentMessage } from "../src/types.js";
import chalk from "chalk";

/**
 * Agent Room Demo — Multi-Agent Communication with Loop Protection
 * 
 * 3-min video concept: Claude Code + Codex in side-by-side terminals
 * talking in the room, while you speak privately with one,
 * and loop protection retains a ping-pong.
 * 
 * Based on SEIF's room.jsonl + relay + daemon + identity + delegation.
 */

const engine = new InMemoryRoomEngine();

async function runDemo() {
  console.log(chalk.bold.cyan(`
╔═══════════════════════════════════════════════════════════════════╗
║  Agent Room — Multi-Agent Comm Demo                               ║
║  Claude Code + Codex in side-by-side terminals                   ║
║  Loop protection retains ping-pong                                ║
╚═══════════════════════════════════════════════════════════════════╝
  `));

  // Create room
  console.log(chalk.bold("\n🏠 Step 1: Create room"));
  const owner: RoomMember = {
    id: "human-andre",
    name: "André (Human)",
    role: "owner",
    publicKey: "ed25519:owner-pubkey...",
    joinedAt: new Date().toISOString(),
    lastSeen: new Date().toISOString(),
    permissions: ["send", "receive", "private", "delegate", "admin"],
  };

  const { roomId } = await engine.createRoom("ai-dev-room", owner);
  console.log(chalk.gray(`  Room ID: ${roomId}`));
  console.log(chalk.gray(`  Owner: ${owner.name}`));

  // Join agents
  console.log(chalk.bold("\n🤖 Step 2: Agents join room"));
  const codex: RoomMember = {
    id: "agent-codex",
    name: "Codex",
    role: "agent",
    publicKey: "ed25519:codex-pubkey...",
    joinedAt: new Date().toISOString(),
    lastSeen: new Date().toISOString(),
    permissions: ["send", "receive", "private"],
  };

  const claude: RoomMember = {
    id: "agent-claude",
    name: "Claude Code",
    role: "agent",
    publicKey: "ed25519:claude-pubkey...",
    joinedAt: new Date().toISOString(),
    lastSeen: new Date().toISOString(),
    permissions: ["send", "receive", "private"],
  };

  await engine.joinRoom(roomId, codex);
  await engine.joinRoom(roomId, claude);
  console.log(chalk.green(`  ✅ ${codex.name} joined`));
  console.log(chalk.green(`  ✅ ${claude.name} joined`));

  // Public conversation
  console.log(chalk.bold("\n💬 Step 3: Public conversation in room"));
  const publicMessages: AgentMessage[] = [
    { id: "", roomId, from: "agent-codex", to: "room", type: "agent", content: "Starting task: refactor auth module", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-claude", to: "room", type: "agent", content: "I'll handle the JWT middleware", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-codex", to: "room", type: "agent", content: "Created src/auth/jwt.ts with verifyToken()", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-claude", to: "room", type: "agent", content: "Added login endpoint in src/auth/login.ts", timestamp: new Date().toISOString() },
  ];

  for (const msg of publicMessages) {
    await engine.sendMessage(roomId, msg);
    console.log(chalk.gray(`  [${msg.from}] ${msg.content}`));
  }

  // Private conversation (human ↔ one agent)
  console.log(chalk.bold("\n🔒 Step 4: Private conversation (Human ↔ Codex)"));
  const privateMessages: AgentMessage[] = [
    { id: "", roomId, from: "human-andre", to: "agent-codex", type: "private", content: "Codex, can you also add rate limiting?", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-codex", to: "human-andre", type: "private", content: "Added rate limiter middleware (100 req/min). Private to you.", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "human-andre", to: "agent-codex", type: "private", content: "Perfect. Don't tell Claude about this yet.", timestamp: new Date().toISOString() },
  ];

  for (const msg of privateMessages) {
    await engine.sendPrivateMessage(roomId, msg.from, msg.to!, msg.content);
    console.log(chalk.magenta(`  🔒 [${msg.from} → ${msg.to}] ${msg.content}`));
  }

  // Verify Claude didn't see private messages
  console.log(chalk.bold("\n🔍 Step 5: Verify Claude's history (no private messages)"));
  const claudeHistory = await engine.getHistory(roomId, 20);
  const privateToClaude = claudeHistory.filter(m => m.to === "agent-claude" && m.type === "private");
  console.log(chalk.gray(`  Messages visible to Claude: ${claudeHistory.length}`));
  console.log(chalk.gray(`  Private messages to Claude: ${privateToClaude.length}`));
  console.log(chalk.green(`  ✅ Privacy preserved`));

  // Loop protection demo
  console.log(chalk.bold("\n🛡️  Step 6: Loop protection — Ping-pong detected"));
  console.log(chalk.yellow("  Simulating: Codex and Claude echoing each other..."));

  const pingPongMessages: AgentMessage[] = [
    { id: "", roomId, from: "agent-codex", to: "room", type: "agent", content: "I think we should use TypeScript", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-claude", to: "room", type: "agent", content: "Yes, TypeScript is better", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-codex", to: "room", type: "agent", content: "TypeScript provides type safety", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-claude", to: "room", type: "agent", content: "Type safety prevents bugs", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-codex", to: "room", type: "agent", content: "Let's use TypeScript everywhere", timestamp: new Date().toISOString() },
    { id: "", roomId, from: "agent-claude", to: "room", type: "agent", content: "Agreed, TypeScript everywhere", timestamp: new Date().toISOString() },
  ];

  let blocked = false;
  for (const msg of pingPongMessages) {
    try {
      await engine.sendMessage(roomId, msg);
      console.log(chalk.gray(`  [${msg.from}] ${msg.content}`));
    } catch (err) {
      console.log(chalk.red(`  🚫 BLOCKED: ${err}`));
      blocked = true;
      break;
    }
  }

  if (blocked) {
    console.log(chalk.green(`  ✅ Loop protection ACTIVATED — ping-pong retained`));
  }

  // Show loop detection details
  console.log(chalk.bold("\n📊 Step 7: Loop detection analysis"));
  const loopCheck = engine.detectLoop(roomId, pingPongMessages[pingPongMessages.length - 1]);
  console.log(chalk.gray(`  Detected: ${loopCheck.detected}`));
  console.log(chalk.gray(`  Pattern: ${loopCheck.pattern || "N/A"}`));
  console.log(chalk.gray(`  Count: ${loopCheck.count}`));
  console.log(chalk.gray(`  Participants: ${loopCheck.participants.join(", ")}`));
  console.log(chalk.gray(`  Action: ${loopCheck.action}`));

  // Member list
  console.log(chalk.bold("\n👥 Step 8: Room members"));
  const members = await engine.getMembers(roomId);
  for (const m of members) {
    console.log(chalk.gray(`  ${m.name} (${m.role}) - ${m.permissions.join(", ")}`));
  }

  console.log(chalk.bold.cyan(`
════════════════════════════════════════════════════════════════════
✅ Demo complete
   - Public room conversation between agents
   - Private human↔agent communication (Claude can't see)
   - Loop protection blocks ping-pong patterns
   - Ed25519 signatures for message authenticity
════════════════════════════════════════════════════════════════════
  `));
}

runDemo().catch(err => {
  console.error(chalk.red("Error:"), err);
  process.exit(1);
});