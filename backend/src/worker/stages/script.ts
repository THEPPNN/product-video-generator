import { ai, MODELS } from "../../lib/ai.js";

export type ScriptResult = {
  scene: string;
  subject: string;
  camera: { angle: string; movement: string; style?: string };
  motion: string;
  expression?: string;
  lighting?: string;
  bgm_tag?: string;
  style?: string;
  duration: number;
  constraints?: string[];
};

export async function generateScript(opts: {
  composedImageBuf: Buffer;
  userPrompt: string;
  videoPrompt?: string;
  durationSeconds: number;
}): Promise<ScriptResult> {
  // const defaultSeconds = opts.durationSeconds;
  const defaultSeconds = 15;
  const schema = {
    type: "object",
    properties: {
      scene: {
        type: "string",
        description: "Environment or location, e.g. cozy bedroom, cafe, beach, minimal studio",
      },
      subject: {
        type: "string",
        description: "Model description + outfit type (e.g. young Asian woman wearing summer dress / blouse / sportswear)",
      },
      camera: {
        type: "object",
        properties: {
          angle: {
            type: "string",
            description: "Camera angle, e.g. front, side, 45-degree, full body, upper body",
          },
          movement: {
            type: "string",
            description: "Camera movement, e.g. slow walk, slow pan",
          },
          style: {
            type: "string",
            description: "Camera style, e.g. smooth cinematic, handheld natural",
          }
        },
        required: ["angle", "movement"]
      },
      motion: {
        type: "string",
        description: "What the model does: posing, walking, turning, adjusting outfit, showing details",
      },
      expression: {
        type: "string",
        description: "Facial expression and vibe, e.g. soft smile, confident, playful",
      },
      lighting: {
        type: "string",
        description: "Lighting style, e.g. natural light, warm indoor, soft highlight",
      },
      bgm_tag: {
        type: "string",
        description: "1-2 words describing background music, e.g. chill, upbeat, cozy",
      },
      style: {
        type: "string",
        description: "Overall visual style, e.g. fashion showcase, lifestyle, TikTok aesthetic",
      },
      duration: {
        type: "number",
        description: `Video duration in seconds (e.g. ${defaultSeconds})`,
      },
      constraints: {
        type: "array",
        items: { type: "string" },
        description: "Restrictions like no text, no subtitles",
      }
    },
    required: ["scene", "subject", "camera", "motion", "duration"]
  } as const;

  const response = await ai.models.generateContent({
    model: MODELS.text,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: "image/jpeg", data: opts.composedImageBuf.toString("base64") } },
          {
            text: `Write a ${defaultSeconds}-second product video script for this image.
Brand vibe from user: "${opts.userPrompt}".${
  opts.videoPrompt
    ? `\nIMPORTANT: Use this exact spoken line (translated naturally if needed): "${opts.videoPrompt}". Keep it under 25 words.`
    : " Keep it natural, conversational, under 25 words."
}
Return ONLY JSON matching the schema. No markdown.`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: schema as any,
    },
  });

  const text = response.text ?? "";
  try {
    return JSON.parse(text) as ScriptResult;
  } catch {
    throw new Error(`script_invalid_json: ${text.slice(0, 200)}`);
  }
}
