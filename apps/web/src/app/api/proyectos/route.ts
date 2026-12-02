import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireManager, requireSession } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const proyectos = await prisma.proyecto.findMany({
    orderBy: { cotizacion: "desc" },
    include: {
      cliente: true,
      _count: { select: { trabajos: true, planos: true } },
    },
  });

  return NextResponse.json({
    proyectos: proyectos.map((p) => ({
      id: p.id,
      cotizacion: p.cotizacion,
      descripcion: p.descripcion,
      activo: p.activo,
      cliente: p.cliente.nombre,
      clienteId: p.clienteId,
      trabajosCount: p._count.trabajos,
      planosCount: p._count.planos,
    })),
  });
}

const createSchema = z.object({
  cotizacion: z.string().min(3),
  descripcion: z.string().min(3),
  clienteNombre: z.string().min(2),
});

export async function POST(req: NextRequest) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const cliente = await prisma.cliente.upsert({
    where: { nombre: parsed.data.clienteNombre.trim() },
    update: {},
    create: { nombre: parsed.data.clienteNombre.trim() },
  });

  try {
    const proyecto = await prisma.proyecto.create({
      data: {
        cotizacion: parsed.data.cotizacion.trim(),
        descripcion: parsed.data.descripcion.trim(),
        clienteId: cliente.id,
      },
      include: { cliente: true },
    });
    return NextResponse.json(
      {
        proyecto: {
          id: proyecto.id,
          cotizacion: proyecto.cotizacion,
          descripcion: proyecto.descripcion,
          cliente: proyecto.cliente.nombre,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Cotización ya existe" }, { status: 409 });
  }
}
