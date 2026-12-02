import { NextRequest, NextResponse } from "next/server";
import { requireCampoTrabajo, getJornadaContext } from "@/lib/campo-gate";
import { getCapacidadEncargado } from "@/lib/capacidad";
import { fechaEnTz, resolveFechaOperativa } from "@/lib/jornada";
import { notifyProduccion } from "@/lib/notificaciones";
import { prisma } from "@/lib/prisma";
import { saveEvidenceImage } from "@/lib/storage";

type Ctx = { params: Promise<{ token: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoTrabajo(token);
  if ("error" in gate) return gate.error;
  const { session, trabajo } = gate;

  if (!["EN_CURSO", "REABIERTO"].includes(trabajo.estado)) {
    return NextResponse.json(
      { error: `Solo se puede solicitar cierre desde EN_CURSO/REABIERTO (actual: ${trabajo.estado})` },
      { status: 409 },
    );
  }

  const form = await req.formData();
  const nota = typeof form.get("nota") === "string" ? String(form.get("nota")) : null;
  const fecha =
    resolveFechaOperativa(
      typeof form.get("fecha") === "string" ? String(form.get("fecha")) : null,
    ) || fechaEnTz();

  const ctxJ = await getJornadaContext(trabajo.id, fecha);
  if (ctxJ.jornadaAbiertaHoy) {
    return NextResponse.json(
      { error: "Cierra la jornada del día antes de solicitar el cierre del trabajo" },
      { status: 409 },
    );
  }
  if (ctxJ.bloqueaHastaAbrir) {
    return NextResponse.json(
      { error: "Hay cierre de jornada pendiente; resuélvelo antes de marcar terminado" },
      { status: 409 },
    );
  }

  const files: File[] = [];
  for (const [key, value] of form.entries()) {
    if ((key === "foto" || key === "fotos" || key.startsWith("foto")) && value instanceof File) {
      if (value.size > 0) files.push(value);
    }
  }
  if (files.length === 0) {
    return NextResponse.json(
      { error: "Se requiere al menos una foto final de cierre" },
      { status: 400 },
    );
  }

  const evidenciasCreated: Array<{ id: string; url: string }> = [];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveEvidenceImage({
      buffer,
      trabajoId: trabajo.id,
      tipo: "CIERRE_FINAL",
      mime: file.type,
    });
    const ev = await prisma.evidencia.create({
      data: {
        trabajoId: trabajo.id,
        tipo: "CIERRE_FINAL",
        autorRol: "ENCARGADO_CAMPO",
        encargadoId: session.encargadoId,
        url: saved.url,
        hash: saved.hash,
        nota: nota ?? "Foto final · solicitud de cierre",
        deviceAt: new Date(),
      },
    });
    evidenciasCreated.push({ id: ev.id, url: ev.url });
  }

  // Liberar personal activo (deja de ocupar cupo al pasar a POR_AUDITAR)
  await prisma.asignacionPersonal.updateMany({
    where: { trabajoId: trabajo.id, activo: true },
    data: { activo: false, hasta: new Date() },
  });

  const updated = await prisma.trabajo.update({
    where: { id: trabajo.id },
    data: {
      estado: "POR_AUDITAR",
      solicitadoCierreAt: new Date(),
    },
    include: {
      proyecto: { include: { cliente: true } },
    },
  });

  await notifyProduccion({
    tipo: "CIERRE_SOLICITADO",
    titulo: `Cierre solicitado · ${updated.nomenclatura}`,
    cuerpo: `${updated.codContenedor} · ${updated.proyecto.cliente.nombre} · ${session.encargadoNombre}${nota ? `: ${nota}` : ""}`,
    trabajoId: updated.id,
    evidenciaId: evidenciasCreated[0]?.id,
  });

  const capacidad = await getCapacidadEncargado(session.encargadoId);

  return NextResponse.json({
    ok: true,
    estado: updated.estado,
    solicitadoCierreAt: updated.solicitadoCierreAt,
    fotos: evidenciasCreated.length,
    evidencias: evidenciasCreated,
    capacidad,
    mensaje: "Trabajo enviado a auditoría. Cupo liberado.",
  });
}
