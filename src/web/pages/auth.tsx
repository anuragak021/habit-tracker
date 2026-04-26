import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import { useLocation } from "wouter";

type Tab = "login" | "signup";

export default function AuthPage() {
  const [tab, setTab] = useState<Tab>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (tab === "login") {
        const res = await signIn.email({ email, password });
        if ((res as any)?.error) throw new Error((res as any).error.message ?? "Login failed");
      } else {
        const res = await signUp.email({ name, email, password });
        if ((res as any)?.error) throw new Error((res as any).error.message ?? "Signup failed");
      }
      navigate("/");
    } catch (err: any) {
      setError(err.message ?? "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    await signIn.social({ provider: "google" });
  }

  return (
    <div className="min-h-screen bg-[#0d0d1a] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">📅</div>
          <h1 className="text-2xl font-bold text-white tracking-wide">Habit Tracker</h1>
          <p className="text-[#666] text-sm mt-1">Build better habits, one day at a time</p>
        </div>

        {/* Card */}
        <div className="bg-[#0f0f1e] border border-[#1e1e38] rounded-2xl p-8 shadow-2xl">
          {/* Tabs */}
          <div className="flex bg-[#0a0a18] rounded-xl p-1 mb-6">
            {(["login", "signup"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => { setTab(t); setError(""); }}
                className="flex-1 py-2 text-sm font-semibold rounded-lg transition-all"
                style={{
                  background: tab === t ? "#6c63ff" : "transparent",
                  color: tab === t ? "#fff" : "#666",
                }}
              >
                {t === "login" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          {/* Google */}
          <button
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 py-3 rounded-xl border border-[#2a2a4a] bg-[#0a0a18] text-[#c0c0d8] text-sm font-medium hover:border-[#6c63ff] hover:text-white transition-all mb-4"
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 border-t border-[#1e1e38]" />
            <span className="text-[#444] text-xs">or</span>
            <div className="flex-1 border-t border-[#1e1e38]" />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "signup" && (
              <div>
                <label className="block text-xs text-[#888] mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  required
                  className="w-full bg-[#0a0a18] border border-[#2a2a4a] rounded-xl px-4 py-3 text-sm text-white placeholder-[#444] outline-none focus:border-[#6c63ff] transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-[#888] mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-[#0a0a18] border border-[#2a2a4a] rounded-xl px-4 py-3 text-sm text-white placeholder-[#444] outline-none focus:border-[#6c63ff] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs text-[#888] mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={8}
                className="w-full bg-[#0a0a18] border border-[#2a2a4a] rounded-xl px-4 py-3 text-sm text-white placeholder-[#444] outline-none focus:border-[#6c63ff] transition-colors"
              />
            </div>

            {error && (
              <p className="text-xs text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, #6c63ff, #4ade80)" }}
            >
              {loading ? "..." : tab === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
