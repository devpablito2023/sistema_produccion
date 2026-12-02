"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Proyecto = {
  id: string;
  cotizacion: string;
  descripcion: string;
  cliente: string;
  trabajosCount: number;
};

type Plano = {
  id: string;
  version: string;
  nombreArchivo: string;
  url: string;
  vigente: boolean;
  notas: string | null;
  createdAt: string;
  subidoPor?: { nombre: string } | null;
};

export default function PlanosAdminPage() {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [proyectoId, setProyectoId] = useState("");
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [version, setVersion] = useState("v1");
  const [notas, setNotas] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadProyectos = useCallback(async () => {
    const res = await fetch("/api/proyectos");
    const data = await res.json();
    if (res.ok) {
      setProyectos(data.proyectos);
      setProyectoId((prev) => prev || data.proyectos[0]?.id || "");
    }
  }, []);

  const loadPlanos = useCallback(async (id: string) => {
    if (!id) return;
    const res = await fetch(`/api/proyectos/${id}/planos`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error cargando planos");
      return;
    }
    setPlanos(data.planos);
  }, []);

  useEffect(() => {
    void loadProyectos();
  }, [loadProyectos]);

  useEffect(() => {
    if (proyectoId) void loadPlanos(proyectoId);
  }, [proyectoId, loadPlanos]);

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    if (!proyectoId || !file) {
      setError("Selecciona proyecto y archivo");
      return;
    }
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("archivo", file);
      fd.append("version", version);
      fd.append("notas", notas);
      fd.append("vigente", "true");
      const res = await fetch(`/api/proyectos/${proyectoId}/planos`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo subir");
        return;
      }
      setMsg(`Plano ${data.plano.version} vigente`);
      setFile(null);
      setVersion((v) => {
        const m = v.match(/^v(\d+)$/i);
        return m ? `v${Number(m[1]) + 1}` : `${v}-b`;
      });
      await loadPlanos(proyectoId);
    } finally {
      setBusy(false);
    }
  }

  async function marcarVigente(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/planos/${id}/vigente`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error");
        return;
      }
      setMsg(`Vigente: ${data.plano.version}`);
      await loadPlanos(proyectoId);
    } finally {
      setBusy(false);
    }
  }

  const selected = proyectos.find((p) => p.id === proyectoId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Planos versionados</h1>
        <p className="text-sm text-stone-500">
          Campo solo ve la versión marcada como vigente
        </p>
      </div>

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <label className="block text-sm max-w-xl">
        Proyecto / cotización
        <select
          className="mt-1 w-full border border-stone-300 px-3 py-2"
          value={proyectoId}
          onChange={(e) => setProyectoId(e.target.value)}
        >
          {proyectos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.cotizacion} · {p.cliente}
            </option>
          ))}
        </select>
      </label>

      {selected && (
        <p className="text-xs text-stone-500 max-w-2xl">{selected.descripcion}</p>
      )}

      <section className="bg-white border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left">
            <tr>
              <th className="px-3 py-2">Versión</th>
              <th className="px-3 py-2">Archivo</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2">Fecha</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {planos.map((p) => (
              <tr key={p.id} className="border-t border-stone-100">
                <td className="px-3 py-2 font-medium">{p.version}</td>
                <td className="px-3 py-2">
                  <a href={p.url} target="_blank" rel="noreferrer" className="underline">
                    {p.nombreArchivo}
                  </a>
                  {p.notas && (
                    <p className="text-xs text-stone-500">{p.notas}</p>
                  )}
                </td>
                <td className="px-3 py-2">
                  {p.vigente ? (
                    <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5">
                      VIGENTE
                    </span>
                  ) : (
                    <span className="text-xs text-stone-500">histórica</span>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">
                  {new Date(p.createdAt).toLocaleString("es-PE")}
                </td>
                <td className="px-3 py-2">
                  {!p.vigente && (
                    <button
                      type="button"
                      disabled={busy}
                      className="underline text-xs"
                      onClick={() => marcarVigente(p.id)}
                    >
                      Marcar vigente
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {planos.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-stone-500 text-sm">
                  Sin planos aún
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <form
        onSubmit={onUpload}
        className="bg-white border border-stone-200 p-5 space-y-3 max-w-xl"
      >
        <h2 className="font-semibold">Subir nueva versión</h2>
        <input
          className="w-full border border-stone-300 px-3 py-2 text-sm"
          placeholder="Versión (v1, Rev B…)"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
          required
        />
        <input
          className="w-full border border-stone-300 px-3 py-2 text-sm"
          placeholder="Notas"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
        />
        <input
          type="file"
          accept=".pdf,image/*"
          className="block text-sm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          required
        />
        <button
          type="submit"
          disabled={busy}
          className="bg-stone-900 text-white px-4 py-2 text-sm disabled:opacity-50"
        >
          {busy ? "Subiendo…" : "Subir y marcar vigente"}
        </button>
      </form>
    </div>
  );
}
