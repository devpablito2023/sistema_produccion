import { NextRequest, NextResponse } from "next/server";
import { requireManager, requireSession } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { savePlanoFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const proyecto = await prisma.proyecto.findUnique({
    where: { id },
    include: { cliente: true },
  });
  if (!proyecto) {
    return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
  }

  const planos = await prisma.plano.findMany({
    where: { proyectoId: id },
    orderBy: { createdAt: "desc" },
    include: {
      subidoPor: { select: { id: true, nombre: true, email: true } },
    },
  });

  return NextResponse.json({
    proyecto: {
      id: proyecto.id,
      cotizacion: proyecto.cotizacion,
      descripcion: proyecto.descripcion,
      cliente: proyecto.cliente.nombre,
    },
    planos,
    vigente: planos.find((p) => p.vigente) ?? null,
  });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const proyecto = await prisma.proyecto.findUnique({ where: { id } });
  if (!proyecto) {
    return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
  }

  const form = await req.formData();
  const file = form.get("archivo");
  const version = String(form.get("version") ?? "").trim();
  const notas =
    typeof form.get("notas") === "string" ? String(form.get("notas")) : null;
  const marcarVigente = String(form.get("vigente") ?? "true") !== "false";

  if (!version) {
    return NextResponse.json({ error: "Versión requerida (ej. v1, Rev A)" }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Archivo de plano requerido" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length < 10) {
    return NextResponse.json({ error: "Archivo vacío" }, { status: 400 });
  }

  const saved = await savePlanoFile({
    buffer,
    proyectoId: id,
    version,
    originalName: file.name || `${version}.pdf`,
    mime: file.type,
  });

  const plano = await prisma.$transaction(async (tx) => {
    if (marcarVigente) {
      await tx.plano.updateMany({
        where: { proyectoId: id, vigente: true },
        data: { vigente: false },
      });
    }
    return tx.plano.create({
      data: {
        proyectoId: id,
        version,
        nombreArchivo: saved.nombreArchivo,
        url: saved.url,
        vigente: marcarVigente,
        notas,
        subidoPorId: auth.session.id,
      },
    });
  });

  return NextResponse.json({ plano }, { status: 201 });
}
