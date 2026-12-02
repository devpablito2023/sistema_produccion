import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const onlyUnread = req.nextUrl.searchParams.get("unread") === "1";

  const notificaciones = await prisma.notificacion.findMany({
    where: {
      OR: [
        { destinatarioId: auth.session.id },
        {
          destinatarioId: null,
          destinatarioRol: auth.session.rol,
        },
      ],
      ...(onlyUnread ? { leida: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    count: notificaciones.length,
    unread: notificaciones.filter((n) => !n.leida).length,
    notificaciones,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  const markAll = body.all === true;

  if (markAll) {
    await prisma.notificacion.updateMany({
      where: {
        leida: false,
        OR: [
          { destinatarioId: auth.session.id },
          { destinatarioId: null, destinatarioRol: auth.session.rol },
        ],
      },
      data: { leida: true },
    });
  } else if (ids.length > 0) {
    await prisma.notificacion.updateMany({
      where: {
        id: { in: ids },
        OR: [
          { destinatarioId: auth.session.id },
          { destinatarioId: null, destinatarioRol: auth.session.rol },
        ],
      },
      data: { leida: true },
    });
  } else {
    return NextResponse.json({ error: "ids o all requeridos" }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
