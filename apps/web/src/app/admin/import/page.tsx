"use client";

import { FormEvent, useState } from "react";

const SAMPLE = `COD DE CONTENEDOR,NOMENCLATURA,COTIZACION,CLIENTE,DESCRIPCION,INSPECCION
606450-5,OB-01,10020261361,ZGROUP USA LLC // OLSEN BROTHERS RANCHES,CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - R - FF,15/05/2026
604332-8,OB-02,10020261361,ZGROUP USA LLC // OLSEN BROTHERS RANCHES,CAJA ISOTERMICA 40 RH XL - LR - FF,15/05/2026
102427-5,DR01,10020261175,ZGROUP USA - DRISCOLLS,PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL,15/05/2026`;

export default function ImportPage() {
  const [csv, setCsv] = useState(SAMPLE);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/proyectos/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error de importación");
        return;
      }
      setResult(
        `OK · total ${data.total} · creados ${data.created} · actualizados ${data.updated}` +
          (data.errors?.length ? ` · errores ${data.errors.length}` : ""),
      );
    } catch {
      setError("No se pudo conectar");
    } finally {
      setLoading(false);
    }
  }

  async function onFile(file: File | null) {
    if (!file) return;
    setCsv(await file.text());
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-semibold">Importar trabajos CSV</h1>
        <p className="text-sm text-stone-500">
          Cabeceras: COD DE CONTENEDOR, NOMENCLATURA, COTIZACION, CLIENTE,
          DESCRIPCION, INSPECCION
        </p>
      </div>

      <form onSubmit={onSubmit} className="bg-white border border-stone-200 p-5 space-y-4">
        <label className="block text-sm">
          Archivo CSV
          <input
            type="file"
            accept=".csv,text/csv"
            className="block mt-1 text-sm"
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <textarea
          className="w-full border border-stone-300 px-3 py-2 text-xs font-mono h-64"
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-stone-900 text-white px-4 py-2 text-sm disabled:opacity-60"
        >
          {loading ? "Importando…" : "Importar"}
        </button>
      </form>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {result && <p className="text-sm text-emerald-700">{result}</p>}
    </div>
  );
}
