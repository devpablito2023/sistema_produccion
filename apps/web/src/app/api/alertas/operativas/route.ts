import { NextResponse } from "next/server";
import { requireViewer } from "@/lib/api";
import { getAlertasOperativas } from "@/lib/alertas-operativas";

export async function GET() {
  const auth = await requireViewer();
  if ("error" in auth) return auth.error;

  const data = await getAlertasOperativas();
  return NextResponse.json(data);
}
