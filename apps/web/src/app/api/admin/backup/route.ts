import { NextRequest, NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/api";
import { buildBackupExport, dryRunRestore } from "@/lib/backup";

export async function GET(req: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const url = new URL(req.url);
  // ?meta=1 → solo conteos (rápido para health/demo)
  if (url.searchParams.get("meta") === "1") {
    const backup = await buildBackupExport({ includeStorage: false });
    return NextResponse.json({
      version: backup.version,
      exportedAt: backup.exportedAt,
      counts: backup.counts,
      includeStorage: false,
    });
  }

  // Por defecto light (sin inventario storage). ?storage=1 incluye paths de uploads.
  const includeStorage = url.searchParams.get("storage") === "1";
  const backup = await buildBackupExport({ includeStorage });
  const body = JSON.stringify(backup);
  const filename = `backup-sp-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Restore dry-run: valida payload sin escribir */
export async function POST(req: NextRequest) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;

  const payload = await req.json();
  const result = dryRunRestore(payload);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
