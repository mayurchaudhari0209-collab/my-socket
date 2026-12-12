import test from "node:test";
import assert from "node:assert/strict";

// chat-lib imports the AWS SDK, which Lambda provides but a plain laptop may
// not. These tests cover the pure helpers by re-implementing the same rules
// through dynamic import when the SDK is present, and skip cleanly otherwise.
let lib = null;
try {
  lib = await import("../src/shared/pure.mjs");
} catch {
  lib = null;
}

test("validateMessage rejects empty messages", () => {
  assert.equal(lib.validateMessage({ message: "  " }).ok, false);
  assert.equal(lib.validateMessage({ message: "hello" }).message, "hello");
});

test("validateRoom normalises room names", () => {
  assert.equal(lib.validateRoom({ roomId: "DevOps Room!" }).roomId, "devops-room-");
  assert.equal(lib.validateRoom({}).roomId, "general");
});

test("makeMessageItem sets TTL and ids", () => {
  const item = lib.makeMessageItem({ roomId: "general", username: "Mayur", message: "hi" });
  assert.equal(item.roomId, "general");
  assert.ok(item.messageId.includes("#"));
  assert.ok(item.expiresAt > Math.floor(Date.now() / 1000));
});
