import { NextRequest, NextResponse } from "next/server";
import { requireViewer } from "@/lib/api";
import { getInformeTrabajo } from "@/lib/informe-data";
import { buildInformePdf } from "@/lib/pdf-informe";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireViewer();
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const informe = await getInformeTrabajo(id);
  if (!informe) {
    return NextResponse.json({ error: "Trabajo no encontrado" }, { status: 404 });
  }

  const format = req.nextUrl.searchParams.get("format") ?? "pdf";

  if (format === "json") {
    return NextResponse.json({ informe });
  }

  const pdf = await buildInformePdf(informe);
  const filename = `informe-${informe.trabajo.nomenclatura}-${informe.trabajo.codContenedor}.pdf`;

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(pdf.length),
      "Cache-Control": "no-store",
    },
  });
}
