import { describe, expect, it } from "vitest";
import { createClient } from "@/lib/clients";
import {
  addPasskey,
  consumeChallenge,
  findPasskey,
  issueChallenge,
  listPasskeys,
  removePasskey,
  CHALLENGE_TTL_MS,
} from "@/lib/passkeys";
import { registerOwner, createUser } from "@/lib/users";

let counter = 0;
function uniquePhone(): string {
  counter += 1;
  return `+4478${String(Date.now() % 100_000_000).padStart(8, "0")}${counter}`;
}

function owner(name: string) {
  return registerOwner(name, { name: `${name} owner`, phone: uniquePhone(), passwordHash: null });
}

const key = (id: string) => ({
  credentialId: id,
  publicKey: new Uint8Array([1, 2, 3]),
  counter: 0,
  transports: ["internal"],
  label: "Test phone",
});

describe("passkey challenges", () => {
  it("accepts a challenge once", () => {
    const id = issueChallenge("login", "abc", null);
    expect(consumeChallenge(id, "login")).toEqual({ challenge: "abc", userId: null });
    expect(consumeChallenge(id, "login")).toBeNull();
  });

  it("refuses a challenge used for the other purpose", () => {
    const id = issueChallenge("register", "abc", null);
    expect(consumeChallenge(id, "login")).toBeNull();
  });

  it("refuses an expired challenge", () => {
    const issuedAt = Date.now() - CHALLENGE_TTL_MS * 2;
    const id = issueChallenge("login", "old", null, issuedAt);
    expect(consumeChallenge(id, "login")).toBeNull();
  });
});

describe("passkey storage", () => {
  it("stores and lists a passkey for its user", () => {
    const ws = owner("Keys Co");
    addPasskey(ws.userId, key("cred-a"));
    const found = findPasskey("cred-a");
    expect(found?.userId).toBe(ws.userId);
    expect(Array.from(found?.publicKey ?? [])).toEqual([1, 2, 3]);
    expect(listPasskeys(ws.userId).map((p) => p.credentialId)).toEqual(["cred-a"]);
  });

  it("removes only the user's own passkey", () => {
    const a = owner("Remove A");
    const b = owner("Remove B");
    addPasskey(a.userId, key("cred-own"));
    expect(removePasskey(b.userId, "cred-own")).toBe(false);
    expect(findPasskey("cred-own")).not.toBeNull();
    expect(removePasskey(a.userId, "cred-own")).toBe(true);
    expect(findPasskey("cred-own")).toBeNull();
  });

  it("keeps a client user's passkey within their own account", () => {
    const ws = owner("Client Keys");
    const clientId = createClient(ws.workspaceId, {
      name: "Client K",
      company: null,
      email: null,
      phone: null,
      notes: null,
    });
    const portal = createUser(ws.workspaceId, {
      name: "Portal K",
      phone: uniquePhone(),
      passwordHash: null,
      role: "client",
      clientId,
    });
    addPasskey(portal, key("cred-portal"));
    expect(listPasskeys(ws.userId)).toEqual([]);
    expect(listPasskeys(portal).map((p) => p.credentialId)).toEqual(["cred-portal"]);
  });
});
