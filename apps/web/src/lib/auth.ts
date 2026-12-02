import { RolUsuario } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

export const AUTH_COOKIE = "sp_session";

export type SessionUser = {
  id: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
};

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET no configurado");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({
    email: user.email,
    nombre: user.nombre,
    rol: user.rol,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getSecret());
}

export async function readSessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      id: payload.sub,
      email: payload.email,
      nombre: String(payload.nombre ?? ""),
      rol: payload.rol as RolUsuario,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(AUTH_COOKIE)?.value;
  if (!token) return null;
  return readSessionToken(token);
}

export async function getSessionFromRequest(req: NextRequest): Promise<SessionUser | null> {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return null;
  return readSessionToken(token);
}

export function canManageTrabajos(rol: RolUsuario) {
  return rol === "SUPERADMIN" || rol === "ENCARGADO_PRODUCCION";
}

/** Lectura de WIP / informes / alertas (incluye gerencia) */
export function canViewProduccion(rol: RolUsuario) {
  return (
    rol === "SUPERADMIN" ||
    rol === "ENCARGADO_PRODUCCION" ||
    rol === "GERENCIA"
  );
}

export function isGerenciaOnly(rol: RolUsuario) {
  return rol === "GERENCIA";
}

export function isSuperadmin(rol: RolUsuario) {
  return rol === "SUPERADMIN";
}
