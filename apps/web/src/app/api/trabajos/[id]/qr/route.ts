import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireManager, requireSession } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { generateQrDataUrl, trabajoCampoUrl, watermarkQrCopia } from "@/lib/qr";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const trabajo = await prisma.trabajo.findUnique({
    where: { id },
    include: {
      proyecto: { include: { cliente: true } },
      encargado: { select: { id: true, nombre: true } },
    },
  });

  if (!trabajo) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const asCopia =
    req.nextUrl.searchParams.get("copia") === "1" ||
    req.nextUrl.searchParams.get("copia") === "true";

  const origin = req.nextUrl.origin;
  const url = trabajoCampoUrl(trabajo.qrToken, origin);
  let qrDataUrl = await generateQrDataUrl(url);
  if (asCopia || trabajo.qrCopiaCount > 0) {
    qrDataUrl = await watermarkQrCopia(
      qrDataUrl,
      asCopia || trabajo.qrCopiaCount > 0
        ? `COPIA · REIMPRESIÓN #${Math.max(1, trabajo.qrCopiaCount)}`
        : "COPIA · REIMPRESIÓN",
    );
  }

  return NextResponse.json({
    trabajo: {
      id: trabajo.id,
      codContenedor: trabajo.codContenedor,
      nomenclatura: trabajo.nomenclatura,
      descripcion: trabajo.descripcion,
      estado: trabajo.estado,
      cotizacion: trabajo.proyecto.cotizacion,
      cliente: trabajo.proyecto.cliente.nombre,
      encargado: trabajo.encargado,
      qrToken: trabajo.qrToken,
      qrRotatedAt: trabajo.qrRotatedAt,
      qrCopiaCount: trabajo.qrCopiaCount,
    },
    url,
    qrDataUrl,
    esCopia: asCopia || trabajo.qrCopiaCount > 0,
  });
}

/** Regenera qrToken (rotar) o marca reimpresión copia */
export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const accion = String(body.accion ?? "ROTAR").toUpperCase();

  const trabajo = await prisma.trabajo.findUnique({ where: { id } });
  if (!trabajo) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  let updated = trabajo;
  if (accion === "ROTAR") {
    const newToken = `qr_${randomBytes(12).toString("hex")}`;
    updated = await prisma.trabajo.update({
      where: { id },
      data: {
        qrToken: newToken,
        qrRotatedAt: new Date(),
        qrCopiaCount: { increment: 1 },
      },
    });
  } else if (accion === "REIMPRIMIR") {
    updated = await prisma.trabajo.update({
      where: { id },
      data: { qrCopiaCount: { increment: 1 } },
    });
  } else {
    return NextResponse.json(
      { error: "accion debe ser ROTAR o REIMPRIMIR" },
      { status: 400 },
    );
  }

  const origin = req.nextUrl.origin;
  const url = trabajoCampoUrl(updated.qrToken, origin);
  const baseQr = await generateQrDataUrl(url);
  const qrDataUrl = await watermarkQrCopia(
    baseQr,
    `COPIA · REIMPRESIÓN #${updated.qrCopiaCount}`,
  );

  return NextResponse.json({
    ok: true,
    accion,
    rotated: accion === "ROTAR",
    trabajo: {
      id: updated.id,
      nomenclatura: updated.nomenclatura,
      codContenedor: updated.codContenedor,
      qrToken: updated.qrToken,
      qrRotatedAt: updated.qrRotatedAt,
      qrCopiaCount: updated.qrCopiaCount,
    },
    url,
    qrDataUrl,
    esCopia: true,
  });
}
