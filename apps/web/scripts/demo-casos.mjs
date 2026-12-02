#!/usr/bin/env node
/**
 * Casos demo de funcionalidades (Sprints 0–8)
 * Uso: node scripts/demo-casos.mjs
 * Requiere: app en BASE_URL (default http://127.0.0.1:3015) y seed aplicado
 */
import { spawnSync } from "child_process";
import { writeFileSync, mkdirSync, rmSync, readFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3015";
const DIR = join(tmpdir(), `sp-demo-${Date.now()}`);
mkdirSync(DIR, { recursive: true });

const jarAdmin = join(DIR, "admin.txt");
const jarCampo = join(DIR, "campo.txt");
const jarSa = join(DIR, "sa.txt");
const results = [];

function jpeg(path, label = "DEMO") {
  const body = Buffer.alloc(1200, 0x20);
  Buffer.from(`${label} `).copy(body);
  const parts = [
    Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
      0x01, 0x00, 0x01, 0x00, 0x00,
    ]),
    Buffer.from([0xff, 0xfe, (body.length >> 8) & 0xff, body.length & 0xff]),
    body,
    Buffer.from([0xff, 0xd9]),
  ];
  writeFileSync(path, Buffer.concat(parts));
  return path;
}

function pdf(path, label) {
  writeFileSync(
    path,
    Buffer.concat([
      Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"),
      Buffer.from(`${label} `.repeat(30)),
    ]),
  );
  return path;
}

function curl(args, jar) {
  const cmd = ["curl", "-sS", ...args];
  if (jar?.read) cmd.push("-b", jar.read);
  if (jar?.write) cmd.push("-c", jar.write);
  const r = spawnSync(cmd[0], cmd.slice(1), { encoding: "utf8", maxBuffer: 10_000_000 });
  if (r.status !== 0) {
    return { ok: false, error: r.stderr || r.stdout || `curl exit ${r.status}`, raw: r.stdout };
  }
  try {
    return { ok: true, data: JSON.parse(r.stdout || "null"), raw: r.stdout };
  } catch {
    return { ok: false, error: "JSON inválido", raw: r.stdout };
  }
}

function api(method, path, { jar, json, form, writeJar } = {}) {
  const args = ["-X", method, `${BASE}${path}`];
  if (json) {
    args.push("-H", "Content-Type: application/json", "-d", JSON.stringify(json));
  }
  if (form) {
    for (const [k, v] of Object.entries(form.fields || {})) args.push("-F", `${k}=${v}`);
    for (const [k, file] of Object.entries(form.files || {})) {
      const mime = file.endsWith(".pdf") ? "application/pdf" : "image/jpeg";
      args.push("-F", `${k}=@${file};type=${mime}`);
    }
  }
  return curl(args, {
    read: jar,
    write: writeJar,
  });
}

