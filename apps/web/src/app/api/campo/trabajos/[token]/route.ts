import { NextRequest, NextResponse } from "next/server";
import { getCampoSession } from "@/lib/campo-auth";
import { getJornadaContext } from "@/lib/campo-gate";
import { getCapacidadEncargado } from "@/lib/capacidad";
import { fechaEnTz, jornadaConfig } from "@/lib/jornada";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;

  const trabajo = await prisma.trabajo.findUnique({
    where: { qrToken: token },
    include: {
      proyecto: { include: { cliente: true } },
      encargado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
          cuentaEnCapacidad: true,
        },
      },
      asignaciones: {
        where: { activo: true },
        include: {
          colaborador: { select: { id: true, nombre: true } },
        },
      },
    },
  });

  if (!trabajo) {
    return NextResponse.json({ error: "Trabajo no encontrado" }, { status: 404 });
  }

  const session = await getCampoSession();
  const autenticado =
    !!session &&
    session.qrToken === token &&
    session.trabajoId === trabajo.id &&
    session.encargadoId === trabajo.encargadoId;

  const base = {
    id: trabajo.id,
    qrToken: trabajo.qrToken,
    codContenedor: trabajo.codContenedor,
    nomenclatura: trabajo.nomenclatura,
    descripcion: trabajo.descripcion,
    estado: trabajo.estado,
    fechaInspeccion: trabajo.fechaInspeccion,
    cotizacion: trabajo.proyecto.cotizacion,
    cliente: trabajo.proyecto.cliente.nombre,
    encargado: trabajo.encargado
      ? { id: trabajo.encargado.id, nombre: trabajo.encargado.nombre }
      : null,
    autenticado,
  };

  if (!autenticado) {
    return NextResponse.json({
      trabajo: base,
      requierePin: !!trabajo.encargadoId,
    });
  }

  const capacidad = await getCapacidadEncargado(trabajo.encargadoId!);
  const colaboradores = await prisma.colaborador.findMany({
    where: { encargadoId: trabajo.encargadoId!, activo: true },
    orderBy: { nombre: "asc" },
  });

  const personalActivo = trabajo.asignaciones.map((a) => ({
    asignacionId: a.id,
    esEncargado: a.esEncargado,
    colaboradorId: a.colaboradorId,
    nombre: a.esEncargado
      ? trabajo.encargado!.nombre
      : (a.colaborador?.nombre ?? "—"),
  }));

  const otrosTrabajos = await prisma.trabajo.findMany({
    where: {
      encargadoId: trabajo.encargadoId!,
      id: { not: trabajo.id },
      estado: { in: ["ASIGNADO", "EN_CURSO", "REABIERTO", "PAUSADO"] },
    },
    select: {
      id: true,
      nomenclatura: true,
      codContenedor: true,
      estado: true,
      qrToken: true,
      asignaciones: {
        where: { activo: true },
        select: { id: true },
      },
    },
    orderBy: { nomenclatura: "asc" },
  });

  const fecha = fechaEnTz();
  const jornadaCtx = await getJornadaContext(trabajo.id, fecha);
  const timeline = await prisma.evidencia.findMany({
    where: { trabajoId: trabajo.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      tipo: true,
      url: true,
      nota: true,
      severidad: true,
      createdAt: true,
      autorRol: true,
    },
  });

  const planoVigente = await prisma.plano.findFirst({
    where: { proyectoId: trabajo.proyectoId, vigente: true },
    select: {
      id: true,
      version: true,
      nombreArchivo: true,
      url: true,
      notas: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    trabajo: base,
    session: {
      encargadoId: session!.encargadoId,
      encargadoNombre: session!.encargadoNombre,
    },
    personalActivo,
    colaboradores,
    capacidad,
    otrosTrabajos: otrosTrabajos.map((t) => ({
      id: t.id,
      nomenclatura: t.nomenclatura,
      codContenedor: t.codContenedor,
      estado: t.estado,
      qrToken: t.qrToken,
      personas: t.asignaciones.length,
    })),
    planoVigente,
    jornada: {
      fecha,
      config: jornadaConfig(),
      abiertaHoy: jornadaCtx.jornadaAbiertaHoy,
      cerradaHoy: jornadaCtx.jornadaCerradaHoy,
      cierreAnteriorPendiente: jornadaCtx.cierreAnteriorPendiente,
      bloqueaHastaAbrir: jornadaCtx.bloqueaHastaAbrir,
      hoy: jornadaCtx.hoy
        ? {
            id: jornadaCtx.hoy.id,
            abiertaAt: jornadaCtx.hoy.abiertaAt,
            cerradaAt: jornadaCtx.hoy.cerradaAt,
            personasCount: jornadaCtx.hoy.personasCount,
          }
        : null,
    },
    timeline,
  });
}
