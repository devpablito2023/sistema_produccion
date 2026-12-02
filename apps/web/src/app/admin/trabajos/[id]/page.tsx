"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";

type TimelineItem = {
  id: string;
  tipo: string;
  url: string;
  nota: string | null;
  severidad: string | null;
  autorRol: string;
  createdAt: string;
};

type Detail = {
  trabajo: {
    id: string;
    codContenedor: string;
    nomenclatura: string;
    descripcion: string;
    estado: string;
    fechaInspeccion: string | null;
    qrToken: string;
    cotizacion: string;
    cliente: string;
    encargado: { id: string; nombre: string } | null;
    solicitadoCierreAt: string | null;
    cerradoAt: string | null;
    reabiertoAt: string | null;
    motivoReapertura: string | null;
    planoVigente: { version: string; url: string; nombreArchivo: string } | null;
  };
  kpis: {
    diasInvertidos: number;
    personaDias: number;
    jornadas: Array<{ fecha: string; personasCount: number }>;
  };
  timeline: TimelineItem[];
};

export default function TrabajoDetallePage() {
  const params = useParams();
  const id = String(params.id);
  const router = useRouter();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inspNota, setInspNota] = useState("");
  const [inspFile, setInspFile] = useState<File | null>(null);
  const [motivo, setMotivo] = useState("");
  const [rol, setRol] = useState<string>("");

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setRol(data.user?.rol ?? "");
      }
    })();
  }, []);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch(`/api/trabajos/${id}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Error");
      setData(null);
      return;
    }
    setData(json);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function enviarInspeccion(e: FormEvent) {
    e.preventDefault();
    if (!inspFile) {
      setError("Selecciona una foto de inspección");
      return;
    }
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const form = new FormData();
      form.set("foto", inspFile);
      if (inspNota) form.set("nota", inspNota);
      const res = await fetch(`/api/trabajos/${id}/inspeccion`, {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "No se pudo registrar inspección");
        return;
      }
      setMsg(json.mensaje);
      setInspFile(null);
      setInspNota("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function auditar(accion: "CERRAR" | "REABRIR") {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/trabajos/${id}/auditar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accion,
          motivo: motivo || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Auditoría fallida");
        return;
      }
      setMsg(json.mensaje);
      setMotivo("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!data && !error) {
    return <p className="text-stone-500 text-sm">Cargando trabajo…</p>;
  }
  if (!data) {
    return (
      <div className="space-y-2">
        <p className="text-red-700 text-sm">{error}</p>
        <button type="button" className="underline text-sm" onClick={() => router.push("/admin/wip")}>
          Volver al WIP
        </button>
      </div>
    );
  }

  const t = data.trabajo;
  const canManage = rol === "SUPERADMIN" || rol === "ENCARGADO_PRODUCCION";
  const canClose =
    canManage && ["POR_AUDITAR", "REABIERTO", "EN_CURSO"].includes(t.estado);
  const canReopen = canManage && ["POR_AUDITAR", "CERRADO"].includes(t.estado);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-stone-500">
            <Link href="/admin/wip" className="underline">
              WIP
            </Link>{" "}
            / {t.nomenclatura}
          </p>
          <h1 className="text-xl font-semibold">{t.nomenclatura}</h1>
          <p className="font-mono text-sm">{t.codContenedor}</p>
          <p className="text-sm text-stone-600 mt-1">{t.descripcion}</p>
          <p className="text-xs text-stone-500 mt-1">
            {t.cotizacion} · {t.cliente} · Encargado: {t.encargado?.nombre ?? "—"}
          </p>
        </div>
        <div className="text-right space-y-1">
          <span className="inline-block text-xs px-2 py-1 bg-stone-900 text-white">
            {t.estado}
          </span>
          <p className="text-xs space-x-3">
            <a href={`/t/${t.qrToken}`} className="underline" target="_blank" rel="noreferrer">
              Ver traveler campo
            </a>
            <a href={`/api/trabajos/${t.id}/informe`} className="underline">
              Descargar PDF
            </a>
            <a href={`/admin/etiquetas?ids=${t.id}&copia=1`} className="underline">
              Etiqueta COPIA
            </a>
          </p>
          {canManage && (
            <div className="flex flex-wrap gap-2 justify-end mt-2">
              <button
                type="button"
                disabled={busy}
                className="text-xs border border-stone-300 px-2 py-1"
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    const res = await fetch(`/api/trabajos/${t.id}/qr`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ accion: "REIMPRIMIR" }),
                    });
                    const json = await res.json();
                    if (!res.ok) {
                      setError(json.error ?? "No se pudo reimprimir");
                      return;
                    }
                    setMsg(`Reimpresión #${json.trabajo.qrCopiaCount} con watermark COPIA`);
                    await load();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Reimprimir QR
              </button>
              <button
                type="button"
                disabled={busy}
                className="text-xs border border-amber-400 text-amber-900 px-2 py-1"
                onClick={async () => {
                  if (!confirm("¿Rotar token QR? El QR anterior dejará de funcionar.")) return;
                  setBusy(true);
                  setError(null);
                  try {
                    const res = await fetch(`/api/trabajos/${t.id}/qr`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ accion: "ROTAR" }),
                    });
                    const json = await res.json();
                    if (!res.ok) {
                      setError(json.error ?? "No se pudo rotar");
                      return;
                    }
                    setMsg(`QR rotado · nuevo token activo · copia #${json.trabajo.qrCopiaCount}`);
                    await load();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Rotar QR
              </button>
            </div>
          )}
        </div>
      </div>

      {(error || msg) && (
        <p
          className={`text-sm px-3 py-2 border ${
            error
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {error ?? msg}
        </p>
      )}

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 p-3">
          <p className="text-2xl font-semibold tabular-nums">{data.kpis.diasInvertidos}</p>
          <p className="text-[10px] uppercase tracking-wide text-stone-500">Días</p>
        </div>
        <div className="bg-white border border-stone-200 p-3">
          <p className="text-2xl font-semibold tabular-nums">{data.kpis.personaDias}</p>
          <p className="text-[10px] uppercase tracking-wide text-stone-500">Persona·días</p>
        </div>
        <div className="bg-white border border-stone-200 p-3">
          <p className="text-sm font-medium">
            {t.fechaInspeccion ? String(t.fechaInspeccion).slice(0, 10) : "—"}
          </p>
          <p className="text-[10px] uppercase tracking-wide text-stone-500">Fecha insp.</p>
        </div>
        <div className="bg-white border border-stone-200 p-3">
          <p className="text-sm font-medium truncate">
            {t.planoVigente ? t.planoVigente.version : "Sin plano"}
          </p>
          <p className="text-[10px] uppercase tracking-wide text-stone-500">Plano vigente</p>
        </div>
      </section>

      {data.kpis.jornadas.length > 0 && (
        <section className="bg-white border border-stone-200 p-4">
          <h2 className="text-sm font-semibold mb-2">Jornadas</h2>
          <ul className="text-xs space-y-1">
            {data.kpis.jornadas.map((j) => (
              <li key={j.fecha} className="flex justify-between gap-2">
                <span>{j.fecha}</span>
                <span>{j.personasCount} pers.</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canManage && (
        <section className="bg-white border border-stone-200 p-4 space-y-3">
          <h2 className="text-sm font-semibold">Inspección producción (UC-11)</h2>
          <form onSubmit={enviarInspeccion} className="space-y-3">
            <textarea
              className="w-full border border-stone-300 px-3 py-2 text-sm"
              rows={2}
              placeholder="Observaciones de inspección"
              value={inspNota}
              onChange={(e) => setInspNota(e.target.value)}
            />
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => setInspFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm"
            />
            <button
              type="submit"
              disabled={busy || !inspFile}
              className="bg-stone-900 text-white px-4 py-2 text-sm disabled:opacity-50"
            >
              Subir inspección
            </button>
          </form>
        </section>
      )}

      {canManage && (
        <section className="bg-white border border-stone-200 p-4 space-y-3">
          <h2 className="text-sm font-semibold">Auditoría (UC-12)</h2>
          {t.motivoReapertura && (
            <p className="text-xs text-orange-800 bg-orange-50 border border-orange-200 px-2 py-1">
              Motivo reapertura: {t.motivoReapertura}
            </p>
          )}
          <textarea
            className="w-full border border-stone-300 px-3 py-2 text-sm"
            rows={2}
            placeholder="Motivo (obligatorio al reabrir)"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !canClose}
              onClick={() => auditar("CERRAR")}
              className="bg-emerald-800 text-white px-4 py-2 text-sm disabled:opacity-40"
            >
              Cerrar trabajo
            </button>
            <button
              type="button"
              disabled={busy || !canReopen}
              onClick={() => auditar("REABRIR")}
              className="border border-orange-400 text-orange-900 px-4 py-2 text-sm disabled:opacity-40"
            >
              Reabrir / ampliación
            </button>
          </div>
          <p className="text-xs text-stone-500">
            Cerrar deja el informe PDF disponible. Reabrir vuelve a{" "}
            <code>REABIERTO</code> y el EC puede asignar personal de nuevo.
          </p>
        </section>
      )}

      {!canManage && rol === "GERENCIA" && (
        <p className="text-xs text-stone-500 bg-stone-50 border border-stone-200 px-3 py-2">
          Vista gerencia: solo lectura. Usa Descargar PDF para el informe de trazabilidad.
        </p>
      )}

      <section className="bg-white border border-stone-200 p-4 space-y-3">
        <h2 className="text-sm font-semibold">Timeline (doble evidencia)</h2>
        {data.timeline.length === 0 && (
          <p className="text-xs text-stone-500">Sin evidencias aún</p>
        )}
        <ul className="space-y-3">
          {data.timeline.map((ev) => (
            <li key={ev.id} className="flex gap-3 text-sm border-b border-stone-100 pb-3">
              {ev.url.match(/\.(jpg|jpeg|png|webp)(\?|$)/i) || ev.url.includes("/evidencias/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ev.url}
                  alt={ev.tipo}
                  className="w-16 h-16 object-cover bg-stone-100 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 bg-stone-100 text-[10px] flex items-center justify-center shrink-0">
                  {ev.tipo}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-medium text-xs">
                  {ev.tipo} · {ev.autorRol}
                  {ev.severidad ? ` · ${ev.severidad}` : ""}
                </p>
                <p className="text-xs text-stone-600 line-clamp-2">{ev.nota}</p>
                <p className="text-[10px] text-stone-400">
                  {new Date(ev.createdAt).toLocaleString("es-PE")}
                </p>
                <a href={ev.url} target="_blank" rel="noreferrer" className="text-[10px] underline">
                  Abrir
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
