import { NextResponse } from "next/server";
import { getCampoSession } from "@/lib/campo-auth";
import { getCapacidadEncargado, puedeAsignarATrabajo } from "@/lib/capacidad";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ token: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const session = await getCampoSession();
  if (!session || session.qrToken !== token) {
    return NextResponse.json({ error: "Sesión de campo requerida" }, { status: 401 });
  }

  const trabajo = await prisma.trabajo.findUnique({ where: { qrToken: token } });
  if (!trabajo || trabajo.encargadoId !== session.encargadoId) {
    return NextResponse.json({ error: "Trabajo no autorizado" }, { status: 403 });
  }

  if (trabajo.estado !== "PAUSADO") {
    return NextResponse.json(
      { error: "Solo se reanuda un trabajo pausado" },
      { status: 409 },
    );
  }

  const personas = await prisma.asignacionPersonal.count({
    where: { trabajoId: trabajo.id, activo: true },
  });

  const check = await puedeAsignarATrabajo(
    session.encargadoId,
    trabajo.id,
    personas,
  );
  if (!check.ok) {
    return NextResponse.json(
      {
        error: `No se puede reanudar: ${check.error}. Libera personal de otro trabajo o reduce la cuadrilla.`,
        capacidad: check.capacidad,
      },
      { status: 409 },
    );
  }

  const nextEstado = personas > 0 ? "EN_CURSO" : "ASIGNADO";
  const updated = await prisma.trabajo.update({
    where: { id: trabajo.id },
    data: { estado: nextEstado },
  });

  const capacidad = await getCapacidadEncargado(session.encargadoId);
  return NextResponse.json({
    ok: true,
    estado: updated.estado,
    capacidad,
  });
}
