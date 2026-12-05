import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { authMiddleware, createIdTokenVerifier, type TokenVerifier } from "./authMiddleware";

const POOL = "us-east-1_TestPool";
const CLIENT = "test-client-id";
const ISSUER = `https://cognito-idp.us-east-1.amazonaws.com/${POOL}`;

const keyPair = () => generateKeyPairSync("rsa", { modulusLength: 2048 });
const poolKey = keyPair();
const otherKey = keyPair();

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

const signToken = (claims: object, privateKey: KeyObject = poolKey.privateKey) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64url({ alg: "RS256", kid: "k1", typ: "JWT" })}.${b64url({
    iss: ISSUER,
    aud: CLIENT,
    token_use: "id",
    iat: now,
    exp: now + 3600,
    sub: "abc-123",
    "custom:role": "Manager",
    ...claims,
  })}`;
  return `${body}.${sign("sha256", Buffer.from(body), privateKey).toString("base64url")}`;
};

const verifier = (() => {
  const v = createIdTokenVerifier({ userPoolId: POOL, clientId: CLIENT });
  v.cacheJwks({
    keys: [{ ...poolKey.publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }],
  } as Parameters<typeof v.cacheJwks>[0]);
  return v;
})();

const run = async (
  authorization: string | undefined,
  roles = ["manager"],
  verify: TokenVerifier | null = verifier
) => {
  const req = { headers: { authorization } } as Request;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
  const next = vi.fn() as NextFunction;
  await authMiddleware(roles, () => verify)(req, res, next);
  return { req, res, next };
};

const rejectedWith = async (status: number, authorization: string | undefined) => {
  const { res, next } = await run(authorization);
  expect(res.status).toHaveBeenCalledWith(status);
  expect(next).not.toHaveBeenCalled();
};

describe("authMiddleware", () => {
  afterEach(() => vi.restoreAllMocks());

  it("passes a signed Cognito ID token whose role is allowed and sets req.user", async () => {
    const { req, next } = await run(`Bearer ${signToken({})}`);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: "abc-123", role: "Manager" });
  });

  it("401 without a token", () => rejectedWith(401, undefined));

  it("403 when the role is not allowed or missing", async () => {
    await rejectedWith(403, `Bearer ${signToken({ "custom:role": "tenant" })}`);
    await rejectedWith(403, `Bearer ${signToken({ "custom:role": undefined })}`);
  });

  describe("401 on a token that does not verify", () => {
    it.each([
      ["signed by another key", () => signToken({}, otherKey.privateKey)],
      ["with a forged, unsigned payload", () => `${signToken({}).split(".").slice(0, 2).join(".")}.sig`],
      ["that has expired", () => signToken({ exp: Math.floor(Date.now() / 1000) - 60 })],
      ["for another app client", () => signToken({ aud: "someone-else" })],
      ["from another user pool", () => signToken({ iss: `${ISSUER}x` })],
      ["that is an access token", () => signToken({ token_use: "access" })],
      ["that is not a JWT", () => "not-a-jwt"],
    ])("%s", async (_, make) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      await rejectedWith(401, `Bearer ${make()}`);
    });
  });

  it("503 when the server has no Cognito settings", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { res, next } = await run(`Bearer ${signToken({})}`, ["manager"], null);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });
});
