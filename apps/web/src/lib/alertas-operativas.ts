import { fechaEnTz } from "@/lib/jornada";
import { prisma } from "@/lib/prisma";

const HORAS_COLA_AUDIT = Number(process.env.ALERTA_HORAS_POR_AUDITAR ?? 24);

export type AlertaOperativa = {
  id: string;
  tipo: "JORNADA_SIN_CIERRE" | "ATRASO_INSPECCION" | "COLA_AUDITORIA";
  severidad: "MEDIA" | "ALTA";
  titulo: string;
  detalle: string;
  trabajoId: string;
  nomenclatura: string;
  cotizacion: string;
  createdAt: string;
};

export async function getAlertasOperativas() {
  const hoy = fechaEnTz();
  const hoyDate = new Date(`${hoy}T00:00:00.000Z`);
  const ahora = new Date();
  const [jornadasPendientes, atrasados, cola] = await Promise.all([
    prisma.jornada.findMany({
      where: {
        OR: [
          { cierrePendiente: true },
          {
            abiertaAt: { not: null },
            cerradaAt: null,
            fecha: { lt: hoyDate },
          },
        ],
      },
      include: {
        trabajo: {
          include: { proyecto: true },
        },
      },
      take: 50,
      orderBy: { fecha: "desc" },
    }),
    prisma.trabajo.findMany({
      where: {
        fechaInspeccion: { lt: hoyDate },
        estado: {
          notIn: ["CERRADO", "PENDIENTE"],
        },
      },
      include: { proyecto: true, encargado: { select: { nombre: true } } },
      take: 50,
      orderBy: { fechaInspeccion: "asc" },
    }),
    prisma.trabajo.findMany({
      where: { estado: "POR_AUDITAR" },
      include: { proyecto: true, encargado: { select: { nombre: true } } },
      take: 50,
      orderBy: { solicitadoCierreAt: "asc" },
    }),
  ]);

  const alertas: AlertaOperativa[] = [];

  for (const j of jornadasPendientes) {
    const fecha = j.fecha.toISOString().slice(0, 10);
    alertas.push({
      id: `jornada-${j.id}`,
      tipo: "JORNADA_SIN_CIERRE",
      severidad: "ALTA",
      titulo: `Jornada sin cierre · ${j.trabajo.nomenclatura}`,
      detalle: `Fecha ${fecha} · ${j.trabajo.codContenedor} · ${j.trabajo.proyecto.cotizacion}`,
      trabajoId: j.trabajoId,
      nomenclatura: j.trabajo.nomenclatura,
      cotizacion: j.trabajo.proyecto.cotizacion,
      createdAt: (j.abiertaAt ?? j.createdAt).toISOString(),
    });
  }

  for (const t of atrasados) {
    const fi = t.fechaInspeccion!.toISOString().slice(0, 10);
    alertas.push({
      id: `atraso-${t.id}`,
      tipo: "ATRASO_INSPECCION",
      severidad: "MEDIA",
      titulo: `Atraso vs inspección · ${t.nomenclatura}`,
      detalle: `Inspección ${fi} · estado ${t.estado} · ${t.encargado?.nombre ?? "sin encargado"}`,
      trabajoId: t.id,
      nomenclatura: t.nomenclatura,
      cotizacion: t.proyecto.cotizacion,
      createdAt: t.fechaInspeccion!.toISOString(),
    });
  }

  for (const t of cola) {
    const desde = t.solicitadoCierreAt;
    const horas = desde
      ? Math.round((ahora.getTime() - desde.getTime()) / 3600_000)
      : HORAS_COLA_AUDIT + 1;
    // Solo alerta formal si supera umbral; si no, igual se lista como MEDIA reciente
    const supera = horas >= HORAS_COLA_AUDIT;
    alertas.push({
      id: `audit-${t.id}`,
      tipo: "COLA_AUDITORIA",
      severidad: supera ? "ALTA" : "MEDIA",
      titulo: `Cola auditoría · ${t.nomenclatura}`,
      detalle: `${horas}h en POR_AUDITAR (umbral ${HORAS_COLA_AUDIT}h) · ${t.proyecto.cotizacion}`,
      trabajoId: t.id,
      nomenclatura: t.nomenclatura,
      cotizacion: t.proyecto.cotizacion,
      createdAt: (t.solicitadoCierreAt ?? t.updatedAt).toISOString(),
    });
  }

  const porTipo = {
    JORNADA_SIN_CIERRE: alertas.filter((a) => a.tipo === "JORNADA_SIN_CIERRE").length,
    ATRASO_INSPECCION: alertas.filter((a) => a.tipo === "ATRASO_INSPECCION").length,
    COLA_AUDITORIA: alertas.filter((a) => a.tipo === "COLA_AUDITORIA").length,
  };

  return {
    generatedAt: ahora.toISOString(),
    umbralHorasCola: HORAS_COLA_AUDIT,
    count: alertas.length,
    porTipo,
    alertas,
  };
}
