import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { JobData, JobProgress } from "../components/JobProgress";

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["job", id],
    queryFn: () => api<JobData>(`/jobs/${id}`),
    enabled: !!id,
  });

  return (
    <div className="max-w-2xl mx-auto p-6">
      <Link to="/history" className="text-sm text-neutral-400 hover:text-neutral-100">
        ← Back to history
      </Link>
      <h1 className="text-2xl font-semibold mt-3 mb-6">Job</h1>
      {isLoading && <div className="text-neutral-400">Loading…</div>}
      {data && (
        <>
          <div className="mb-5 text-sm text-neutral-400">Prompt: <span className="text-neutral-100">{data.prompt}</span></div>
          <JobProgress jobId={data.id} initial={data} />
        </>
      )}
    </div>
  );
}
