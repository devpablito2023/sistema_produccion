import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { canManageTrabajos, getSession } from "@/lib/auth";
import { notifyProduccion } from "@/lib/notificaciones";
import { prisma } from "@/lib/prisma";
import { saveEvidenceImage } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  accion: z.enum(["CERRAR", "REABRIR"]),
  motivo: z.string().optional(),
});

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

  const contentType = req.headers.get("content-type") ?? "";
  let accion: "CERRAR" | "REABRIR";
  let motivo: string | undefined;
  let auditFoto: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    accion = String(form.get("accion") ?? "").toUpperCase() as "CERRAR" | "REABRIR";
    motivo =
      typeof form.get("motivo") === "string" ? String(form.get("motivo")) : undefined;
    const f = form.get("foto");
    if (f instanceof File && f.size > 0) auditFoto = f;
  } else {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    accion = parsed.data.accion;
    motivo = parsed.data.motivo;
  }

  if (accion !== "CERRAR" && accion !== "REABRIR") {
    return NextResponse.json({ error: "accion debe ser CERRAR o REABRIR" }, { status: 400 });
  }

  if (accion === "CERRAR") {
    if (!["POR_AUDITAR", "REABIERTO", "EN_CURSO"].includes(trabajo.estado)) {
      return NextResponse.json(
        { error: `No se puede cerrar desde ${trabajo.estado}` },
        { status: 409 },
      );
    }
  } else {
    if (!["POR_AUDITAR", "CERRADO"].includes(trabajo.estado)) {
      return NextResponse.json(
        { error: `No se puede reabrir desde ${trabajo.estado}` },
        { status: 409 },
      );
    }
    if (!motivo || motivo.trim().length < 3) {
      return NextResponse.json(
        { error: "Motivo de reapertura requerido (mín. 3 caracteres)" },
        { status: 400 },
      );
    }
  }

  const notaAudit =
    accion === "CERRAR"
      ? motivo ?? `Cerrado por ${session.nombre}`
      : `Reapertura: ${motivo}`;

  let buffer: Buffer;
  let mime: string;
  if (auditFoto) {
    buffer = Buffer.from(await auditFoto.arrayBuffer());
    mime = auditFoto.type || "image/jpeg";
  } else {
    buffer = Buffer.from(
      `AUDITORIA ${accion}\nTrabajo: ${trabajo.nomenclatura}\nPor: ${session.nombre}\n${notaAudit}\n${new Date().toISOString()}\n`,
      "utf8",
    );
    mime = "text/plain";
  }

  const saved = await saveEvidenceImage({
    buffer,
    trabajoId: trabajo.id,
    tipo: "AUDITORIA",
    mime,
  });
  const ev = await prisma.evidencia.create({
    data: {
      trabajoId: trabajo.id,
      tipo: "AUDITORIA",
      autorRol: "ENCARGADO_PRODUCCION",
      usuarioId: session.id,
      url: saved.url,
      hash: saved.hash,
      nota: notaAudit,
      deviceAt: new Date(),
    },
  });
  const evidenciaId = ev.id;

  const now = new Date();
  const updated = await prisma.trabajo.update({
    where: { id: trabajo.id },
    data:
      accion === "CERRAR"
        ? {
            estado: "CERRADO",
            cerradoAt: now,
            auditadoPorId: session.id,
            motivoReapertura: null,
          }
        : {
            estado: "REABIERTO",
            reabiertoAt: now,
            cerradoAt: null,
            auditadoPorId: session.id,
            motivoReapertura: motivo!.trim(),
            solicitadoCierreAt: null,
          },
  });

  await notifyProduccion({
    tipo: accion === "CERRAR" ? "TRABAJO_CERRADO" : "TRABAJO_REABIERTO",
    titulo:
      accion === "CERRAR"
        ? `Cerrado · ${trabajo.nomenclatura}`
        : `Reabierto · ${trabajo.nomenclatura}`,
    cuerpo: `${trabajo.codContenedor} · ${session.nombre}${motivo ? `: ${motivo}` : ""}`,
    trabajoId: trabajo.id,
    evidenciaId,
  });

  return NextResponse.json({
    ok: true,
    estado: updated.estado,
    cerradoAt: updated.cerradoAt,
    reabiertoAt: updated.reabiertoAt,
    motivoReapertura: updated.motivoReapertura,
    mensaje:
      accion === "CERRAR"
        ? "Trabajo cerrado. Informe borrador disponible en sprints posteriores."
        : "Trabajo reabierto. El encargado puede reasignar personal (consume cupo).",
  });
}
