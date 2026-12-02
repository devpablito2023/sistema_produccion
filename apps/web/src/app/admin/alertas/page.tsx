"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Notificacion = {
  id: string;
  tipo: string;
  titulo: string;
  cuerpo: string | null;
  leida: boolean;
  trabajoId: string | null;
  evidenciaId: string | null;
  createdAt: string;
};

type AlertaOp = {
  id: string;
  tipo: string;
  severidad: string;
  titulo: string;
  detalle: string;
  trabajoId: string;
};

export default function AlertasPage() {
  const [items, setItems] = useState<Notificacion[]>([]);
  const [ops, setOps] = useState<AlertaOp[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [res, resOp] = await Promise.all([
      fetch("/api/notificaciones"),
      fetch("/api/alertas/operativas"),
    ]);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    setItems(data.notificaciones);
    setUnread(data.unread);
    if (resOp.ok) {
      const op = await resOp.json();
      setOps(op.alertas ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAll() {
    await fetch("/api/notificaciones", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    await load();
  }

  async function markOne(id: string) {
    await fetch("/api/notificaciones", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [id] }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Alertas producción</h1>
          <p className="text-sm text-stone-500">
            Incidentes de campo y avisos internos · {unread} sin leer
          </p>
        </div>
        <button
          type="button"
          onClick={markAll}
          className="border border-stone-300 px-3 py-2 text-sm"
        >
          Marcar todas leídas
        </button>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <section className="bg-white border border-stone-200 p-4 space-y-2">
        <h2 className="text-sm font-semibold">Operativas (jornada / atraso / cola)</h2>
        {ops.length === 0 && (
          <p className="text-xs text-stone-500">Sin alertas operativas</p>
        )}
        <ul className="space-y-2 max-h-56 overflow-y-auto">
          {ops.slice(0, 30).map((a) => (
            <li key={a.id} className="text-sm flex justify-between gap-2 border-b border-stone-50 pb-2">
              <div>
                <p className="text-xs font-medium">
                  <span className={a.severidad === "ALTA" ? "text-red-700" : "text-amber-800"}>
                    {a.tipo}
                  </span>{" "}
                  · {a.titulo}
                </p>
                <p className="text-xs text-stone-500">{a.detalle}</p>
              </div>
              <Link href={`/admin/trabajos/${a.trabajoId}`} className="text-xs underline shrink-0">
                Ver
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-white border border-stone-200 divide-y divide-stone-100">
        <p className="p-3 text-xs text-stone-500 uppercase tracking-wide">Inbox notificaciones</p>
        {items.length === 0 && (
          <p className="p-4 text-sm text-stone-500">Sin alertas aún</p>
        )}
        {items.map((n) => (
          <article
            key={n.id}
            className={`p-4 ${n.leida ? "bg-white" : "bg-amber-50/60"}`}
          >
            <div className="flex justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-stone-500">
                  {n.tipo}
                </p>
                <h2 className="font-medium text-sm">{n.titulo}</h2>
                {n.cuerpo && (
                  <p className="text-sm text-stone-600 mt-1">{n.cuerpo}</p>
                )}
                <p className="text-[10px] text-stone-400 mt-2">
                  {new Date(n.createdAt).toLocaleString("es-PE")}
                </p>
              </div>
              {!n.leida && (
                <button
                  type="button"
                  className="text-xs underline shrink-0"
                  onClick={() => markOne(n.id)}
                >
                  Marcar leída
                </button>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
