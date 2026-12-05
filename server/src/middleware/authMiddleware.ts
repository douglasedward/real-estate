import { NextFunction, Request, Response } from "express";
import { CognitoJwtVerifier } from "aws-jwt-verify";

export interface TokenVerifier {
  verify(token: string): Promise<{ sub: string; [claim: string]: unknown }>;
}

// Checks a Cognito ID token's signature against the user pool's public keys
// (fetched once, then cached), its expiry, issuer, audience and token_use.
// The client sends the ID token because that is where custom:role lives.
export const createIdTokenVerifier = (config: { userPoolId: string; clientId: string }) =>
  CognitoJwtVerifier.create({ ...config, tokenUse: "id" });

let envVerifier: TokenVerifier | null | undefined;

// Read on first use, not at import: the routes build their middleware before
// index.ts has loaded .env.
const verifierFromEnv = (): TokenVerifier | null => {
  if (envVerifier !== undefined) return envVerifier;
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  const clientId = process.env.COGNITO_USER_POOL_CLIENT_ID;
  envVerifier = userPoolId && clientId ? createIdTokenVerifier({ userPoolId, clientId }) : null;
  return envVerifier;
};

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: string;
      };
    }
  }
}

export const authMiddleware = (
  allowedRoles: string[],
  getVerifier: () => TokenVerifier | null = verifierFromEnv
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const verifier = getVerifier();
    if (!verifier) {
      console.error(
        "Auth is not configured: set COGNITO_USER_POOL_ID and COGNITO_USER_POOL_CLIENT_ID"
      );
      res.status(503).json({ message: "Authentication is not configured" });
      return;
    }

    let claims: Awaited<ReturnType<TokenVerifier["verify"]>>;
    try {
      claims = await verifier.verify(token);
    } catch (error) {
      console.warn("Rejected token:", error instanceof Error ? error.message : error);
      res.status(401).json({ message: "Invalid token" });
      return;
    }

    const role = typeof claims["custom:role"] === "string" ? claims["custom:role"] : "";
    req.user = { id: claims.sub, role };

    if (!allowedRoles.includes(role.toLowerCase())) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    next();
  };
};
