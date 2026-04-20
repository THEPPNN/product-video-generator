import { ai, MODELS } from "../../lib/ai.js";
import { config } from "../../config.js";
import type { ScriptResult } from "./script.js";

export async function generateVideo(opts: {
  composedImageBuf: Buffer;
  script: ScriptResult;
  durationSeconds: number;
  aspectRatio: string;
  withAudio: boolean;
}): Promise<Buffer> {
  const s = opts.script;
  const prompt = [
    `${s.camera.movement}, ${s.camera.angle} shot`,
    s.scene,
    `Model: ${s.subject}`,
    `Action: ${s.motion}`,
    s.expression ?? "natural expression",
    s.lighting ?? "natural lighting",
    "No talking, no speaking, mouth closed",
    "Focus on the outfit and attire",
    "Do not zoom into the face",
  ].join(". ");

  let operation = await ai.models.generateVideos({
    model: MODELS.video,
    prompt,
    image: {
      imageBytes: opts.composedImageBuf.toString("base64"),
      mimeType: "image/jpeg",
    },
    config: {
      aspectRatio: opts.aspectRatio,
      durationSeconds: opts.durationSeconds,
      generateAudio: opts.withAudio,
      personGeneration: "allow_adult",
      numberOfVideos: 1,
    } as any,
  });

  // Poll until the long-running operation completes
  const started = Date.now();
  const timeoutMs = 6 * 60_000;
  while (!operation.done) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("video_timeout");
    }
    await new Promise((r) => setTimeout(r, 10_000));
    operation = await ai.operations.get({ operation });
  }

  if (operation.error) throw new Error(`video_api_error: ${JSON.stringify(operation.error)}`);

  const generated = operation.result?.generatedVideos?.[0];
  const video = generated?.video;
  if (!video) throw new Error("video_no_result");

  if (video.videoBytes) {
    return Buffer.from(video.videoBytes, "base64");
  }

  if (video.uri) {
    const url = new URL(video.uri);
    url.searchParams.set("key", config.GEMINI_API_KEY);
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`video_download_failed: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }

  throw new Error("video_no_result");
}
