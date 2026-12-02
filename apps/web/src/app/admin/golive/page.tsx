"use client";

import { useEffect, useState } from "react";

const CHECKS = [
  {
    id: "seed",
    label: "Usuarios seed (SA / EP / GE) y encargado Luis Pablo con PIN",
  },
  { id: "postgres", label: "Postgres levantado y migraciones aplicadas" },
  { id: "uploads", label: "Carpeta uploads escribible + integridad storage OK" },
  { id: "auth", label: "Login admin y PIN campo rate-limit activos" },
  { id: "qr", label: "QR traveler + rotación/reimpresión COPIA probados" },
  { id: "jornada", label: "Jornada 06–22 + foto arranque si omisión" },
  { id: "capacidad", label: "Motor capacidad bloquea sobreasignación" },
  { id: "auditoria", label: "Flujo POR_AUDITAR → CERRADO / REABIERTO" },
  { id: "pdf", label: "Informe PDF trazabilidad descargable" },
  { id: "gerencia", label: "Panel gerencia solo lectura" },
  { id: "offline", label: "Cola offline campo + SW registrados" },
  { id: "backup", label: "Export backup JSON + dry-run restore" },
  { id: "tv", label: "TV board /tv visible en planta" },
  { id: "uat", label: "UAT con 1 encargado real + EP (checklist firmado)" },
];

const KEY = "sp_golive_checks";

export default function GolivePage() {
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setDone(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  function toggle(id: string) {
    setDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }

  const total = CHECKS.length;
  const ok = CHECKS.filter((c) => done[c.id]).length;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold">Go-live checklist</h1>
        <p className="text-sm text-stone-500">
          Sprint 8 · {ok}/{total} listos · se guarda en este navegador
        </p>
      </div>

      <div className="h-2 bg-stone-200">
        <div
          className="h-2 bg-emerald-700 transition-all"
          style={{ width: `${(ok / total) * 100}%` }}
        />
      </div>

      <ul className="bg-white border border-stone-200 divide-y divide-stone-100">
        {CHECKS.map((c) => (
          <li key={c.id}>
            <label className="flex items-start gap-3 p-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4"
                checked={!!done[c.id]}
                onChange={() => toggle(c.id)}
              />
              <span className={done[c.id] ? "text-stone-400 line-through" : ""}>
                {c.label}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <p className="text-xs text-stone-500">
        Credenciales tipicas: <code>superadmin@sp.local</code> /{" "}
        <code>produccion@sp.local</code> / <code>gerencia@sp.local</code> →{" "}
        <code>admin123</code> · PIN campo <code>1234</code>
      </p>
    </div>
  );
}
