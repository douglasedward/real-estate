import { describe, expect, it } from "vitest";
import { assertLocalDatabase } from "./seedGuard";

const url = (host: string) => `postgresql://postgres:postgres@${host}:5432/realestate`;

describe("assertLocalDatabase", () => {
  it.each(["localhost", "127.0.0.1", "postgres"])("allows %s", (host) => {
    expect(() => assertLocalDatabase(url(host), {})).not.toThrow();
  });

  it("refuses any other host", () => {
    expect(() =>
      assertLocalDatabase(url("prod.abc123.us-east-2.rds.amazonaws.com"), {})
    ).toThrow(/refusing to seed/i);
  });

  it("allows another host only with SEED_ALLOW_REMOTE=1", () => {
    expect(() =>
      assertLocalDatabase(url("db.example.com"), { SEED_ALLOW_REMOTE: "1" })
    ).not.toThrow();
    expect(() =>
      assertLocalDatabase(url("db.example.com"), { SEED_ALLOW_REMOTE: "true" })
    ).toThrow();
  });

  it("refuses an undefined or unparseable URL", () => {
    expect(() => assertLocalDatabase(undefined, {})).toThrow();
    expect(() => assertLocalDatabase("not a url", {})).toThrow();
  });
});
