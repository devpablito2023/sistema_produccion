import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const CAMPO_COOKIE = "sp_campo_session";

export type CampoSession = {
  encargadoId: string;
  encargadoNombre: string;
  trabajoId: string;
  qrToken: string;
};

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET no configurado");
  return new TextEncoder().encode(secret);
}

export async function createCampoToken(session: CampoSession) {
  return new SignJWT({
    tipo: "campo",
    encargadoId: session.encargadoId,
    encargadoNombre: session.encargadoNombre,
    trabajoId: session.trabajoId,
    qrToken: session.qrToken,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.encargadoId)
    .setIssuedAt()
    .setExpirationTime("14h")
    .sign(getSecret());
}

export async function readCampoToken(token: string): Promise<CampoSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.tipo !== "campo") return null;
    if (
      typeof payload.encargadoId !== "string" ||
      typeof payload.trabajoId !== "string" ||
      typeof payload.qrToken !== "string"
    ) {
      return null;
    }
    return {
      encargadoId: payload.encargadoId,
      encargadoNombre: String(payload.encargadoNombre ?? ""),
      trabajoId: payload.trabajoId,
      qrToken: payload.qrToken,
    };
  } catch {
    return null;
  }
}

export async function getCampoSession(): Promise<CampoSession | null> {
  const jar = await cookies();
  const token = jar.get(CAMPO_COOKIE)?.value;
  if (!token) return null;
  return readCampoToken(token);
}

export async function getCampoSessionFromRequest(
  req: NextRequest,
): Promise<CampoSession | null> {
  const token = req.cookies.get(CAMPO_COOKIE)?.value;
  if (!token) return null;
  return readCampoToken(token);
}

export function setCampoCookie(res: NextResponse, token: string) {
  res.cookies.set(CAMPO_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 14,
  });
}

export function clearCampoCookie(res: NextResponse) {
  res.cookies.set(CAMPO_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
}
