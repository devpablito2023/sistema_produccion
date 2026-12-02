import { NextResponse } from "next/server";
import { getCampoSession } from "@/lib/campo-auth";
import { prisma } from "@/lib/prisma";

export async function requireCampoTrabajo(token: string) {
  const session = await getCampoSession();
  if (!session || session.qrToken !== token) {
    return {
      error: NextResponse.json({ error: "Sesión de campo requerida" }, { status: 401 }),
    };
  }
  const trabajo = await prisma.trabajo.findUnique({
    where: { qrToken: token },
    include: { encargado: true },
  });
  if (!trabajo) {
    return { error: NextResponse.json({ error: "Trabajo no encontrado" }, { status: 404 }) };
  }
  if (trabajo.encargadoId !== session.encargadoId) {
    return {
      error: NextResponse.json({ error: "No eres el encargado de este trabajo" }, { status: 403 }),
    };
  }
  return { session, trabajo };
}

export async function getJornadaContext(trabajoId: string, fecha: string) {
  const fechaDate = new Date(`${fecha}T00:00:00.000Z`);

  // Marca cierres omitidos de días anteriores
  await prisma.jornada.updateMany({
    where: {
      trabajoId,
      fecha: { lt: fechaDate },
      abiertaAt: { not: null },
      cerradaAt: null,
      cierrePendiente: false,
    },
    data: { cierrePendiente: true },
  });

  const hoy = await prisma.jornada.findUnique({
    where: {
      trabajoId_fecha: { trabajoId, fecha: fechaDate },
    },
    include: {
      evidencias: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          tipo: true,
          url: true,
          nota: true,
          createdAt: true,
        },
      },
    },
  });

  const pendientes = await prisma.jornada.findMany({
    where: {
      trabajoId,
      OR: [
        { cierrePendiente: true },
        { abiertaAt: { not: null }, cerradaAt: null },
      ],
      fecha: { lt: fechaDate },
    },
    orderBy: { fecha: "desc" },
    take: 5,
  });

  const cierreAnteriorPendiente = pendientes.length > 0;
  const jornadaAbiertaHoy = !!(hoy?.abiertaAt && !hoy?.cerradaAt);
  const jornadaCerradaHoy = !!(hoy?.abiertaAt && hoy?.cerradaAt);

  return {
    hoy,
    pendientes,
    cierreAnteriorPendiente,
    jornadaAbiertaHoy,
    jornadaCerradaHoy,
    /** Bloquea otras acciones hasta abrir jornada con foto de arranque */
    bloqueaHastaAbrir:
      cierreAnteriorPendiente && !jornadaAbiertaHoy && !jornadaCerradaHoy,
  };
}
