import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { canManageTrabajos, getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  cotizacion: z.string().min(3),
  codContenedor: z.string().min(1),
  nomenclatura: z.string().min(1),
  descripcion: z.string().min(1),
  fechaInspeccion: z.string().optional(), // ISO date YYYY-MM-DD
  clienteNombre: z.string().optional(),
  proyectoDescripcion: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const cotizacion = req.nextUrl.searchParams.get("cotizacion");

  const trabajos = await prisma.trabajo.findMany({
    where: cotizacion
      ? { proyecto: { cotizacion } }
      : undefined,
    orderBy: [{ fechaInspeccion: "asc" }, { nomenclatura: "asc" }],
    include: {
      proyecto: {
        include: { cliente: true },
      },
      encargado: {
        select: { id: true, nombre: true },
      },
    },
  });

  return NextResponse.json({
    count: trabajos.length,
    cotizacion: cotizacion ?? null,
    trabajos: trabajos.map((t) => ({
      id: t.id,
      codContenedor: t.codContenedor,
      nomenclatura: t.nomenclatura,
      descripcion: t.descripcion,
      estado: t.estado,
      fechaInspeccion: t.fechaInspeccion,
      qrToken: t.qrToken,
      cotizacion: t.proyecto.cotizacion,
      cliente: t.proyecto.cliente.nombre,
      encargado: t.encargado,
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  if (!canManageTrabajos(session.rol)) {
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;

  let proyecto = await prisma.proyecto.findUnique({
    where: { cotizacion: data.cotizacion },
  });

  if (!proyecto) {
    if (!data.clienteNombre) {
      return NextResponse.json(
        { error: "Cotización no existe; envía clienteNombre para crearla" },
        { status: 400 },
      );
    }
    const cliente = await prisma.cliente.upsert({
      where: { nombre: data.clienteNombre },
      update: {},
      create: { nombre: data.clienteNombre },
    });
    proyecto = await prisma.proyecto.create({
      data: {
        cotizacion: data.cotizacion,
        descripcion: data.proyectoDescripcion ?? data.descripcion,
        clienteId: cliente.id,
      },
    });
  }

  try {
    const trabajo = await prisma.trabajo.create({
      data: {
        proyectoId: proyecto.id,
        codContenedor: data.codContenedor,
        nomenclatura: data.nomenclatura,
        descripcion: data.descripcion,
        fechaInspeccion: data.fechaInspeccion
          ? new Date(data.fechaInspeccion)
          : null,
      },
      include: {
        proyecto: { include: { cliente: true } },
      },
    });

    return NextResponse.json(
      {
        trabajo: {
          id: trabajo.id,
          codContenedor: trabajo.codContenedor,
          nomenclatura: trabajo.nomenclatura,
          descripcion: trabajo.descripcion,
          estado: trabajo.estado,
          qrToken: trabajo.qrToken,
          cotizacion: trabajo.proyecto.cotizacion,
          cliente: trabajo.proyecto.cliente.nombre,
        },
      },
      { status: 201 },
    );
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error al crear trabajo";
    if (msg.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Ya existe un trabajo con ese COD en la cotización" },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
