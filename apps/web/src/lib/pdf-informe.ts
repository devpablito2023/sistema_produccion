import PDFDocument from "pdfkit";
import { readFile } from "fs/promises";
import path from "path";
import { resolveUploadPath, uploadsRoot } from "@/lib/storage";
import type { getInformeTrabajo } from "@/lib/informe-data";

type Informe = NonNullable<Awaited<ReturnType<typeof getInformeTrabajo>>>;

function mediaPathFromUrl(url: string): string | null {
  const marker = "/api/media/";
  const idx = url.indexOf(marker);
  if (idx < 0) return null;
  const relative = url.slice(idx + marker.length).split("?")[0];
  try {
    return resolveUploadPath(relative);
  } catch {
    return null;
  }
}

function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  const x = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(x.getTime())) return String(d).slice(0, 10);
  return x.toLocaleString("es-PE", { timeZone: "America/Lima" });
}

export async function buildInformePdf(informe: Informe): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 48 });
  const chunks: Buffer[] = [];
  doc.on("data", (c) => chunks.push(c as Buffer));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const t = informe.trabajo;

  doc.fontSize(16).fillColor("#1c1917").text("Informe de trazabilidad", { continued: false });
  doc.moveDown(0.3);
  doc.fontSize(11).fillColor("#44403c").text("Control de Producción · borrador");
  doc.moveDown(0.8);

  doc.fontSize(14).fillColor("#1c1917").text(`${t.nomenclatura} · ${t.codContenedor}`);
  doc.fontSize(10).fillColor("#57534e");
  doc.text(`Cliente: ${t.cliente}`);
  doc.text(`Cotización: ${t.cotizacion}`);
  doc.text(`Descripción: ${t.descripcion}`);
  doc.text(`Estado: ${t.estado}`);
  doc.text(
    `Fecha inspección: ${t.fechaInspeccion ? String(t.fechaInspeccion).slice(0, 10) : "—"}`,
  );
  doc.text(`Encargado campo: ${t.encargado?.nombre ?? "—"}`);
  if (t.auditadoPor) doc.text(`Auditado por: ${t.auditadoPor}`);
  if (t.motivoReapertura) doc.text(`Motivo reapertura: ${t.motivoReapertura}`);
  doc.moveDown(0.6);

  doc.fontSize(12).fillColor("#1c1917").text("KPIs");
  doc.fontSize(10).fillColor("#44403c");
  doc.text(`Días invertidos: ${informe.kpis.diasInvertidos}`);
  doc.text(`Persona·días: ${informe.kpis.personaDias}`);
  doc.text(
    `Evidencias: ${informe.resumen.evidencias} · Incidentes: ${informe.resumen.incidentes} · Inspecciones: ${informe.resumen.inspecciones}`,
  );
  doc.moveDown(0.5);

  doc.fontSize(12).fillColor("#1c1917").text("Personas por día");
  doc.fontSize(9).fillColor("#44403c");
  if (informe.jornadas.length === 0) {
    doc.text("Sin jornadas registradas");
  } else {
    for (const j of informe.jornadas) {
      doc.text(
        `${j.fecha} · ${j.personasCount} pers.${j.cierrePendiente ? " · cierre pendiente" : ""}`,
      );
    }
  }
  doc.moveDown(0.5);

  doc.fontSize(12).fillColor("#1c1917").text("Planos");
  doc.fontSize(9).fillColor("#44403c");
  if (informe.planos.length === 0) {
    doc.text("Sin planos");
  } else {
    for (const p of informe.planos) {
      doc.text(
        `${p.version}${p.vigente ? " (vigente)" : ""} · ${p.nombreArchivo} · ${fmtDate(p.createdAt)}`,
      );
    }
  }
  doc.moveDown(0.5);

  doc.fontSize(12).fillColor("#1c1917").text("Timeline de evidencias");
  doc.moveDown(0.2);

  let thumbs = 0;
  for (const ev of informe.timeline) {
    if (doc.y > 720) doc.addPage();
    doc.fontSize(9).fillColor("#1c1917");
    doc.text(
      `${fmtDate(ev.createdAt)} · ${ev.tipo} · ${ev.autorRol}${ev.severidad ? ` · ${ev.severidad}` : ""}`,
    );
    if (ev.nota) {
      doc.fontSize(8).fillColor("#57534e").text(ev.nota, { width: 480 });
    }

    const filePath = mediaPathFromUrl(ev.url);
    const isImage =
      filePath &&
      /\.(jpe?g|png|webp)$/i.test(filePath) &&
      thumbs < 24;
    if (isImage && filePath) {
      try {
        const buf = await readFile(filePath);
        if (buf.length > 100 && buf.length < 8_000_000) {
          if (doc.y > 680) doc.addPage();
          doc.image(buf, { fit: [120, 90] });
          doc.moveDown(0.3);
          thumbs += 1;
        }
      } catch {
        // miniatura omitida
      }
    }
    doc.moveDown(0.35);
  }

  doc.moveDown(0.5);
  doc.fontSize(8).fillColor("#a8a29e");
  doc.text(
    `Generado ${new Date().toLocaleString("es-PE", { timeZone: "America/Lima" })} · uploads: ${path.basename(uploadsRoot())}`,
  );

  doc.end();
  return done;
}
