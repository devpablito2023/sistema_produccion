import { SeveridadIncidente } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireCampoTrabajo, getJornadaContext } from "@/lib/campo-gate";
import { fechaEnTz, resolveFechaOperativa } from "@/lib/jornada";
import { notifyProduccion } from "@/lib/notificaciones";
import { saveEvidenceImage } from "@/lib/storage";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ token: string }> };

const TIPOS = new Set(["AVANCE", "INCIDENTE"]);
const SEVERIDADES = new Set(["BAJA", "MEDIA", "ALTA", "CRITICA"]);

export async function GET(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoTrabajo(token);
  if ("error" in gate) return gate.error;

  const evidencias = await prisma.evidencia.findMany({
    where: { trabajoId: gate.trabajo.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      tipo: true,
      url: true,
      nota: true,
      severidad: true,
      autorRol: true,
      createdAt: true,
      jornadaId: true,
    },
  });

  const jornadas = await prisma.jornada.findMany({
    where: { trabajoId: gate.trabajo.id },
    orderBy: { fecha: "desc" },
    take: 14,
    select: {
      id: true,
      fecha: true,
      abiertaAt: true,
      cerradaAt: true,
      personasCount: true,
      cierrePendiente: true,
    },
  });

  return NextResponse.json({
    timeline: evidencias,
    jornadas,
    hoy: resolveFechaOperativa(req.nextUrl.searchParams.get("fecha")) || fechaEnTz(),
  });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoTrabajo(token);
  if ("error" in gate) return gate.error;
  const { session, trabajo } = gate;

  const form = await req.formData();
  const tipo = String(form.get("tipo") ?? "AVANCE").toUpperCase();
  const nota = typeof form.get("nota") === "string" ? String(form.get("nota")) : null;
  const severidadRaw =
    typeof form.get("severidad") === "string"
      ? String(form.get("severidad")).toUpperCase()
      : "";
  const fecha = resolveFechaOperativa(
    typeof form.get("fecha") === "string" ? String(form.get("fecha")) : null,
  );
  const file = form.get("foto");

  if (!TIPOS.has(tipo)) {
    return NextResponse.json({ error: "Tipo inválido (AVANCE|INCIDENTE)" }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Foto obligatoria" }, { status: 400 });
  }

  let severidad: SeveridadIncidente | null = null;
  if (tipo === "INCIDENTE") {
    if (!SEVERIDADES.has(severidadRaw)) {
      return NextResponse.json(
        { error: "Severidad requerida: BAJA|MEDIA|ALTA|CRITICA" },
        { status: 400 },
      );
    }
    severidad = severidadRaw as SeveridadIncidente;
  }

  const ctxJ = await getJornadaContext(trabajo.id, fecha);
  if (ctxJ.bloqueaHastaAbrir) {
    return NextResponse.json(
      {
        error:
          "Hay un cierre de jornada pendiente. Abre la jornada de hoy con foto de arranque antes de continuar.",
      },
      { status: 409 },
    );
  }
  if (!ctxJ.jornadaAbiertaHoy) {
    return NextResponse.json(
      { error: "Abre la jornada del día antes de subir avance/incidente" },
      { status: 409 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const saved = await saveEvidenceImage({
    buffer,
    trabajoId: trabajo.id,
    tipo,
    mime: file.type,
  });

  const trabajoInfo = await prisma.trabajo.findUnique({
    where: { id: trabajo.id },
    include: { proyecto: { include: { cliente: true } }, encargado: true },
  });

  const evidencia = await prisma.evidencia.create({
    data: {
      trabajoId: trabajo.id,
      jornadaId: ctxJ.hoy!.id,
      tipo: tipo as "AVANCE" | "INCIDENTE",
      autorRol: "ENCARGADO_CAMPO",
      encargadoId: session.encargadoId,
      url: saved.url,
      hash: saved.hash,
      nota,
      severidad,
      deviceAt: new Date(),
    },
  });

  if (tipo === "INCIDENTE" && trabajoInfo) {
    await notifyProduccion({
      tipo: "INCIDENTE",
      titulo: `Incidente ${severidad} · ${trabajoInfo.nomenclatura}`,
      cuerpo: `${trabajoInfo.codContenedor} · ${trabajoInfo.proyecto.cliente.nombre} · ${session.encargadoNombre}: ${nota ?? "Sin detalle"}`,
      trabajoId: trabajo.id,
      evidenciaId: evidencia.id,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      evidencia: {
        id: evidencia.id,
        tipo: evidencia.tipo,
        url: evidencia.url,
        nota: evidencia.nota,
        severidad: evidencia.severidad,
        createdAt: evidencia.createdAt,
      },
      alertaEnviada: tipo === "INCIDENTE",
    },
    { status: 201 },
  );
}
