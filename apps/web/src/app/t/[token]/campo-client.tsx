"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { CampoSyncBar } from "@/components/campo-sync-bar";
import { postOrEnqueue } from "@/lib/offline-queue";
import { JornadaPanel } from "./jornada-panel";

type Capacidad = {
  capacidad: number;
  ocupados: number;
  disponibles: number;
  resumenOcupacion: string;
  ocupacionPorTrabajo: Array<{
    nomenclatura: string;
    personas: number;
    estado: string;
  }>;
};

type Colaborador = { id: string; nombre: string };
type Personal = {
  asignacionId: string;
  esEncargado: boolean;
  colaboradorId: string | null;
  nombre: string;
};

type TrabajoBase = {
  id: string;
  qrToken: string;
  codContenedor: string;
  nomenclatura: string;
  descripcion: string;
  estado: string;
  cotizacion: string;
  cliente: string;
  encargado: { id: string; nombre: string } | null;
  autenticado: boolean;
};

type Payload = {
  trabajo: TrabajoBase;
  requierePin?: boolean;
  session?: { encargadoId: string; encargadoNombre: string };
  personalActivo?: Personal[];
  colaboradores?: Colaborador[];
  capacidad?: Capacidad;
  otrosTrabajos?: Array<{
    id: string;
    nomenclatura: string;
    codContenedor: string;
    estado: string;
    qrToken: string;
    personas: number;
  }>;
  jornada?: {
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
  timeline?: Array<{
    id: string;
    tipo: string;
    url: string;
    nota: string | null;
    severidad?: string | null;
    createdAt: string;
    autorRol?: string;
  }>;
  planoVigente?: {
    id: string;
    version: string;
    nombreArchivo: string;
    url: string;
    notas: string | null;
    createdAt: string;
  } | null;
};

export function CampoClient({ token }: { token: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [incluirEncargado, setIncluirEncargado] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoFecha, setDemoFecha] = useState<string>("");
  const [cierreNota, setCierreNota] = useState("");
  const [cierreFiles, setCierreFiles] = useState<FileList | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/campo/trabajos/${token}`);
      const json = (await res.json()) as Payload & { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Error al cargar");
        setData(null);
        return;
      }
      setData(json);
      if (json.personalActivo) {
        const ids = new Set(
          json.personalActivo
            .filter((p) => !p.esEncargado && p.colaboradorId)
            .map((p) => p.colaboradorId as string),
        );
        setSelected(ids);
        setIncluirEncargado(json.personalActivo.some((p) => p.esEncargado));
      }
    } catch {
      setError("Sin conexión");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const cupoPreview = useMemo(() => {
    if (!data?.capacidad) return null;
    const enEste =
      data.capacidad.ocupacionPorTrabajo.find(
        (o) => o.nomenclatura === data.trabajo.nomenclatura,
      )?.personas ?? 0;
    // For paused, ocupacion won't include this job
    const otros =
      data.trabajo.estado === "PAUSADO"
        ? data.capacidad.ocupados
        : data.capacidad.ocupados - enEste;
    const nuevo = selected.size + (incluirEncargado ? 1 : 0);
    return {
      otros,
      nuevo,
      total: otros + nuevo,
      ok: otros + nuevo <= data.capacidad.capacidad,
    };
  }, [data, selected, incluirEncargado]);

  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/campo/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken: token, pin }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "PIN incorrecto");
        return;
      }
      setMsg(`Hola ${json.session.encargadoNombre}`);
      setPin("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/campo/auth", { method: "DELETE" });
    await load();
  }

  function toggleColab(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function guardarPersonal() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/campo/trabajos/${token}/personal`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          colaboradorIds: Array.from(selected),
          incluirEncargado,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "No se pudo asignar");
        return;
      }
      setMsg(
        `Personal actualizado · estado ${json.estado} · libres ${json.capacidad.disponibles}/${json.capacidad.capacidad}`,
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function liberar(asignacionId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/campo/trabajos/${token}/personal`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asignacionId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "No se pudo liberar");
        return;
      }
      setMsg("Persona liberada del trabajo");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function pausar() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/campo/trabajos/${token}/pausar`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "No se pudo pausar");
        return;
      }
      setMsg(json.mensaje ?? "Pausado");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function reanudar() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/campo/trabajos/${token}/reanudar`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "No se pudo reanudar");
        return;
      }
      setMsg(`Reanudado · ${json.estado}`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function solicitarCierre() {
    if (!cierreFiles || cierreFiles.length === 0) {
      setError("Agrega al menos una foto final");
      return;
    }
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const fields: Record<string, string> = {};
      if (cierreNota) fields.nota = cierreNota;
      if (demoFecha) fields.fecha = demoFecha;
      const first = cierreFiles[0];
      const result = await postOrEnqueue({
        kind: "solicitar_cierre",
        token,
        url: `/api/campo/trabajos/${token}/solicitar-cierre`,
        fields,
        blob: first,
        fileName: first.name || "cierre.jpg",
      });
      if (result.queued) {
        setMsg("Sin red: cierre encolado offline. Se enviará al reconectar.");
        setCierreFiles(null);
        setCierreNota("");
        window.dispatchEvent(new Event("sp-offline-queue"));
        return;
      }
      const json = result.data as { error?: string; mensaje?: string; estado?: string };
      if (!result.response?.ok) {
        setError(json?.error ?? "No se pudo solicitar cierre");
        return;
      }
      setMsg(json.mensaje ?? `Enviado a auditoría · ${json.estado}`);
      setCierreFiles(null);
      setCierreNota("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) {
    return (
      <main className="min-h-screen bg-stone-100 p-6 text-stone-600">Cargando trabajo…</main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen bg-stone-100 p-6">
        <p className="text-red-700">{error ?? "Trabajo no encontrado"}</p>
      </main>
    );
  }

  const t = data.trabajo;

  return (
    <main className="min-h-screen bg-stone-100 text-stone-900 pb-16">
      <CampoSyncBar />
      <header className="bg-white border-b border-stone-200 px-4 py-4 sticky top-0 z-10">
        <p className="text-[10px] uppercase tracking-widest text-stone-500">Traveler campo</p>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold leading-tight">{t.nomenclatura}</h1>
            <p className="font-mono text-sm">{t.codContenedor}</p>
          </div>
          <span
            className={`text-xs px-2 py-1 shrink-0 ${
              t.estado === "EN_CURSO"
                ? "bg-emerald-100 text-emerald-900"
                : t.estado === "PAUSADO"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-sky-100 text-sky-900"
            }`}
          >
            {t.estado}
          </span>
        </div>
        <p className="text-sm text-stone-600 mt-1 line-clamp-2">{t.descripcion}</p>
        <p className="text-xs text-stone-500 mt-1">
          {t.cotizacion} · {t.cliente}
        </p>
      </header>

      <div className="max-w-lg mx-auto p-4 space-y-4">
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

        {!t.autenticado && (
          <section className="bg-white border border-stone-200 p-4 space-y-3">
            {!t.encargado ? (
              <p className="text-sm text-amber-800">
                Este trabajo aún no tiene encargado asignado por producción.
              </p>
            ) : (
              <>
                <p className="text-sm">
                  Encargado: <strong>{t.encargado.nombre}</strong>
                </p>
                <p className="text-xs text-stone-500">
                  Ingresa tu PIN de campo (sin login de oficina)
                </p>
                <form onSubmit={login} className="space-y-3">
                  <input
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    className="w-full border border-stone-300 px-4 py-3 text-2xl tracking-[0.4em] text-center"
                    placeholder="••••"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    required
                  />
                  <button
                    type="submit"
                    disabled={busy || pin.length < 4}
                    className="w-full bg-stone-900 text-white py-3 text-sm font-medium disabled:opacity-50"
                  >
                    {busy ? "Validando…" : "Entrar"}
                  </button>
                </form>
              </>
            )}
          </section>
        )}

        {t.autenticado && data.capacidad && (
          <>
            <section className="bg-white border border-stone-200 p-4 space-y-2">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="text-sm font-medium">{data.session?.encargadoNombre}</p>
                  <p className="text-xs text-stone-500">Sesión de turno</p>
                </div>
                <button type="button" onClick={logout} className="text-xs underline">
                  Salir
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-2">
                <div className="bg-stone-50 p-2">
                  <p className="text-lg font-semibold">{data.capacidad.capacidad}</p>
                  <p className="text-[10px] text-stone-500">Cupo</p>
                </div>
                <div className="bg-stone-50 p-2">
                  <p className="text-lg font-semibold">{data.capacidad.ocupados}</p>
                  <p className="text-[10px] text-stone-500">Ocupados</p>
                </div>
                <div className="bg-stone-50 p-2">
                  <p className="text-lg font-semibold">{data.capacidad.disponibles}</p>
                  <p className="text-[10px] text-stone-500">Libres</p>
                </div>
              </div>
              <p className="text-xs text-stone-600">{data.capacidad.resumenOcupacion}</p>
            </section>

            <section className="bg-white border border-stone-200 p-4 space-y-2">
              <h2 className="font-semibold text-sm">Plano vigente</h2>
              {data.planoVigente ? (
                <div className="text-sm space-y-1">
                  <p>
                    <strong>{data.planoVigente.version}</strong> ·{" "}
                    {data.planoVigente.nombreArchivo}
                  </p>
                  {data.planoVigente.notas && (
                    <p className="text-xs text-stone-500">{data.planoVigente.notas}</p>
                  )}
                  <a
                    href={data.planoVigente.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block mt-1 underline text-sm"
                  >
                    Ver / descargar plano
                  </a>
                </div>
              ) : (
                <p className="text-xs text-stone-500">Sin plano vigente cargado</p>
              )}
            </section>

            {data.jornada && (
              <JornadaPanel
                token={token}
                nomenclatura={t.nomenclatura}
                codContenedor={t.codContenedor}
                jornada={data.jornada}
                timeline={data.timeline ?? []}
                demoFecha={demoFecha || data.jornada.fecha}
                onDemoFecha={setDemoFecha}
                onChanged={load}
              />
            )}

            <section className="bg-white border border-stone-200 p-4 space-y-3">
              <h2 className="font-semibold text-sm">Personal en este trabajo</h2>
              {data.jornada?.bloqueaHastaAbrir && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1">
                  Bloqueado hasta abrir jornada con foto de arranque
                </p>
              )}
              <label className="flex items-center gap-3 text-sm py-2 border-b border-stone-100">
                <input
                  type="checkbox"
                  className="w-5 h-5"
                  checked={incluirEncargado}
                  disabled={!!data.jornada?.bloqueaHastaAbrir}
                  onChange={(e) => setIncluirEncargado(e.target.checked)}
                />
                Yo ({data.session?.encargadoNombre})
              </label>
              <ul className="space-y-1">
                {(data.colaboradores ?? []).map((c) => (
                  <li key={c.id}>
                    <label className="flex items-center gap-3 text-sm py-2">
                      <input
                        type="checkbox"
                        className="w-5 h-5"
                        checked={selected.has(c.id)}
                        onChange={() => toggleColab(c.id)}
                      />
                      {c.nombre}
                    </label>
                  </li>
                ))}
              </ul>

              {cupoPreview && (
                <p
                  className={`text-xs ${
                    cupoPreview.ok ? "text-stone-600" : "text-red-700 font-medium"
                  }`}
                >
                  Preview: {cupoPreview.nuevo} aquí + {cupoPreview.otros} en otros ={" "}
                  {cupoPreview.total}/{data.capacidad.capacidad}
                  {!cupoPreview.ok && " — excede capacidad"}
                </p>
              )}

              <button
                type="button"
                disabled={
                  busy ||
                  !!data.jornada?.bloqueaHastaAbrir ||
                  (cupoPreview ? !cupoPreview.ok : false)
                }
                onClick={guardarPersonal}
                className="w-full bg-stone-900 text-white py-3 text-sm disabled:opacity-50"
              >
                Guardar asignación
              </button>

              {(data.personalActivo?.length ?? 0) > 0 && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs text-stone-500">Activos ahora</p>
                  {data.personalActivo!.map((p) => (
                    <div
                      key={p.asignacionId}
                      className="flex justify-between items-center text-sm gap-2"
                    >
                      <span>{p.nombre}</span>
                      <button
                        type="button"
                        className="text-xs underline text-stone-600"
                        disabled={busy}
                        onClick={() => liberar(p.asignacionId)}
                      >
                        Liberar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-stone-200 p-4 space-y-3">
              <h2 className="font-semibold text-sm">Estado del trabajo</h2>
              <div className="grid grid-cols-2 gap-2">
                {t.estado !== "PAUSADO" &&
                !["POR_AUDITAR", "CERRADO"].includes(t.estado) ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={pausar}
                    className="border border-amber-400 text-amber-900 py-3 text-sm"
                  >
                    Pausar
                  </button>
                ) : t.estado === "PAUSADO" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={reanudar}
                    className="border border-emerald-500 text-emerald-900 py-3 text-sm"
                  >
                    Reanudar
                  </button>
                ) : (
                  <div className="border border-stone-200 py-3 text-sm text-center text-stone-500">
                    {t.estado}
                  </div>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={load}
                  className="border border-stone-300 py-3 text-sm"
                >
                  Actualizar
                </button>
              </div>
              <p className="text-xs text-stone-500">
                Pausar libera el cupo para mover gente a otro contenedor. Reanudar
                vuelve a consumir cupo.
              </p>
            </section>

            {["EN_CURSO", "REABIERTO"].includes(t.estado) && (
              <section className="bg-white border border-stone-200 p-4 space-y-3">
                <h2 className="font-semibold text-sm">Marcar terminado (auditoría)</h2>
                <p className="text-xs text-stone-500">
                  Requiere jornada cerrada y al menos una foto final. Pasa a POR_AUDITAR y
                  libera el cupo.
                </p>
                <textarea
                  className="w-full border border-stone-300 px-3 py-2 text-sm"
                  rows={2}
                  placeholder="Nota de cierre (opcional)"
                  value={cierreNota}
                  onChange={(e) => setCierreNota(e.target.value)}
                />
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  onChange={(e) => setCierreFiles(e.target.files)}
                  className="block w-full text-sm"
                />
                <button
                  type="button"
                  disabled={busy || !cierreFiles?.length}
                  onClick={solicitarCierre}
                  className="w-full bg-violet-800 text-white py-3 text-sm disabled:opacity-50"
                >
                  Solicitar cierre
                </button>
              </section>
            )}

            {t.estado === "POR_AUDITAR" && (
              <section className="bg-violet-50 border border-violet-200 p-4 text-sm text-violet-900">
                Trabajo en cola de auditoría. Producción revisará evidencias y cerrará o
                reabrirá.
              </section>
            )}

            {t.estado === "CERRADO" && (
              <section className="bg-stone-800 text-white p-4 text-sm">
                Trabajo cerrado por producción.
              </section>
            )}

            {(data.otrosTrabajos?.length ?? 0) > 0 && (
              <section className="bg-white border border-stone-200 p-4 space-y-2">
                <h2 className="font-semibold text-sm">Tus otros trabajos</h2>
                <ul className="text-sm divide-y divide-stone-100">
                  {data.otrosTrabajos!.map((o) => (
                    <li key={o.id} className="py-2 flex justify-between gap-2">
                      <a href={`/t/${o.qrToken}`} className="underline">
                        {o.nomenclatura}
                      </a>
                      <span className="text-xs text-stone-500">
                        {o.estado} · {o.personas} pers.
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
