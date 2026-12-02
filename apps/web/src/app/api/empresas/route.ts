import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireManager, requireSession } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireSession();
  if ("error" in auth) return auth.error;

  const empresas = await prisma.empresa.findMany({
    orderBy: { nombre: "asc" },
    include: { _count: { select: { encargados: true } } },
  });
  return NextResponse.json({ empresas });
}

const createSchema = z.object({
  nombre: z.string().min(2),
  ruc: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  try {
    const empresa = await prisma.empresa.create({
      data: {
        nombre: parsed.data.nombre.trim(),
        ruc: parsed.data.ruc?.trim() || null,
      },
    });
    return NextResponse.json({ empresa }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Empresa ya existe" }, { status: 409 });
  }
}
