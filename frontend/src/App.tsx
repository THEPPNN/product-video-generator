import { Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GeneratePage } from "./pages/GeneratePage";
import { HistoryPage } from "./pages/HistoryPage";
import { JobDetailPage } from "./pages/JobDetailPage";

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-10 text-neutral-400">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Nav() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;
  return (
    <header className="border-b border-neutral-800 px-6 py-3 flex items-center justify-between">
      <div className="flex gap-6 items-center">
        <Link to="/" className="font-semibold">Video Generator</Link>
        <Link to="/history" className="text-neutral-400 hover:text-neutral-100 text-sm">History</Link>
      </div>
      <div className="flex gap-4 items-center text-sm">
        <span className="text-neutral-400">{user.email}</span>
        <span className="rounded-full bg-emerald-900/50 border border-emerald-700 px-2 py-0.5 text-xs">
          {user.credits} credits
        </span>
        <button
          onClick={async () => { await logout(); nav("/login"); }}
          className="text-neutral-400 hover:text-neutral-100"
        >
          Logout
        </button>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <div className="min-h-full">
      <Nav />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<Protected><GeneratePage /></Protected>} />
        <Route path="/history" element={<Protected><HistoryPage /></Protected>} />
        <Route path="/jobs/:id" element={<Protected><JobDetailPage /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
