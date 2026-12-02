-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('SUPERADMIN', 'GERENCIA', 'ENCARGADO_PRODUCCION');

-- CreateEnum
CREATE TYPE "EstadoTrabajo" AS ENUM ('PENDIENTE', 'ASIGNADO', 'EN_CURSO', 'PAUSADO', 'POR_AUDITAR', 'CERRADO', 'REABIERTO');

-- CreateEnum
CREATE TYPE "TipoEvidencia" AS ENUM ('INICIO_JORNADA', 'FIN_JORNADA', 'AVANCE', 'INCIDENTE', 'INSPECCION', 'AUDITORIA');

-- CreateEnum
CREATE TYPE "AutorRol" AS ENUM ('ENCARGADO_CAMPO', 'ENCARGADO_PRODUCCION', 'SISTEMA');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Empresa" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ruc" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Encargado" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "pinHash" TEXT NOT NULL,
    "cuentaEnCapacidad" BOOLEAN NOT NULL DEFAULT true,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "empresaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Encargado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Colaborador" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "encargadoId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Colaborador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proyecto" (
    "id" TEXT NOT NULL,
    "cotizacion" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Proyecto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Plano" (
    "id" TEXT NOT NULL,
    "proyectoId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "nombreArchivo" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "vigente" BOOLEAN NOT NULL DEFAULT false,
    "notas" TEXT,
    "subidoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Plano_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Trabajo" (
    "id" TEXT NOT NULL,
    "proyectoId" TEXT NOT NULL,
    "codContenedor" TEXT NOT NULL,
    "nomenclatura" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "fechaInspeccion" DATE,
    "estado" "EstadoTrabajo" NOT NULL DEFAULT 'PENDIENTE',
    "qrToken" TEXT NOT NULL,
    "encargadoId" TEXT,
    "asignadoPorId" TEXT,
    "asignadoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Trabajo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AsignacionPersonal" (
    "id" TEXT NOT NULL,
    "trabajoId" TEXT NOT NULL,
    "colaboradorId" TEXT,
    "esEncargado" BOOLEAN NOT NULL DEFAULT false,
    "encargadoId" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "desde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hasta" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AsignacionPersonal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jornada" (
    "id" TEXT NOT NULL,
    "trabajoId" TEXT NOT NULL,
    "encargadoId" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "abiertaAt" TIMESTAMP(3),
    "cerradaAt" TIMESTAMP(3),
    "personasCount" INTEGER NOT NULL DEFAULT 0,
    "cierrePendiente" BOOLEAN NOT NULL DEFAULT false,
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Jornada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidencia" (
    "id" TEXT NOT NULL,
    "trabajoId" TEXT NOT NULL,
    "jornadaId" TEXT,
    "tipo" "TipoEvidencia" NOT NULL,
    "autorRol" "AutorRol" NOT NULL,
    "encargadoId" TEXT,
    "usuarioId" TEXT,
    "url" TEXT NOT NULL,
    "hash" TEXT,
    "nota" TEXT,
    "geoLat" DOUBLE PRECISION,
    "geoLng" DOUBLE PRECISION,
    "deviceAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evidencia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_nombre_key" ON "Empresa"("nombre");

-- CreateIndex
CREATE INDEX "Encargado_empresaId_idx" ON "Encargado"("empresaId");

-- CreateIndex
CREATE INDEX "Colaborador_encargadoId_idx" ON "Colaborador"("encargadoId");

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_nombre_key" ON "Cliente"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Proyecto_cotizacion_key" ON "Proyecto"("cotizacion");

-- CreateIndex
CREATE INDEX "Proyecto_clienteId_idx" ON "Proyecto"("clienteId");

-- CreateIndex
CREATE INDEX "Plano_proyectoId_idx" ON "Plano"("proyectoId");

-- CreateIndex
CREATE INDEX "Plano_proyectoId_vigente_idx" ON "Plano"("proyectoId", "vigente");

-- CreateIndex
CREATE UNIQUE INDEX "Trabajo_qrToken_key" ON "Trabajo"("qrToken");

-- CreateIndex
CREATE INDEX "Trabajo_proyectoId_idx" ON "Trabajo"("proyectoId");

-- CreateIndex
CREATE INDEX "Trabajo_encargadoId_idx" ON "Trabajo"("encargadoId");

-- CreateIndex
CREATE INDEX "Trabajo_estado_idx" ON "Trabajo"("estado");

-- CreateIndex
CREATE INDEX "Trabajo_nomenclatura_idx" ON "Trabajo"("nomenclatura");

-- CreateIndex
CREATE UNIQUE INDEX "Trabajo_proyectoId_codContenedor_key" ON "Trabajo"("proyectoId", "codContenedor");

-- CreateIndex
CREATE INDEX "AsignacionPersonal_trabajoId_activo_idx" ON "AsignacionPersonal"("trabajoId", "activo");

-- CreateIndex
CREATE INDEX "AsignacionPersonal_encargadoId_activo_idx" ON "AsignacionPersonal"("encargadoId", "activo");

-- CreateIndex
CREATE INDEX "Jornada_encargadoId_fecha_idx" ON "Jornada"("encargadoId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "Jornada_trabajoId_fecha_key" ON "Jornada"("trabajoId", "fecha");

-- CreateIndex
CREATE INDEX "Evidencia_trabajoId_createdAt_idx" ON "Evidencia"("trabajoId", "createdAt");

-- CreateIndex
CREATE INDEX "Evidencia_tipo_idx" ON "Evidencia"("tipo");

-- AddForeignKey
ALTER TABLE "Encargado" ADD CONSTRAINT "Encargado_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Colaborador" ADD CONSTRAINT "Colaborador_encargadoId_fkey" FOREIGN KEY ("encargadoId") REFERENCES "Encargado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proyecto" ADD CONSTRAINT "Proyecto_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Plano" ADD CONSTRAINT "Plano_proyectoId_fkey" FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Plano" ADD CONSTRAINT "Plano_subidoPorId_fkey" FOREIGN KEY ("subidoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trabajo" ADD CONSTRAINT "Trabajo_proyectoId_fkey" FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trabajo" ADD CONSTRAINT "Trabajo_encargadoId_fkey" FOREIGN KEY ("encargadoId") REFERENCES "Encargado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trabajo" ADD CONSTRAINT "Trabajo_asignadoPorId_fkey" FOREIGN KEY ("asignadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionPersonal" ADD CONSTRAINT "AsignacionPersonal_trabajoId_fkey" FOREIGN KEY ("trabajoId") REFERENCES "Trabajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionPersonal" ADD CONSTRAINT "AsignacionPersonal_colaboradorId_fkey" FOREIGN KEY ("colaboradorId") REFERENCES "Colaborador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionPersonal" ADD CONSTRAINT "AsignacionPersonal_encargadoId_fkey" FOREIGN KEY ("encargadoId") REFERENCES "Encargado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jornada" ADD CONSTRAINT "Jornada_trabajoId_fkey" FOREIGN KEY ("trabajoId") REFERENCES "Trabajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jornada" ADD CONSTRAINT "Jornada_encargadoId_fkey" FOREIGN KEY ("encargadoId") REFERENCES "Encargado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_trabajoId_fkey" FOREIGN KEY ("trabajoId") REFERENCES "Trabajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_jornadaId_fkey" FOREIGN KEY ("jornadaId") REFERENCES "Jornada"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_encargadoId_fkey" FOREIGN KEY ("encargadoId") REFERENCES "Encargado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidencia" ADD CONSTRAINT "Evidencia_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
