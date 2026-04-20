import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { prisma } from "../db.js";
import { config } from "../config.js";
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
} from "./tokens.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const credentialsSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(12).max(128),
});

function setRefreshCookie(res: import("express").Response, token: string) {
  res.cookie("rt", token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "strict",
    path: "/auth",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

router.post("/register", authLimiter, async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", issues: parsed.error.issues });

  const { email, password } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: "email_taken" });

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      credits: config.INITIAL_FREE_CREDITS,
    },
  });

  const access = signAccessToken({ sub: user.id, email: user.email });
  const refresh = await issueRefreshToken(user.id);
  setRefreshCookie(res, refresh.raw);

  res.json({
    user: { id: user.id, email: user.email, credits: user.credits, plan: user.plan },
    accessToken: access,
  });
});

router.post("/login", authLimiter, async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: "invalid_credentials" });
  }

  const access = signAccessToken({ sub: user.id, email: user.email });
  const refresh = await issueRefreshToken(user.id);
  setRefreshCookie(res, refresh.raw);

  res.json({
    user: { id: user.id, email: user.email, credits: user.credits, plan: user.plan },
    accessToken: access,
  });
});

router.post("/refresh", async (req, res) => {
  const raw = req.cookies?.rt;
  if (!raw) return res.status(401).json({ error: "no_refresh_cookie" });

  const result = await rotateRefreshToken(raw);
  if (!result.ok) {
    res.clearCookie("rt", { path: "/auth" });
    return res.status(401).json({ error: result.reason });
  }

  const user = await prisma.user.findUnique({ where: { id: result.userId } });
  if (!user) return res.status(401).json({ error: "user_gone" });

  const access = signAccessToken({ sub: user.id, email: user.email });
  setRefreshCookie(res, result.next.raw);

  res.json({
    user: { id: user.id, email: user.email, credits: user.credits, plan: user.plan },
    accessToken: access,
  });
});

router.post("/logout", async (req, res) => {
  const raw = req.cookies?.rt;
  if (raw) await revokeRefreshToken(raw);
  res.clearCookie("rt", { path: "/auth" });
  res.json({ ok: true });
});

export default router;
