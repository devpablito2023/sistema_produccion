"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";

const LINKS_EP = [
  { href: "/admin", label: "Trabajos" },
  { href: "/admin/wip", label: "WIP" },
  { href: "/admin/gerencia", label: "Gerencia" },
  { href: "/admin/encargados", label: "Encargados" },
  { href: "/admin/proyectos", label: "Proyectos" },
  { href: "/admin/planos", label: "Planos" },
  { href: "/admin/alertas", label: "Alertas" },
  { href: "/admin/import", label: "Import CSV" },
];

const LINKS_SA = [
  ...LINKS_EP,
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/sistema", label: "Sistema" },
  { href: "/admin/golive", label: "Go-live" },
];

const LINKS_GE = [
  { href: "/admin/gerencia", label: "Gerencia" },
  { href: "/admin/wip", label: "WIP" },
  { href: "/admin/alertas", label: "Alertas" },
];

type User = { nombre: string; rol: string; email: string };

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setUser(data.user);
      if (data.user.rol === "GERENCIA" && pathname === "/admin") {
        router.replace("/admin/gerencia");
      }
    })();
  }, [router, pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-stone-100 p-8 text-stone-600">Cargando…</main>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4 justify-between">
          <div className="flex items-center gap-6">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-stone-500">
                Control Producción
              </p>
              <p className="font-semibold text-sm">Panel admin</p>
            </div>
            <nav className="flex flex-wrap gap-1">
              {(user.rol === "GERENCIA"
                ? LINKS_GE
                : user.rol === "SUPERADMIN"
                  ? LINKS_SA
                  : LINKS_EP
              ).map((l) => {
                const active =
                  l.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(l.href);
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={`px-3 py-1.5 text-sm ${
                      active
                        ? "bg-stone-900 text-white"
                        : "text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="text-right text-xs">
            <p className="font-medium text-sm">{user.nombre}</p>
            <p className="text-stone-500">{user.rol}</p>
            <button onClick={logout} className="underline text-stone-700 mt-0.5">
              Salir
            </button>
          </div>
        </div>
      </header>
      <div className="max-w-6xl mx-auto p-4 md:p-6">{children}</div>
    </div>
  );
}
