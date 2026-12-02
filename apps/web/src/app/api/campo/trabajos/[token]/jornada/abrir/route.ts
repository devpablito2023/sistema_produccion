import { NextRequest, NextResponse } from "next/server";
import { requireCampoTrabajo, getJornadaContext } from "@/lib/campo-gate";
import {
  parseFechaOnly,
  resolveFechaOperativa,
  ventanaJornadaAbierta,
} from "@/lib/jornada";
import { saveEvidenceImage } from "@/lib/storage";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ token: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoTrabajo(token);
  if ("error" in gate) return gate.error;
  const { session, trabajo } = gate;

  if (!["ASIGNADO", "EN_CURSO", "REABIERTO", "PAUSADO"].includes(trabajo.estado)) {
    return NextResponse.json(
      { error: `No se abre jornada en estado ${trabajo.estado}` },
      { status: 409 },
    );
  }

  const form = await req.formData();
  const fecha = resolveFechaOperativa(
    typeof form.get("fecha") === "string" ? String(form.get("fecha")) : null,
  );
  const nota = typeof form.get("nota") === "string" ? String(form.get("nota")) : null;
  const file = form.get("foto");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Foto de inicio de jornada obligatoria" },
      { status: 400 },
    );
  }

  const ventana = ventanaJornadaAbierta();
  // En demo con fecha override no forzar hora del reloj real
  const overrideFecha = typeof form.get("fecha") === "string" && form.get("fecha");
  if (!overrideFecha && !ventana.ok) {
    return NextResponse.json(
      {
        error: `Fuera de ventana operativa (${ventana.desde}:00–${ventana.hasta}:00 ${ventana.tz}). Hora actual ~${ventana.hora}:00`,
      },
      { status: 409 },
    );
  }

  const ctxJ = await getJornadaContext(trabajo.id, fecha);
  if (ctxJ.jornadaAbiertaHoy) {
    return NextResponse.json({ error: "La jornada de hoy ya está abierta" }, { status: 409 });
  }
  if (ctxJ.jornadaCerradaHoy) {
    return NextResponse.json({ error: "La jornada de hoy ya fue cerrada" }, { status: 409 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length < 1000) {
    return NextResponse.json({ error: "Foto inválida o demasiado pequeña" }, { status: 400 });
  }

  const saved = await saveEvidenceImage({
    buffer,
    trabajoId: trabajo.id,
    tipo: "INICIO_JORNADA",
    mime: file.type,
  });

  const personasCount = await prisma.asignacionPersonal.count({
    where: { trabajoId: trabajo.id, activo: true },
  });

  const fechaDate = parseFechaOnly(fecha);

  const result = await prisma.$transaction(async (tx) => {
    // Recupera días sin cierre: foto de arranque desbloquea y cierra en diferido
    if (ctxJ.pendientes.length > 0) {
      await tx.jornada.updateMany({
        where: { id: { in: ctxJ.pendientes.map((p) => p.id) } },
        data: {
          cierrePendiente: false,
          cerradaAt: new Date(),
          notas: "Cierre omitido; recuperado con foto de arranque del día siguiente",
        },
      });
    }

    const jornada = await tx.jornada.create({
      data: {
        trabajoId: trabajo.id,
        encargadoId: session.encargadoId,
        fecha: fechaDate,
        abiertaAt: new Date(),
        personasCount,
        cierrePendiente: false,
        notas: nota,
      },
    });

    const evidencia = await tx.evidencia.create({
      data: {
        trabajoId: trabajo.id,
        jornadaId: jornada.id,
        tipo: "INICIO_JORNADA",
        autorRol: "ENCARGADO_CAMPO",
        encargadoId: session.encargadoId,
        url: saved.url,
        hash: saved.hash,
        nota: ctxJ.cierreAnteriorPendiente
          ? `${nota ? nota + " · " : ""}Foto de arranque tras cierre pendiente`
          : nota,
        deviceAt: new Date(),
      },
    });

    if (trabajo.estado === "ASIGNADO" || trabajo.estado === "REABIERTO") {
      await tx.trabajo.update({
        where: { id: trabajo.id },
        data: { estado: "EN_CURSO" },
      });
    }

    return { jornada, evidencia };
  });

  return NextResponse.json({
    ok: true,
    fecha,
    cierreAnteriorPendienteResuelto: ctxJ.cierreAnteriorPendiente,
    jornada: {
      id: result.jornada.id,
      abiertaAt: result.jornada.abiertaAt,
      personasCount: result.jornada.personasCount,
    },
    evidencia: {
      id: result.evidencia.id,
      url: result.evidencia.url,
      tipo: result.evidencia.tipo,
    },
  });
}
