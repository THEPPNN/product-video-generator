import { useEffect, useState } from "react";
import { getAccessToken } from "../lib/api";

export type JobData = {
  id: string;
  status: "queued" | "composing" | "scripting" | "rendering" | "done" | "failed";
  prompt: string;
  composedImageUrl?: string | null;
  videoUrl?: string | null;
  script?: any;
  error?: string | null;
  costCents?: number;
};

const STEPS: Array<JobData["status"]> = ["queued", "composing", "scripting", "rendering", "done"];
const LABELS: Record<JobData["status"], string> = {
  queued: "Queued",
  composing: "Composing product on model",
  scripting: "Writing script",
  rendering: "Rendering video",
  done: "Done",
  failed: "Failed",
};

export function JobProgress({ jobId, initial }: { jobId: string; initial?: JobData }) {
  const [job, setJob] = useState<JobData | undefined>(initial);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    const src = new EventSource(`/jobs/${jobId}/stream?token=${encodeURIComponent(token)}`);
    src.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as JobData;
        setJob(data);
        if (data.status === "done" || data.status === "failed") src.close();
      } catch {
        /* ignore */
      }
    };
    src.onerror = () => src.close();
    return () => src.close();
  }, [jobId]);

  if (!job) return <div className="text-neutral-400">Loading job…</div>;

  const stepIdx = STEPS.indexOf(job.status);
  return (
    <div className="space-y-5">
      {/* Progress bar */}
      <div className="flex items-center gap-2">
        {STEPS.slice(0, 4).map((s, i) => (
          <div key={s} className="flex-1">
            <div
              className={`h-1.5 rounded ${
                job.status === "failed"
                  ? "bg-red-700"
                  : i < stepIdx || job.status === "done"
                  ? "bg-emerald-500"
                  : i === stepIdx
                  ? "bg-emerald-500/50 animate-pulse"
                  : "bg-neutral-800"
              }`}
            />
            <div className="text-[10px] text-neutral-500 mt-1 uppercase tracking-wide">{s}</div>
          </div>
        ))}
      </div>
      <div className="text-sm text-neutral-300">
        Status: <span className="font-medium">{LABELS[job.status]}</span>
      </div>

      {job.composedImageUrl && (
        <div>
          <div className="text-xs text-neutral-500 mb-2 uppercase tracking-wide">Composed image</div>
          <img src={job.composedImageUrl} className="max-w-xs rounded-lg border border-neutral-800" />
        </div>
      )}

      {job.script && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-3 text-sm">
          <div className="text-xs text-neutral-500 mb-1 uppercase tracking-wide">Script</div>
          <div className="italic">"{job.script.spoken_script}"</div>
          <div className="text-xs text-neutral-500 mt-1">
            {job.script.tone} · {job.script.camera_direction}
          </div>
        </div>
      )}

      {job.videoUrl && (
        <div>
          <div className="text-xs text-neutral-500 mb-2 uppercase tracking-wide">Video</div>
          <video src={job.videoUrl} controls className="max-w-xs rounded-lg border border-neutral-800" />
          <div className="mt-2">
            <a href={job.videoUrl} download className="text-sm text-emerald-400 hover:underline">
              Download MP4
            </a>
          </div>
        </div>
      )}

      {job.error && (
        <div className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-200">
          <div className="font-medium mb-1">Generation failed</div>
          <div className="text-xs">{job.error}</div>
          <div className="text-xs text-red-300 mt-1">Your credit has been refunded.</div>
        </div>
      )}
    </div>
  );
}
