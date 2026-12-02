import { prisma } from "@/lib/prisma";

/** Días con jornada abierta y persona-días (suma personasCount). */
export async function getTrabajoKpis(trabajoId: string) {
  const jornadas = await prisma.jornada.findMany({
    where: { trabajoId, abiertaAt: { not: null } },
    select: {
      fecha: true,
      personasCount: true,
      abiertaAt: true,
      cerradaAt: true,
      cierrePendiente: true,
    },
    orderBy: { fecha: "asc" },
  });

  const diasInvertidos = jornadas.length;
  const personaDias = jornadas.reduce((acc, j) => acc + (j.personasCount || 0), 0);

  return {
    diasInvertidos,
    personaDias,
    jornadas: jornadas.map((j) => ({
      fecha: j.fecha.toISOString().slice(0, 10),
      personasCount: j.personasCount,
      abiertaAt: j.abiertaAt,
      cerradaAt: j.cerradaAt,
      cierrePendiente: j.cierrePendiente,
    })),
  };
}
