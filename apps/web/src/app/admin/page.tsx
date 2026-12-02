"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Trabajo = {
  id: string;
  codContenedor: string;
  nomenclatura: string;
  descripcion: string;
  estado: string;
  fechaInspeccion: string | null;
  cotizacion: string;
  cliente: string;
  encargado: { id: string; nombre: string } | null;
};

type Encargado = {
  id: string;
  nombre: string;
  capacidad: number;
  disponibles: number;
};

export default function AdminTrabajosPage() {
  const [cotizacion, setCotizacion] = useState("");
  const [trabajos, setTrabajos] = useState<Trabajo[]>([]);
  const [encargados, setEncargados] = useState<Encargado[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [encargadoId, setEncargadoId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    cotizacion: "10020261361",
    codContenedor: "",
    nomenclatura: "",
    descripcion: "",
    fechaInspeccion: "2026-05-20",
  });

  const loadTrabajos = useCallback(async (cot: string) => {
    setError(null);
    const q = cot ? `?cotizacion=${encodeURIComponent(cot)}` : "";
    const res = await fetch(`/api/trabajos${q}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error al listar");
      return;
    }
    setTrabajos(data.trabajos);
    setSelected(new Set());
  }, []);

  const loadEncargados = useCallback(async () => {
    const res = await fetch("/api/encargados");
    const data = await res.json();
    if (res.ok) {
      setEncargados(data.encargados);
      setEncargadoId((prev) => prev || data.encargados[0]?.id || "");
    }
  }, []);

  useEffect(() => {
    void loadTrabajos(cotizacion);
  }, [cotizacion, loadTrabajos]);

  useEffect(() => {
    void loadEncargados();
  }, [loadEncargados]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === trabajos.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(trabajos.map((t) => t.id)));
    }
  }

  async function asignar() {
    setMsg(null);
    setError(null);
    if (selected.size === 0 || !encargadoId) {
      setError("Selecciona trabajos y un encargado");
      return;
    }
    const res = await fetch("/api/trabajos/asignar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trabajoIds: Array.from(selected),
        encargadoId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "No se pudo asignar");
      return;
    }
    setMsg(
      `Asignados ${data.asignados.length} trabajos a ${data.encargado.nombre}`,
    );
    await loadTrabajos(cotizacion);
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await fetch("/api/trabajos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "No se pudo crear");
      return;
    }
    setMsg(`Creado ${data.trabajo.nomenclatura}`);
    setForm((f) => ({ ...f, codContenedor: "", nomenclatura: "", descripcion: "" }));
    await loadTrabajos(cotizacion);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 justify-between">
        <div>
          <h1 className="text-xl font-semibold">Trabajos</h1>
          <p className="text-sm text-stone-500">
            Filtra, asigna a encargado e imprime QR
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          <label className="text-xs text-stone-500">
            Cotización
            <input
              className="block border border-stone-300 px-3 py-2 text-sm mt-1"
              value={cotizacion}
              onChange={(e) => setCotizacion(e.target.value)}
              placeholder="Todas"
              list="cots"
            />
            <datalist id="cots">
              <option value="10020261361" />
              <option value="10020261175" />
            </datalist>
          </label>
          <button
            className="border border-stone-300 px-3 py-2 text-sm"
            onClick={() => loadTrabajos(cotizacion)}
          >
            Actualizar
          </button>
        </div>
      </div>

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <section className="bg-white border border-stone-200 p-3 flex flex-wrap gap-3 items-end">
        <label className="text-xs text-stone-500">
          Asignar seleccionados a
          <select
            className="block border border-stone-300 px-3 py-2 text-sm mt-1 min-w-[220px]"
            value={encargadoId}
            onChange={(e) => setEncargadoId(e.target.value)}
          >
            {encargados.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre} (cap {e.capacidad}, libre {e.disponibles})
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={asignar}
          className="bg-stone-900 text-white px-4 py-2 text-sm"
          disabled={selected.size === 0}
        >
          Asignar ({selected.size})
        </button>
        <Link
          href={`/admin/etiquetas?ids=${Array.from(selected).join(",")}`}
          className={`border border-stone-300 px-4 py-2 text-sm ${
            selected.size === 0 ? "pointer-events-none opacity-40" : ""
          }`}
        >
          Imprimir QR ({selected.size})
        </Link>
      </section>

      <section className="bg-white border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left">
            <tr>
              <th className="px-3 py-2">
                <input
                  type="checkbox"
                  checked={trabajos.length > 0 && selected.size === trabajos.length}
                  onChange={toggleAll}
                />
              </th>
              <th className="px-3 py-2 font-medium">COD</th>
              <th className="px-3 py-2 font-medium">Nom.</th>
              <th className="px-3 py-2 font-medium">Cotización</th>
              <th className="px-3 py-2 font-medium">Descripción</th>
              <th className="px-3 py-2 font-medium">Estado</th>
              <th className="px-3 py-2 font-medium">Encargado</th>
              <th className="px-3 py-2 font-medium">QR</th>
            </tr>
          </thead>
          <tbody>
            {trabajos.map((t) => (
              <tr key={t.id} className="border-t border-stone-100">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selected.has(t.id)}
                    onChange={() => toggle(t.id)}
                  />
                </td>
                <td className="px-3 py-2 font-mono text-xs">{t.codContenedor}</td>
                <td className="px-3 py-2">{t.nomenclatura}</td>
                <td className="px-3 py-2">{t.cotizacion}</td>
                <td className="px-3 py-2 max-w-[220px] truncate" title={t.descripcion}>
                  {t.descripcion}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`text-xs px-2 py-0.5 ${
                      t.estado === "ASIGNADO"
                        ? "bg-sky-100 text-sky-900"
                        : t.estado === "PENDIENTE"
                          ? "bg-stone-100 text-stone-700"
                          : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {t.estado}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs">{t.encargado?.nombre ?? "—"}</td>
                <td className="px-3 py-2">
                  <Link
                    href={`/admin/etiquetas?ids=${t.id}`}
                    className="underline text-xs"
                  >
                    Etiqueta
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-stone-500 px-3 py-2 border-t border-stone-100">
          {trabajos.length} trabajos
        </p>
      </section>

      <section className="bg-white border border-stone-200 p-5 space-y-4">
        <h2 className="font-semibold">Crear trabajo</h2>
        <form onSubmit={onCreate} className="grid md:grid-cols-2 gap-3">
          <input
            className="border border-stone-300 px-3 py-2"
            placeholder="Cotización"
            value={form.cotizacion}
            onChange={(e) => setForm({ ...form, cotizacion: e.target.value })}
            required
          />
          <input
            className="border border-stone-300 px-3 py-2"
            placeholder="COD contenedor"
            value={form.codContenedor}
            onChange={(e) => setForm({ ...form, codContenedor: e.target.value })}
            required
          />
          <input
            className="border border-stone-300 px-3 py-2"
            placeholder="Nomenclatura"
            value={form.nomenclatura}
            onChange={(e) => setForm({ ...form, nomenclatura: e.target.value })}
            required
          />
          <input
            className="border border-stone-300 px-3 py-2"
            type="date"
            value={form.fechaInspeccion}
            onChange={(e) => setForm({ ...form, fechaInspeccion: e.target.value })}
          />
          <input
            className="border border-stone-300 px-3 py-2 md:col-span-2"
            placeholder="Descripción"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            required
          />
          <button type="submit" className="bg-stone-900 text-white px-4 py-2 text-sm md:col-span-2">
            Crear
          </button>
        </form>
      </section>
    </div>
  );
}
