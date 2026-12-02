import { NextRequest, NextResponse } from "next/server";
import { requireViewer } from "@/lib/api";
import { getAlertasOperativas } from "@/lib/alertas-operativas";
import { getTrabajoKpis } from "@/lib/kpis";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireViewer();
  if ("error" in auth) return auth.error;

  const sp = req.nextUrl.searchParams;
  const cliente = sp.get("cliente")?.trim() || undefined;
  const cotizacion = sp.get("cotizacion")?.trim() || undefined;
  const encargadoId = sp.get("encargadoId")?.trim() || undefined;
  const estado = sp.get("estado")?.trim() || undefined;

  const trabajos = await prisma.trabajo.findMany({
    where: {
      ...(encargadoId ? { encargadoId } : {}),
      ...(estado ? { estado: estado as never } : {}),
      ...(cotizacion || cliente
        ? {
            proyecto: {
              ...(cotizacion ? { cotizacion } : {}),
              ...(cliente
                ? {
                    cliente: {
                      nombre: { contains: cliente, mode: "insensitive" as const },
                    },
                  }
                : {}),
            },
          }
        : {}),
    },
    orderBy: [{ proyecto: { cotizacion: "asc" } }, { nomenclatura: "asc" }],
    include: {
      proyecto: { include: { cliente: true } },
      encargado: { select: { id: true, nombre: true } },
    },
  });

  const rows = await Promise.all(
    trabajos.map(async (t) => {
      const kpis = await getTrabajoKpis(t.id);
      return {
        id: t.id,
        nomenclatura: t.nomenclatura,
        codContenedor: t.codContenedor,
        estado: t.estado,
        fechaInspeccion: t.fechaInspeccion,
        cotizacion: t.proyecto.cotizacion,
        cliente: t.proyecto.cliente.nombre,
        encargado: t.encargado,
        diasInvertidos: kpis.diasInvertidos,
        personaDias: kpis.personaDias,
      };
    }),
  );

  const porCliente = new Map<string, { cliente: string; trabajos: number; personaDias: number }>();
  const porEstado: Record<string, number> = {};
  for (const r of rows) {
    porEstado[r.estado] = (porEstado[r.estado] ?? 0) + 1;
    const cur = porCliente.get(r.cliente) ?? {
      cliente: r.cliente,
      trabajos: 0,
      personaDias: 0,
    };
    cur.trabajos += 1;
    cur.personaDias += r.personaDias;
    porCliente.set(r.cliente, cur);
  }

  const cotizaciones = Array.from(
    new Set(rows.map((r) => r.cotizacion)),
  ).sort();

  const alertas = await getAlertasOperativas();

  return NextResponse.json({
    count: rows.length,
    porEstado,
    porCliente: Array.from(porCliente.values()),
    cotizaciones,
    alertasResumen: alertas.porTipo,
    alertasCount: alertas.count,
    trabajos: rows,
  });
}
