"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Encargado = { id: string; nombre: string };
type Row = {
  id: string;
  codContenedor: string;
  nomenclatura: string;
  descripcion: string;
  estado: string;
  fechaInspeccion: string | null;
  cotizacion: string;
  cliente: string;
  encargado: { id: string; nombre: string } | null;
  diasInvertidos: number;
  personaDias: number;
  solicitadoCierreAt: string | null;
};

const ESTADOS = [
  "",
  "PENDIENTE",
  "ASIGNADO",
  "EN_CURSO",
  "PAUSADO",
  "POR_AUDITAR",
  "CERRADO",
  "REABIERTO",
];

function badgeClass(estado: string) {
  switch (estado) {
    case "POR_AUDITAR":
      return "bg-violet-100 text-violet-900";
    case "CERRADO":
      return "bg-stone-800 text-white";
    case "EN_CURSO":
      return "bg-emerald-100 text-emerald-900";
    case "PAUSADO":
      return "bg-amber-100 text-amber-900";
    case "REABIERTO":
      return "bg-orange-100 text-orange-900";
    default:
      return "bg-sky-100 text-sky-900";
  }
}

export default function WipPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [porEstado, setPorEstado] = useState<Record<string, number>>({});
  const [encargados, setEncargados] = useState<Encargado[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cotizacion, setCotizacion] = useState("");
  const [encargadoId, setEncargadoId] = useState("");
  const [estado, setEstado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setError(null);
    const params = new URLSearchParams();
    if (cotizacion) params.set("cotizacion", cotizacion);
    if (encargadoId) params.set("encargadoId", encargadoId);
    if (estado) params.set("estado", estado);
    if (desde) params.set("desde", desde);
    if (hasta) params.set("hasta", hasta);
    if (q) params.set("q", q);
    const res = await fetch(`/api/wip?${params}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error WIP");
      return;
    }
    setRows(data.trabajos);
    setPorEstado(data.porEstado ?? {});
  }, [cotizacion, encargadoId, estado, desde, hasta, q]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/encargados");
      const data = await res.json();
      if (res.ok) setEncargados(data.encargados);
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Board WIP</h1>
        <p className="text-sm text-stone-500">
          Producción en vivo · filtros · contadores días / persona-días
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {Object.entries(porEstado)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setEstado(estado === k ? "" : k)}
              className={`px-2 py-1 border ${
                estado === k ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white"
              }`}
            >
              {k}: {v}
            </button>
          ))}
      </div>

      <section className="bg-white border border-stone-200 p-4 grid md:grid-cols-3 gap-3">
        <label className="text-sm space-y-1">
          <span className="text-xs text-stone-500">Cotización</span>
          <input
            className="w-full border border-stone-300 px-2 py-2 text-sm"
            value={cotizacion}
            onChange={(e) => setCotizacion(e.target.value)}
            placeholder="10020261361"
          />
        </label>
        <label className="text-sm space-y-1">
          <span className="text-xs text-stone-500">Encargado</span>
          <select
            className="w-full border border-stone-300 px-2 py-2 text-sm"
            value={encargadoId}
            onChange={(e) => setEncargadoId(e.target.value)}
          >
            <option value="">Todos</option>
            {encargados.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm space-y-1">
          <span className="text-xs text-stone-500">Estado</span>
          <select
            className="w-full border border-stone-300 px-2 py-2 text-sm"
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
          >
            {ESTADOS.map((e) => (
              <option key={e || "all"} value={e}>
                {e || "Todos"}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm space-y-1">
          <span className="text-xs text-stone-500">Inspección desde</span>
          <input
            type="date"
            className="w-full border border-stone-300 px-2 py-2 text-sm"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
        </label>
        <label className="text-sm space-y-1">
          <span className="text-xs text-stone-500">Inspección hasta</span>
          <input
            type="date"
            className="w-full border border-stone-300 px-2 py-2 text-sm"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
          />
        </label>
        <label className="text-sm space-y-1">
          <span className="text-xs text-stone-500">Buscar</span>
          <input
            className="w-full border border-stone-300 px-2 py-2 text-sm"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="OB-07 / COD"
          />
        </label>
      </section>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="bg-white border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500">
            <tr>
              <th className="px-3 py-2">Trabajo</th>
              <th className="px-3 py-2">Cotización</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2">Encargado</th>
              <th className="px-3 py-2">Insp.</th>
              <th className="px-3 py-2">Días</th>
              <th className="px-3 py-2">Pers·d</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-stone-500">
                  Sin trabajos con esos filtros
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <td className="px-3 py-2">
                  <p className="font-medium">{r.nomenclatura}</p>
                  <p className="text-xs font-mono text-stone-500">{r.codContenedor}</p>
                </td>
                <td className="px-3 py-2 text-xs">
                  {r.cotizacion}
                  <br />
                  <span className="text-stone-500">{r.cliente}</span>
                </td>
                <td className="px-3 py-2">
                  <span className={`text-[10px] px-1.5 py-0.5 ${badgeClass(r.estado)}`}>
                    {r.estado}
                  </span>
                  {r.solicitadoCierreAt && (
                    <p className="text-[10px] text-violet-700 mt-0.5">cola auditoría</p>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">{r.encargado?.nombre ?? "—"}</td>
                <td className="px-3 py-2 text-xs">
                  {r.fechaInspeccion
                    ? String(r.fechaInspeccion).slice(0, 10)
                    : "—"}
                </td>
                <td className="px-3 py-2 tabular-nums">{r.diasInvertidos}</td>
                <td className="px-3 py-2 tabular-nums">{r.personaDias}</td>
                <td className="px-3 py-2 text-right space-x-2">
                  <Link href={`/admin/trabajos/${r.id}`} className="underline text-xs">
                    Abrir
                  </Link>
                  <a href={`/api/trabajos/${r.id}/informe`} className="underline text-xs">
                    PDF
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
