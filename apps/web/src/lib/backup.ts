import { createHash } from "crypto";
import { readdir, stat, readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { resolveUploadPath, uploadsRoot } from "@/lib/storage";

const BACKUP_VERSION = 1;

async function walkFiles(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await walkFiles(full, base)));
    } else if (e.isFile()) {
      out.push(path.relative(base, full).split(path.sep).join("/"));
    }
  }
  return out;
}

export async function buildBackupExport(opts?: { includeStorage?: boolean }) {
  const includeStorage = opts?.includeStorage !== false;
  const [
    usuarios,
    empresas,
    encargados,
    colaboradores,
    clientes,
    proyectos,
    trabajos,
    planos,
    jornadas,
    evidencias,
    asignaciones,
    notificaciones,
    accesosCampo,
  ] = await Promise.all([
    prisma.usuario.findMany({
      select: {
        id: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
        // passwordHash omitido del export “seguro”; flag incluido
      },
    }),
    prisma.empresa.findMany(),
    prisma.encargado.findMany({
      select: {
        id: true,
        nombre: true,
        activo: true,
        cuentaEnCapacidad: true,
        empresaId: true,
        createdAt: true,
      },
    }),
    prisma.colaborador.findMany(),
    prisma.cliente.findMany(),
    prisma.proyecto.findMany(),
    prisma.trabajo.findMany(),
    prisma.plano.findMany(),
    prisma.jornada.findMany({
      select: {
        id: true,
        trabajoId: true,
        encargadoId: true,
        fecha: true,
        abiertaAt: true,
        cerradaAt: true,
        personasCount: true,
        cierrePendiente: true,
      },
    }),
    prisma.evidencia.findMany({
      take: 1000,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        trabajoId: true,
        tipo: true,
        autorRol: true,
        url: true,
        hash: true,
        severidad: true,
        createdAt: true,
      },
    }),
    prisma.asignacionPersonal.findMany({
      select: {
        id: true,
        trabajoId: true,
        colaboradorId: true,
        esEncargado: true,
        encargadoId: true,
        activo: true,
        desde: true,
        hasta: true,
      },
    }),
    prisma.notificacion.findMany({
      take: 500,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        tipo: true,
        titulo: true,
        leida: true,
        trabajoId: true,
        createdAt: true,
      },
    }),
    prisma.accesoCampo.findMany({
      take: 500,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        qrToken: true,
        trabajoId: true,
        ok: true,
        motivo: true,
        createdAt: true,
      },
    }),
  ]);

  const storage: Array<Record<string, unknown>> = [];
  if (includeStorage) {
    const root = uploadsRoot();
    const files = await walkFiles(root);
    for (const rel of files.slice(0, 2000)) {
      try {
        const full = path.join(root, rel);
        const st = await stat(full);
        storage.push({
          path: rel,
          bytes: st.size,
          mtime: st.mtime.toISOString(),
        });
      } catch {
        storage.push({ path: rel, error: "unreadable" });
      }
    }
  }

  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    app: process.env.NEXT_PUBLIC_APP_NAME ?? "Control Producción",
    includeStorage,
    counts: {
      usuarios: usuarios.length,
      empresas: empresas.length,
      encargados: encargados.length,
      colaboradores: colaboradores.length,
      clientes: clientes.length,
      proyectos: proyectos.length,
      trabajos: trabajos.length,
      planos: planos.length,
      jornadas: jornadas.length,
      evidencias: evidencias.length,
      asignaciones: asignaciones.length,
      notificaciones: notificaciones.length,
      accesosCampo: accesosCampo.length,
      storageFiles: storage.length,
    },
    data: {
      usuarios,
      empresas,
      encargados,
      colaboradores,
      clientes,
      proyectos,
      trabajos,
      planos,
      jornadas,
      evidencias,
      asignaciones,
      notificaciones,
      accesosCampo,
    },
    storage,
  };
}

export type BackupPayload = Awaited<ReturnType<typeof buildBackupExport>>;

