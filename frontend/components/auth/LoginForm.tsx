"use client";

import React, { useState } from "react";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !data.success) {
        setError(data.message ?? "Gagal masuk. Coba lagi.");
        setLoading(false);
        return;
      }
      window.location.assign("/dashboard");
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
      setLoading(false);
    }
  }

  const inputClass =
    "mt-2 w-full h-[46px] bg-[#F5F5F5] border border-[#E5E5E5] px-4 text-[15px] text-[#09090B] outline-none transition-colors focus:border-[#93A2B6] focus:bg-white";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div>
        <label htmlFor="email" className="block text-[15px] text-[#09090B]">
          Your Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="mt-6">
        <label htmlFor="password" className="block text-[15px] text-[#09090B]">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
      </div>

      <div role="alert" aria-live="polite" className="min-h-[22px] mt-4">
        {error && <p className="text-[13px] text-[#B42318]">{error}</p>}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-2 w-full h-[60px] bg-black text-[#E6E8EB] text-[15px] hover:bg-[#1c1c1f] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        {loading ? "Memproses..." : "Sign In"}
      </button>

      <div className="my-3 text-center text-[14px] text-[#3B4EA0]">or</div>

      <button
        type="button"
        disabled
        title="Segera hadir"
        className="w-full h-[60px] bg-[#E1E1E1] text-[#09090B] text-[15px] flex items-center justify-center gap-3 opacity-80 cursor-not-allowed"
      >
        <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
          <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
        <span>Sign in with Google</span>
      </button>

      <div className="mt-8 border-t border-[#E5E7EB] pt-5">
        <p className="text-[11.5px] font-medium text-[#6B7480] mb-2.5">
          Quick-Fill Akun Demo (Password: <span className="font-mono">Password123!</span>):
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Platform Owner", email: "owner@lumbungplus.id" },
            { label: "Super Admin (Org 1)", email: "superadmin@demo.lumbungplus.id" },
            { label: "Super Admin (Org 2)", email: "superadmin@nusantara.lumbungplus.id" },
            { label: "Administrator", email: "admin@demo.lumbungplus.id" },
            { label: "Manajemen", email: "manajemen@demo.lumbungplus.id" },
            { label: "Koordinator", email: "koordinator@demo.lumbungplus.id" },
            { label: "Operator", email: "operator@demo.lumbungplus.id" },
          ].map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword("Password123!");
              }}
              className="rounded-md border border-[#E5E7EB] bg-[#FAFAFB] px-2.5 py-1 text-[11px] font-medium text-[#1F2328] hover:bg-[#EEF0F3] cursor-pointer"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
