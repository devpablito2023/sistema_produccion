import { NextRequest, NextResponse } from "next/server";
import { requireCampoTrabajo, getJornadaContext } from "@/lib/campo-gate";
import { jornadaConfig, resolveFechaOperativa, ventanaJornadaAbierta } from "@/lib/jornada";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  const gate = await requireCampoTrabajo(token);
  if ("error" in gate) return gate.error;

  const fecha = resolveFechaOperativa(req.nextUrl.searchParams.get("fecha"));
  const ctxJ = await getJornadaContext(gate.trabajo.id, fecha);
  const ventana = ventanaJornadaAbierta();

  return NextResponse.json({
    fecha,
    config: jornadaConfig(),
    ventana,
    jornadaHoy: ctxJ.hoy
      ? {
          id: ctxJ.hoy.id,
          abiertaAt: ctxJ.hoy.abiertaAt,
          cerradaAt: ctxJ.hoy.cerradaAt,
          personasCount: ctxJ.hoy.personasCount,
          cierrePendiente: ctxJ.hoy.cierrePendiente,
          notas: ctxJ.hoy.notas,
          evidencias: ctxJ.hoy.evidencias,
        }
      : null,
    cierreAnteriorPendiente: ctxJ.cierreAnteriorPendiente,
    pendientes: ctxJ.pendientes.map((p) => ({
      id: p.id,
      fecha: p.fecha,
      abiertaAt: p.abiertaAt,
      cerradaAt: p.cerradaAt,
      cierrePendiente: p.cierrePendiente,
    })),
    bloqueaHastaAbrir: ctxJ.bloqueaHastaAbrir,
    jornadaAbiertaHoy: ctxJ.jornadaAbiertaHoy,
    jornadaCerradaHoy: ctxJ.jornadaCerradaHoy,
  });
}
