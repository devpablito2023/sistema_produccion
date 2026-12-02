import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { requireManager, requireSession } from "@/lib/api";
import { getCapacidadEncargado } from "@/lib/capacidad";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const encargados = await prisma.encargado.findMany({
    orderBy: { nombre: "asc" },
    include: {
      empresa: { select: { id: true, nombre: true } },
      colaboradores: {
        where: { activo: true },
        select: { id: true, nombre: true, activo: true },
        orderBy: { nombre: "asc" },
      },
      _count: {
        select: {
          trabajos: { where: { estado: { in: ["ASIGNADO", "EN_CURSO", "REABIERTO", "PAUSADO"] } } },
        },
      },
    },
  });

  const withCapacidad = await Promise.all(
    encargados.map(async (e) => {
      const cap = await getCapacidadEncargado(e.id);
      return {
        id: e.id,
        nombre: e.nombre,
        activo: e.activo,
        cuentaEnCapacidad: e.cuentaEnCapacidad,
        empresa: e.empresa,
        colaboradores: e.colaboradores,
        trabajosActivos: e._count.trabajos,
        capacidad: cap?.capacidad ?? 0,
        ocupados: cap?.ocupados ?? 0,
        disponibles: cap?.disponibles ?? 0,
      };
    }),
  );

  return NextResponse.json({ encargados: withCapacidad });
}

const createSchema = z.object({
  nombre: z.string().min(2),
  pin: z.string().min(4).max(6),
  empresaId: z.string().optional().nullable(),
  empresaNombre: z.string().optional().nullable(),
  cuentaEnCapacidad: z.boolean().optional(),
  colaboradores: z.array(z.string().min(1)).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;
  let empresaId = data.empresaId ?? null;

  if (!empresaId && data.empresaNombre?.trim()) {
    const empresa = await prisma.empresa.upsert({
      where: { nombre: data.empresaNombre.trim() },
      update: {},
      create: { nombre: data.empresaNombre.trim() },
    });
    empresaId = empresa.id;
  }

  const pinHash = await hashPassword(data.pin);

  const encargado = await prisma.encargado.create({
    data: {
      nombre: data.nombre.trim(),
      pinHash,
      cuentaEnCapacidad: data.cuentaEnCapacidad ?? true,
      empresaId,
      colaboradores: data.colaboradores?.length
        ? {
            create: data.colaboradores.map((nombre) => ({
              nombre: nombre.trim(),
            })),
          }
        : undefined,
    },
    include: {
      empresa: true,
      colaboradores: true,
    },
  });

  const cap = await getCapacidadEncargado(encargado.id);

  return NextResponse.json(
    {
      encargado: {
        ...encargado,
        pinHash: undefined,
        capacidad: cap?.capacidad,
        disponibles: cap?.disponibles,
      },
    },
    { status: 201 },
  );
}
