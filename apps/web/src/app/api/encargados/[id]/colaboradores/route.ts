import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireManager } from "@/lib/api";
import { getCapacidadEncargado } from "@/lib/capacidad";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const createSchema = z.object({
  nombre: z.string().min(1),
});

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const encargado = await prisma.encargado.findUnique({ where: { id } });
  if (!encargado) {
    return NextResponse.json({ error: "Encargado no encontrado" }, { status: 404 });
  }

  const colaborador = await prisma.colaborador.create({
    data: {
      nombre: parsed.data.nombre.trim(),
      encargadoId: id,
    },
  });

  const capacidad = await getCapacidadEncargado(id);
  return NextResponse.json({ colaborador, capacidad }, { status: 201 });
}

const patchSchema = z.object({
  colaboradorId: z.string(),
  nombre: z.string().min(1).optional(),
  activo: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const colab = await prisma.colaborador.findFirst({
    where: { id: parsed.data.colaboradorId, encargadoId: id },
  });
  if (!colab) {
    return NextResponse.json({ error: "Colaborador no encontrado" }, { status: 404 });
  }

  const updated = await prisma.colaborador.update({
    where: { id: colab.id },
    data: {
      nombre: parsed.data.nombre?.trim(),
      activo: parsed.data.activo,
    },
  });

  const capacidad = await getCapacidadEncargado(id);
  return NextResponse.json({ colaborador: updated, capacidad });
}
