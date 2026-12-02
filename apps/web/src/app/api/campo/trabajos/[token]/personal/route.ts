import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getJornadaContext, requireCampoTrabajo } from "@/lib/campo-gate";
import { getCapacidadEncargado, puedeAsignarATrabajo } from "@/lib/capacidad";
import { fechaEnTz } from "@/lib/jornada";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ token: string }> };

async function requireCampoForToken(token: string) {
  return requireCampoTrabajo(token);
}

const syncSchema = z.object({
  colaboradorIds: z.array(z.string()).default([]),
  incluirEncargado: z.boolean().default(false),
});

/** Sincroniza el personal activo del trabajo respetando capacidad */
export async function PUT(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoForToken(token);
  if ("error" in gate) return gate.error;
  const { trabajo } = gate;

  if (["CERRADO", "POR_AUDITAR", "PENDIENTE"].includes(trabajo.estado)) {
    return NextResponse.json(
      { error: `No se puede asignar personal en estado ${trabajo.estado}` },
      { status: 409 },
    );
  }

  const jornadaCtx = await getJornadaContext(trabajo.id, fechaEnTz());
  if (jornadaCtx.bloqueaHastaAbrir) {
    return NextResponse.json(
      {
        error:
          "Cierre de jornada pendiente. Sube la foto de arranque de hoy antes de mover personal.",
      },
      { status: 409 },
    );
  }

  const parsed = syncSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const { colaboradorIds, incluirEncargado } = parsed.data;
  const uniqueColabIds = Array.from(new Set(colaboradorIds));

  if (uniqueColabIds.length > 0) {
    const valid = await prisma.colaborador.count({
      where: {
        id: { in: uniqueColabIds },
        encargadoId: trabajo.encargadoId!,
        activo: true,
      },
    });
    if (valid !== uniqueColabIds.length) {
      return NextResponse.json(
        { error: "Hay colaboradores inválidos o inactivos" },
        { status: 400 },
      );
    }
  }

  const nuevoCount = uniqueColabIds.length + (incluirEncargado ? 1 : 0);

  // Si el trabajo está PAUSADO, al asignar personal lo reactivamos → debe caber en cupo
  const check = await puedeAsignarATrabajo(
    trabajo.encargadoId!,
    trabajo.id,
    // Si está pausado, sus asignaciones actuales NO cuentan en ocupados;
    // al reanudar/asignar, el nuevoCount completo se suma a "otros".
    trabajo.estado === "PAUSADO" ? nuevoCount : nuevoCount,
  );

  // Adjust: puedeAsignarATrabajo subtracts current job's active (non-paused) count.
  // For PAUSADO jobs, enEste=0 already, so nuevoCount vs otros is correct.
  if (!check.ok) {
    return NextResponse.json(
      {
        error: check.error,
        capacidad: check.capacidad,
      },
      { status: 409 },
    );
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const actuales = await tx.asignacionPersonal.findMany({
      where: { trabajoId: trabajo.id, activo: true },
    });

    for (const a of actuales) {
      const keepColab =
        !a.esEncargado &&
        a.colaboradorId &&
        uniqueColabIds.includes(a.colaboradorId);
      const keepEnc = a.esEncargado && incluirEncargado;
      if (!keepColab && !keepEnc) {
        await tx.asignacionPersonal.update({
          where: { id: a.id },
          data: { activo: false, hasta: now },
        });
      }
    }

    const stillActive = await tx.asignacionPersonal.findMany({
      where: { trabajoId: trabajo.id, activo: true },
    });

    for (const colabId of uniqueColabIds) {
      const exists = stillActive.some(
        (a) => !a.esEncargado && a.colaboradorId === colabId,
      );
      if (!exists) {
        await tx.asignacionPersonal.create({
          data: {
            trabajoId: trabajo.id,
            encargadoId: trabajo.encargadoId!,
            colaboradorId: colabId,
            esEncargado: false,
          },
        });
      }
    }

    if (incluirEncargado) {
      const existsEnc = stillActive.some((a) => a.esEncargado);
      if (!existsEnc) {
        await tx.asignacionPersonal.create({
          data: {
            trabajoId: trabajo.id,
            encargadoId: trabajo.encargadoId!,
            colaboradorId: null,
            esEncargado: true,
          },
        });
      }
    }

    const nextEstado =
      nuevoCount > 0
        ? trabajo.estado === "PAUSADO" ||
          trabajo.estado === "ASIGNADO" ||
          trabajo.estado === "REABIERTO"
          ? "EN_CURSO"
          : trabajo.estado
        : trabajo.estado === "EN_CURSO"
          ? "ASIGNADO"
          : trabajo.estado;

    if (nextEstado !== trabajo.estado) {
      await tx.trabajo.update({
        where: { id: trabajo.id },
        data: { estado: nextEstado },
      });
    }
  });

  const capacidad = await getCapacidadEncargado(trabajo.encargadoId!);
  const personalActivo = await prisma.asignacionPersonal.findMany({
    where: { trabajoId: trabajo.id, activo: true },
    include: { colaborador: { select: { id: true, nombre: true } } },
  });
  const updated = await prisma.trabajo.findUnique({ where: { id: trabajo.id } });

  return NextResponse.json({
    ok: true,
    estado: updated?.estado,
    personalActivo: personalActivo.map((a) => ({
      asignacionId: a.id,
      esEncargado: a.esEncargado,
      colaboradorId: a.colaboradorId,
      nombre: a.esEncargado
        ? trabajo.encargado!.nombre
        : (a.colaborador?.nombre ?? "—"),
    })),
    capacidad,
  });
}

const liberarSchema = z.object({
  asignacionId: z.string().optional(),
  colaboradorId: z.string().optional(),
  liberarEncargado: z.boolean().optional(),
});

/** Libera una persona del trabajo */
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoForToken(token);
  if ("error" in gate) return gate.error;
  const { trabajo } = gate;

  const body = await req.json().catch(() => ({}));
  const parsed = liberarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const where = parsed.data.asignacionId
    ? { id: parsed.data.asignacionId, trabajoId: trabajo.id, activo: true }
    : parsed.data.liberarEncargado
      ? { trabajoId: trabajo.id, esEncargado: true, activo: true }
      : {
          trabajoId: trabajo.id,
          colaboradorId: parsed.data.colaboradorId!,
          activo: true,
        };

  if (!parsed.data.asignacionId && !parsed.data.liberarEncargado && !parsed.data.colaboradorId) {
    return NextResponse.json({ error: "Indica a quién liberar" }, { status: 400 });
  }

  const found = await prisma.asignacionPersonal.findFirst({ where });
  if (!found) {
    return NextResponse.json({ error: "Asignación no encontrada" }, { status: 404 });
  }

  await prisma.asignacionPersonal.update({
    where: { id: found.id },
    data: { activo: false, hasta: new Date() },
  });

  const remaining = await prisma.asignacionPersonal.count({
    where: { trabajoId: trabajo.id, activo: true },
  });

  if (remaining === 0 && trabajo.estado === "EN_CURSO") {
    await prisma.trabajo.update({
      where: { id: trabajo.id },
      data: { estado: "ASIGNADO" },
    });
  }

  const capacidad = await getCapacidadEncargado(trabajo.encargadoId!);
  return NextResponse.json({ ok: true, remaining, capacidad });
}
