import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth";
import {
  clearCampoCookie,
  createCampoToken,
  getCampoSession,
  setCampoCookie,
} from "@/lib/campo-auth";
import { checkPinRateLimit, logAccesoCampo } from "@/lib/campo-rate-limit";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  qrToken: z.string().min(1),
  pin: z.string().min(4).max(6),
});

function clientMeta(req: NextRequest) {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
  const userAgent = req.headers.get("user-agent");
  return { ip, userAgent };
}

export async function GET() {
  const session = await getCampoSession();
  if (!session) {
    return NextResponse.json({ session: null }, { status: 401 });
  }
  return NextResponse.json({ session });
}

export async function POST(req: NextRequest) {
  const parsed = loginSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "PIN o token inválido" }, { status: 400 });
  }

  const { ip, userAgent } = clientMeta(req);
  const qrToken = parsed.data.qrToken;

  const limit = await checkPinRateLimit(qrToken);
  if (limit.blocked) {
    await logAccesoCampo({
      qrToken,
      ok: false,
      motivo: "RATE_LIMIT",
      ip,
      userAgent,
    });
    return NextResponse.json(
      {
        error: `Demasiados intentos fallidos. Espera ~${Math.ceil(limit.retryAfterSec / 60)} min.`,
        rateLimited: true,
        fails: limit.fails,
        maxFails: limit.maxFails,
      },
      { status: 429 },
    );
  }

  const trabajo = await prisma.trabajo.findUnique({
    where: { qrToken },
    include: { encargado: true },
  });

  if (!trabajo) {
    await logAccesoCampo({
      qrToken,
      ok: false,
      motivo: "TRABAJO_NO_ENCONTRADO",
      ip,
      userAgent,
    });
    return NextResponse.json({ error: "Trabajo no encontrado" }, { status: 404 });
  }
  if (!trabajo.encargado || !trabajo.encargado.activo) {
    await logAccesoCampo({
      qrToken,
      trabajoId: trabajo.id,
      ok: false,
      motivo: "SIN_ENCARGADO",
      ip,
      userAgent,
    });
    return NextResponse.json(
      { error: "Este trabajo aún no tiene encargado de campo asignado" },
      { status: 409 },
    );
  }
  if (
    !["ASIGNADO", "EN_CURSO", "PAUSADO", "REABIERTO"].includes(trabajo.estado)
  ) {
    await logAccesoCampo({
      qrToken,
      trabajoId: trabajo.id,
      encargadoId: trabajo.encargado.id,
      ok: false,
      motivo: "ESTADO_BLOQUEADO",
      ip,
      userAgent,
    });
    return NextResponse.json(
      { error: `Trabajo en estado ${trabajo.estado}; no operable en campo` },
      { status: 409 },
    );
  }

  const ok = await verifyPassword(parsed.data.pin, trabajo.encargado.pinHash);
  if (!ok) {
    await logAccesoCampo({
      qrToken,
      trabajoId: trabajo.id,
      encargadoId: trabajo.encargado.id,
      ok: false,
      motivo: "PIN_FAIL",
      ip,
      userAgent,
    });
    const after = await checkPinRateLimit(qrToken);
    return NextResponse.json(
      {
        error: "PIN incorrecto",
        fails: after.fails,
        maxFails: after.maxFails,
        remainingAttempts: Math.max(0, after.maxFails - after.fails),
      },
      { status: 401 },
    );
  }

  await logAccesoCampo({
    qrToken,
    trabajoId: trabajo.id,
    encargadoId: trabajo.encargado.id,
    ok: true,
    motivo: "PIN_OK",
    ip,
    userAgent,
  });

  const token = await createCampoToken({
    encargadoId: trabajo.encargado.id,
    encargadoNombre: trabajo.encargado.nombre,
    trabajoId: trabajo.id,
    qrToken: trabajo.qrToken,
  });

  const res = NextResponse.json({
    ok: true,
    session: {
      encargadoId: trabajo.encargado.id,
      encargadoNombre: trabajo.encargado.nombre,
      trabajoId: trabajo.id,
      qrToken: trabajo.qrToken,
      nomenclatura: trabajo.nomenclatura,
    },
  });
  setCampoCookie(res, token);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearCampoCookie(res);
  return res;
}
