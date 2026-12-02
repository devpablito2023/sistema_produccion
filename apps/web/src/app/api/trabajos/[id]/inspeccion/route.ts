import { NextRequest, NextResponse } from "next/server";
import { canManageTrabajos, getSession } from "@/lib/auth";
import { notifyProduccion } from "@/lib/notificaciones";
import { prisma } from "@/lib/prisma";
import { saveEvidenceImage } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  if (!canManageTrabajos(session.rol)) {
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const trabajo = await prisma.trabajo.findUnique({
    where: { id },
    include: { proyecto: { include: { cliente: true } } },
  });
  if (!trabajo) {
    return NextResponse.json({ error: "Trabajo no encontrado" }, { status: 404 });
  }

  const form = await req.formData();
  const nota = typeof form.get("nota") === "string" ? String(form.get("nota")) : null;
  const files: File[] = [];
  for (const [key, value] of form.entries()) {
    if ((key === "foto" || key === "fotos" || key.startsWith("foto")) && value instanceof File) {
      if (value.size > 0) files.push(value);
    }
  }
  if (files.length === 0) {
    return NextResponse.json({ error: "Foto de inspección obligatoria" }, { status: 400 });
  }

  const evidencias = [];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveEvidenceImage({
      buffer,
      trabajoId: trabajo.id,
      tipo: "INSPECCION",
      mime: file.type,
    });
    const ev = await prisma.evidencia.create({
      data: {
        trabajoId: trabajo.id,
        tipo: "INSPECCION",
        autorRol: "ENCARGADO_PRODUCCION",
        usuarioId: session.id,
        url: saved.url,
        hash: saved.hash,
        nota: nota ?? "Inspección producción",
        deviceAt: new Date(),
      },
    });
    evidencias.push({ id: ev.id, url: ev.url, createdAt: ev.createdAt });
  }

  await notifyProduccion({
    tipo: "INSPECCION",
    titulo: `Inspección EP · ${trabajo.nomenclatura}`,
    cuerpo: `${trabajo.codContenedor} · ${session.nombre}${nota ? `: ${nota}` : ""}`,
    trabajoId: trabajo.id,
    evidenciaId: evidencias[0]?.id,
  });

  return NextResponse.json(
    {
      ok: true,
      fotos: evidencias.length,
      evidencias,
      mensaje: "Inspección registrada en timeline",
    },
    { status: 201 },
  );
}
