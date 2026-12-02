"use client";

import { useCallback, useEffect, useState } from "react";

type Card = {
  id: string;
  nomenclatura: string;
  codContenedor: string;
  cotizacion: string;
  cliente: string;
  encargado: string | null;
};

type Board = Record<string, Card[]>;

const COLORS: Record<string, string> = {
  PENDIENTE: "bg-stone-100",
  ASIGNADO: "bg-sky-50",
  EN_CURSO: "bg-emerald-50",
  PAUSADO: "bg-amber-50",
  POR_AUDITAR: "bg-violet-50",
  REABIERTO: "bg-orange-50",
  CERRADO: "bg-stone-200",
};

export default function TvBoardPage() {
  const [board, setBoard] = useState<Board>({});
  const [columnas, setColumnas] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [at, setAt] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const key = new URLSearchParams(window.location.search).get("key");
    const q = key ? `?key=${encodeURIComponent(key)}` : "";
    const res = await fetch(`/api/tv/board${q}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error TV");
      return;
    }
    setError(null);
    setBoard(data.board);
    setColumnas(data.columnas);
    setTotal(data.total);
    setAt(data.generatedAt);
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 20_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <main className="min-h-screen bg-stone-900 text-stone-100 p-4 md:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-stone-400">
            Control Producción · TV
          </p>
          <h1 className="text-2xl font-semibold">Kanban planta</h1>
          <p className="text-xs text-stone-400 mt-1">
            Solo lectura · auto-refresh 20s · {total} trabajos
          </p>
        </div>
        <p className="text-xs text-stone-500">
          {at ? new Date(at).toLocaleString("es-PE") : "…"}
        </p>
      </header>

      {error && <p className="text-red-300 text-sm mb-4">{error}</p>}

      <div className="flex gap-3 overflow-x-auto pb-4 min-h-[70vh]">
        {columnas.map((col) => (
          <section
            key={col}
            className={`min-w-[200px] max-w-[240px] flex-1 rounded-sm ${COLORS[col] ?? "bg-stone-800"} text-stone-900`}
          >
            <div className="px-3 py-2 border-b border-stone-300/60 flex justify-between">
              <h2 className="text-xs font-bold tracking-wide">{col}</h2>
              <span className="text-xs tabular-nums">{board[col]?.length ?? 0}</span>
            </div>
            <ul className="p-2 space-y-2 max-h-[75vh] overflow-y-auto">
              {(board[col] ?? []).map((c) => (
                <li key={c.id} className="bg-white/90 border border-stone-200 px-2 py-2 text-xs">
                  <p className="font-semibold text-sm">{c.nomenclatura}</p>
                  <p className="font-mono text-[10px] text-stone-500">{c.codContenedor}</p>
                  <p className="text-[10px] text-stone-600 truncate">{c.cliente}</p>
                  <p className="text-[10px] text-stone-500">{c.encargado ?? "—"}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
