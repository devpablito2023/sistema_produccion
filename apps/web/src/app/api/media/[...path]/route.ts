import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { resolveUploadPath } from "@/lib/storage";

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { path: parts } = await ctx.params;
  const relative = parts.join("/");
  try {
    const full = resolveUploadPath(relative);
    const buf = await readFile(full);
    const ext = relative.split(".").pop()?.toLowerCase();
    const type =
      ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : ext === "pdf"
            ? "application/pdf"
            : "image/jpeg";
    const disposition =
      ext === "pdf" ? `inline; filename="${parts[parts.length - 1]}"` : undefined;
    return new NextResponse(buf, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=3600",
        ...(disposition ? { "Content-Disposition": disposition } : {}),
      },
    });
  } catch {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }
}
