import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireManager } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  trabajoIds: z.array(z.string()).min(1),
  encargadoId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const encargado = await prisma.encargado.findUnique({
    where: { id: parsed.data.encargadoId },
  });
  if (!encargado || !encargado.activo) {
    return NextResponse.json({ error: "Encargado inválido" }, { status: 400 });
  }

  const trabajos = await prisma.trabajo.findMany({
    where: { id: { in: parsed.data.trabajoIds } },
  });

  if (trabajos.length !== parsed.data.trabajoIds.length) {
    return NextResponse.json(
      { error: "Uno o más trabajos no existen" },
      { status: 404 },
    );
  }

  // PENDIENTE/ASIGNADO/EN_CURSO/PAUSADO/REABIERTO se pueden (re)asignar
  const bloqueados = trabajos.filter((t) =>
    ["CERRADO", "POR_AUDITAR"].includes(t.estado),
  );
  if (bloqueados.length > 0) {
    return NextResponse.json(
      {
        error: "Hay trabajos en estado no reasignable",
        ids: bloqueados.map((t) => t.id),
        estados: bloqueados.map((t) => t.estado),
      },
      { status: 409 },
    );
  }

  const result = await prisma.$transaction(
    trabajos.map((t) =>
      prisma.trabajo.update({
        where: { id: t.id },
        data: {
          encargadoId: encargado.id,
          asignadoPorId: auth.session.id,
          asignadoAt: new Date(),
          // Reasignación: EN_CURSO/PAUSADO/REABIERTO se conservan; resto → ASIGNADO
          estado:
            t.estado === "EN_CURSO" ||
            t.estado === "PAUSADO" ||
            t.estado === "REABIERTO"
              ? t.estado
              : "ASIGNADO",
        },
        select: {
          id: true,
          nomenclatura: true,
          codContenedor: true,
          estado: true,
          encargadoId: true,
        },
      }),
    ),
  );

  return NextResponse.json({
    ok: true,
    encargado: { id: encargado.id, nombre: encargado.nombre },
    asignados: result,
  });
}
