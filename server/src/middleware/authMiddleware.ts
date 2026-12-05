import { NextFunction, Request, Response } from "express";

interface DecodedToken {
  sub: string;
  "custom:role"?: string;
}

// Reads the token's payload. Like jsonwebtoken's decode() it does not check
// the signature; jsonwebtoken itself can't load on Node 26 (its
// buffer-equal-constant-time dependency uses the removed SlowBuffer).
const decodeToken = (token: string): DecodedToken => {
  const payload = token.split(".")[1];
  if (!payload) throw new Error("token has no payload");
  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  if (typeof decoded !== "object" || decoded === null) {
    throw new Error("token payload is not an object");
  }
  return decoded as DecodedToken;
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

export const authMiddleware = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    try {
      const decodedToken = decodeToken(token);
      const userRole = decodedToken["custom:role"] || "";
      req.user = {
        id: decodedToken.sub,
        role: userRole,
      };

      if (!allowedRoles.includes(userRole.toLowerCase())) {
        res.status(403).json({ message: "Forbidden" });
        return;
      }
    } catch (error) {
      console.error("Failed to decode token", error);
      res.status(400).json({ message: "Invalid token" });
      return;
    }

    next();
  };
};