function case_(id, title, fn) {
  process.stdout.write(`\n▸ ${id} ${title} … `);
  try {
    const detail = fn() || "";
    results.push({ id, title, pass: true, detail });
    console.log("PASS" + (detail ? ` — ${detail}` : ""));
  } catch (e) {
    results.push({ id, title, pass: false, detail: e.message || String(e) });
    console.log("FAIL — " + (e.message || e));
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

console.log(`\n=== Casos demo Control Producción ===\nBase: ${BASE}\nAssets: ${DIR}`);

const foto = jpeg(join(DIR, "foto.jpg"), "FOTO");
const foto2 = jpeg(join(DIR, "foto2.jpg"), "FOTO2");
const plano1 = pdf(join(DIR, "plano_v1.pdf"), "PLANO-V1");
const plano2 = pdf(join(DIR, "plano_v2.pdf"), "PLANO-V2");

let luis, colabs, trabajosOlsen, trabajosDriscoll, proyOlsen, proyDriscoll;
const tokens = {};

case_("D01", "Login EP (auth admin)", () => {
  const r = api("POST", "/api/auth/login", {
    writeJar: jarAdmin,
    json: { email: "produccion@sp.local", password: "admin123" },
  });
  assert(r.ok && r.data?.user?.rol === "ENCARGADO_PRODUCCION", r.error || "login falló");
  return r.data.user.email;
});

case_("D02", "Listar trabajos por cotización Olsen", () => {
  const r = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  assert(r.ok && r.data.count >= 7, r.error || "sin trabajos Olsen");
  trabajosOlsen = r.data.trabajos;
  for (const t of trabajosOlsen) tokens[t.nomenclatura] = t.qrToken;
  return `${r.data.count} trabajos`;
});

case_("D03", "Capacidad encargado Luis Pablo", () => {
  const r = api("GET", "/api/encargados", { jar: jarAdmin });
  assert(r.ok, r.error);
  luis = r.data.encargados.find((e) => e.nombre.includes("Luis Pablo"));
  assert(luis, "Luis Pablo no encontrado");
  assert(luis.capacidad >= 5, "capacidad inesperada");
  colabs = luis.colaboradores.map((c) => c.id);
  return `cupo ${luis.capacidad}, colabs ${colabs.length}`;
});

case_("D04", "Import CSV / upsert trabajos", () => {
  const csv = `COD DE CONTENEDOR,NOMENCLATURA,COTIZACION,CLIENTE,DESCRIPCION,INSPECCION
DEMO-CAOS-1,DM-01,10020261361,ZGROUP USA LLC // OLSEN BROTHERS RANCHES,TRABAJO DEMO CASOS,25/05/2026
`;
  const r = api("POST", "/api/proyectos/import", {
    jar: jarAdmin,
    json: { csv },
  });
  assert(r.ok && r.data.ok, r.error || JSON.stringify(r.data));
  return `created ${r.data.created}, updated ${r.data.updated}`;
});

case_("D05", "Alta proyecto + planos v1→v2 (Driscolls)", () => {
  const proys = api("GET", "/api/proyectos", { jar: jarAdmin });
  assert(proys.ok, proys.error);
  proyDriscoll = proys.data.proyectos.find((p) => p.cotizacion === "10020261175");
  proyOlsen = proys.data.proyectos.find((p) => p.cotizacion === "10020261361");
  assert(proyDriscoll && proyOlsen, "faltan proyectos seed");

  const v1 = api("POST", `/api/proyectos/${proyDriscoll.id}/planos`, {
    jar: jarAdmin,
    form: {
      fields: { version: "demo-v1", notas: "Caso demo v1", vigente: "true" },
      files: { archivo: plano1 },
    },
  });
  assert(v1.ok && v1.data.plano?.version === "demo-v1", v1.error || "v1 fail");

  const v2 = api("POST", `/api/proyectos/${proyDriscoll.id}/planos`, {
    jar: jarAdmin,
    form: {
      fields: { version: "demo-v2", notas: "Caso demo v2 vigente", vigente: "true" },
      files: { archivo: plano2 },
    },
  });
  assert(v2.ok && v2.data.plano?.vigente === true, v2.error || "v2 fail");

  const hist = api("GET", `/api/proyectos/${proyDriscoll.id}/planos`, { jar: jarAdmin });
  const vigente = hist.data.planos.find((p) => p.vigente);
  assert(vigente?.version === "demo-v2", "vigente no es demo-v2");
  return `historial ${hist.data.planos.length}, vigente ${vigente.version}`;
});

case_("D06", "Asignar OB-01/02/03 y DR01 a Luis", () => {
  const all = api("GET", "/api/trabajos", { jar: jarAdmin });
  assert(all.ok, all.error);
  const pick = (noms) =>
    all.data.trabajos.filter((t) => noms.includes(t.nomenclatura)).map((t) => t.id);
  const ids = pick(["OB-01", "OB-02", "OB-03", "DR01"]);
  assert(ids.length === 4, `esperaba 4 ids, got ${ids.length}`);
  const r = api("POST", "/api/trabajos/asignar", {
    jar: jarAdmin,
    json: { trabajoIds: ids, encargadoId: luis.id },
  });
  assert(
    r.ok && r.data.asignados?.length === 4,
    r.data?.error || r.error || "asignar falló",
  );
  // refresh tokens
  const olsen = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  const dri = api("GET", "/api/trabajos?cotizacion=10020261175", { jar: jarAdmin });
  for (const t of [...olsen.data.trabajos, ...dri.data.trabajos]) {
    tokens[t.nomenclatura] = t.qrToken;
  }
  return r.data.asignados.map((a) => a.nomenclatura).join(", ");
});

case_("D07", "QR traveler OB-02", () => {
  const t = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin }).data.trabajos.find(
    (x) => x.nomenclatura === "OB-02",
  );
  const r = api("GET", `/api/trabajos/${t.id}/qr`, { jar: jarAdmin });
  assert(r.ok && r.data.qrDataUrl?.startsWith("data:image"), r.error || "sin QR");
  tokens["OB-02"] = t.qrToken;
  return r.data.url;
});

case_("D08", "Campo PIN + plano vigente en DR01", () => {
  if (!tokens["DR01"]) {
    const dri = api("GET", "/api/trabajos?cotizacion=10020261175", { jar: jarAdmin });
    const dr01 = dri.data.trabajos.find((t) => t.nomenclatura === "DR01");
    assert(dr01, "DR01 no existe");
    if (!dr01.encargado) {
      api("POST", "/api/trabajos/asignar", {
        jar: jarAdmin,
        json: { trabajoIds: [dr01.id], encargadoId: luis.id },
      });
    }
    tokens["DR01"] = dri.data.trabajos.find((t) => t.nomenclatura === "DR01")?.qrToken || dr01.qrToken;
  }
  const token = tokens["DR01"];
  assert(token, "sin token DR01");
  const login = api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: token, pin: "1234" },
  });
  assert(login.ok && login.data.ok, login.error || "PIN falló");
  const vista = api("GET", `/api/campo/trabajos/${token}`, { jar: jarCampo });
  assert(vista.ok && vista.data.trabajo.autenticado, vista.error || "no auth campo");
  assert(vista.data.planoVigente?.version === "demo-v2", "campo no ve demo-v2");
  return `plano ${vista.data.planoVigente.version}`;
});

