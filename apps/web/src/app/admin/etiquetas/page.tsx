"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type Label = {
  id: string;
  nomenclatura: string;
  codContenedor: string;
  descripcion: string;
  cotizacion: string;
  cliente: string;
  url: string;
  qrDataUrl: string;
  esCopia?: boolean;
  qrCopiaCount?: number;
};

function EtiquetasInner() {
  const params = useSearchParams();
  const ids = (params.get("ids") ?? "").split(",").filter(Boolean);
  const asCopia = params.get("copia") === "1";
  const [labels, setLabels] = useState<Label[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      if (ids.length === 0) {
        setError("No hay IDs de trabajos en la URL");
        return;
      }
      try {
        const results = await Promise.all(
          ids.map(async (id) => {
            const q = asCopia ? "?copia=1" : "";
            const res = await fetch(`/api/trabajos/${id}/qr${q}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? id);
            return {
              id: data.trabajo.id,
              nomenclatura: data.trabajo.nomenclatura,
              codContenedor: data.trabajo.codContenedor,
              descripcion: data.trabajo.descripcion,
              cotizacion: data.trabajo.cotizacion,
              cliente: data.trabajo.cliente,
              url: data.url,
              qrDataUrl: data.qrDataUrl,
              esCopia: data.esCopia,
              qrCopiaCount: data.trabajo.qrCopiaCount,
            } as Label;
          }),
        );
        setLabels(results);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error cargando QR");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return (
    <div className="space-y-4">
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Etiquetas QR</h1>
          <p className="text-sm text-stone-500">
            {labels.length} etiqueta(s)
            {asCopia ? " · marca COPIA" : ""} · Imprimir del navegador
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="bg-stone-900 text-white px-4 py-2 text-sm"
        >
          Imprimir
        </button>
      </div>

      {error && <p className="text-sm text-red-700 print:hidden">{error}</p>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-2 print:gap-3">
        {labels.map((l) => (
          <article
            key={l.id}
            className="border border-stone-300 bg-white p-4 break-inside-avoid flex flex-col items-center text-center gap-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={l.qrDataUrl}
              alt={`QR ${l.nomenclatura}`}
              className="w-44 h-auto max-h-52"
            />
            {l.esCopia && (
              <p className="text-[10px] font-bold tracking-widest text-stone-800">
                COPIA #{l.qrCopiaCount ?? 1}
              </p>
            )}
            <p className="text-lg font-semibold tracking-wide">{l.nomenclatura}</p>
            <p className="font-mono text-sm">{l.codContenedor}</p>
            <p className="text-xs text-stone-600 line-clamp-2">{l.descripcion}</p>
            <p className="text-[10px] text-stone-500">{l.cotizacion}</p>
            <p className="text-[9px] text-stone-400 break-all">{l.url}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

export default function EtiquetasPage() {
  return (
    <Suspense fallback={<p className="text-stone-500">Cargando etiquetas…</p>}>
      <EtiquetasInner />
    </Suspense>
  );
}
