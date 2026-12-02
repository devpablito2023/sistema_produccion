import { NextRequest, NextResponse } from "next/server";
import { requireViewer } from "@/lib/api";
import { getTrabajoKpis } from "@/lib/kpis";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireViewer();
  if ("error" in auth) return auth.error;

  const sp = req.nextUrl.searchParams;
  const cotizacion = sp.get("cotizacion")?.trim() || undefined;
  const encargadoId = sp.get("encargadoId")?.trim() || undefined;
  const estado = sp.get("estado")?.trim() || undefined;
  const desde = sp.get("desde")?.trim() || undefined; // fecha inspección YYYY-MM-DD
  const hasta = sp.get("hasta")?.trim() || undefined;
  const q = sp.get("q")?.trim() || undefined;

  const trabajos = await prisma.trabajo.findMany({
    where: {
      ...(cotizacion ? { proyecto: { cotizacion } } : {}),
      ...(encargadoId ? { encargadoId } : {}),
      ...(estado ? { estado: estado as never } : {}),
      ...(desde || hasta
        ? {
            fechaInspeccion: {
              ...(desde ? { gte: new Date(`${desde}T00:00:00.000Z`) } : {}),
              ...(hasta ? { lte: new Date(`${hasta}T00:00:00.000Z`) } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { nomenclatura: { contains: q, mode: "insensitive" } },
              { codContenedor: { contains: q, mode: "insensitive" } },
              { descripcion: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ estado: "asc" }, { fechaInspeccion: "asc" }, { nomenclatura: "asc" }],
    include: {
      proyecto: { include: { cliente: true } },
      encargado: { select: { id: true, nombre: true } },
    },
  });

  const rows = await Promise.all(
    trabajos.map(async (t) => {
      const kpis = await getTrabajoKpis(t.id);
      return {
        id: t.id,
        codContenedor: t.codContenedor,
        nomenclatura: t.nomenclatura,
        descripcion: t.descripcion,
        estado: t.estado,
        fechaInspeccion: t.fechaInspeccion,
        cotizacion: t.proyecto.cotizacion,
        cliente: t.proyecto.cliente.nombre,
        encargado: t.encargado,
        qrToken: t.qrToken,
        solicitadoCierreAt: t.solicitadoCierreAt,
        cerradoAt: t.cerradoAt,
        diasInvertidos: kpis.diasInvertidos,
        personaDias: kpis.personaDias,
      };
    }),
  );

  const porEstado: Record<string, number> = {};
  for (const r of rows) {
    porEstado[r.estado] = (porEstado[r.estado] ?? 0) + 1;
  }

  return NextResponse.json({
    count: rows.length,
    porEstado,
    filtros: { cotizacion, encargadoId, estado, desde, hasta, q },
    trabajos: rows,
  });
}