case_("D09", "Reset cupo (pausar activos Luis) y asignar 2+2+2", () => {
  // Desbloquear PIN si un demo previo rate-limité tokens de capacidad
  const saLogin = api("POST", "/api/auth/login", {
    writeJar: jarSa,
    json: { email: "superadmin@sp.local", password: "admin123" },
  });
  if (saLogin.ok) {
    for (const nom of ["OB-01", "OB-02", "OB-03", "DR01", "OB-07"]) {
      if (!tokens[nom]) continue;
      api("DELETE", `/api/campo/accesos?qrToken=${encodeURIComponent(tokens[nom])}`, {
        jar: jarSa,
      });
    }
  }

  // Liberar TODO cupo de Luis (incluye REABIERTO/OB-07 de corridas previas)
  const all = api("GET", "/api/trabajos", { jar: jarAdmin });
  const mios = all.data.trabajos.filter(
    (t) =>
      t.encargado?.id === luis.id &&
      ["EN_CURSO", "ASIGNADO", "REABIERTO", "PAUSADO"].includes(t.estado),
  );
  for (const t of mios) {
    const login = api("POST", "/api/campo/auth", {
      writeJar: jarCampo,
      json: { qrToken: t.qrToken, pin: "1234" },
    });
    if (!login.ok) continue; // rate-limit / estado no operable
    api("PUT", `/api/campo/trabajos/${t.qrToken}/personal`, {
      jar: jarCampo,
      json: { colaboradorIds: [], incluirEncargado: false },
    });
    if (["EN_CURSO", "ASIGNADO", "REABIERTO"].includes(t.estado)) {
      api("POST", `/api/campo/trabajos/${t.qrToken}/pausar`, { jar: jarCampo });
    }
  }

  function ensureJornadaHoy(token) {
    const j = api("GET", `/api/campo/trabajos/${token}/jornada`, { jar: jarCampo });
    if (j.ok && (j.data.jornadaAbiertaHoy || j.data.jornadaCerradaHoy) && !j.data.bloqueaHastaAbrir) {
      return;
    }
    if (j.ok && j.data.jornadaCerradaHoy) return;
    const open = api("POST", `/api/campo/trabajos/${token}/jornada/abrir`, {
      jar: jarCampo,
      form: {
        fields: { nota: "Apertura automática demo capacidad" },
        files: { foto },
      },
    });
    // si ya estaba abierta, ignorar; si bloqueo raro, fallar claro
    if (!open.ok && !String(open.data?.error || "").includes("ya está abierta")) {
      // intentar seguir si solo estaba abierta
      const j2 = api("GET", `/api/campo/trabajos/${token}/jornada`, { jar: jarCampo });
      assert(
        j2.ok && (j2.data.jornadaAbiertaHoy || !j2.data.bloqueaHastaAbrir),
        open.data?.error || open.error || "no pudo abrir jornada hoy",
      );
    }
  }

  function putCrew(nom, ids, incluirEncargado = false) {
    const token = tokens[nom];
    api("POST", "/api/campo/auth", {
      writeJar: jarCampo,
      json: { qrToken: token, pin: "1234" },
    });
    api("POST", `/api/campo/trabajos/${token}/reanudar`, { jar: jarCampo });
    ensureJornadaHoy(token);
    const r = api("PUT", `/api/campo/trabajos/${token}/personal`, {
      jar: jarCampo,
      json: { colaboradorIds: ids, incluirEncargado },
    });
    assert(r.ok, `${nom}: ${r.data?.error || r.error}`);
    return r.data;
  }

  // clear OB-01/02/03 first
  for (const nom of ["OB-01", "OB-02", "OB-03"]) {
    api("POST", "/api/campo/auth", {
      writeJar: jarCampo,
      json: { qrToken: tokens[nom], pin: "1234" },
    });
    api("POST", `/api/campo/trabajos/${tokens[nom]}/reanudar`, { jar: jarCampo });
    ensureJornadaHoy(tokens[nom]);
    api("PUT", `/api/campo/trabajos/${tokens[nom]}/personal`, {
      jar: jarCampo,
      json: { colaboradorIds: [], incluirEncargado: false },
    });
  }

  putCrew("OB-01", [colabs[0], colabs[1]]);
  putCrew("OB-02", [colabs[2], colabs[3]]);
  const a3 = putCrew("OB-03", [colabs[4]], true);
  // Releer capacidad fresca (evita race de cupo residual)
  const cap = api("GET", `/api/encargados/${luis.id}`, { jar: jarAdmin });
  const occ = cap.data?.encargado?.capacidad?.ocupados ?? a3.capacidad?.ocupados;
  assert(
    occ === 6,
    `ocupados=${occ} · resumen=${a3.capacidad?.resumenOcupacion} · cap=${JSON.stringify(cap.data?.encargado?.capacidad)}`,
  );
  return a3.capacidad.resumenOcupacion;
});

