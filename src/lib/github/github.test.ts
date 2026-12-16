import { randomBytes } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { decryptToken, encryptToken, TokenCryptoError } from "@/lib/crypto/token";

import { authorizeUrl, exchangeCode, GitHubOAuthError, revokeGrant } from "./oauth";
import { decodeState, encodeState, newState, sameState } from "./state";

vi.mock("server-only", () => ({}));

const key = randomBytes(32);
const config = { clientId: "client-1", clientSecret: "secret-1" };

afterEach(() => vi.unstubAllGlobals());

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(
    async () => new Response(status === 204 ? null : JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("token encryption", () => {
  it("round-trips and never stores the token in clear", () => {
    const stored = encryptToken("gho_secret", key);
    expect(stored).toMatch(/^v1\./);
    expect(stored).not.toContain("gho_secret");
    expect(decryptToken(stored, key)).toBe("gho_secret");
    expect(encryptToken("gho_secret", key)).not.toBe(stored); // новый IV каждый раз
  });
  it("rejects a tampered value and a wrong key", () => {
    const stored = encryptToken("gho_secret", key);
    const parts = stored.split(".");
    parts[3] = Buffer.from("other").toString("base64url");
    expect(() => decryptToken(parts.join("."), key)).toThrow(TokenCryptoError);
    expect(() => decryptToken(stored, randomBytes(32))).toThrow(TokenCryptoError);
    expect(() => decryptToken("plain", key)).toThrow(TokenCryptoError);
  });
});

describe("OAuth state", () => {
  it("encodes, decodes and compares", () => {
    const s = newState("user-1", "uz");
    expect(decodeState(encodeState(s))).toEqual(s);
    expect(sameState(s.state, s.state)).toBe(true);
    expect(sameState(s.state, newState("user-1", "uz").state)).toBe(false);
    expect(sameState(s.state, "short")).toBe(false);
  });
  it("rejects broken cookies and unknown locales", () => {
    expect(decodeState(undefined)).toBeNull();
    expect(decodeState("not-base64-json")).toBeNull();
    expect(decodeState(encodeState({ ...newState("u", "ru"), locale: "de" as never }))).toBeNull();
  });
});

describe("GitHub OAuth", () => {
  it("builds the authorize URL with repo scope and state", () => {
    const url = new URL(authorizeUrl(config, "st", "http://localhost:3000/api/github/callback"));
    expect(url.origin).toBe("https://github.com");
    expect(url.searchParams.get("client_id")).toBe("client-1");
    expect(url.searchParams.get("scope")).toBe("repo read:user");
    expect(url.searchParams.get("state")).toBe("st");
  });

  it("exchanges the code for a token", async () => {
    const fetch = mockFetch(200, { access_token: "gho_1", scope: "repo,read:user" });
    await expect(exchangeCode(config, "code", "cb")).resolves.toEqual({
      token: "gho_1",
      scopes: ["repo", "read:user"],
    });
    const body = JSON.parse(
      String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(body).toMatchObject({ client_id: "client-1", client_secret: "secret-1", code: "code" });
  });

  it("treats an error body with status 200 as a failure", async () => {
    mockFetch(200, { error: "bad_verification_code" });
    await expect(exchangeCode(config, "code", "cb")).rejects.toMatchObject({ code: "exchange" });
  });

  it("requires the repo scope", async () => {
    mockFetch(200, { access_token: "gho_1", scope: "read:user" });
    await expect(exchangeCode(config, "code", "cb")).rejects.toBeInstanceOf(GitHubOAuthError);
  });

  it("revokes the grant and never throws", async () => {
    mockFetch(204, null);
    await expect(revokeGrant(config, "gho_1")).resolves.toBe(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    await expect(revokeGrant(config, "gho_1")).resolves.toBe(false);
  });
});
