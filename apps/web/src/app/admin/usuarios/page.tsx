"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Usuario = {
  id: string;
  email: string;
  nombre: string;
  rol: string;
  activo: boolean;
};

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    email: "",
    nombre: "",
    password: "admin123",
    rol: "ENCARGADO_PRODUCCION",
  });

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/usuarios");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Sin permiso (solo SUPERADMIN)");
      return;
    }
    setUsuarios(data.usuarios);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await fetch("/api/admin/usuarios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Error al crear");
      return;
    }
    setMsg(`Creado ${data.usuario.email}`);
    setForm((f) => ({ ...f, email: "", nombre: "" }));
    await load();
  }

  async function toggleActivo(u: Usuario) {
    setError(null);
    const res = await fetch(`/api/admin/usuarios/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activo: !u.activo }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "No se pudo actualizar");
      return;
    }
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Usuarios</h1>
        <p className="text-sm text-stone-500">SUPERADMIN · roles oficina</p>
      </div>

      {(error || msg) && (
        <p className={`text-sm ${error ? "text-red-700" : "text-emerald-700"}`}>
          {error ?? msg}
        </p>
      )}

      <form
        onSubmit={crear}
        className="bg-white border border-stone-200 p-4 grid md:grid-cols-2 gap-3"
      >
        <h2 className="md:col-span-2 text-sm font-semibold">Nuevo usuario</h2>
        <input
          className="border border-stone-300 px-3 py-2 text-sm"
          placeholder="Email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          className="border border-stone-300 px-3 py-2 text-sm"
          placeholder="Nombre"
          required
          value={form.nombre}
          onChange={(e) => setForm({ ...form, nombre: e.target.value })}
        />
        <input
          className="border border-stone-300 px-3 py-2 text-sm"
          placeholder="Password"
          type="password"
          required
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <select
          className="border border-stone-300 px-3 py-2 text-sm"
          value={form.rol}
          onChange={(e) => setForm({ ...form, rol: e.target.value })}
        >
          <option value="ENCARGADO_PRODUCCION">ENCARGADO_PRODUCCION</option>
          <option value="GERENCIA">GERENCIA</option>
          <option value="SUPERADMIN">SUPERADMIN</option>
        </select>
        <button type="submit" className="md:col-span-2 bg-stone-900 text-white py-2 text-sm">
          Crear
        </button>
      </form>

      <div className="bg-white border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-xs text-stone-500 text-left">
            <tr>
              <th className="px-3 py-2">Usuario</th>
              <th className="px-3 py-2">Rol</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td className="px-3 py-2">
                  <p className="font-medium">{u.nombre}</p>
                  <p className="text-xs text-stone-500">{u.email}</p>
                </td>
                <td className="px-3 py-2 text-xs">{u.rol}</td>
                <td className="px-3 py-2 text-xs">{u.activo ? "Activo" : "Inactivo"}</td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    className="underline text-xs"
                    onClick={() => toggleActivo(u)}
                  >
                    {u.activo ? "Desactivar" : "Activar"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
