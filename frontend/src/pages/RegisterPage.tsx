import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 12) {
      setError("Password must be at least 12 characters.");
      return;
    }
    setBusy(true);
    try {
      await register(email, password);
      nav("/");
    } catch (e: any) {
      setError(e?.error === "email_taken" ? "Email already registered." : (e?.message ?? "Registration failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-sm mx-auto mt-20 p-6 bg-neutral-900 rounded-lg border border-neutral-800">
      <h1 className="text-xl font-semibold mb-6">Create account</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          type="email" placeholder="you@example.com"
          value={email} onChange={(e) => setEmail(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded px-3 py-2"
          required
        />
        <input
          type="password" placeholder="password (min 12 chars)"
          value={password} onChange={(e) => setPassword(e.target.value)}
          className="bg-neutral-800 border border-neutral-700 rounded px-3 py-2"
          required minLength={12}
        />
        {error && <div className="text-sm text-red-400">{error}</div>}
        <button
          type="submit" disabled={busy}
          className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-700 rounded px-3 py-2 font-medium"
        >
          {busy ? "…" : "Register"}
        </button>
      </form>
      <p className="text-sm text-neutral-400 mt-4">
        Have an account? <Link to="/login" className="text-emerald-400">Sign in</Link>
      </p>
    </div>
  );
}
