import { prisma } from "@/lib/prisma";

export const ESTADOS_OCUPAN_CUPO = ["ASIGNADO", "EN_CURSO", "REABIERTO"] as const;

export type OcupacionTrabajo = {
  trabajoId: string;
  nomenclatura: string;
  codContenedor: string;
  estado: string;
  personas: number;
  detalle: string[];
};

export async function getCapacidadEncargado(encargadoId: string) {
  const encargado = await prisma.encargado.findUnique({
    where: { id: encargadoId },
    include: {
      colaboradores: { where: { activo: true }, orderBy: { nombre: "asc" } },
      _count: {
        select: {
          trabajos: {
            where: { estado: { in: [...ESTADOS_OCUPAN_CUPO] } },
          },
        },
      },
    },
  });

  if (!encargado) return null;

  const colaboradoresActivos = encargado.colaboradores.length;
  const capacidad =
    colaboradoresActivos + (encargado.cuentaEnCapacidad ? 1 : 0);

  const asignaciones = await prisma.asignacionPersonal.findMany({
    where: {
      encargadoId,
      activo: true,
      trabajo: { estado: { in: [...ESTADOS_OCUPAN_CUPO] } },
    },
    include: {
      trabajo: {
        select: {
          id: true,
          nomenclatura: true,
          codContenedor: true,
          estado: true,
        },
      },
      colaborador: { select: { id: true, nombre: true } },
    },
  });

  const byTrabajo = new Map<string, OcupacionTrabajo>();
  for (const a of asignaciones) {
    const key = a.trabajoId;
    const current = byTrabajo.get(key) ?? {
      trabajoId: a.trabajo.id,
      nomenclatura: a.trabajo.nomenclatura,
      codContenedor: a.trabajo.codContenedor,
      estado: a.trabajo.estado,
      personas: 0,
      detalle: [],
    };
    current.personas += 1;
    current.detalle.push(
      a.esEncargado ? encargado.nombre : (a.colaborador?.nombre ?? "Colaborador"),
    );
    byTrabajo.set(key, current);
  }

  const ocupacionPorTrabajo = Array.from(byTrabajo.values()).sort((a, b) =>
    a.nomenclatura.localeCompare(b.nomenclatura),
  );
  const ocupados = asignaciones.length;

  return {
    encargadoId,
    nombre: encargado.nombre,
    activo: encargado.activo,
    cuentaEnCapacidad: encargado.cuentaEnCapacidad,
    colaboradoresActivos,
    colaboradores: encargado.colaboradores.map((c) => ({
      id: c.id,
      nombre: c.nombre,
    })),
    capacidad,
    ocupados,
    disponibles: Math.max(0, capacidad - ocupados),
    trabajosAsignadosActivos: encargado._count.trabajos,
    ocupacionPorTrabajo,
    resumenOcupacion:
      ocupacionPorTrabajo.length === 0
        ? "Sin personal asignado en trabajos activos"
        : ocupacionPorTrabajo
            .map((o) => `${o.personas} en ${o.nomenclatura}`)
            .join(", "),
  };
}

/** Valida si se puede dejar `nuevoCount` personas en `trabajoId` */
export async function puedeAsignarATrabajo(
  encargadoId: string,
  trabajoId: string,
  nuevoCount: number,
) {
  const cap = await getCapacidadEncargado(encargadoId);
  if (!cap) {
    return { ok: false as const, error: "Encargado no encontrado", capacidad: null };
  }

  const enEste =
    cap.ocupacionPorTrabajo.find((o) => o.trabajoId === trabajoId)?.personas ?? 0;
  const otros = cap.ocupados - enEste;
  const totalSiAplica = otros + nuevoCount;

  if (totalSiAplica > cap.capacidad) {
    return {
      ok: false as const,
      error: `Capacidad insuficiente. Cupo ${cap.capacidad}; quedarían ${totalSiAplica}. Ahora: ${cap.resumenOcupacion}`,
      capacidad: cap,
      enEste,
      otros,
      nuevoCount,
    };
  }

  return { ok: true as const, capacidad: cap, enEste, otros, nuevoCount };
}
