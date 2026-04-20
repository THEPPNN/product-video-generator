import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";

export const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });

export const MODELS = {
  compose: "gemini-3.1-flash-image-preview",
  text: "gemini-2.5-flash",
  video: "veo-3.1-fast-generate-preview",
} as const;

/**
 * Cost constants (USD). Centralize so you can adjust when Google changes pricing.
 */
export const PRICING = {
  composeImageUSD: 0.039,
  textInputPerMillionUSD: 0.3,
  textOutputPerMillionUSD: 2.5,
  videoPerSecondWithAudioUSD: 0.15,
  videoPerSecondSilentUSD: 0.1,
};

export function estimateCostCents(opts: {
  durationSeconds: number;
  withAudio: boolean;
}): number {
  const videoUsd =
    opts.durationSeconds *
    (opts.withAudio
      ? PRICING.videoPerSecondWithAudioUSD
      : PRICING.videoPerSecondSilentUSD);
  const total = PRICING.composeImageUSD + 0.002 + videoUsd;
  return Math.round(total * 100);
}
