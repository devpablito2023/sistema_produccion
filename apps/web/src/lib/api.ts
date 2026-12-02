import { NextResponse } from "next/server";
import {
  canManageTrabajos,
  canViewProduccion,
  getSession,
  isSuperadmin,
  SessionUser,
} from "@/lib/auth";

export async function requireSession(): Promise<
  { session: SessionUser } | { error: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return { error: NextResponse.json({ error: "No autenticado" }, { status: 401 }) };
  }
  return { session };
}

export async function requireManager(): Promise<
  { session: SessionUser } | { error: NextResponse }
> {
  const result = await requireSession();
  if ("error" in result) return result;
  if (!canManageTrabajos(result.session.rol)) {
    return { error: NextResponse.json({ error: "Sin permiso" }, { status: 403 }) };
  }
  return result;
}

export async function requireViewer(): Promise<
  { session: SessionUser } | { error: NextResponse }
> {
  const result = await requireSession();
  if ("error" in result) return result;
  if (!canViewProduccion(result.session.rol)) {
    return { error: NextResponse.json({ error: "Sin permiso" }, { status: 403 }) };
  }
  return result;
}

export async function requireSuperadmin(): Promise<
  { session: SessionUser } | { error: NextResponse }
> {
  const result = await requireSession();
  if ("error" in result) return result;
  if (!isSuperadmin(result.session.rol)) {
    return { error: NextResponse.json({ error: "Solo SUPERADMIN" }, { status: 403 }) };
  }
  return result;
}
