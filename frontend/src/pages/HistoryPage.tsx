import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { JobData } from "../components/JobProgress";

export function HistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api<JobData[]>("/jobs"),
    refetchInterval: 10_000,
  });

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-semibold mb-6">History</h1>
      {isLoading && <div className="text-neutral-400">Loading…</div>}
      {!isLoading && !data?.length && (
        <div className="text-neutral-500">No generations yet. Try creating one.</div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {data?.map((j) => (
          <Link
            key={j.id}
            to={`/jobs/${j.id}`}
            className="block rounded-lg border border-neutral-800 bg-neutral-900 p-3 hover:border-neutral-700"
          >
            {j.composedImageUrl ? (
              <img src={j.composedImageUrl} className="aspect-[3/4] object-cover rounded mb-2" />
            ) : (
              <div className="aspect-[3/4] rounded mb-2 bg-neutral-800 flex items-center justify-center text-neutral-500 text-sm">
                Preparing…
              </div>
            )}
            <div className="text-xs text-neutral-400 line-clamp-2">{j.prompt}</div>
            <div
              className={`text-[11px] mt-1 uppercase tracking-wide ${
                j.status === "done"
                  ? "text-emerald-400"
                  : j.status === "failed"
                  ? "text-red-400"
                  : "text-neutral-500"
              }`}
            >
              {j.status}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
