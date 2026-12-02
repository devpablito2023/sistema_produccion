import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperadmin } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const usuarios = await prisma.usuario.findMany({
    orderBy: { email: "asc" },
    select: {
      id: true,
      email: true,
      nombre: true,
      rol: true,
      activo: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ count: usuarios.length, usuarios });
}

const createSchema = z.object({
  email: z.string().email(),
  nombre: z.string().min(2),
  password: z.string().min(6),
  rol: z.enum(["SUPERADMIN", "GERENCIA", "ENCARGADO_PRODUCCION"]),
  activo: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const exists = await prisma.usuario.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json({ error: "Email ya registrado" }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.usuario.create({
    data: {
      email,
      nombre: parsed.data.nombre,
      rol: parsed.data.rol,
      passwordHash,
      activo: parsed.data.activo ?? true,
    },
    select: {
      id: true,
      email: true,
      nombre: true,
      rol: true,
      activo: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ ok: true, usuario: user }, { status: 201 });
}
