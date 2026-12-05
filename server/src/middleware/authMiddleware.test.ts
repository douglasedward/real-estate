import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { authMiddleware } from "./authMiddleware";

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (payload: object) => `${b64url({ alg: "RS256" })}.${b64url(payload)}.sig`;

const run = (authorization: string | undefined, roles = ["manager"]) => {
  const req = { headers: { authorization } } as Request;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
  const next = vi.fn() as NextFunction;
  authMiddleware(roles)(req, res, next);
  return { req, res, next };
};

describe("authMiddleware", () => {
  it("passes a token whose role is allowed and sets req.user", () => {
    const { req, next } = run(`Bearer ${token({ sub: "abc-123", "custom:role": "Manager" })}`);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: "abc-123", role: "Manager" });
  });

  it("401 without a token", () => {
    const { res, next } = run(undefined);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("403 when the role is not allowed or missing", () => {
    expect(run(`Bearer ${token({ sub: "a", "custom:role": "tenant" })}`).res.status).toHaveBeenCalledWith(403);
    expect(run(`Bearer ${token({ sub: "a" })}`).res.status).toHaveBeenCalledWith(403);
  });

  it.each(["not-a-jwt", "a.!!!.c", `a.${Buffer.from("plain").toString("base64url")}.c`])(
    "400 on a malformed token %s",
    (bad) => {
      const { res, next } = run(`Bearer ${bad}`);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(next).not.toHaveBeenCalled();
    }
  );
});
