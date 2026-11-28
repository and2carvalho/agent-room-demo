import { WebSocket } from "ws";
import {
  AgentMessage,
  RoomMember,
  RoomEngine,
  LoopDetection,
  AgentMessageSchema,
  RoomMemberSchema,
  generateId,
  signMessage,
  verifySignature,
} from "./types.js";

interface Room {
  id: string;
  name: string;
  owner: RoomMember;
  members: Map<string, RoomMember>;
  messages: AgentMessage[];
  messageIndex: Map<string, number>; // for loop detection
  createdAt: string;
}

interface ConnectedClient {
  member: RoomMember;
  ws: WebSocket;
  roomId: string;
}

export class InMemoryRoomEngine implements RoomEngine {
  private rooms = new Map<string, Room>();
  private clients = new Map<string, ConnectedClient>(); // ws -> client
  private loopHistory = new Map<string, AgentMessage[]>(); // roomId -> recent messages

  private readonly LOOP_WINDOW = 10;      // messages to analyze
  private readonly LOOP_THRESHOLD = 3;    // repeated pattern count
  private readonly MAX_HISTORY = 1000;    // max messages per room

  createRoom(name: string, owner: RoomMember): Promise<{ roomId: string }> {
    const roomId = generateId("room");
    const validatedOwner = RoomMemberSchema.parse({
      ...owner,
      role: "owner",
      permissions: ["send", "receive", "private", "delegate", "admin"],
    });

    const room: Room = {
      id: roomId,
      name,
      owner: validatedOwner,
      members: new Map<string, RoomMember>([[validatedOwner.id, validatedOwner]]),
      messages: [],
      messageIndex: new Map<string, number>(),
      createdAt: new Date().toISOString(),
    };

    this.rooms.set(roomId, room);
    this.loopHistory.set(roomId, []);

    return Promise.resolve({ roomId });
  }