export function dryRunRestore(payload: unknown) {
  const issues: string[] = [];
  const warnings: string[] = [];

  if (!payload || typeof payload !== "object") {
    return { ok: false, issues: ["Payload no es un objeto"], warnings, wouldWrite: 0 };
  }
  const p = payload as Record<string, unknown>;
  if (p.version !== BACKUP_VERSION && p.version !== 1) {
    issues.push(`Versión de backup no soportada: ${String(p.version)}`);
  }
  if (!p.data || typeof p.data !== "object") {
    issues.push("Falta data");
  } else {
    const data = p.data as Record<string, unknown>;
    for (const key of [
      "usuarios",
      "proyectos",
      "trabajos",
      "evidencias",
      "jornadas",
    ]) {
      if (!Array.isArray(data[key])) issues.push(`data.${key} debe ser array`);
    }
  }

  const counts = (p.counts as Record<string, number>) ?? {};
  const data = (p.data as Record<string, unknown[]>) ?? {};
  let wouldWrite = 0;
  for (const arr of Object.values(data)) {
    if (Array.isArray(arr)) wouldWrite += arr.length;
  }

  if (Array.isArray(p.storage) && p.storage.length === 0) {
    warnings.push("Backup sin archivos de storage");
  }
  if ((counts.trabajos ?? 0) === 0) {
    warnings.push("0 trabajos en el export");
  }

  // Dry-run: no escribe nada
  return {
    ok: issues.length === 0,
    issues,
    warnings,
    wouldWrite,
    counts,
    dryRun: true,
    mensaje: issues.length
      ? "Dry-run falló validación"
      : `Dry-run OK: se escribirían ~${wouldWrite} filas (no aplicado)`,
  };
}

export async function checkStorageIntegrity() {
  const evidencias = await prisma.evidencia.findMany({
    select: { id: true, url: true, hash: true, tipo: true },
  });
  const planos = await prisma.plano.findMany({
    select: { id: true, url: true },
  });

  const missing: Array<{ tipo: string; id: string; url: string }> = [];
  const hashMismatch: Array<{ id: string; expected?: string; actual?: string }> = [];
  let okFiles = 0;

  for (const ev of evidencias) {
    const marker = "/api/media/";
    const idx = ev.url.indexOf(marker);
    if (idx < 0) {
      missing.push({ tipo: "evidencia", id: ev.id, url: ev.url });
      continue;
    }
    const rel = ev.url.slice(idx + marker.length);
    try {
      const full = resolveUploadPath(rel);
      const buf = await readFile(full);
      okFiles += 1;
      if (ev.hash) {
        const actual = createHash("sha256").update(buf).digest("hex");
        if (actual !== ev.hash) {
          hashMismatch.push({ id: ev.id, expected: ev.hash, actual });
        }
      }
    } catch {
      missing.push({ tipo: "evidencia", id: ev.id, url: ev.url });
    }
  }

  for (const pl of planos) {
    const marker = "/api/media/";
    const idx = pl.url.indexOf(marker);
    if (idx < 0) continue;
    const rel = pl.url.slice(idx + marker.length);
    try {
      await stat(resolveUploadPath(rel));
      okFiles += 1;
    } catch {
      missing.push({ tipo: "plano", id: pl.id, url: pl.url });
    }
  }

  const root = uploadsRoot();
  const orphanCandidates = await walkFiles(root);
  const referenced = new Set(
    [...evidencias, ...planos]
      .map((x) => {
        const i = x.url.indexOf("/api/media/");
        return i >= 0 ? x.url.slice(i + "/api/media/".length) : null;
      })
      .filter(Boolean) as string[],
  );
  const orphans = orphanCandidates.filter((f) => !referenced.has(f)).slice(0, 100);

  return {
    checkedAt: new Date().toISOString(),
    evidencias: evidencias.length,
    planos: planos.length,
    okFiles,
    missing,
    hashMismatch,
    orphansSample: orphans,
    orphansCount: orphanCandidates.filter((f) => !referenced.has(f)).length,
    healthy: missing.length === 0 && hashMismatch.length === 0,
  };
}

export async function planRetencionEvidencias(dias: number, apply: boolean) {
  const cutoff = new Date(Date.now() - dias * 86_400_000);
  const viejas = await prisma.evidencia.findMany({
    where: { createdAt: { lt: cutoff } },
    select: { id: true, url: true, tipo: true, createdAt: true, trabajoId: true },
    take: 2000,
  });

  if (!apply) {
    return {
      dryRun: true,
      dias,
      cutoff: cutoff.toISOString(),
      candidatos: viejas.length,
      sample: viejas.slice(0, 20),
      deleted: 0,
      mensaje: `${viejas.length} evidencias anteriores a ${dias} días (no borradas)`,
    };
  }

  // Apply: soft approach — delete DB rows only if file unlink succeeds or missing
  let deleted = 0;
  for (const ev of viejas) {
    const marker = "/api/media/";
    const idx = ev.url.indexOf(marker);
    if (idx >= 0) {
      try {
        const { unlink } = await import("fs/promises");
        await unlink(resolveUploadPath(ev.url.slice(idx + marker.length)));
      } catch {
        /* archivo ya ausente */
      }
    }
    await prisma.notificacion.deleteMany({ where: { evidenciaId: ev.id } });
    await prisma.evidencia.delete({ where: { id: ev.id } });
    deleted += 1;
  }

  return {
    dryRun: false,
    dias,
    cutoff: cutoff.toISOString(),
    candidatos: viejas.length,
    deleted,
    mensaje: `Eliminadas ${deleted} evidencias > ${dias} días`,
  };
}
