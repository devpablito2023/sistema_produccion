import { NextRequest, NextResponse } from "next/server";
import { requireManager, requireSuperadmin } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const qrToken = req.nextUrl.searchParams.get("qrToken") ?? undefined;
  const take = Math.min(Number(req.nextUrl.searchParams.get("take") ?? 50), 200);

  const accesos = await prisma.accesoCampo.findMany({
    where: qrToken ? { qrToken } : undefined,
    orderBy: { createdAt: "desc" },
    take,
  });

  const fails15m = await prisma.accesoCampo.count({
    where: {
      ok: false,
      createdAt: { gte: new Date(Date.now() - 15 * 60_000) },
    },
  });

  return NextResponse.json({
    count: accesos.length,
    fails15m,
    accesos,
  });
}

/** Limpia fails recientes (desbloquea rate limit) — solo SUPERADMIN */
export async function DELETE(req: NextRequest) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const qrToken = req.nextUrl.searchParams.get("qrToken") ?? undefined;
  const where = {
    ok: false,
    ...(qrToken ? { qrToken } : {}),
    createdAt: { gte: new Date(Date.now() - 24 * 3600_000) },
  };
  const result = await prisma.accesoCampo.deleteMany({ where });
  return NextResponse.json({ ok: true, deleted: result.count });
}
