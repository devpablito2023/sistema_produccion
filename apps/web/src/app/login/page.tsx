"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("produccion@sp.local");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error de login");
        return;
      }
      const dest =
        data.user?.rol === "GERENCIA"
          ? "/admin/gerencia"
          : data.user?.rol === "SUPERADMIN"
            ? "/admin/sistema"
            : "/admin";
      router.push(dest);
      router.refresh();
    } catch {
      setError("No se pudo conectar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-100 flex items-center justify-center p-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md bg-white border border-stone-200 p-8 space-y-5"
      >
        <div>
          <p className="text-xs uppercase tracking-widest text-stone-500">Sprint 0</p>
          <h1 className="text-2xl font-semibold text-stone-900 mt-1">
            Control de Producción
          </h1>
          <p className="text-sm text-stone-600 mt-2">
            Acceso gerencia / producción / superadmin
          </p>
        </div>

        <label className="block space-y-1">
          <span className="text-sm text-stone-700">Email</span>
          <input
            className="w-full border border-stone-300 px-3 py-2 text-stone-900"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm text-stone-700">Password</span>
          <input
            className="w-full border border-stone-300 px-3 py-2 text-stone-900"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && <p className="text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-stone-900 text-white py-2.5 text-sm font-medium disabled:opacity-60"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>

        <p className="text-xs text-stone-500">
          Demo: produccion@sp.local / admin123
        </p>
      </form>
    </main>
  );
}
