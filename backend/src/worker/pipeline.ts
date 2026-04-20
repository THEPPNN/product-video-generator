import { randomUUID } from "node:crypto";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { logger } from "../lib/logger.js";
import { getObjectBytes, putObject } from "../storage/s3.js";
import { composeProductOnModel } from "./stages/compose.js";
import { generateScript } from "./stages/script.js";
import { generateVideo } from "./stages/video.js";
import { estimateCostCents } from "../lib/ai.js";

export async function runPipeline(jobId: string): Promise<void> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {},
  });
  if (!job) throw new Error("job_not_found");

  const [person, product] = await Promise.all([
    prisma.upload.findUnique({ where: { id: job.personUploadId } }),
    prisma.upload.findUnique({ where: { id: job.productUploadId } }),
  ]);
  if (!person || !product) throw new Error("uploads_missing");

  const log = logger.child({ jobId });

  try {
    // -------- Stage 1: compose --------
    await prisma.job.update({ where: { id: jobId }, data: { status: "composing" } });
    log.info("stage_compose_start");

    const [personBuf, productBuf] = await Promise.all([
      getObjectBytes(person.s3Key),
      getObjectBytes(product.s3Key),
    ]);

    const composedBuf = await composeProductOnModel({
      personBuf,
      productBuf,
      personMime: person.mime,
      productMime: product.mime,
      userPrompt: job.prompt,
    });

    const composedKey = `generated/${job.userId}/${jobId}/${randomUUID()}-composed.png`;
    await putObject(composedKey, composedBuf, "image/png");
    await prisma.job.update({
      where: { id: jobId },
      data: { composedImageKey: composedKey },
    });
    log.info({ composedKey }, "stage_compose_done");

    // -------- Stage 2: script --------
    await prisma.job.update({ where: { id: jobId }, data: { status: "scripting" } });
    log.info("stage_script_start");

    const script = await generateScript({
      composedImageBuf: composedBuf,
      userPrompt: job.prompt,
      videoPrompt: job.videoPrompt ?? undefined,
      durationSeconds: job.durationSeconds,
    });
    await prisma.job.update({
      where: { id: jobId },
      data: { scriptJson: script as any },
    });
    log.info({ script }, "stage_script_done");

    // -------- Stage 3: video --------
    await prisma.job.update({ where: { id: jobId }, data: { status: "rendering" } });
    log.info("stage_video_start");

    const videoBuf = await generateVideo({
      composedImageBuf: composedBuf,
      script,
      durationSeconds: job.durationSeconds,
      aspectRatio: job.aspectRatio,
      withAudio: job.withAudio,
    });

    const videoKey = `generated/${job.userId}/${jobId}/${randomUUID()}-video.mp4`;
    await putObject(videoKey, videoBuf, "video/mp4");

    const costCents = estimateCostCents({
      durationSeconds: job.durationSeconds,
      withAudio: job.withAudio,
    });

    await prisma.job.update({
      where: { id: jobId },
      data: { status: "done", videoKey, costCents },
    });
    log.info({ videoKey, costCents }, "pipeline_done");
  } catch (err: any) {
    log.error({ err: err?.message }, "pipeline_failed");
    await prisma.$transaction([
      prisma.job.update({
        where: { id: jobId },
        data: { status: "failed", error: String(err?.message ?? err).slice(0, 500) },
      }),
      // Refund the credit
      prisma.user.update({
        where: { id: job.userId },
        data: { credits: { increment: 1 } },
      }),
    ]);
    throw err;
  }
}
