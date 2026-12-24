import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const EVAL_USER_ID = "8d0a3f1c-7b6e-4e59-9d7c-2f4f62c6a111";

interface EvalProfile {
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number;
  [key: string]: unknown;
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET ?? "twiggy-genie-local-development-secret";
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
      sub: EVAL_USER_ID,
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
