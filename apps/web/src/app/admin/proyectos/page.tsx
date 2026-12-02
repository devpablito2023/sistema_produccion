"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Proyecto = {
  id: string;
  cotizacion: string;
  descripcion: string;
  cliente: string;
  trabajosCount: number;
  planosCount: number;
};

export default function ProyectosPage() {
  const [items, setItems] = useState<Proyecto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    cotizacion: "",
    clienteNombre: "",
    descripcion: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/proyectos");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error");
      return;
    }
    setItems(data.proyectos);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    const res = await fetch("/api/proyectos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "No se pudo crear");
      return;
    }
    setMsg(`Proyecto ${data.proyecto.cotizacion} creado`);
    setForm({ cotizacion: "", clienteNombre: "", descripcion: "" });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Proyectos / Cotizaciones</h1>
        <p className="text-sm text-stone-500">Alta manual de proyecto ligado a cliente</p>
      </div>

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <section className="bg-white border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Cotización</th>
              <th className="px-3 py-2 font-medium">Cliente</th>
              <th className="px-3 py-2 font-medium">Descripción</th>
              <th className="px-3 py-2 font-medium">Trabajos</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id} className="border-t border-stone-100">
                <td className="px-3 py-2 font-mono text-xs">{p.cotizacion}</td>
                <td className="px-3 py-2">{p.cliente}</td>
                <td className="px-3 py-2 max-w-sm truncate" title={p.descripcion}>
                  {p.descripcion}
                </td>
                <td className="px-3 py-2">{p.trabajosCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="bg-white border border-stone-200 p-5 space-y-3 max-w-xl">
        <h2 className="font-semibold">Nuevo proyecto</h2>
        <form onSubmit={onCreate} className="space-y-3">
          <input
            className="w-full border border-stone-300 px-3 py-2 text-sm"
            placeholder="N° cotización"
            value={form.cotizacion}
            onChange={(e) => setForm({ ...form, cotizacion: e.target.value })}
            required
          />
          <input
            className="w-full border border-stone-300 px-3 py-2 text-sm"
            placeholder="Cliente"
            value={form.clienteNombre}
            onChange={(e) => setForm({ ...form, clienteNombre: e.target.value })}
            required
          />
          <textarea
            className="w-full border border-stone-300 px-3 py-2 text-sm h-24"
            placeholder="Descripción"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            required
          />
          <button type="submit" className="bg-stone-900 text-white px-4 py-2 text-sm">
            Crear proyecto
          </button>
        </form>
      </section>
    </div>
  );
}
