import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

interface EvalProfile {
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number;
  [key: string]: unknown;
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be configured in production");
  }
  if (secret && secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }
  return secret ?? "twiggy-genie-local-development-secret";
}

function base64Url(value: string | Buffer): string {
  return Buffer.from(value)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function sign(input: string, secret: string): string {
  return base64Url(createHmac("sha256", secret).update(input).digest());
}

function createEvalToken(profile: EvalProfile): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      sub: randomUUID(),
      profile,
      iat: now,
      exp: now + 24 * 60 * 60,
    }),
  );
  return `${header}.${payload}.${sign(`${header}.${payload}`, getJwtSecret())}`;
}

function verifyEvalToken(token: string): {
  sub: string;
  profile: EvalProfile;
  exp: number;
} | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const expected = sign(`${parts[0]}.${parts[1]}`, getJwtSecret());
  const supplied = Buffer.from(parts[2]);
  const expectedBytes = Buffer.from(expected);
  if (
    supplied.length !== expectedBytes.length ||
    !timingSafeEqual(supplied, expectedBytes)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(parts[1].replaceAll("-", "+").replaceAll("_", "/"), "base64").toString("utf8"),
    ) as { sub?: unknown; profile?: unknown; exp?: unknown };
    if (
      typeof payload.sub !== "string" ||
      typeof payload.profile !== "object" ||
      payload.profile === null ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload as { sub: string; profile: EvalProfile; exp: number };
  } catch {
    return null;
  }
}

declare global {
  namespace Express {
    interface Request {
      evalUser?: { id: string; profile: EvalProfile };
    }
  }
}

function requireBearer(request: Request, response: Response, next: NextFunction): void {
  const match = /^Bearer ([^\s]+)$/i.exec(request.header("authorization") ?? "");
  if (!match) {
    response.status(401).json({ error: "Bearer token required" });
    return;
  }

  const payload = verifyEvalToken(match[1]);
  if (!payload) {
    response.status(401).json({ error: "Invalid or expired bearer token" });
    return;
  }

  request.evalUser = { id: payload.sub, profile: payload.profile };
  next();
}

export { createEvalToken, requireBearer, verifyEvalToken };
export type { EvalProfile };
