import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-stone-100 flex items-center justify-center p-8">
      <div className="max-w-lg space-y-4">
        <p className="text-xs uppercase tracking-widest text-stone-500">Sistema</p>
        <h1 className="text-3xl font-semibold text-stone-900">
          Control de Producción / Fabricación
        </h1>
        <p className="text-stone-600">
          Sprint 0: modelo de datos, seed Olsen/Driscolls, auth admin y API de trabajos.
        </p>
        <div className="flex gap-3 pt-2">
          <Link
            href="/login"
            className="bg-stone-900 text-white px-4 py-2 text-sm"
          >
            Entrar al admin
          </Link>
          <Link
            href="/admin"
            className="border border-stone-300 px-4 py-2 text-sm text-stone-800"
          >
            Panel
          </Link>
        </div>
      </div>
    </main>
  );
}
