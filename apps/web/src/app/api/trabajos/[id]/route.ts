import { NextResponse } from "next/server";
import { requireViewer } from "@/lib/api";
import { getTrabajoKpis } from "@/lib/kpis";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const auth = await requireViewer();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const trabajo = await prisma.trabajo.findUnique({
    where: { id },
    include: {
      proyecto: { include: { cliente: true, planos: { orderBy: { createdAt: "desc" } } } },
      encargado: { select: { id: true, nombre: true } },
      asignadoPor: { select: { id: true, nombre: true } },
      auditadoPor: { select: { id: true, nombre: true } },
      evidencias: {
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          tipo: true,
          url: true,
          nota: true,
          severidad: true,
          autorRol: true,
          createdAt: true,
        },
      },
    },
  });

  if (!trabajo) {
    return NextResponse.json({ error: "Trabajo no encontrado" }, { status: 404 });
  }

  const kpis = await getTrabajoKpis(trabajo.id);
  const planoVigente = trabajo.proyecto.planos.find((p) => p.vigente) ?? null;

  return NextResponse.json({
    trabajo: {
      id: trabajo.id,
      codContenedor: trabajo.codContenedor,
      nomenclatura: trabajo.nomenclatura,
      descripcion: trabajo.descripcion,
      estado: trabajo.estado,
      fechaInspeccion: trabajo.fechaInspeccion,
      qrToken: trabajo.qrToken,
      cotizacion: trabajo.proyecto.cotizacion,
      cliente: trabajo.proyecto.cliente.nombre,
      encargado: trabajo.encargado,
      asignadoPor: trabajo.asignadoPor,
      auditadoPor: trabajo.auditadoPor,
      solicitadoCierreAt: trabajo.solicitadoCierreAt,
      cerradoAt: trabajo.cerradoAt,
      reabiertoAt: trabajo.reabiertoAt,
      motivoReapertura: trabajo.motivoReapertura,
      planoVigente: planoVigente
        ? {
            id: planoVigente.id,
            version: planoVigente.version,
            url: planoVigente.url,
            nombreArchivo: planoVigente.nombreArchivo,
          }
        : null,
    },
    kpis,
    timeline: trabajo.evidencias,
  });
}
