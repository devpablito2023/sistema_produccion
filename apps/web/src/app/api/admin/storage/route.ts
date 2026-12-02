import { NextRequest, NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/api";
import { checkStorageIntegrity, planRetencionEvidencias } from "@/lib/backup";

export async function GET() {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const integrity = await checkStorageIntegrity();
  return NextResponse.json(integrity);
}

export async function POST(req: NextRequest) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => ({}));
  const accion = String(body.accion ?? "RETENCION").toUpperCase();
  if (accion !== "RETENCION") {
    return NextResponse.json({ error: "accion inválida" }, { status: 400 });
  }
  const dias = Number(body.dias ?? 365);
  const apply = body.apply === true;
  if (!Number.isFinite(dias) || dias < 30) {
    return NextResponse.json({ error: "dias mínimo 30" }, { status: 400 });
  }

  const result = await planRetencionEvidencias(dias, apply);
  return NextResponse.json(result);
}
