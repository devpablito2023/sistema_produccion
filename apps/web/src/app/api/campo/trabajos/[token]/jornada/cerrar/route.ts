import { NextRequest, NextResponse } from "next/server";
import { requireCampoTrabajo, getJornadaContext } from "@/lib/campo-gate";
import { resolveFechaOperativa, ventanaJornadaAbierta } from "@/lib/jornada";
import { saveEvidenceImage } from "@/lib/storage";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ token: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoTrabajo(token);
  if ("error" in gate) return gate.error;
  const { session, trabajo } = gate;

  const form = await req.formData();
  const fecha = resolveFechaOperativa(
    typeof form.get("fecha") === "string" ? String(form.get("fecha")) : null,
  );
  const nota = typeof form.get("nota") === "string" ? String(form.get("nota")) : null;
  const file = form.get("foto");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Foto de fin de jornada obligatoria" },
      { status: 400 },
    );
  }

  const overrideFecha = typeof form.get("fecha") === "string" && form.get("fecha");
  const ventana = ventanaJornadaAbierta();
  if (!overrideFecha && !ventana.ok) {
    return NextResponse.json(
      {
        error: `Fuera de ventana operativa (${ventana.desde}:00–${ventana.hasta}:00 ${ventana.tz})`,
      },
      { status: 409 },
    );
  }

  const ctxJ = await getJornadaContext(trabajo.id, fecha);
  if (!ctxJ.hoy?.abiertaAt || ctxJ.hoy.cerradaAt) {
    return NextResponse.json(
      { error: "No hay jornada abierta para cerrar hoy" },
      { status: 409 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length < 1000) {
    return NextResponse.json({ error: "Foto inválida o demasiado pequeña" }, { status: 400 });
  }

  const saved = await saveEvidenceImage({
    buffer,
    trabajoId: trabajo.id,
    tipo: "FIN_JORNADA",
    mime: file.type,
  });

  const personasCount = await prisma.asignacionPersonal.count({
    where: { trabajoId: trabajo.id, activo: true },
  });

  const result = await prisma.$transaction(async (tx) => {
    const jornada = await tx.jornada.update({
      where: { id: ctxJ.hoy!.id },
      data: {
        cerradaAt: new Date(),
        personasCount,
        cierrePendiente: false,
        notas: nota ?? ctxJ.hoy!.notas,
      },
    });

    const evidencia = await tx.evidencia.create({
      data: {
        trabajoId: trabajo.id,
        jornadaId: jornada.id,
        tipo: "FIN_JORNADA",
        autorRol: "ENCARGADO_CAMPO",
        encargadoId: session.encargadoId,
        url: saved.url,
        hash: saved.hash,
        nota,
        deviceAt: new Date(),
      },
    });

    return { jornada, evidencia };
  });

  return NextResponse.json({
    ok: true,
    fecha,
    jornada: {
      id: result.jornada.id,
      abiertaAt: result.jornada.abiertaAt,
      cerradaAt: result.jornada.cerradaAt,
      personasCount: result.jornada.personasCount,
    },
    evidencia: {
      id: result.evidencia.id,
      url: result.evidencia.url,
      tipo: result.evidencia.tipo,
    },
  });
}