case_("D10", "Bloqueo por sobreasignación", () => {
  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: tokens["OB-01"], pin: "1234" },
  });
  const r = api("PUT", `/api/campo/trabajos/${tokens["OB-01"]}/personal`, {
    jar: jarCampo,
    json: {
      colaboradorIds: [colabs[0], colabs[1], colabs[2]],
      incluirEncargado: true,
    },
  });
  assert(!r.ok || r.data?.error, "debía fallar capacidad");
  assert(String(r.data?.error || "").includes("Capacidad"), r.data?.error || "sin msg capacidad");
  return r.data.error.slice(0, 90);
});

case_("D11", "Pausar OB-03 y mover cupo a OB-01", () => {
  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: tokens["OB-03"], pin: "1234" },
  });
  const p = api("POST", `/api/campo/trabajos/${tokens["OB-03"]}/pausar`, { jar: jarCampo });
  assert(p.ok && p.data.estado === "PAUSADO", p.error || "pausa fail");
  assert(p.data.capacidad.disponibles >= 2, "no liberó cupo");

  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: tokens["OB-01"], pin: "1234" },
  });
  const move = api("PUT", `/api/campo/trabajos/${tokens["OB-01"]}/personal`, {
    jar: jarCampo,
    json: {
      colaboradorIds: [colabs[0], colabs[1], colabs[4]],
      incluirEncargado: true,
    },
  });
  assert(move.ok, move.data?.error || move.error);
  return move.data.capacidad.resumenOcupacion;
});

case_("D12", "Jornada día 1: abrir + avance + cerrar (OB-02)", () => {
  const token = tokens["OB-02"];
  // Fechas únicas (evita colisión con jornadas ya cerradas en corridas previas)
  const day = new Date(Date.UTC(2029, 0, 1 + (Date.now() % 350))).toISOString().slice(0, 10);
  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: token, pin: "1234" },
  });
  const open = api("POST", `/api/campo/trabajos/${token}/jornada/abrir`, {
    jar: jarCampo,
    form: { fields: { fecha: day, nota: "Inicio demo D12" }, files: { foto } },
  });
  assert(open.ok, open.data?.error || open.error);
  const av = api("POST", `/api/campo/trabajos/${token}/evidencias`, {
    jar: jarCampo,
    form: {
      fields: { fecha: day, tipo: "AVANCE", nota: "Avance demo" },
      files: { foto: foto2 },
    },
  });
  assert(av.ok, av.data?.error || av.error);
  const close = api("POST", `/api/campo/trabajos/${token}/jornada/cerrar`, {
    jar: jarCampo,
    form: { fields: { fecha: day, nota: "Cierre demo D12" }, files: { foto } },
  });
  assert(close.ok && close.data.jornada?.cerradaAt, close.data?.error || close.error);
  return `${day} · personas ${close.data.jornada.personasCount}`;
});

case_("D13", "Cierre pendiente bloquea hasta foto de arranque", () => {
  const token = tokens["OB-02"];
  // Fechas únicas lejos de corridas previas (evita jornadaHoy ya abierta)
  const base = new Date(Date.UTC(2030, 2, 1 + (Date.now() % 250)));
  const dayOpen = base.toISOString().slice(0, 10);
  const dayNext = new Date(base.getTime() + 86_400_000).toISOString().slice(0, 10);
  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: token, pin: "1234" },
  });
  const open = api("POST", `/api/campo/trabajos/${token}/jornada/abrir`, {
    jar: jarCampo,
    form: { fields: { fecha: dayOpen, nota: "Sin cierre" }, files: { foto } },
  });
  assert(open.ok, open.data?.error || open.error);

  const j = api("GET", `/api/campo/trabajos/${token}/jornada?fecha=${dayNext}`, {
    jar: jarCampo,
  });
  assert(
    j.ok && j.data.bloqueaHastaAbrir === true,
    `no marcó bloqueo día siguiente (${dayOpen}→${dayNext}): ${JSON.stringify(j.data)}`,
  );

  const open2 = api("POST", `/api/campo/trabajos/${token}/jornada/abrir`, {
    jar: jarCampo,
    form: {
      fields: { fecha: dayNext, nota: "Arranque tras omisión" },
      files: { foto },
    },
  });
  assert(
    open2.ok && open2.data.cierreAnteriorPendienteResuelto === true,
    open2.data?.error || open2.error,
  );
  return `${dayOpen}→${dayNext} bloqueo=${j.data.bloqueaHastaAbrir}`;
});

