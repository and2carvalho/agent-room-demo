import { z } from "zod";

/**
 * Agent Room — Multi-Agent Communication with Loop Protection
 * 
 * Demonstrates: Two agents (Claude Code + Codex) in a shared room,
 * you speak privately with one, loop protection blocks ping-pong.
 * 
 * Based on SEIF's room.jsonl + relay + daemon + identity + delegation,
 * adapted for WebSocket relay + Vercel AI SDK.
 */

export const AgentMessageSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  from: z.string(),           // agent identifier
  to: z.string().optional(),  // specific agent or "room" for broadcast
  type: z.enum(["user", "agent", "system", "private"]),
  content: z.string(),
  timestamp: z.string(),      // ISO timestamp
  signature: z.string().optional(), // Ed25519 signature for authenticity
  metadata: z.record(z.string()).optional(),
});

export type AgentMessage = z.infer<typeof AgentMessageSchema>;

export const RoomMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(["owner", "agent", "guest", "observer"]),
  publicKey: z.string(),          // Ed25519 public key (hex)
  joinedAt: z.string(),
  lastSeen: z.string(),
  permissions: z.array(z.enum(["send", "receive", "private", "delegate", "admin"])),
});

export type RoomMember = z.infer<typeof RoomMemberSchema>;

export const LoopDetectionSchema = z.object({
  detected: z.boolean(),
  pattern: z.string().optional(),
  count: z.number(),
  participants: z.array(z.string()),
  action: z.enum(["warn", "block", "rate_limit"]),
});

export type LoopDetection = z.infer<typeof LoopDetectionSchema>;

export interface RoomEngine {
  createRoom(name: string, owner: RoomMember): Promise<{ roomId: string }>;
  joinRoom(roomId: string, member: RoomMember): Promise<void>;
  leaveRoom(roomId: string, memberId: string): Promise<void>;
  sendMessage(roomId: string, message: AgentMessage): Promise<AgentMessage>;
  sendPrivateMessage(roomId: string, from: string, to: string, content: string): Promise<AgentMessage>;
  getHistory(roomId: string, limit?: number): Promise<AgentMessage[]>;
  detectLoop(roomId: string, message: AgentMessage): LoopDetection;
  getMembers(roomId: string): Promise<RoomMember[]>;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function signMessage(message: string, privateKey: string): string {
  // Placeholder - production uses ed25519
  return `sig:${privateKey.slice(0, 8)}:${message.slice(0, 16)}`;
}

export function verifySignature(message: string, signature: string, publicKey: string): boolean {
  // Placeholder - production uses ed25519
  return signature.startsWith("sig:");
}