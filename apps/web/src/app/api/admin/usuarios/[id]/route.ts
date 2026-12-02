import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperadmin } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  nombre: z.string().min(2).optional(),
  rol: z.enum(["SUPERADMIN", "GERENCIA", "ENCARGADO_PRODUCCION"]).optional(),
  activo: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  if (id === auth.session.id && parsed.data.activo === false) {
    return NextResponse.json(
      { error: "No puedes desactivarte a ti mismo" },
      { status: 409 },
    );
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.nombre) data.nombre = parsed.data.nombre;
  if (parsed.data.rol) data.rol = parsed.data.rol;
  if (typeof parsed.data.activo === "boolean") data.activo = parsed.data.activo;
  if (parsed.data.password) data.passwordHash = await hashPassword(parsed.data.password);

  try {
    const usuario = await prisma.usuario.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        updatedAt: true,
      },
    });
    return NextResponse.json({ ok: true, usuario });
  } catch {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }
}