case_("D14", "Incidente ALTA + alerta EP (DR01)", () => {
  if (!tokens["DR01"]) {
    const dri = api("GET", "/api/trabajos?cotizacion=10020261175", { jar: jarAdmin });
    const dr01 = dri.data.trabajos.find((t) => t.nomenclatura === "DR01");
    assert(dr01?.qrToken, "DR01 sin token");
    tokens["DR01"] = dr01.qrToken;
  }
  const token = tokens["DR01"];
  const day = "2026-06-05";
  const login = api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: token, pin: "1234" },
  });
  assert(login.ok && login.data.ok, login.error || login.data?.error || "PIN DR01");
  api("POST", `/api/campo/trabajos/${token}/jornada/abrir`, {
    jar: jarCampo,
    form: { fields: { fecha: day, nota: "Jornada incidente" }, files: { foto } },
  });
  const inc = api("POST", `/api/campo/trabajos/${token}/evidencias`, {
    jar: jarCampo,
    form: {
      fields: {
        fecha: day,
        tipo: "INCIDENTE",
        severidad: "ALTA",
        nota: "Demo: falta material puerta seccional",
      },
      files: { foto: foto2 },
    },
  });
  assert(inc.ok && inc.data.alertaEnviada === true, inc.data?.error || inc.error);
  const alerts = api("GET", "/api/notificaciones", { jar: jarAdmin });
  assert(alerts.ok && alerts.data.notificaciones?.length >= 1, "sin alertas");
  const hit = alerts.data.notificaciones.find((n) =>
    String(n.titulo).includes("DR01"),
  );
  assert(hit, "alerta DR01 no encontrada");
  return hit.titulo;
});

case_("D15", "Timeline evidencias OB-02", () => {
  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: tokens["OB-02"], pin: "1234" },
  });
  const tl = api("GET", `/api/campo/trabajos/${tokens["OB-02"]}/evidencias`, {
    jar: jarCampo,
  });
  assert(tl.ok && tl.data.timeline.length >= 3, "timeline corta");
  const tipos = tl.data.timeline.map((e) => e.tipo);
  return `${tl.data.timeline.length} eventos (${[...new Set(tipos)].join(", ")})`;
});

case_("D16", "Solicitar cierre OB-07 → POR_AUDITAR", () => {
  // Liberar cupo (D11 deja 6/6 ocupados)
  const activos = api("GET", "/api/trabajos", { jar: jarAdmin });
  for (const t of activos.data.trabajos) {
    if (
      t.encargado?.id === luis.id &&
      ["EN_CURSO", "ASIGNADO", "REABIERTO"].includes(t.estado)
    ) {
      api("POST", "/api/campo/auth", {
        writeJar: jarCampo,
        json: { qrToken: t.qrToken, pin: "1234" },
      });
      api("POST", `/api/campo/trabajos/${t.qrToken}/pausar`, { jar: jarCampo });
    }
  }

  const all = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  const ob07 = all.data.trabajos.find((t) => t.nomenclatura === "OB-07");
  assert(ob07, "OB-07 no existe");
  // Si quedó CERRADO/POR_AUDITAR de una corrida previa, reabrir
  if (["CERRADO", "POR_AUDITAR"].includes(ob07.estado)) {
    api("POST", `/api/trabajos/${ob07.id}/auditar`, {
      jar: jarAdmin,
      json: { accion: "REABRIR", motivo: "Reset demo D16" },
    });
  }
  api("POST", "/api/trabajos/asignar", {
    jar: jarAdmin,
    json: { trabajoIds: [ob07.id], encargadoId: luis.id },
  });
  const refreshed = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  const t = refreshed.data.trabajos.find((x) => x.nomenclatura === "OB-07");
  tokens["OB-07"] = t.qrToken;
  const token = t.qrToken;

  api("POST", "/api/campo/auth", {
    writeJar: jarCampo,
    json: { qrToken: token, pin: "1234" },
  });
  if (t.estado === "PAUSADO") {
    api("POST", `/api/campo/trabajos/${token}/reanudar`, { jar: jarCampo });
  }
  const pers = api("PUT", `/api/campo/trabajos/${token}/personal`, {
    jar: jarCampo,
    json: { colaboradorIds: colabs.slice(0, 2), incluirEncargado: false },
  });
  assert(pers.ok && pers.data.estado === "EN_CURSO", pers.data?.error || pers.error);

  const day = `2026-07-${String(10 + (Date.now() % 18)).padStart(2, "0")}`;
  const open = api("POST", `/api/campo/trabajos/${token}/jornada/abrir`, {
    jar: jarCampo,
    form: { fields: { fecha: day, nota: "Jornada cierre" }, files: { foto } },
  });
  assert(open.ok, open.data?.error || open.error);
  const close = api("POST", `/api/campo/trabajos/${token}/jornada/cerrar`, {
    jar: jarCampo,
    form: { fields: { fecha: day, nota: "Fin jornada" }, files: { foto: foto2 } },
  });
  assert(close.ok, close.data?.error || close.error);

  const sol = api("POST", `/api/campo/trabajos/${token}/solicitar-cierre`, {
    jar: jarCampo,
    form: {
      fields: { fecha: day, nota: "OB-07 terminado demo Sprint 5" },
      files: { foto },
    },
  });
  assert(
    sol.ok && sol.data?.estado === "POR_AUDITAR",
    sol.data?.error || sol.error || JSON.stringify(sol.data) || "no pasó a POR_AUDITAR",
  );
  return `OB-07 ${sol.data.estado} · fotos ${sol.data.fotos}`;
});

