import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import imageCompression from "browser-image-compression";
import { api } from "../lib/api";

export type UploadedImage = {
  uploadId: string;
  previewUrl: string;
};

export function ImageUpload({
  kind,
  label,
  value,
  onChange,
}: {
  kind: "person" | "product";
  label: string;
  value: UploadedImage | null;
  onChange: (v: UploadedImage | null) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async (files: File[]) => {
    setError(null);
    const file = files[0];
    if (!file) return;

    setUploading(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 4,
        maxWidthOrHeight: 2048,
        useWebWorker: true,
        fileType: file.type,
      });

      const presign = await api<{ uploadId: string; putUrl: string; key: string; mime: string }>(
        "/uploads/presign",
        {
          method: "POST",
          body: { mime: file.type, kind, bytes: compressed.size },
        },
      );

      const putRes = await fetch(presign.putUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: compressed,
      });
      if (!putRes.ok) throw new Error(`Upload failed (${putRes.status})`);

      onChange({
        uploadId: presign.uploadId,
        previewUrl: URL.createObjectURL(compressed),
      });
    } catch (e: any) {
      setError(e?.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }, [kind, onChange]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: { "image/jpeg": [], "image/png": [], "image/webp": [] },
  });

  return (
    <div>
      <div className="text-sm text-neutral-400 mb-2">{label}</div>
      <div
        {...getRootProps()}
        className={`relative rounded-lg border-2 border-dashed aspect-[3/4] flex items-center justify-center cursor-pointer overflow-hidden ${
          isDragActive ? "border-emerald-500 bg-emerald-950/30" : "border-neutral-700 bg-neutral-900"
        }`}
      >
        <input {...getInputProps()} />
        {value?.previewUrl ? (
          <img src={value.previewUrl} alt={label} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="text-center text-neutral-400 p-4">
            <div className="text-sm">
              {uploading ? "Uploading…" : isDragActive ? "Drop here" : "Drag or click to upload"}
            </div>
            <div className="text-xs text-neutral-600 mt-1">JPG, PNG, WebP — up to 25MB</div>
          </div>
        )}
      </div>
      {error && <div className="text-xs text-red-400 mt-2">{error}</div>}
      {value && (
        <button
          type="button"
          className="text-xs text-neutral-400 hover:text-neutral-100 mt-2"
          onClick={() => onChange(null)}
        >
          Remove
        </button>
      )}
    </div>
  );
}
