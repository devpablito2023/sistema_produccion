import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** Board TV público de lectura (sin mutaciones). Auth opcional vía query secret. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = process.env.TV_BOARD_SECRET;
  if (secret && url.searchParams.get("key") !== secret) {
    // Si hay secret configurado, exigir key; en dev sin secret → abierto
    return NextResponse.json({ error: "TV key requerida" }, { status: 401 });
  }

  const trabajos = await prisma.trabajo.findMany({
    orderBy: [{ estado: "asc" }, { nomenclatura: "asc" }],
    include: {
      proyecto: { include: { cliente: true } },
      encargado: { select: { nombre: true } },
    },
  });

  const columnas = [
    "PENDIENTE",
    "ASIGNADO",
    "EN_CURSO",
    "PAUSADO",
    "POR_AUDITAR",
    "REABIERTO",
    "CERRADO",
  ] as const;

  const board = Object.fromEntries(
    columnas.map((c) => [
      c,
      trabajos
        .filter((t) => t.estado === c)
        .map((t) => ({
          id: t.id,
          nomenclatura: t.nomenclatura,
          codContenedor: t.codContenedor,
          cotizacion: t.proyecto.cotizacion,
          cliente: t.proyecto.cliente.nombre,
          encargado: t.encargado?.nombre ?? null,
          fechaInspeccion: t.fechaInspeccion,
        })),
    ]),
  );

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    total: trabajos.length,
    board,
    columnas,
  });
}