case_("D17", "WIP board filtra POR_AUDITAR + KPIs", () => {
  const wip = api("GET", "/api/wip?estado=POR_AUDITAR&cotizacion=10020261361", {
    jar: jarAdmin,
  });
  assert(wip.ok, wip.error);
  const hit = wip.data.trabajos.find((t) => t.nomenclatura === "OB-07");
  assert(hit, "OB-07 no aparece en WIP");
  assert(typeof hit.diasInvertidos === "number", "sin KPI días");
  assert(hit.personaDias >= 1, "personaDias esperado >= 1");
  return `WIP ${wip.data.count} · OB-07 días=${hit.diasInvertidos} pers·d=${hit.personaDias}`;
});

case_("D18", "Inspección EP + cerrar OB-07", () => {
  const detail = api("GET", `/api/trabajos?cotizacion=10020261361`, { jar: jarAdmin });
  const ob07 = detail.data.trabajos.find((t) => t.nomenclatura === "OB-07");
  assert(ob07, "OB-07 missing");
  const insp = api("POST", `/api/trabajos/${ob07.id}/inspeccion`, {
    jar: jarAdmin,
    form: {
      fields: { nota: "Inspección OK demo Sprint 5" },
      files: { foto },
    },
  });
  assert(insp.ok && insp.data.fotos >= 1, insp.data?.error || insp.error);

  const audit = api("POST", `/api/trabajos/${ob07.id}/auditar`, {
    jar: jarAdmin,
    json: { accion: "CERRAR", motivo: "Auditoría demo OK" },
  });
  assert(
    audit.ok && audit.data.estado === "CERRADO",
    audit.data?.error || audit.error || "no cerró",
  );

  const full = api("GET", `/api/trabajos/${ob07.id}`, { jar: jarAdmin });
  assert(full.ok && full.data.trabajo.estado === "CERRADO", "detalle no CERRADO");
  const tipos = full.data.timeline.map((e) => e.tipo);
  assert(tipos.includes("INSPECCION"), "falta INSPECCION");
  assert(tipos.includes("CIERRE_FINAL") || tipos.includes("AUDITORIA"), "falta evidencia cierre");
  return `cerrado · timeline ${full.data.timeline.length}`;
});

case_("D19", "Reabrir OB-07 con motivo", () => {
  const list = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  const ob07 = list.data.trabajos.find((t) => t.nomenclatura === "OB-07");
  const reopen = api("POST", `/api/trabajos/${ob07.id}/auditar`, {
    jar: jarAdmin,
    json: { accion: "REABRIR", motivo: "Ampliación soldadura puerta" },
  });
  assert(
    reopen.ok && reopen.data.estado === "REABIERTO",
    reopen.data?.error || reopen.error,
  );
  const full = api("GET", `/api/trabajos/${ob07.id}`, { jar: jarAdmin });
  assert(
    full.data.trabajo.motivoReapertura?.includes("soldadura"),
    "motivo no guardado",
  );
  return full.data.trabajo.estado;
});

case_("D20", "Informe PDF OB-02 (UC-13)", () => {
  const list = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  const ob02 = list.data.trabajos.find((t) => t.nomenclatura === "OB-02");
  assert(ob02, "OB-02 missing");
  const meta = api("GET", `/api/trabajos/${ob02.id}/informe?format=json`, {
    jar: jarAdmin,
  });
  assert(meta.ok && meta.data.informe?.trabajo?.nomenclatura === "OB-02", meta.error);
  assert(meta.data.informe.kpis, "sin KPIs en informe");

  const pdfPath = join(DIR, "informe-ob02.pdf");
  const r = spawnSync(
    "curl",
    [
      "-sS",
      "-o",
      pdfPath,
      "-w",
      "%{http_code}:%{content_type}:%{size_download}",
      "-b",
      jarAdmin,
      `${BASE}/api/trabajos/${ob02.id}/informe`,
    ],
    { encoding: "utf8" },
  );
  assert(r.status === 0, r.stderr || "curl pdf fail");
  const [code, ctype, size] = String(r.stdout).split(":");
  assert(code === "200", `HTTP ${code}`);
  assert(String(ctype).includes("pdf"), `content-type ${ctype}`);
  assert(Number(size) > 500, `PDF demasiado pequeño (${size})`);
  return `PDF ${size} bytes · días ${meta.data.informe.kpis.diasInvertidos}`;
});

