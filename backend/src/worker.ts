import { Worker } from "bullmq";
import { connection } from "./redis.js";
import { JOB_QUEUE_NAME, GenerateJobData } from "./jobs/queue.js";
import { runPipeline } from "./worker/pipeline.js";
import { logger } from "./lib/logger.js";

const worker = new Worker<GenerateJobData>(
  JOB_QUEUE_NAME,
  async (job) => {
    logger.info({ jobId: job.data.jobId }, "worker_pickup");
    await runPipeline(job.data.jobId);
  },
  {
    connection,
    concurrency: Number(process.env.WORKER_CONCURRENCY ?? 2),
    lockDuration: 10 * 60_000, // video can take several minutes
  },
);

worker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "worker_completed");
});

worker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, err: err.message }, "worker_failed");
});

logger.info("worker_started");
