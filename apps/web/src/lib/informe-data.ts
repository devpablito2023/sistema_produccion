import { getTrabajoKpis } from "@/lib/kpis";
import { prisma } from "@/lib/prisma";

export async function getInformeTrabajo(trabajoId: string) {
  const trabajo = await prisma.trabajo.findUnique({
    where: { id: trabajoId },
    include: {
      proyecto: {
        include: {
          cliente: true,
          planos: { orderBy: { createdAt: "asc" } },
        },
      },
      encargado: { select: { id: true, nombre: true } },
      asignadoPor: { select: { nombre: true } },
      auditadoPor: { select: { nombre: true } },
      evidencias: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          tipo: true,
          url: true,
          nota: true,
          severidad: true,
          autorRol: true,
          createdAt: true,
          hash: true,
        },
      },
      jornadas: {
        orderBy: { fecha: "asc" },
        select: {
          fecha: true,
          personasCount: true,
          abiertaAt: true,
          cerradaAt: true,
          cierrePendiente: true,
        },
      },
    },
  });

  if (!trabajo) return null;

  const kpis = await getTrabajoKpis(trabajo.id);
  const incidentes = trabajo.evidencias.filter((e) => e.tipo === "INCIDENTE");
  const inspecciones = trabajo.evidencias.filter((e) => e.tipo === "INSPECCION");
  const auditorias = trabajo.evidencias.filter((e) => e.tipo === "AUDITORIA");

  return {
    trabajo: {
      id: trabajo.id,
      codContenedor: trabajo.codContenedor,
      nomenclatura: trabajo.nomenclatura,
      descripcion: trabajo.descripcion,
      estado: trabajo.estado,
      fechaInspeccion: trabajo.fechaInspeccion,
      cotizacion: trabajo.proyecto.cotizacion,
      cliente: trabajo.proyecto.cliente.nombre,
      proyectoDescripcion: trabajo.proyecto.descripcion,
      encargado: trabajo.encargado,
      asignadoPor: trabajo.asignadoPor?.nombre ?? null,
      auditadoPor: trabajo.auditadoPor?.nombre ?? null,
      solicitadoCierreAt: trabajo.solicitadoCierreAt,
      cerradoAt: trabajo.cerradoAt,
      reabiertoAt: trabajo.reabiertoAt,
      motivoReapertura: trabajo.motivoReapertura,
    },
    kpis,
    jornadas: trabajo.jornadas.map((j) => ({
      fecha: j.fecha.toISOString().slice(0, 10),
      personasCount: j.personasCount,
      abiertaAt: j.abiertaAt,
      cerradaAt: j.cerradaAt,
      cierrePendiente: j.cierrePendiente,
    })),
    planos: trabajo.proyecto.planos.map((p) => ({
      version: p.version,
      vigente: p.vigente,
      nombreArchivo: p.nombreArchivo,
      createdAt: p.createdAt,
      notas: p.notas,
    })),
    timeline: trabajo.evidencias,
    resumen: {
      incidentes: incidentes.length,
      inspecciones: inspecciones.length,
      auditorias: auditorias.length,
      evidencias: trabajo.evidencias.length,
    },
  };
}
