"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { postOrEnqueue } from "@/lib/offline-queue";
import { stampLines, watermarkPhoto } from "@/lib/watermark";

type TimelineItem = {
  id: string;
  tipo: string;
  url: string;
  nota: string | null;
  severidad?: string | null;
  createdAt: string;
  autorRol?: string;
};

type JornadaInfo = {
  fecha: string;
  abiertaHoy: boolean;
  cerradaHoy: boolean;
  cierreAnteriorPendiente: boolean;
  bloqueaHastaAbrir: boolean;
  hoy: {
    id: string;
    abiertaAt: string | null;
    cerradaAt: string | null;
    personasCount: number;
  } | null;
  config: { tz: string; horaInicio: number; horaFin: number };
};

export function JornadaPanel(props: {
  token: string;
  nomenclatura: string;
  codContenedor: string;
  jornada: JornadaInfo;
  timeline: TimelineItem[];
  onChanged: () => Promise<void> | void;
  demoFecha?: string;
  onDemoFecha?: (fecha: string) => void;
}) {
  const { token, nomenclatura, codContenedor } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [jornada, setJornada] = useState(props.jornada);
  const [timeline, setTimeline] = useState(props.timeline);
  const [mode, setMode] = useState<"abrir" | "cerrar" | "AVANCE" | "INCIDENTE" | null>(
    null,
  );
  const [nota, setNota] = useState("");
  const [severidad, setSeveridad] = useState("MEDIA");
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const fechaActiva = props.demoFecha || props.jornada.fecha;

  const refreshLocal = useCallback(async () => {
    const q = fechaActiva ? `?fecha=${encodeURIComponent(fechaActiva)}` : "";
    const [jRes, tRes] = await Promise.all([
      fetch(`/api/campo/trabajos/${token}/jornada${q}`),
      fetch(`/api/campo/trabajos/${token}/evidencias${q}`),
    ]);
    const j = await jRes.json();
    const t = await tRes.json();
    if (jRes.ok) {
      setJornada({
        fecha: j.fecha,
        abiertaHoy: j.jornadaAbiertaHoy,
        cerradaHoy: j.jornadaCerradaHoy,
        cierreAnteriorPendiente: j.cierreAnteriorPendiente,
        bloqueaHastaAbrir: j.bloqueaHastaAbrir,
        hoy: j.jornadaHoy
          ? {
              id: j.jornadaHoy.id,
              abiertaAt: j.jornadaHoy.abiertaAt,
              cerradaAt: j.jornadaHoy.cerradaAt,
              personasCount: j.jornadaHoy.personasCount,
            }
          : null,
        config: j.config,
      });
    }
    if (tRes.ok) {
      setTimeline(t.timeline ?? []);
    }
  }, [token, fechaActiva]);

  useEffect(() => {
    setJornada(props.jornada);
    setTimeline(props.timeline);
  }, [props.jornada, props.timeline]);

  useEffect(() => {
    void refreshLocal();
  }, [refreshLocal]);

  function startCapture(m: typeof mode) {
    setMode(m);
    setError(null);
    setMsg(null);
    setPreview(null);
    setBlob(null);
    setTimeout(() => inputRef.current?.click(), 50);
  }

  async function onFile(file: File | null) {
    if (!file || !mode) return;
    setBusy(true);
    setError(null);
    try {
      const stamped = await watermarkPhoto(
        file,
        stampLines({ nomenclatura, codContenedor }),
      );
      setBlob(stamped);
      setPreview(URL.createObjectURL(stamped));
    } catch {
      setError("No se pudo procesar la foto");
    } finally {
      setBusy(false);
    }
  }

  async function enviar() {
    if (!mode || !blob) {
      setError("Captura una foto primero");
      return;
    }
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const fields: Record<string, string> = {};
      if (nota) fields.nota = nota;
      if (fechaActiva) fields.fecha = fechaActiva;

      let url = "";
      let kind: "jornada_abrir" | "jornada_cerrar" | "evidencia" = "evidencia";
      if (mode === "abrir") {
        url = `/api/campo/trabajos/${token}/jornada/abrir`;
        kind = "jornada_abrir";
      } else if (mode === "cerrar") {
        url = `/api/campo/trabajos/${token}/jornada/cerrar`;
        kind = "jornada_cerrar";
      } else {
        url = `/api/campo/trabajos/${token}/evidencias`;
        fields.tipo = mode;
        if (mode === "INCIDENTE") fields.severidad = severidad;
        kind = "evidencia";
      }

      const result = await postOrEnqueue({
        kind,
        token,
        url,
        fields,
        blob,
        fileName: `${mode}.jpg`,
      });

      if (result.queued) {
        setMsg("Sin red: guardado en cola offline. Se sincronizará al reconectar.");
        setMode(null);
        setBlob(null);
        setPreview(null);
        setNota("");
        window.dispatchEvent(new Event("sp-offline-queue"));
        return;
      }

      const data = result.data as { error?: string };
      if (!result.response?.ok) {
        setError(data?.error ?? "Error al subir");
        return;
      }
      setMsg(
        mode === "abrir"
          ? "Jornada abierta"
          : mode === "cerrar"
            ? "Jornada cerrada"
            : `${mode} registrado`,
      );
      setMode(null);
      setBlob(null);
      setPreview(null);
      setNota("");
      await refreshLocal();
      await props.onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white border border-stone-200 p-4 space-y-3">
      <div className="flex justify-between gap-2 items-start">
        <div>
          <h2 className="font-semibold text-sm">Jornada</h2>
          <p className="text-xs text-stone-500">
            {jornada.fecha} · {jornada.config.horaInicio}:00–
            {jornada.config.horaFin}:00 {jornada.config.tz}
          </p>
        </div>
        <span
          className={`text-[10px] px-2 py-1 ${
            jornada.abiertaHoy
              ? "bg-emerald-100 text-emerald-900"
              : jornada.cerradaHoy
                ? "bg-stone-200 text-stone-700"
                : "bg-amber-100 text-amber-900"
          }`}
        >
          {jornada.abiertaHoy
            ? "ABIERTA"
            : jornada.cerradaHoy
              ? "CERRADA"
              : "SIN ABRIR"}
        </span>
      </div>

      {jornada.cierreAnteriorPendiente && (
        <p className="text-xs border border-amber-300 bg-amber-50 text-amber-900 px-3 py-2">
          Cierre pendiente de un día anterior. Debes abrir hoy con{" "}
          <strong>foto de cómo está el trabajo al empezar</strong>.
        </p>
      )}

      {jornada.bloqueaHastaAbrir && (
        <p className="text-xs text-red-700">
          Otras acciones (personal / avances) bloqueadas hasta abrir jornada.
        </p>
      )}

      {props.onDemoFecha && (
        <label className="block text-xs text-stone-500">
          Fecha demo (override)
          <input
            type="date"
            className="mt-1 block border border-stone-300 px-2 py-1 text-sm text-stone-900"
            value={fechaActiva}
            onChange={(e) => props.onDemoFecha?.(e.target.value)}
          />
        </label>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy || jornada.abiertaHoy || jornada.cerradaHoy}
          onClick={() => startCapture("abrir")}
          className="bg-stone-900 text-white py-3 text-sm disabled:opacity-40"
        >
          Abrir + foto
        </button>
        <button
          type="button"
          disabled={busy || !jornada.abiertaHoy}
          onClick={() => startCapture("cerrar")}
          className="border border-stone-900 py-3 text-sm disabled:opacity-40"
        >
          Cerrar + foto
        </button>
        <button
          type="button"
          disabled={busy || !jornada.abiertaHoy || jornada.bloqueaHastaAbrir}
          onClick={() => startCapture("AVANCE")}
          className="border border-stone-300 py-3 text-sm disabled:opacity-40"
        >
          Avance
        </button>
        <button
          type="button"
          disabled={busy || !jornada.abiertaHoy || jornada.bloqueaHastaAbrir}
          onClick={() => startCapture("INCIDENTE")}
          className="border border-stone-300 py-3 text-sm disabled:opacity-40"
        >
          Incidente
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />

      {mode && (
        <div className="border border-stone-200 p-3 space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            {mode === "abrir"
              ? "Inicio de jornada"
              : mode === "cerrar"
                ? "Fin de jornada"
                : mode}
          </p>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Preview" className="w-full max-h-56 object-cover" />
          )}
          {mode === "INCIDENTE" && (
            <label className="block text-xs text-stone-500">
              Severidad
              <select
                className="mt-1 w-full border border-stone-300 px-3 py-2 text-sm text-stone-900"
                value={severidad}
                onChange={(e) => setSeveridad(e.target.value)}
              >
                <option value="BAJA">BAJA</option>
                <option value="MEDIA">MEDIA</option>
                <option value="ALTA">ALTA</option>
                <option value="CRITICA">CRITICA</option>
              </select>
            </label>
          )}
          <input
            className="w-full border border-stone-300 px-3 py-2 text-sm"
            placeholder={mode === "INCIDENTE" ? "Descripción del incidente" : "Nota (opcional)"}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !blob}
              onClick={enviar}
              className="flex-1 bg-stone-900 text-white py-2 text-sm disabled:opacity-40"
            >
              {busy ? "Subiendo…" : "Confirmar"}
            </button>
            <button
              type="button"
              className="px-3 text-sm underline"
              onClick={() => {
                setMode(null);
                setBlob(null);
                setPreview(null);
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <div className="pt-2 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Timeline
        </h3>
        {timeline.length === 0 && (
          <p className="text-xs text-stone-500">Sin evidencias aún</p>
        )}
        <ul className="space-y-3">
          {timeline.map((ev) => (
            <li key={ev.id} className="flex gap-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ev.url}
                alt={ev.tipo}
                className="w-16 h-16 object-cover border border-stone-200 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-medium text-xs">
                  {ev.tipo}
                  {ev.severidad ? ` · ${ev.severidad}` : ""}
                </p>
                <p className="text-[10px] text-stone-500">
                  {new Date(ev.createdAt).toLocaleString("es-PE")}
                </p>
                {ev.nota && (
                  <p className="text-xs text-stone-600 truncate">{ev.nota}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