case_("D21", "Login gerencia + resumen multi-proyecto", () => {
  const jarGe = join(DIR, "gerencia.txt");
  const login = api("POST", "/api/auth/login", {
    writeJar: jarGe,
    json: { email: "gerencia@sp.local", password: "admin123" },
  });
  assert(login.ok && login.data.user?.rol === "GERENCIA", login.error || "login GE");

  const res = api("GET", "/api/gerencia/resumen", { jar: jarGe });
  assert(res.ok && res.data.count >= 8, res.error || "resumen vacío");
  assert(res.data.porCliente?.length >= 2, "esperaba ≥2 clientes");
  assert(res.data.cotizaciones?.length >= 2, "esperaba ≥2 cotizaciones");

  // Solo lectura: no puede auditar
  const ob02 = res.data.trabajos.find((t) => t.nomenclatura === "OB-02");
  const forbid = api("POST", `/api/trabajos/${ob02.id}/auditar`, {
    jar: jarGe,
    json: { accion: "CERRAR" },
  });
  assert(!forbid.ok || forbid.data?.error, "gerencia no debería auditar");
  return `GE ${res.data.count} trabajos · ${res.data.porCliente.length} clientes`;
});

case_("D22", "Alertas operativas (atraso / jornada / cola)", () => {
  const r = api("GET", "/api/alertas/operativas", { jar: jarAdmin });
  assert(r.ok, r.error);
  assert(typeof r.data.count === "number", "sin count");
  assert(r.data.porTipo, "sin porTipo");
  // Con fechas de inspección 2026-05-15 y hoy posterior, debe haber atrasos
  assert(
    (r.data.porTipo.ATRASO_INSPECCION ?? 0) >= 1 || r.data.count >= 1,
    `sin alertas: ${JSON.stringify(r.data.porTipo)}`,
  );
  return `total ${r.data.count} · ${JSON.stringify(r.data.porTipo)}`;
});

case_("D23", "Rate limit PIN + logs acceso campo", () => {
  // Usar DM-01 (import demo) para no rate-limitar OB-01/02 usados en capacidad
  const all = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  let dm = all.data.trabajos.find((t) => t.nomenclatura === "DM-01");
  assert(dm, "DM-01 no existe (D04)");
  api("POST", "/api/trabajos/asignar", {
    jar: jarAdmin,
    json: { trabajoIds: [dm.id], encargadoId: luis.id },
  });
  dm = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin }).data.trabajos.find(
    (t) => t.nomenclatura === "DM-01",
  );
  const token = dm.qrToken;
  let last = null;
  for (let i = 0; i < 6; i++) {
    last = api("POST", "/api/campo/auth", {
      writeJar: jarCampo,
      json: { qrToken: token, pin: "0000" },
    });
  }
  assert(
    last && (last.data?.rateLimited === true || last.data?.error),
    last?.error || "esperaba bloqueo o error PIN",
  );
  const logs = api("GET", `/api/campo/accesos?qrToken=${encodeURIComponent(token)}`, {
    jar: jarAdmin,
  });
  assert(logs.ok && logs.data.count >= 5, logs.error || "sin logs acceso");
  const fails = logs.data.accesos.filter((a) => !a.ok).length;
  assert(fails >= 5, `fails=${fails}`);
  return `DM-01 logs ${logs.data.count} · fails15m ${logs.data.fails15m}`;
});

case_("D24", "Rotar QR + watermark COPIA", () => {
  const list = api("GET", "/api/trabajos?cotizacion=10020261361", { jar: jarAdmin });
  const ob03 = list.data.trabajos.find((t) => t.nomenclatura === "OB-03");
  assert(ob03, "OB-03 missing");
  const oldToken = ob03.qrToken;
  const rot = api("POST", `/api/trabajos/${ob03.id}/qr`, {
    jar: jarAdmin,
    json: { accion: "ROTAR" },
  });
  assert(rot.ok && rot.data.rotated === true, rot.data?.error || rot.error);
  assert(rot.data.trabajo.qrToken !== oldToken, "token no cambió");
  assert(rot.data.esCopia === true, "sin marca copia");
  assert(String(rot.data.qrDataUrl).includes("image/svg+xml"), "watermark no SVG");

  const copia = api("GET", `/api/trabajos/${ob03.id}/qr?copia=1`, { jar: jarAdmin });
  assert(copia.ok && copia.data.esCopia === true, copia.error || "copia flag");

  // Traveler viejo no encuentra el token
  const old = api("GET", `/api/campo/trabajos/${oldToken}`);
  assert(!old.ok || old.data?.error, "token viejo aún responde OK");
  tokens["OB-03"] = rot.data.trabajo.qrToken;
  return `rotado · copia #${rot.data.trabajo.qrCopiaCount}`;
});

case_("D25", "Service worker + manifest PWA campo", () => {
  const sw = spawnSync("curl", ["-sS", "-o", "/dev/null", "-w", "%{http_code}", `${BASE}/sw.js`], {
    encoding: "utf8",
  });
  assert(String(sw.stdout) === "200", `sw.js HTTP ${sw.stdout}`);
  const mf = spawnSync(
    "curl",
    ["-sS", `${BASE}/manifest.webmanifest`],
    { encoding: "utf8" },
  );
  assert(mf.status === 0 && mf.stdout.includes("Producción"), "manifest inválido");
  return "sw.js + manifest OK";
});

