import { NextResponse } from "next/server";
import { requireManager } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const plano = await prisma.plano.findUnique({ where: { id } });
  if (!plano) {
    return NextResponse.json({ error: "Plano no encontrado" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.plano.updateMany({
      where: { proyectoId: plano.proyectoId, vigente: true },
      data: { vigente: false },
    }),
    prisma.plano.update({
      where: { id },
      data: { vigente: true },
    }),
  ]);

  const actualizado = await prisma.plano.findUnique({ where: { id } });
  return NextResponse.json({ plano: actualizado });
}
