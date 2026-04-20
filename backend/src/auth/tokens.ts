import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { config } from "../config.js";
import { prisma } from "../db.js";

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export type AccessTokenPayload = { sub: string; email: string };

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, config.JWT_ACCESS_SECRET, {
    expiresIn: config.JWT_ACCESS_TTL as jwt.SignOptions["expiresIn"],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, config.JWT_ACCESS_SECRET) as AccessTokenPayload;
}

function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

function refreshExpiryDate() {
  // Parse simple durations like "30d", "12h", "15m"
  const ttl = config.JWT_REFRESH_TTL;
  const match = /^(\d+)([smhd])$/.exec(ttl);
  const n = match ? parseInt(match[1], 10) : 30;
  const unit = match ? match[2] : "d";
  const ms =
    unit === "s" ? n * 1000 :
    unit === "m" ? n * 60_000 :
    unit === "h" ? n * 3_600_000 :
    n * 86_400_000;
  return new Date(Date.now() + ms);
}

export async function issueRefreshToken(userId: string, familyId?: string) {
  const raw = randomBytes(48).toString("hex");
  const tokenHash = hashToken(raw);
  const fam = familyId ?? randomUUID();
  const expiresAt = refreshExpiryDate();

  const row = await prisma.refreshToken.create({
    data: { userId, tokenHash, familyId: fam, expiresAt },
  });

  return { raw, id: row.id, familyId: fam, expiresAt };
}

export async function rotateRefreshToken(raw: string) {
  const tokenHash = hashToken(raw);
  const existing = await prisma.refreshToken.findFirst({ where: { tokenHash } });
  if (!existing) return { ok: false as const, reason: "not_found" };
  if (existing.revokedAt) {
    // Token reuse detected — revoke the whole family
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: false as const, reason: "reuse_detected" };
  }
  if (existing.expiresAt < new Date()) return { ok: false as const, reason: "expired" };

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });
  const next = await issueRefreshToken(existing.userId, existing.familyId);
  return { ok: true as const, userId: existing.userId, next };
}

export async function revokeRefreshToken(raw: string) {
  const tokenHash = hashToken(raw);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
