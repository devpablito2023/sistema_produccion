"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Colaborador = { id: string; nombre: string; activo: boolean };
type Encargado = {
  id: string;
  nombre: string;
  activo: boolean;
  cuentaEnCapacidad: boolean;
  empresa: { id: string; nombre: string } | null;
  colaboradores: Colaborador[];
  trabajosActivos: number;
  capacidad: number;
  ocupados: number;
  disponibles: number;
};

export default function EncargadosPage() {
  const [items, setItems] = useState<Encargado[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    nombre: "",
    pin: "1234",
    empresaNombre: "",
    colaboradores: "Colaborador 1\nColaborador 2\nColaborador 3",
  });
  const [nuevoColab, setNuevoColab] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/encargados");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    setItems(data.encargados);
    if (!selectedId && data.encargados[0]) {
      setSelectedId(data.encargados[0].id);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = items.find((e) => e.id === selectedId) ?? null;

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    const colaboradores = form.colaboradores
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch("/api/encargados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: form.nombre,
        pin: form.pin,
        empresaNombre: form.empresaNombre || null,
        colaboradores,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "No se pudo crear");
      return;
    }
    setMsg(`Creado ${data.encargado.nombre}`);
    setForm({
      nombre: "",
      pin: "1234",
      empresaNombre: "",
      colaboradores: "",
    });
    await load();
    setSelectedId(data.encargado.id);
  }

  async function addColaborador() {
    if (!selectedId || !nuevoColab.trim()) return;
    setError(null);
    const res = await fetch(`/api/encargados/${selectedId}/colaboradores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: nuevoColab }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    setNuevoColab("");
    setMsg("Colaborador agregado");
    await load();
  }

  async function toggleColab(colaboradorId: string, activo: boolean) {
    if (!selectedId) return;
    await fetch(`/api/encargados/${selectedId}/colaboradores`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ colaboradorId, activo: !activo }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Encargados y capacidad</h1>
        <p className="text-sm text-stone-500">
          Capacidad = colaboradores activos + encargado (si cuenta)
        </p>
      </div>

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white border border-stone-200 divide-y divide-stone-100">
          {items.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => setSelectedId(e.id)}
              className={`w-full text-left px-4 py-3 ${
                selectedId === e.id ? "bg-stone-100" : "hover:bg-stone-50"
              }`}
            >
              <div className="flex justify-between gap-2">
                <div>
                  <p className="font-medium">{e.nombre}</p>
                  <p className="text-xs text-stone-500">
                    {e.empresa?.nombre ?? "Sin empresa"} · {e.colaboradores.length}{" "}
                    colabs
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p>
                    Capacidad <strong>{e.capacidad}</strong>
                  </p>
                  <p className="text-stone-500">
                    Libre {e.disponibles} · Trabajos {e.trabajosActivos}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </section>

        <div className="space-y-6">
          {selected && (
            <section className="bg-white border border-stone-200 p-4 space-y-3">
              <h2 className="font-semibold">{selected.nombre}</h2>
              <p className="text-sm text-stone-600">
                Capacidad {selected.capacidad} · Ocupados {selected.ocupados} ·
                Disponibles {selected.disponibles}
              </p>
              <ul className="text-sm space-y-1">
                {selected.colaboradores.map((c) => (
                  <li key={c.id} className="flex justify-between gap-2">
                    <span className={c.activo ? "" : "line-through text-stone-400"}>
                      {c.nombre}
                    </span>
                    <button
                      type="button"
                      className="underline text-xs"
                      onClick={() => toggleColab(c.id, c.activo)}
                    >
                      {c.activo ? "Desactivar" : "Activar"}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  className="border border-stone-300 px-3 py-2 text-sm flex-1"
                  placeholder="Nuevo colaborador"
                  value={nuevoColab}
                  onChange={(e) => setNuevoColab(e.target.value)}
                />
                <button
                  type="button"
                  onClick={addColaborador}
                  className="bg-stone-900 text-white px-3 py-2 text-sm"
                >
                  Agregar
                </button>
              </div>
            </section>
          )}

          <section className="bg-white border border-stone-200 p-4 space-y-3">
            <h2 className="font-semibold">Nuevo encargado</h2>
            <form onSubmit={onCreate} className="space-y-3">
              <input
                className="w-full border border-stone-300 px-3 py-2 text-sm"
                placeholder="Nombre"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                required
              />
              <input
                className="w-full border border-stone-300 px-3 py-2 text-sm"
                placeholder="Empresa (opcional)"
                value={form.empresaNombre}
                onChange={(e) => setForm({ ...form, empresaNombre: e.target.value })}
              />
              <input
                className="w-full border border-stone-300 px-3 py-2 text-sm"
                placeholder="PIN campo (4-6)"
                value={form.pin}
                onChange={(e) => setForm({ ...form, pin: e.target.value })}
                required
                minLength={4}
                maxLength={6}
              />
              <textarea
                className="w-full border border-stone-300 px-3 py-2 text-sm h-28"
                placeholder="Colaboradores (uno por línea)"
                value={form.colaboradores}
                onChange={(e) => setForm({ ...form, colaboradores: e.target.value })}
              />
              <button type="submit" className="bg-stone-900 text-white px-4 py-2 text-sm">
                Crear encargado
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
