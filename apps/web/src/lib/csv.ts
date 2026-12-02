/** Parse CSV simple con cabecera. Soporta ; o , como separador. */
export function parseCsv(text: string): Record<string, string>[] {
  const normalized = text.replace(/^\uFEFF/, "").trim();
  if (!normalized) return [];

  const lines = normalized.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const headers = splitCsvLine(lines[0], sep).map((h) =>
    h.trim().toUpperCase().replace(/\s+/g, " "),
  );

  return lines.slice(1).map((line) => {
    const cols = splitCsvLine(line, sep);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cols[i] ?? "").trim();
    });
    return row;
  });
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseDateFlexible(value: string): Date | null {
  if (!value) return null;
  // DD/MM/YYYY
  const m = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  }
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`);
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Mapea cabeceras del ejemplo de datos.md a campos internos */
export function mapTrabajoRow(row: Record<string, string>) {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const found = Object.entries(row).find(
        ([h]) => h === k || h.replace(/\s+/g, " ") === k,
      );
      if (found?.[1]) return found[1];
    }
    return "";
  };

  return {
    codContenedor: get("COD DE CONTENEDOR", "COD", "COD_CONTENEDOR", "COD CONTENEDOR"),
    nomenclatura: get("NOMENCLATURA", "NOM"),
    cotizacion: get("COTIZACION", "COTIZACIÓN", "COT"),
    cliente: get("CLIENTE"),
    descripcion: get("DESCRIPCION", "DESCRIPCIÓN", "DESC"),
    inspeccion: get("INSPECCION", "INSPECCIÓN", "FECHA INSPECCION"),
  };
}
