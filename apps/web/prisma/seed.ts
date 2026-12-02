import { PrismaClient, RolUsuario } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

type TrabajoSeed = {
  codContenedor: string;
  nomenclatura: string;
  cotizacion: string;
  cliente: string;
  descripcion: string;
  inspeccion: string; // DD/MM/YYYY
};

const TRABAJOS: TrabajoSeed[] = [
  {
    codContenedor: "606450-5",
    nomenclatura: "OB-01",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - R - FF",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "604332-8",
    nomenclatura: "OB-02",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "CAJA ISOTERMICA 40 RH XL - LR - FF",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "452040-7",
    nomenclatura: "OB-03",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - LR - FF",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "606688-0",
    nomenclatura: "OB-07",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "BLAST CHILLER 5TK",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "102427-5",
    nomenclatura: "DR01",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "605090-2",
    nomenclatura: "DR02",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "602480-0",
    nomenclatura: "DR05",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "683301-5",
    nomenclatura: "DR06",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "15/05/2026",
  },
  {
    codContenedor: "607073-0",
    nomenclatura: "DR03",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "16/05/2026",
  },
  {
    codContenedor: "015488-5",
    nomenclatura: "DR07",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "16/05/2026",
  },
  {
    codContenedor: "020177-6",
    nomenclatura: "DR08",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "16/05/2026",
  },
  {
    codContenedor: "483174-09",
    nomenclatura: "OB-04",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "CAJA ISOTERMICA 40 RH XL - LR - FF",
    inspeccion: "18/05/2026",
  },
  {
    codContenedor: "532123-0",
    nomenclatura: "OB-05",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "CONTENEDOR REEFER 40 RH CON MAQUINA NUEVA XL - L - FF",
    inspeccion: "18/05/2026",
  },
  {
    codContenedor: "005357-6",
    nomenclatura: "DR04",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "18/05/2026",
  },
  {
    codContenedor: "007498-5",
    nomenclatura: "OB-06",
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion: "CAJA ISOTERMICA 40 RH XL - LR - FF",
    inspeccion: "19/05/2026",
  },
  {
    codContenedor: "808021-2",
    nomenclatura: "DR09",
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL",
    inspeccion: "19/05/2026",
  },
];

const PROYECTOS = [
  {
    cotizacion: "10020261361",
    cliente: "ZGROUP USA LLC // OLSEN BROTHERS RANCHES",
    descripcion:
      "VENTA DE ZSTORE 5XL + BLAST CHILLER 5TK 2XL CON PISOS PLANOS, LUMINARIAS, 1 PUERTA HIGH SPEED ROLL UP.",
  },
  {
    cotizacion: "10020261175",
    cliente: "ZGROUP USA - DRISCOLLS",
    descripcion: "PLANTA MODULAR - 40RH RECEPCION CON PUERTA SECCIONAL (lote DRISCOLLS).",
  },
];

function parseDate(ddmmyyyy: string) {
  const [dd, mm, yyyy] = ddmmyyyy.split("/").map(Number);
  return new Date(Date.UTC(yyyy, mm - 1, dd));
}

async function main() {
  console.log("Seeding sistema_produccion…");

  const passwordHash = await bcrypt.hash("admin123", 10);
  const pinHash = await bcrypt.hash("1234", 10);

  const users: Array<{ email: string; nombre: string; rol: RolUsuario }> = [
    { email: "superadmin@sp.local", nombre: "Super Admin", rol: "SUPERADMIN" },
    {
      email: "produccion@sp.local",
      nombre: "Encargado Producción",
      rol: "ENCARGADO_PRODUCCION",
    },
    { email: "gerencia@sp.local", nombre: "Gerencia", rol: "GERENCIA" },
  ];

  for (const u of users) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: { nombre: u.nombre, rol: u.rol, passwordHash, activo: true },
      create: { ...u, passwordHash },
    });
  }

  const empresa = await prisma.empresa.upsert({
    where: { nombre: "Estructuras Metalicas SAC" },
    update: { activo: true },
    create: { nombre: "Estructuras Metalicas SAC", ruc: null },
  });

  let encargado = await prisma.encargado.findFirst({
    where: { nombre: "Luis Pablo Marcelo Perea" },
  });

  if (!encargado) {
    encargado = await prisma.encargado.create({
      data: {
        nombre: "Luis Pablo Marcelo Perea",
        pinHash,
        cuentaEnCapacidad: true,
        empresaId: empresa.id,
      },
    });
  } else {
    encargado = await prisma.encargado.update({
      where: { id: encargado.id },
      data: { pinHash, empresaId: empresa.id, activo: true },
    });
  }

  const colaboradores = [
    "Colaborador 1",
    "Colaborador 2",
    "Colaborador 3",
    "Colaborador 4",
    "Colaborador 5",
  ];

  for (const nombre of colaboradores) {
    const exists = await prisma.colaborador.findFirst({
      where: { encargadoId: encargado.id, nombre },
    });
    if (!exists) {
      await prisma.colaborador.create({
        data: { nombre, encargadoId: encargado.id },
      });
    }
  }

  const proyectoIds = new Map<string, string>();

  for (const p of PROYECTOS) {
    const cliente = await prisma.cliente.upsert({
      where: { nombre: p.cliente },
      update: {},
      create: { nombre: p.cliente },
    });

    const proyecto = await prisma.proyecto.upsert({
      where: { cotizacion: p.cotizacion },
      update: { descripcion: p.descripcion, clienteId: cliente.id, activo: true },
      create: {
        cotizacion: p.cotizacion,
        descripcion: p.descripcion,
        clienteId: cliente.id,
      },
    });
    proyectoIds.set(p.cotizacion, proyecto.id);
  }

  for (const t of TRABAJOS) {
    const proyectoId = proyectoIds.get(t.cotizacion);
    if (!proyectoId) throw new Error(`Proyecto no encontrado: ${t.cotizacion}`);

    await prisma.trabajo.upsert({
      where: {
        proyectoId_codContenedor: {
          proyectoId,
          codContenedor: t.codContenedor,
        },
      },
      update: {
        nomenclatura: t.nomenclatura,
        descripcion: t.descripcion,
        fechaInspeccion: parseDate(t.inspeccion),
      },
      create: {
        proyectoId,
        codContenedor: t.codContenedor,
        nomenclatura: t.nomenclatura,
        descripcion: t.descripcion,
        fechaInspeccion: parseDate(t.inspeccion),
      },
    });
  }

  const counts = {
    usuarios: await prisma.usuario.count(),
    encargados: await prisma.encargado.count(),
    colaboradores: await prisma.colaborador.count({ where: { encargadoId: encargado.id } }),
    proyectos: await prisma.proyecto.count(),
    trabajos: await prisma.trabajo.count(),
  };

  console.log("Seed OK:", counts);
  console.log("Logins: superadmin@sp.local / produccion@sp.local / gerencia@sp.local  →  admin123");
  console.log("PIN campo Luis Pablo: 1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
