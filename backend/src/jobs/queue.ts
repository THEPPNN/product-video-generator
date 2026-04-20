import { Queue, QueueEvents } from "bullmq";
import { connection } from "../redis.js";

export const JOB_QUEUE_NAME = "generate";

export const generateQueue = new Queue(JOB_QUEUE_NAME, { connection });
export const generateEvents = new QueueEvents(JOB_QUEUE_NAME, { connection });

export type GenerateJobData = {
  jobId: string;
  userId: string;
};
