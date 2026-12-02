import { prisma } from "@/lib/prisma";

const WINDOW_MS = Number(process.env.CAMPO_PIN_WINDOW_MS ?? 15 * 60_000);
const MAX_FAILS = Number(process.env.CAMPO_PIN_MAX_FAILS ?? 5);

export async function checkPinRateLimit(qrToken: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  const fails = await prisma.accesoCampo.count({
    where: {
      qrToken,
      ok: false,
      motivo: { in: ["PIN_FAIL", "RATE_LIMIT"] },
      createdAt: { gte: since },
    },
  });

  const blocked = fails >= MAX_FAILS;
  return {
    blocked,
    fails,
    maxFails: MAX_FAILS,
    windowMs: WINDOW_MS,
    retryAfterSec: blocked ? Math.ceil(WINDOW_MS / 1000) : 0,
  };
}

export async function logAccesoCampo(opts: {
  qrToken: string;
  trabajoId?: string | null;
  encargadoId?: string | null;
  ok: boolean;
  motivo: string;
  ip?: string | null;
  userAgent?: string | null;
}) {
  return prisma.accesoCampo.create({
    data: {
      qrToken: opts.qrToken,
      trabajoId: opts.trabajoId ?? null,
      encargadoId: opts.encargadoId ?? null,
      ok: opts.ok,
      motivo: opts.motivo,
      ip: opts.ip ?? null,
      userAgent: opts.userAgent?.slice(0, 300) ?? null,
    },
  });
}
