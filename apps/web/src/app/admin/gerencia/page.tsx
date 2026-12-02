"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Row = {
  id: string;
  nomenclatura: string;
  codContenedor: string;
  estado: string;
  fechaInspeccion: string | null;
  cotizacion: string;
  cliente: string;
  encargado: { id: string; nombre: string } | null;
  diasInvertidos: number;
  personaDias: number;
};

type Alerta = {
  id: string;
  tipo: string;
  severidad: string;
  titulo: string;
  detalle: string;
  trabajoId: string;
  nomenclatura: string;
};

type Resumen = {
  count: number;
  porEstado: Record<string, number>;
  porCliente: Array<{ cliente: string; trabajos: number; personaDias: number }>;
  cotizaciones: string[];
  alertasResumen: Record<string, number>;
  alertasCount: number;
  trabajos: Row[];
};

export default function GerenciaPage() {
  const [data, setData] = useState<Resumen | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cliente, setCliente] = useState("");
  const [cotizacion, setCotizacion] = useState("");
  const [estado, setEstado] = useState("");

  const load = useCallback(async () => {
    setError(null);
    const params = new URLSearchParams();
    if (cliente) params.set("cliente", cliente);
    if (cotizacion) params.set("cotizacion", cotizacion);
    if (estado) params.set("estado", estado);
    const [r1, r2] = await Promise.all([
      fetch(`/api/gerencia/resumen?${params}`),
      fetch("/api/alertas/operativas"),
    ]);
    const j1 = await r1.json();
    const j2 = await r2.json();
    if (!r1.ok) {
      setError(j1.error ?? "Error resumen");
      return;
    }
    setData(j1);
    if (r2.ok) setAlertas(j2.alertas ?? []);
  }, [cliente, cotizacion, estado]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Panel gerencia</h1>
        <p className="text-sm text-stone-500">
          Solo lectura · multi-proyecto · alertas operativas
        </p>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-stone-200 p-3">
              <p className="text-2xl font-semibold tabular-nums">{data.count}</p>
              <p className="text-[10px] uppercase text-stone-500">Trabajos</p>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <p className="text-2xl font-semibold tabular-nums">{data.alertasCount}</p>
              <p className="text-[10px] uppercase text-stone-500">Alertas</p>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <p className="text-2xl font-semibold tabular-nums">
                {data.alertasResumen.COLA_AUDITORIA ?? 0}
              </p>
              <p className="text-[10px] uppercase text-stone-500">Cola auditoría</p>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <p className="text-2xl font-semibold tabular-nums">
                {data.alertasResumen.JORNADA_SIN_CIERRE ?? 0}
              </p>
              <p className="text-[10px] uppercase text-stone-500">Sin cierre jornada</p>
            </div>
          </div>

          <section className="bg-white border border-stone-200 p-4 grid md:grid-cols-3 gap-3">
            <label className="text-sm space-y-1">
              <span className="text-xs text-stone-500">Cliente (contiene)</span>
              <input
                className="w-full border border-stone-300 px-2 py-2 text-sm"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                placeholder="OLSEN / DRISCOLL"
              />
            </label>
            <label className="text-sm space-y-1">
              <span className="text-xs text-stone-500">Cotización</span>
              <select
                className="w-full border border-stone-300 px-2 py-2 text-sm"
                value={cotizacion}
                onChange={(e) => setCotizacion(e.target.value)}
              >
                <option value="">Todas</option>
                {data.cotizaciones.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm space-y-1">
              <span className="text-xs text-stone-500">Estado</span>
              <input
                className="w-full border border-stone-300 px-2 py-2 text-sm"
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                placeholder="POR_AUDITAR"
              />
            </label>
          </section>

          <section className="bg-white border border-stone-200 p-4 space-y-2">
            <h2 className="text-sm font-semibold">Por cliente</h2>
            <ul className="text-sm divide-y divide-stone-100">
              {data.porCliente.map((c) => (
                <li key={c.cliente} className="py-2 flex justify-between gap-3">
                  <span className="truncate">{c.cliente}</span>
                  <span className="text-xs text-stone-500 shrink-0">
                    {c.trabajos} trab. · {c.personaDias} pers·d
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-stone-200 p-4 space-y-3">
            <h2 className="text-sm font-semibold">Alertas operativas</h2>
            {alertas.length === 0 && (
              <p className="text-xs text-stone-500">Sin alertas activas</p>
            )}
            <ul className="space-y-2 max-h-64 overflow-y-auto">
              {alertas.slice(0, 40).map((a) => (
                <li
                  key={a.id}
                  className="text-sm border border-stone-100 px-3 py-2 flex justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-xs">
                      <span
                        className={
                          a.severidad === "ALTA" ? "text-red-700" : "text-amber-800"
                        }
                      >
                        {a.tipo}
                      </span>{" "}
                      · {a.titulo}
                    </p>
                    <p className="text-xs text-stone-500">{a.detalle}</p>
                  </div>
                  <Link
                    href={`/admin/trabajos/${a.trabajoId}`}
                    className="text-xs underline shrink-0"
                  >
                    Ver
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className="bg-white border border-stone-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs text-stone-500">
                <tr>
                  <th className="px-3 py-2">Trabajo</th>
                  <th className="px-3 py-2">Cliente / cotiz.</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2">Encargado</th>
                  <th className="px-3 py-2">Días</th>
                  <th className="px-3 py-2">Pers·d</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.trabajos.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">
                      <p className="font-medium">{r.nomenclatura}</p>
                      <p className="text-xs font-mono text-stone-500">{r.codContenedor}</p>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {r.cliente}
                      <br />
                      <span className="text-stone-500">{r.cotizacion}</span>
                    </td>
                    <td className="px-3 py-2 text-xs">{r.estado}</td>
                    <td className="px-3 py-2 text-xs">{r.encargado?.nombre ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{r.diasInvertidos}</td>
                    <td className="px-3 py-2 tabular-nums">{r.personaDias}</td>
                    <td className="px-3 py-2 text-right space-x-2">
                      <Link href={`/admin/trabajos/${r.id}`} className="underline text-xs">
                        Detalle
                      </Link>
                      <a
                        href={`/api/trabajos/${r.id}/informe`}
                        className="underline text-xs"
                      >
                        PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
