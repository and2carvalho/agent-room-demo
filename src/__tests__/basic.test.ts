import { describe, it, expect } from "vitest";
import { generateId, RoomMemberSchema, AgentMessageSchema } from "../types.js";

describe("Agent Room - Basic Tests", () => {
  it("generateId should produce unique IDs", () => {
    const id1 = generateId("test");
    const id2 = generateId("test");
    expect(id1).not.toBe(id2);
    expect(id1).toContain("test-");
  });

  it("RoomMemberSchema should validate valid member", () => {
    const member = {
      id: "agent-1",
      name: "Test Agent",
      role: "agent" as const,
      publicKey: "ed25519:pubkey...",
      joinedAt: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      permissions: ["send", "receive", "private"] as const,
    };
    const result = RoomMemberSchema.safeParse(member);
    expect(result.success).toBe(true);
  });

  it("RoomMemberSchema should reject invalid role", () => {
    const member = {
      id: "agent-1",
      name: "Test Agent",
      role: "invalid-role",
      publicKey: "ed25519:pubkey...",
      joinedAt: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      permissions: ["send", "receive"],
    };
    const result = RoomMemberSchema.safeParse(member);
    expect(result.success).toBe(false);
  });

  it("AgentMessageSchema should validate valid message", () => {
    const message = {
      id: "msg-1",
      roomId: "room-1",
      from: "agent-1",
      to: "room",
      type: "agent" as const,
      content: "Hello world",
      timestamp: new Date().toISOString(),
    };
    const result = AgentMessageSchema.safeParse(message);
    expect(result.success).toBe(true);
  });

  it("AgentMessageSchema should reject invalid type", () => {
    const message = {
      id: "msg-1",
      roomId: "room-1",
      from: "agent-1",
      to: "room",
      type: "invalid-type",
      content: "Hello world",
      timestamp: new Date().toISOString(),
    };
    const result = AgentMessageSchema.safeParse(message);
    expect(result.success).toBe(false);
  });
});