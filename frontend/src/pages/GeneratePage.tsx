import { FormEvent, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../hooks/useAuth";
import { ImageUpload, UploadedImage } from "../components/ImageUpload";
import { JobData, JobProgress } from "../components/JobProgress";

export function GeneratePage() {
  const { user, refreshUser } = useAuth();
  const [person, setPerson] = useState<UploadedImage | null>(null);
  const [product, setProduct] = useState<UploadedImage | null>(null);
  const [prompt, setPrompt] = useState("");
  const [withAudio, setWithAudio] = useState(true);
  const [duration, setDuration] = useState(8);
  const [job, setJob] = useState<JobData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!person || !product || !prompt.trim()) return;
    setSubmitting(true);
    try {
      const created = await api<JobData>("/jobs", {
        method: "POST",
        body: {
          personUploadId: person.uploadId,
          productUploadId: product.uploadId,
          prompt: prompt.trim(),
          withAudio,
          durationSeconds: duration,
        },
      });
      setJob(created);
      await refreshUser();
    } catch (e: any) {
      setErr(
        e?.error === "insufficient_credits"
          ? "Out of credits. Please upgrade or contact support."
          : e?.message ?? "Failed to start job",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setJob(null);
    setPerson(null);
    setProduct(null);
    setPrompt("");
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-semibold mb-2">Generate a product video</h1>
      <p className="text-neutral-400 text-sm mb-8">
        Upload a person photo and a product photo, describe the vibe, and we'll produce a 9:16 short video.
      </p>

      {!job ? (
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <ImageUpload kind="person" label="1. Person" value={person} onChange={setPerson} />
            <ImageUpload kind="product" label="2. Product" value={product} onChange={setProduct} />
          </div>

          <div>
            <div className="text-sm text-neutral-400 mb-2">3. Vibe / prompt</div>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. summer streetwear campaign, golden-hour lighting, energetic confident tone"
              className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="flex gap-6 items-center text-sm">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={withAudio}
                onChange={(e) => setWithAudio(e.target.checked)}
              />
              Generate voiceover (-33% cheaper when off)
            </label>
            <label className="flex items-center gap-2">
              Duration:
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="bg-neutral-900 border border-neutral-800 rounded px-2 py-1"
              >
                <option value={4}>4s</option>
                <option value={6}>6s</option>
                <option value={8}>8s</option>
              </select>
            </label>
            <span className="text-neutral-500">~1 credit</span>
          </div>

          {err && <div className="text-sm text-red-400">{err}</div>}

          <button
            type="submit"
            disabled={submitting || !person || !product || !prompt.trim() || (user?.credits ?? 0) < 1}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-700 rounded-lg px-5 py-2.5 font-medium"
          >
            {submitting ? "Starting…" : "Generate"}
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          <JobProgress jobId={job.id} initial={job} />
          <button
            onClick={reset}
            className="bg-neutral-800 hover:bg-neutral-700 rounded-lg px-4 py-2 text-sm"
          >
            Start another
          </button>
        </div>
      )}
    </div>
  );
}
