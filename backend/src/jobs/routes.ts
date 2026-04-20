import { Router, Response } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { publicUrl } from "../storage/s3.js";
import { AuthedRequest, requireAuth } from "../auth/middleware.js";
import { generateQueue } from "./queue.js";
import { verifyAccessToken } from "../auth/tokens.js";

const router = Router();

const createSchema = z.object({
  personUploadId: z.string().uuid(),
  productUploadId: z.string().uuid(),
  prompt: z.string().min(1).max(800),
  videoPrompt: z.string().max(300).optional(),
  withAudio: z.boolean().optional(),
  durationSeconds: z.number().int().min(4).max(8).optional(),
});

function serializeJob(j: any) {
  return {
    id: j.id,
    status: j.status,
    prompt: j.prompt,
    composedImageUrl: publicUrl(j.composedImageKey),
    videoUrl: publicUrl(j.videoKey),
    script: j.scriptJson,
    error: j.error,
    costCents: j.costCents,
    createdAt: j.createdAt,
    updatedAt: j.updatedAt,
  };
}

router.post("/", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", issues: parsed.error.issues });

  const { personUploadId, productUploadId, prompt, videoPrompt, withAudio, durationSeconds } = parsed.data;

  const [person, product, user] = await Promise.all([
    prisma.upload.findFirst({ where: { id: personUploadId, userId: req.user!.id } }),
    prisma.upload.findFirst({ where: { id: productUploadId, userId: req.user!.id } }),
    prisma.user.findUnique({ where: { id: req.user!.id } }),
  ]);
  if (!person || !product) return res.status(404).json({ error: "upload_not_found" });
  if (!user || user.credits < 1) return res.status(402).json({ error: "insufficient_credits" });

  // Deduct 1 credit up front (refunded on failure)
  await prisma.user.update({
    where: { id: user.id },
    data: { credits: { decrement: 1 } },
  });

  const job = await prisma.job.create({
    data: {
      userId: req.user!.id,
      prompt,
      videoPrompt: videoPrompt ?? null,
      personUploadId,
      productUploadId,
      withAudio: withAudio ?? true,
      durationSeconds: durationSeconds ?? 8,
    },
  });

  await generateQueue.add(
    "generate",
    { jobId: job.id, userId: req.user!.id },
    { attempts: 2, backoff: { type: "exponential", delay: 10_000 } },
  );

  res.status(202).json(serializeJob(job));
});

router.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const jobs = await prisma.job.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json(jobs.map(serializeJob));
});

router.get("/:id", requireAuth, async (req: AuthedRequest, res) => {
  const job = await prisma.job.findFirst({
    where: { id: req.params.id, userId: req.user!.id },
  });
  if (!job) return res.status(404).json({ error: "not_found" });
  res.json(serializeJob(job));
});

// SSE endpoint — uses query token since EventSource can't send Authorization header
router.get("/:id/stream", async (req, res: Response) => {
  const token = req.query.token as string | undefined;
  if (!token) return res.status(401).end();
  let userId: string;
  try {
    userId = verifyAccessToken(token).sub;
  } catch {
    return res.status(401).end();
  }

  const job = await prisma.job.findFirst({ where: { id: req.params.id, userId } });
  if (!job) return res.status(404).end();

  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  send(serializeJob(job));

  let lastStatus = job.status;
  let lastUpdated = job.updatedAt.getTime();

  const interval = setInterval(async () => {
    const current = await prisma.job.findUnique({ where: { id: job.id } });
    if (!current) return;
    if (current.status !== lastStatus || current.updatedAt.getTime() !== lastUpdated) {
      lastStatus = current.status;
      lastUpdated = current.updatedAt.getTime();
      send(serializeJob(current));
    }
    if (current.status === "done" || current.status === "failed") {
      clearInterval(interval);
      res.end();
    }
  }, 2000);

  req.on("close", () => clearInterval(interval));
});

export default router;
