import { ai, MODELS } from "../../lib/ai.js";

export async function composeProductOnModel(opts: {
  personBuf: Buffer;
  productBuf: Buffer;
  personMime: string;
  productMime: string;
  userPrompt: string;
}): Promise<Buffer> {
  const prompt = `
Task: Place the product from image 2 onto the person in image 1 as if they
are naturally wearing or holding it.

Hard constraints:
- Preserve the person's face, body proportions, pose, and skin tone from image 1.
- Preserve the product's shape, color, material, branding, and key details from image 2.
- Match lighting, shadows, and perspective so the result looks like one photograph.
- Output a single editorial-quality product photo, well-lit, neutral background
  unless the user prompt specifies otherwise.

User direction: ${opts.userPrompt}

Output: one high-resolution photo only. No text overlays. No watermarks.
`.trim();

  const response = await ai.models.generateContent({
    model: MODELS.compose,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: opts.personMime, data: opts.personBuf.toString("base64") } },
          { inlineData: { mimeType: opts.productMime, data: opts.productBuf.toString("base64") } },
          { text: prompt },
        ],
      },
    ],
    config: {
      responseModalities: ["TEXT", "IMAGE"],
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p: any) => p.inlineData?.data);
  if (!imagePart?.inlineData?.data) {
    throw new Error("compose_no_image_returned");
  }
  return Buffer.from(imagePart.inlineData.data, "base64");
}
