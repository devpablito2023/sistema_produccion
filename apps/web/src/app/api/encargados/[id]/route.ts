import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { requireManager, requireSession } from "@/lib/api";
import { getCapacidadEncargado } from "@/lib/capacidad";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const encargado = await prisma.encargado.findUnique({
    where: { id },
    include: {
      empresa: true,
      colaboradores: { orderBy: { nombre: "asc" } },
      trabajos: {
        where: { estado: { notIn: ["CERRADO"] } },
        include: {
          proyecto: { include: { cliente: true } },
        },
        orderBy: { nomenclatura: "asc" },
      },
    },
  });

  if (!encargado) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const capacidad = await getCapacidadEncargado(id);

  return NextResponse.json({
    encargado: {
      id: encargado.id,
      nombre: encargado.nombre,
      activo: encargado.activo,
      cuentaEnCapacidad: encargado.cuentaEnCapacidad,
      empresa: encargado.empresa,
      colaboradores: encargado.colaboradores,
      trabajos: encargado.trabajos.map((t) => ({
        id: t.id,
        codContenedor: t.codContenedor,
        nomenclatura: t.nomenclatura,
        descripcion: t.descripcion,
        estado: t.estado,
        cotizacion: t.proyecto.cotizacion,
        cliente: t.proyecto.cliente.nombre,
      })),
      capacidad,
    },
  });
}

const updateSchema = z.object({
  nombre: z.string().min(2).optional(),
  pin: z.string().min(4).max(6).optional(),
  empresaId: z.string().nullable().optional(),
  cuentaEnCapacidad: z.boolean().optional(),
  activo: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const data = parsed.data;
  try {
    const encargado = await prisma.encargado.update({
      where: { id },
      data: {
        nombre: data.nombre?.trim(),
        pinHash: data.pin ? await hashPassword(data.pin) : undefined,
        empresaId: data.empresaId === undefined ? undefined : data.empresaId,
        cuentaEnCapacidad: data.cuentaEnCapacidad,
        activo: data.activo,
      },
      include: { empresa: true, colaboradores: true },
    });
    const capacidad = await getCapacidadEncargado(id);
    return NextResponse.json({ encargado: { ...encargado, pinHash: undefined, capacidad } });
  } catch {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }
}
