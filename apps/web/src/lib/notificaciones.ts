import { RolUsuario } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function notifyProduccion(opts: {
  tipo: string;
  titulo: string;
  cuerpo?: string;
  trabajoId?: string;
  evidenciaId?: string;
}) {
  const roles: RolUsuario[] = ["ENCARGADO_PRODUCCION", "SUPERADMIN"];
  const users = await prisma.usuario.findMany({
    where: { activo: true, rol: { in: roles } },
    select: { id: true, rol: true, email: true },
  });

  if (users.length === 0) {
    // fallback sin destinatario concreto
    await prisma.notificacion.create({
      data: {
        tipo: opts.tipo,
        titulo: opts.titulo,
        cuerpo: opts.cuerpo,
        trabajoId: opts.trabajoId,
        evidenciaId: opts.evidenciaId,
        destinatarioRol: "ENCARGADO_PRODUCCION",
      },
    });
    return { created: 1 };
  }

  await prisma.notificacion.createMany({
    data: users.map((u) => ({
      tipo: opts.tipo,
      titulo: opts.titulo,
      cuerpo: `${opts.cuerpo ?? ""}${opts.cuerpo ? " · " : ""}${u.email}`,
      trabajoId: opts.trabajoId,
      evidenciaId: opts.evidenciaId,
      destinatarioRol: u.rol,
      destinatarioId: u.id,
    })),
  });

  // Log simple (email/push real llega en sprints posteriores)
  console.info(
    `[alerta] ${opts.tipo}: ${opts.titulo} → ${users.map((u) => u.email).join(", ")}`,
  );

  return { created: users.length };
}
