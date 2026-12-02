/** Dibuja watermark (cod + nomenclatura + datetime) sobre una imagen File/Blob */
export async function watermarkPhoto(
  file: Blob,
  lines: string[],
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxW = 1600;
  const scale = Math.min(1, maxW / bitmap.width);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const pad = 12;
  const fontSize = Math.max(14, Math.round(w * 0.028));
  ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  const lineH = fontSize + 6;
  const boxH = pad * 2 + lines.length * lineH;
  const boxW = Math.min(
    w - 16,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2,
  );

  ctx.fillStyle = "rgba(28, 25, 23, 0.72)";
  ctx.fillRect(8, h - boxH - 8, boxW, boxH);
  ctx.fillStyle = "#fafaf9";
  lines.forEach((line, i) => {
    ctx.fillText(line, 8 + pad, h - boxH - 8 + pad + (i + 1) * lineH - 4);
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("No se pudo generar imagen"))),
      "image/jpeg",
      0.88,
    );
  });
}

export function stampLines(opts: {
  nomenclatura: string;
  codContenedor: string;
  when?: Date;
}) {
  const d = opts.when ?? new Date();
  const stamp = d.toLocaleString("es-PE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return [opts.nomenclatura, opts.codContenedor, stamp];
}