  joinRoom(roomId: string, member: RoomMember): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);

    const validated = RoomMemberSchema.parse(member);
    room.members.set(validated.id, validated);
    return Promise.resolve();
  }

  leaveRoom(roomId: string, memberId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);
    room.members.delete(memberId);
    return Promise.resolve();
  }

  sendMessage(roomId: string, message: AgentMessage): Promise<AgentMessage> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);

    const validated = AgentMessageSchema.parse({
      ...message,
      id: message.id || generateId("msg"),
      roomId,
      timestamp: message.timestamp || new Date().toISOString(),
    });

    // Check loop detection (skip for private messages)
    if (validated.type !== "private") {
      const loop = this.detectLoopInternal(roomId, validated);
      if (loop.detected && loop.action === "block") {
        throw new Error(`Loop detected: ${loop.pattern} - message blocked`);
      }
    }

    // Store message
    room.messages.push(validated);
    if (room.messages.length > this.MAX_HISTORY) {
      room.messages.shift();
    }

    // Update loop history
    const history = this.loopHistory.get(roomId) || [];
    history.push(validated);
    if (history.length > this.LOOP_WINDOW) history.shift();
    this.loopHistory.set(roomId, history);

    // Broadcast to room members (except sender for non-private)
    this.broadcastToRoom(roomId, validated, message.to);

    return Promise.resolve(validated);
  }

  sendPrivateMessage(roomId: string, from: string, to: string, content: string): Promise<AgentMessage> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);

    if (!room.members.has(to)) {
      throw new Error(`Recipient ${to} not in room`);
    }

    const message: AgentMessage = {
      id: generateId("msg"),
      roomId,
      from,
      to,
      type: "private",
      content,
      timestamp: new Date().toISOString(),
      metadata: { private: "true" },
    };

    return this.sendMessage(roomId, message);
  }

  getHistory(roomId: string, limit = 50): Promise<AgentMessage[]> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);

    const start = Math.max(0, room.messages.length - limit);
    return Promise.resolve(room.messages.slice(start));
  }

  detectLoop(roomId: string, message: AgentMessage): LoopDetection {
    return this.detectLoopInternal(roomId, message);
  }

  getMembers(roomId: string): Promise<RoomMember[]> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);
    return Promise.resolve(Array.from(room.members.values()));
  }

  // WebSocket handling
  registerClient(ws: WebSocket, roomId: string, member: RoomMember): void {
    this.clients.set(ws.url || generateId("ws"), { member, ws, roomId });
    this.joinRoom(roomId, member);
  }

  unregisterClient(ws: WebSocket): void {
    const key = ws.url || "";
    const client = this.clients.get(key);
    if (client) {
      this.leaveRoom(client.roomId, client.member.id);
      this.clients.delete(key);
    }
  }

  handleMessage(ws: WebSocket, data: string): void {
    try {
      const parsed = JSON.parse(data) as Partial<AgentMessage>;
      const key = ws.url || "";
      const client = this.clients.get(key);

      if (!client) return;

      // Attach sender identity
      const message: AgentMessage = {
        id: parsed.id || generateId("msg"),
        roomId: client.roomId,
        from: client.member.id,
        to: parsed.to || "room",
        type: parsed.type || "agent",
        content: parsed.content || "",
        timestamp: parsed.timestamp || new Date().toISOString(),
        signature: parsed.signature,
        metadata: parsed.metadata,
      };

      this.sendMessage(client.roomId, message);
    } catch (err) {
      ws.send(JSON.stringify({ error: "Invalid message format", details: String(err) }));
    }
  }

  private detectLoopInternal(roomId: string, message: AgentMessage): LoopDetection {
    const history = this.loopHistory.get(roomId) || [];
    if (history.length < 3) return { detected: false, count: 0, participants: [], action: "warn" };

    // Simple pattern: same two agents alternating with similar content
    const recent = history.slice(-this.LOOP_WINDOW);
    const participants = new Set(recent.map(m => m.from));

    if (participants.size === 2) {
      const [a, b] = Array.from(participants);
      let alternations = 0;
      for (let i = 1; i < recent.length; i++) {
        if ((recent[i-1].from === a && recent[i].from === b) ||
            (recent[i-1].from === b && recent[i].from === a)) {
          alternations++;
        }
      }

      if (alternations >= this.LOOP_THRESHOLD) {
        return {
          detected: true,
          pattern: `Alternating ${a} ↔ ${b}`,
          count: alternations,
          participants: [a, b],
          action: "block",
        };
      }
    }

    // Content similarity check (simplified)
    if (recent.length >= 2) {
      const last = recent[recent.length - 1];
      const prev = recent[recent.length - 2];
      if (last.from !== prev.from && this.similarContent(last.content, prev.content)) {
        return {
          detected: true,
          pattern: `Echo: ${last.from} → ${prev.from}`,
          count: 2,
          participants: [last.from, prev.from],
          action: "warn",
        };
      }
    }

    return { detected: false, count: 0, participants: [], action: "warn" };
  }

  private similarContent(a: string, b: string): boolean {
    // Simple Jaccard similarity on words
    const wordsA = new Set(a.toLowerCase().split(/\s+/));
    const wordsB = new Set(b.toLowerCase().split(/\s+/));
    const intersection = [...wordsA].filter(w => wordsB.has(w)).length;
    const union = new Set([...wordsA, ...wordsB]).size;
    return union > 0 && intersection / union > 0.7;
  }

  private broadcastToRoom(roomId: string, message: AgentMessage, excludeTo?: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const recipients = excludeTo
      ? [excludeTo] // private message
      : Array.from(room.members.keys()).filter(id => id !== message.from);

    for (const client of this.clients.values()) {
      if (client.roomId === roomId && recipients.includes(client.member.id)) {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.send(JSON.stringify(message));
        }
      }
    }
  }
}

export function createRoomEngine(): RoomEngine {
  return new InMemoryRoomEngine();
}