import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { config } from "../config.js";

export const s3 = new S3Client({
  endpoint: config.S3_ENDPOINT,
  region: config.S3_REGION,
  forcePathStyle: config.S3_FORCE_PATH_STYLE,
  credentials: {
    accessKeyId: config.S3_ACCESS_KEY,
    secretAccessKey: config.S3_SECRET_KEY,
  },
});

export async function presignUpload(opts: {
  userId: string;
  mime: string;
  kind: "person" | "product";
}) {
  const ext = opts.mime === "image/png" ? "png" : "jpg";
  const key = `uploads/${opts.userId}/${Date.now()}-${opts.kind}-${randomUUID()}.${ext}`;
  const cmd = new PutObjectCommand({
    Bucket: config.S3_BUCKET,
    Key: key,
    ContentType: opts.mime,
  });
  const url = await getSignedUrl(s3, cmd, { expiresIn: 15 * 60 });
  return { url, key };
}

export async function getObjectBytes(key: string): Promise<Buffer> {
  const res = await s3.send(
    new GetObjectCommand({ Bucket: config.S3_BUCKET, Key: key }),
  );
  const chunks: Buffer[] = [];
  // @ts-expect-error node stream
  for await (const chunk of res.Body) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export async function putObject(key: string, body: Buffer, mime: string) {
  await s3.send(
    new PutObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: mime,
    }),
  );
  return `${config.S3_PUBLIC_BASE_URL}/${key}`;
}

export function publicUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  return `${config.S3_PUBLIC_BASE_URL}/${key}`;
}
