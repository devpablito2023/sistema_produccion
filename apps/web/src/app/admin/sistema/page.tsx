"use client";

import { useCallback, useEffect, useState } from "react";

type Integrity = {
  healthy: boolean;
  evidencias: number;
  planos: number;
  okFiles: number;
  missing: unknown[];
  hashMismatch: unknown[];
  orphansCount: number;
};

export default function SistemaPage() {
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [integrity, setIntegrity] = useState<Integrity | null>(null);
  const [retencion, setRetencion] = useState<{
    candidatos?: number;
    mensaje?: string;
  } | null>(null);
  const [dryRestore, setDryRestore] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadIntegrity = useCallback(async () => {
    const res = await fetch("/api/admin/storage");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Sin permiso");
      return;
    }
    setIntegrity(data);
  }, []);

  useEffect(() => {
    void loadIntegrity();
  }, [loadIntegrity]);

  async function dryRetencion() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "RETENCION", dias: 365, apply: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error retención");
        return;
      }
      setRetencion(data);
      setMsg(data.mensaje);
    } finally {
      setBusy(false);
    }
  }

  async function onRestoreFile(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setDryRestore(null);
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setDryRestore(data.mensaje ?? JSON.stringify(data));
      if (!data.ok) setError((data.issues ?? []).join("; ") || "Dry-run falló");
    } catch (e) {
      setError(e instanceof Error ? e.message : "JSON inválido");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Sistema / backup</h1>
        <p className="text-sm text-stone-500">
          SUPERADMIN · export, dry-run restore, integridad, retención
        </p>
      </div>

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <section className="bg-white border border-stone-200 p-4 space-y-3">
        <h2 className="text-sm font-semibold">Backup</h2>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/backup"
            className="inline-block bg-stone-900 text-white px-4 py-2 text-sm"
          >
            Descargar export JSON
          </a>
          <a
            href="/api/admin/backup?storage=1"
            className="inline-block border border-stone-300 px-4 py-2 text-sm"
          >
            Export + inventario storage
          </a>
        </div>
        <label className="block text-sm space-y-1">
          <span className="text-xs text-stone-500">Restore dry-run (valida, no escribe)</span>
          <input
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(e) => onRestoreFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm"
          />
        </label>
        {dryRestore && <p className="text-xs text-stone-600">{dryRestore}</p>}
      </section>

      <section className="bg-white border border-stone-200 p-4 space-y-3">
        <div className="flex justify-between gap-2">
          <h2 className="text-sm font-semibold">Integridad storage</h2>
          <button
            type="button"
            className="text-xs underline"
            onClick={() => void loadIntegrity()}
          >
            Refrescar
          </button>
        </div>
        {integrity && (
          <ul className="text-sm space-y-1">
            <li>
              Estado:{" "}
              <strong className={integrity.healthy ? "text-emerald-700" : "text-red-700"}>
                {integrity.healthy ? "OK" : "Con problemas"}
              </strong>
            </li>
            <li>
              Evidencias {integrity.evidencias} · planos {integrity.planos} · archivos OK{" "}
              {integrity.okFiles}
            </li>
            <li>Missing: {(integrity.missing as unknown[]).length}</li>
            <li>Hash mismatch: {(integrity.hashMismatch as unknown[]).length}</li>
            <li>Huérfanos (sample): {integrity.orphansCount}</li>
          </ul>
        )}
      </section>

      <section className="bg-white border border-stone-200 p-4 space-y-3">
        <h2 className="text-sm font-semibold">Retención evidencias</h2>
        <p className="text-xs text-stone-500">
          Dry-run por defecto (&gt; 365 días). Apply real solo vía API con{" "}
          <code>apply: true</code>.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={dryRetencion}
          className="border border-stone-300 px-3 py-2 text-sm"
        >
          Simular retención 365d
        </button>
        {retencion && (
          <p className="text-xs">
            Candidatos: {retencion.candidatos} · {retencion.mensaje}
          </p>
        )}
      </section>

      <section className="bg-white border border-stone-200 p-4 space-y-2">
        <h2 className="text-sm font-semibold">Enlaces operativos</h2>
        <ul className="text-sm space-y-1">
          <li>
            <a href="/tv" className="underline" target="_blank" rel="noreferrer">
              TV Board kanban
            </a>
          </li>
          <li>
            <a href="/admin/golive" className="underline">
              Go-live checklist
            </a>
          </li>
          <li>
            <a href="/admin/usuarios" className="underline">
              Usuarios
            </a>
          </li>
        </ul>
      </section>
    </div>
  );
}
