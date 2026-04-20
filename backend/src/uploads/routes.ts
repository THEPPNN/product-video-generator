import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { presignUpload } from "../storage/s3.js";
import { AuthedRequest, requireAuth } from "../auth/middleware.js";

const router = Router();

const presignSchema = z.object({
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  kind: z.enum(["person", "product"]),
  bytes: z.number().int().positive().max(25 * 1024 * 1024),
});

router.post("/presign", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = presignSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { mime, kind, bytes } = parsed.data;
  const { url, key } = await presignUpload({ userId: req.user!.id, mime, kind });

  const upload = await prisma.upload.create({
    data: { userId: req.user!.id, s3Key: key, mime, bytes },
  });

  res.json({ uploadId: upload.id, putUrl: url, key, mime });
});

export default router;
