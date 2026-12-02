import { NextRequest, NextResponse } from "next/server";
import { requireManager } from "@/lib/api";
import { mapTrabajoRow, parseCsv, parseDateFlexible } from "@/lib/csv";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const auth = await requireManager();
  if ("error" in auth) return auth.error;

  const contentType = req.headers.get("content-type") ?? "";
  let raw = "";

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Falta archivo CSV" }, { status: 400 });
    }
    raw = await file.text();
  } else if (contentType.includes("application/json")) {
    const body = await req.json();
    raw = String(body.csv ?? body.text ?? "");
  } else {
    raw = await req.text();
  }

  const rows = parseCsv(raw);
  if (rows.length === 0) {
    return NextResponse.json(
      { error: "CSV vacío o sin cabecera válida" },
      { status: 400 },
    );
  }

  const created: string[] = [];
  const updated: string[] = [];
  const errors: Array<{ row: number; error: string }> = [];

  for (let i = 0; i < rows.length; i++) {
    const mapped = mapTrabajoRow(rows[i]);
    if (!mapped.codContenedor || !mapped.cotizacion || !mapped.nomenclatura) {
      errors.push({
        row: i + 2,
        error: "Faltan COD, COTIZACION o NOMENCLATURA",
      });
      continue;
    }

    try {
      const clienteNombre =
        mapped.cliente || `Cliente ${mapped.cotizacion}`;
      const cliente = await prisma.cliente.upsert({
        where: { nombre: clienteNombre },
        update: {},
        create: { nombre: clienteNombre },
      });

      const proyecto = await prisma.proyecto.upsert({
        where: { cotizacion: mapped.cotizacion },
        update: {
          clienteId: cliente.id,
        },
        create: {
          cotizacion: mapped.cotizacion,
          descripcion: mapped.descripcion || `Proyecto ${mapped.cotizacion}`,
          clienteId: cliente.id,
        },
      });

      const existing = await prisma.trabajo.findUnique({
        where: {
          proyectoId_codContenedor: {
            proyectoId: proyecto.id,
            codContenedor: mapped.codContenedor,
          },
        },
      });

      const fechaInspeccion = parseDateFlexible(mapped.inspeccion);

      if (existing) {
        await prisma.trabajo.update({
          where: { id: existing.id },
          data: {
            nomenclatura: mapped.nomenclatura,
            descripcion: mapped.descripcion || existing.descripcion,
            fechaInspeccion: fechaInspeccion ?? existing.fechaInspeccion,
          },
        });
        updated.push(mapped.codContenedor);
      } else {
        await prisma.trabajo.create({
          data: {
            proyectoId: proyecto.id,
            codContenedor: mapped.codContenedor,
            nomenclatura: mapped.nomenclatura,
            descripcion: mapped.descripcion || mapped.nomenclatura,
            fechaInspeccion,
          },
        });
        created.push(mapped.codContenedor);
      }
    } catch (e) {
      errors.push({
        row: i + 2,
        error: e instanceof Error ? e.message : "Error desconocido",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    total: rows.length,
    created: created.length,
    updated: updated.length,
    errors,
    createdCodes: created,
    updatedCodes: updated,
  });
}
