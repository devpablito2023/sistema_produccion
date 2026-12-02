import { createHash, randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

function extFromMime(mime?: string, fallback = "bin") {
  if (!mime) return fallback;
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("pdf")) return "pdf";
  if (mime.includes("text")) return "txt";
  return fallback;
}

export async function saveEvidenceImage(opts: {
  buffer: Buffer;
  trabajoId: string;
  tipo: string;
  mime?: string;
}) {
  const ext = extFromMime(opts.mime, "jpg");
  const day = new Date().toISOString().slice(0, 10);
  const dir = path.join(UPLOAD_ROOT, "evidencias", day, opts.trabajoId);
  await mkdir(dir, { recursive: true });

  const name = `${opts.tipo.toLowerCase()}_${Date.now()}_${randomBytes(4).toString("hex")}.${ext}`;
  const full = path.join(dir, name);
  await writeFile(full, opts.buffer);

  const hash = createHash("sha256").update(opts.buffer).digest("hex");
  const relative = path.posix.join("evidencias", day, opts.trabajoId, name);
  return {
    relative,
    url: `/api/media/${relative}`,
    hash,
    bytes: opts.buffer.length,
  };
}

export async function savePlanoFile(opts: {
  buffer: Buffer;
  proyectoId: string;
  version: string;
  originalName: string;
  mime?: string;
}) {
  const ext =
    path.extname(opts.originalName).replace(".", "") ||
    extFromMime(opts.mime, "pdf");
  const dir = path.join(UPLOAD_ROOT, "planos", opts.proyectoId);
  await mkdir(dir, { recursive: true });
  const safeVersion = opts.version.replace(/[^a-zA-Z0-9._-]/g, "_");
  const name = `${safeVersion}_${Date.now()}_${randomBytes(3).toString("hex")}.${ext}`;
  const full = path.join(dir, name);
  await writeFile(full, opts.buffer);
  const hash = createHash("sha256").update(opts.buffer).digest("hex");
  const relative = path.posix.join("planos", opts.proyectoId, name);
  return {
    relative,
    url: `/api/media/${relative}`,
    hash,
    nombreArchivo: opts.originalName,
  };
}

export function uploadsRoot() {
  return UPLOAD_ROOT;
}

export function resolveUploadPath(relative: string) {
  const cleaned = relative.replace(/^\/+/, "").replace(/\.\./g, "");
  const full = path.join(UPLOAD_ROOT, cleaned);
  if (!full.startsWith(UPLOAD_ROOT)) {
    throw new Error("Ruta inválida");
  }
  return full;
}
