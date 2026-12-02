import { NextResponse } from "next/server";
import { getCampoSession } from "@/lib/campo-auth";
import { getCapacidadEncargado } from "@/lib/capacidad";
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

  if (!["EN_CURSO", "ASIGNADO", "REABIERTO"].includes(trabajo.estado)) {
    return NextResponse.json(
      { error: `No se puede pausar desde ${trabajo.estado}` },
      { status: 409 },
    );
  }

  const updated = await prisma.trabajo.update({
    where: { id: trabajo.id },
    data: { estado: "PAUSADO" },
  });

  // Al pausar, las asignaciones siguen pero dejan de ocupar cupo
  const capacidad = await getCapacidadEncargado(session.encargadoId);

  return NextResponse.json({
    ok: true,
    estado: updated.estado,
    mensaje: "Trabajo pausado. Personal liberado del cupo (sigue vinculado al trabajo).",
    capacidad,
  });
}