case_("D26", "SUPERADMIN usuarios CRUD", () => {
  const login = api("POST", "/api/auth/login", {
    writeJar: jarSa,
    json: { email: "superadmin@sp.local", password: "admin123" },
  });
  assert(login.ok && login.data.user?.rol === "SUPERADMIN", login.error || "login SA");

  const list = api("GET", "/api/admin/usuarios", { jar: jarSa });
  assert(list.ok && list.data.count >= 3, list.error || "sin usuarios");

  const email = `uat${Date.now()}@sp.local`;
  const create = api("POST", "/api/admin/usuarios", {
    jar: jarSa,
    json: {
      email,
      nombre: "UAT Demo",
      password: "admin123",
      rol: "GERENCIA",
    },
  });
  assert(create.ok && create.data.usuario?.email === email, create.data?.error || create.error);

  // EP no puede listar usuarios
  const forbid = api("GET", "/api/admin/usuarios", { jar: jarAdmin });
  assert(forbid.data?.error, "EP no debería listar usuarios SA");
  return `SA users ${list.data.count + 1} · created ${email}`;
});

case_("D27", "Backup export + restore dry-run", () => {
  api("POST", "/api/auth/login", {
    writeJar: jarSa,
    json: { email: "superadmin@sp.local", password: "admin123" },
  });
  const meta = api("GET", "/api/admin/backup?meta=1", { jar: jarSa });
  assert(meta.ok && meta.data.version === 1, meta.error || "meta backup");
  assert(meta.data.counts.trabajos >= 8, `trabajos ${meta.data.counts.trabajos}`);

  const sample = {
    version: 1,
    exportedAt: new Date().toISOString(),
    counts: meta.data.counts,
    data: {
      usuarios: [],
      empresas: [],
      encargados: [],
      colaboradores: [],
      clientes: [],
      proyectos: [],
      trabajos: [],
      planos: [],
      jornadas: [],
      evidencias: [],
      asignaciones: [],
      notificaciones: [],
      accesosCampo: [],
    },
    storage: [],
  };
  const dry = api("POST", "/api/admin/backup", { jar: jarSa, json: sample });
  assert(
    dry.ok && dry.data.dryRun === true && dry.data.ok === true,
    dry.data?.mensaje || dry.error,
  );
  const bad = api("POST", "/api/admin/backup", {
    jar: jarSa,
    json: { version: 99, data: {} },
  });
  assert(bad.data?.ok === false, "dry-run debía rechazar versión 99");
  return `meta trab=${meta.data.counts.trabajos} · dry-run OK · reject v99`;
});

case_("D28", "Storage + TV board + retención dry-run", () => {
  const integ = api("GET", "/api/admin/storage", { jar: jarSa });
  assert(integ.ok, integ.error);
  assert(typeof integ.data.healthy === "boolean", "sin healthy");

  const ret = api("POST", "/api/admin/storage", {
    jar: jarSa,
    json: { accion: "RETENCION", dias: 365, apply: false },
  });
  assert(ret.ok && ret.data.dryRun === true, ret.data?.error || ret.error);

  const tv = api("GET", "/api/tv/board");
  assert(tv.ok && tv.data.total >= 8, tv.error || "TV vacío");
  assert(Array.isArray(tv.data.columnas) && tv.data.board.EN_CURSO, "board incompleto");
  return `storage healthy=${integ.data.healthy} · TV ${tv.data.total} · retención cand=${ret.data.candidatos}`;
});

// Report
const passed = results.filter((r) => r.pass).length;
const failed = results.filter((r) => !r.pass).length;
console.log("\n=== Resumen ===");
console.log(`PASS ${passed} / FAIL ${failed} / TOTAL ${results.length}`);
if (failed) {
  for (const r of results.filter((x) => !x.pass)) {
    console.log(`  ✗ ${r.id} ${r.title}: ${r.detail}`);
  }
}

console.log("\n=== URLs útiles ===");
console.log(`Admin:     ${BASE}/admin`);
console.log(`WIP:       ${BASE}/admin/wip`);
console.log(`Gerencia:  ${BASE}/admin/gerencia`);
console.log(`Sistema:   ${BASE}/admin/sistema`);
console.log(`TV Board:  ${BASE}/tv`);
console.log(`Planos:    ${BASE}/admin/planos`);
console.log(`Alertas:   ${BASE}/admin/alertas`);
if (tokens["OB-02"]) console.log(`Campo OB-02: ${BASE}/t/${tokens["OB-02"]}  (PIN 1234)`);
if (tokens["OB-07"]) console.log(`Campo OB-07: ${BASE}/t/${tokens["OB-07"]}  (PIN 1234)`);
if (tokens["DR01"]) console.log(`Campo DR01:  ${BASE}/t/${tokens["DR01"]}  (PIN 1234)`);

writeFileSync(
  join(DIR, "reporte.json"),
  JSON.stringify({ base: BASE, passed, failed, results, tokens }, null, 2),
);
console.log(`\nReporte: ${join(DIR, "reporte.json")}`);

try {
  rmSync(DIR, { recursive: true, force: true, maxRetries: 0 });
} catch {
  /* keep on windows locks */
}

process.exit(failed ? 1 : 0);
